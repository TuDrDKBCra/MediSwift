import { Agent, callable } from 'agents';
import type { ClinicState, Env } from '../types';
import { normalizeTenantSlug } from '../types';

export class ClinicAgent extends Agent<Env, ClinicState> {
  initialState: ClinicState = {
    institutionId: '',
    design: {},
    operations: {},
    servicePricesVersion: 1,
    catalogsVersion: 1,
    activePatientsCount: 0,
    updatedAt: new Date().toISOString(),
  };

  async onStart(): Promise<void> {
    // 1. Base de datos SQLite física, 100% aislada para esta única institución
    this.sql`
      CREATE TABLE IF NOT EXISTS config_sections (
        section TEXT PRIMARY KEY,
        payload TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        updated_by TEXT
      )
    `;

    this.sql`
      CREATE TABLE IF NOT EXISTS patients_mirror (
        id TEXT PRIMARY KEY,
        folio TEXT,
        status TEXT NOT NULL DEFAULT 'Ambulatorio',
        payload TEXT NOT NULL,
        deleted INTEGER NOT NULL DEFAULT 0,
        updated_at TEXT NOT NULL
      )
    `;

    this.sql`
      CREATE TABLE IF NOT EXISTS clinical_notes (
        id TEXT PRIMARY KEY,
        patient_id TEXT NOT NULL,
        doc_type TEXT NOT NULL,
        payload TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'open',
        author TEXT NOT NULL,
        created_at INTEGER NOT NULL,
        sealed_at INTEGER
      )
    `;

    this.sql`
      CREATE TABLE IF NOT EXISTS audit_log (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        action TEXT NOT NULL,
        entity_type TEXT NOT NULL,
        entity_id TEXT NOT NULL,
        actor TEXT,
        details TEXT,
        created_at INTEGER NOT NULL
      )
    `;

    // Rehidratar estado vivo desde SQLite si ya existen configuraciones guardadas
    const rows = [
      ...this.sql<{ section: string; payload: string }>`SELECT section, payload FROM config_sections`,
    ];
    let design = this.state.design;
    let operations = this.state.operations;
    for (const r of rows) {
      try {
        if (r.section === 'design') design = JSON.parse(r.payload) as Record<string, unknown>;
        if (r.section === 'operations') operations = JSON.parse(r.payload) as Record<string, unknown>;
      } catch {}
    }

    const instId = normalizeTenantSlug(this.name || String(design.institutionId || operations.institutionId || ''));
    if (instId && (Object.keys(design).length > 0 || Object.keys(operations).length > 0 || !this.state.institutionId)) {
      this.setState({
        ...this.state,
        institutionId: instId,
        design,
        operations,
      });
    }

    // Programar respaldo diario automático aislado hacia R2 (cada 24h)
    const existingSchedules = this.getSchedules();
    const hasBackupJob = existingSchedules.some((s) => s.callback === 'runDailyR2Backup');
    if (!hasBackupJob) {
      await this.scheduleEvery(86_400, 'runDailyR2Backup');
    }
  }

  private writeAudit(action: string, entityType: string, entityId: string, actor?: string, details?: unknown): void {
    this.sql`
      INSERT INTO audit_log (action, entity_type, entity_id, actor, details, created_at)
      VALUES (
        ${action},
        ${entityType},
        ${entityId},
        ${actor || 'system'},
        ${details ? JSON.stringify(details) : null},
        ${Date.now()}
      )
    `;
  }

  @callable()
  getSnapshot(): ClinicState {
    return this.state;
  }

  @callable()
  updateInstitutionConfig(
    section: 'design' | 'operations' | 'service_prices' | 'catalogs',
    patch: Record<string, unknown>,
    actor = 'superadmin',
  ): ClinicState {
    const now = new Date().toISOString();
    const instId = normalizeTenantSlug(
      String(patch.institutionId || this.state.institutionId || this.name || 'clinica'),
    );

    const prevRows = [
      ...this.sql<{ payload: string }>`SELECT payload FROM config_sections WHERE section = ${section} LIMIT 1`,
    ];
    let prevObj: Record<string, unknown> = {};
    if (prevRows[0]?.payload) {
      try {
        prevObj = JSON.parse(prevRows[0].payload) as Record<string, unknown>;
      } catch {}
    }

    const mergedSection: Record<string, unknown> = {
      ...prevObj,
      ...patch,
      institutionId: instId,
      updatedAt: now,
    };

    this.sql`
      INSERT INTO config_sections (section, payload, updated_at, updated_by)
      VALUES (${section}, ${JSON.stringify(mergedSection)}, ${now}, ${actor})
      ON CONFLICT(section) DO UPDATE SET
        payload = excluded.payload,
        updated_at = excluded.updated_at,
        updated_by = excluded.updated_by
    `;

    this.writeAudit('UPDATE_CONFIG', 'config', section, actor, { keys: Object.keys(patch) });

    const nextState: ClinicState = {
      ...this.state,
      institutionId: instId,
      design: section === 'design' ? mergedSection : this.state.design,
      operations: section === 'operations' ? mergedSection : this.state.operations,
      servicePricesVersion:
        section === 'service_prices' ? this.state.servicePricesVersion + 1 : this.state.servicePricesVersion,
      catalogsVersion: section === 'catalogs' ? this.state.catalogsVersion + 1 : this.state.catalogsVersion,
      updatedAt: now,
    };

    // Sincroniza automáticamente por WebSocket hibernable a todas las pestañas abiertas de esta institución (MediSwift + Ache-Swift)
    this.setState(nextState);
    this.broadcast(
      JSON.stringify({
        type: 'REMOTE_CONFIG_PUSH',
        institutionId: instId,
        design: nextState.design,
        operations: nextState.operations,
        updatedAt: now,
      }),
    );

    return nextState;
  }

  @callable()
  upsertPatientSync(patientId: string, payload: Record<string, unknown>, actor = 'clinician'): { ok: boolean } {
    const now = new Date().toISOString();
    const folio = String(payload.folio || patientId);
    const status = String(payload.estado || 'Ambulatorio');
    const deleted = payload.enPapelera || payload.deleted ? 1 : 0;

    this.sql`
      INSERT INTO patients_mirror (id, folio, status, payload, deleted, updated_at)
      VALUES (${patientId}, ${folio}, ${status}, ${JSON.stringify(payload)}, ${deleted}, ${now})
      ON CONFLICT(id) DO UPDATE SET
        folio = excluded.folio,
        status = excluded.status,
        payload = excluded.payload,
        deleted = excluded.deleted,
        updated_at = excluded.updated_at
    `;

    this.writeAudit(deleted ? 'SOFT_DELETE_PATIENT' : 'UPSERT_PATIENT', 'patient', patientId, actor);

    const activeRows = [
      ...this.sql<{ total: number }>`SELECT COUNT(*) AS total FROM patients_mirror WHERE deleted = 0`,
    ];
    this.setState({
      ...this.state,
      activePatientsCount: Number(activeRows[0]?.total || 0),
      updatedAt: now,
    });

    this.broadcast(
      JSON.stringify({
        type: 'PATIENT_SYNC_PUSH',
        institutionId: this.state.institutionId,
        patientId,
        patient: payload,
        updatedAt: now,
      }),
    );

    return { ok: true };
  }

  @callable()
  async registerClinicalNote(
    noteId: string,
    patientId: string,
    docType: string,
    payload: unknown,
    author: string,
  ): Promise<{ ok: boolean; sealScheduledInSeconds: number }> {
    const createdAt = Date.now();
    this.sql`
      INSERT INTO clinical_notes (id, patient_id, doc_type, payload, status, author, created_at)
      VALUES (${noteId}, ${patientId}, ${docType}, ${JSON.stringify(payload)}, 'open', ${author}, ${createdAt})
      ON CONFLICT(id) DO UPDATE SET
        payload = CASE WHEN clinical_notes.status = 'open' THEN excluded.payload ELSE clinical_notes.payload END
    `;

    this.writeAudit('CREATE_OR_EDIT_NOTE', 'clinical_note', noteId, author, { patientId, docType });

    // Sello inmutable a los 30 minutos exactos ejecutado con autoridad de servidor (incluso con pestañas cerradas)
    await this.schedule(1800, 'sealClinicalNote', { noteId });

    return { ok: true, sealScheduledInSeconds: 1800 };
  }

  async sealClinicalNote(data: { noteId: string }): Promise<void> {
    const sealedAt = Date.now();
    this.sql`
      UPDATE clinical_notes
      SET status = 'sealed', sealed_at = ${sealedAt}
      WHERE id = ${data.noteId} AND status = 'open'
    `;
    this.writeAudit('SEAL_CLINICAL_NOTE_30M', 'clinical_note', data.noteId, 'server_scheduler');
  }

  async runDailyR2Backup(): Promise<void> {
    if (!this.env.CLINIC_STORAGE) return;
    const instId = normalizeTenantSlug(this.state.institutionId || this.name || 'unknown');
    const dateKey = new Date().toISOString().slice(0, 10);
    const configs = [...this.sql`SELECT * FROM config_sections`];
    const patients = [...this.sql`SELECT * FROM patients_mirror`];
    const notes = [...this.sql`SELECT * FROM clinical_notes`];

    const snapshot = JSON.stringify({
      institutionId: instId,
      exportedAt: new Date().toISOString(),
      configs,
      patientsCount: patients.length,
      notesCount: notes.length,
      patients,
      notes,
    });

    await this.env.CLINIC_STORAGE.put(`institutions/${instId}/backups/${dateKey}.json`, snapshot, {
      httpMetadata: { contentType: 'application/json' },
    });
    this.writeAudit('DAILY_R2_BACKUP', 'institution', instId, 'server_scheduler', { dateKey });
  }

  override async onRequest(request: Request): Promise<Response> {
    const url = new URL(request.url);
    const actor = request.headers.get('X-Verified-Uid') || 'superadmin';

    if (request.method === 'POST' && url.pathname.endsWith('/remote-config')) {
      const body = (await request.json()) as {
        institutionId?: string;
        design?: Record<string, unknown>;
        operations?: Record<string, unknown>;
      };
      let latest = this.state;
      if (body.design && Object.keys(body.design).length > 0) {
        latest = this.updateInstitutionConfig(
          'design',
          { ...body.design, institutionId: body.institutionId || this.name },
          actor,
        );
      }
      if (body.operations && Object.keys(body.operations).length > 0) {
        latest = this.updateInstitutionConfig(
          'operations',
          { ...body.operations, institutionId: body.institutionId || this.name },
          actor,
        );
      }
      return Response.json({ ok: true, state: latest });
    }

    if (request.method === 'POST' && url.pathname.endsWith('/rpc')) {
      const body = (await request.json()) as { method: string; args?: unknown[] };
      const args = Array.isArray(body.args) ? body.args : [];
      if (body.method === 'updateInstitutionConfig') {
        const res = this.updateInstitutionConfig(
          args[0] as 'design' | 'operations' | 'service_prices' | 'catalogs',
          (args[1] as Record<string, unknown>) || {},
          actor,
        );
        return Response.json({ ok: true, result: res });
      }
      if (body.method === 'registerClinicalNote') {
        const res = await this.registerClinicalNote(
          String(args[0] || ''),
          String(args[1] || ''),
          String(args[2] || 'nota'),
          args[3],
          String(args[4] || actor),
        );
        return Response.json({ ok: true, result: res });
      }
      if (body.method === 'upsertPatientSync') {
        const res = this.upsertPatientSync(
          String(args[0] || ''),
          (args[1] as Record<string, unknown>) || {},
          actor,
        );
        return Response.json({ ok: true, result: res });
      }
      return Response.json({ ok: false, error: `Método RPC no soportado: ${body.method}` }, { status: 400 });
    }

    if (request.method === 'GET') {
      return Response.json({ ok: true, state: this.state });
    }

    return new Response('Method Not Allowed', { status: 405 });
  }
}
