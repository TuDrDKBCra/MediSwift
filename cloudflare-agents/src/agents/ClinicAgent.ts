import { Agent, callable } from 'agents';
import type { Connection, ConnectionContext } from 'agents';
import { verifyFirebaseIdToken } from '../auth/verifyFirebaseJwt.ts';
import type {
  ClinicalNoteRecord,
  ClinicState,
  Env,
  R2BackupResult,
  StorageFileRecord,
} from '../types';
import { normalizeTenantSlug } from '../types';

export class ClinicAgent extends Agent<Env, ClinicState> {
  private authenticatedConnections = new Set<string>();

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
      CREATE TABLE IF NOT EXISTS attachments_index (
        key TEXT PRIMARY KEY,
        folder TEXT NOT NULL,
        filename TEXT NOT NULL,
        content_type TEXT NOT NULL,
        size_bytes INTEGER NOT NULL,
        uploaded_by TEXT NOT NULL,
        created_at INTEGER NOT NULL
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

    // Barrido legal NOM-004: si existen notas 'open' que superaron los 30 minutos mientras el DO estuvo inactivo, sellarlas de inmediato
    const now = Date.now();
    const openNotes = [
      ...this.sql<{ id: string; created_at: number }>`SELECT id, created_at FROM clinical_notes WHERE status = 'open'`,
    ];
    for (const n of openNotes) {
      if (now - n.created_at >= 1800 * 1000) {
        await this.sealClinicalNote({ noteId: n.id });
      } else {
        const remainingSec = Math.max(1, Math.floor((n.created_at + 1800 * 1000 - now) / 1000));
        const hasSchedule = existingSchedules.some(
          (s) => s.callback === 'sealClinicalNote' && (s.payload as { noteId?: string })?.noteId === n.id,
        );
        if (!hasSchedule) {
          await this.schedule(remainingSec, 'sealClinicalNote', { noteId: n.id });
        }
      }
    }
  }

  override shouldConnectionBeReadonly(_connection: Connection, ctx: ConnectionContext): boolean {
    const isSuperAdmin = ctx.request.headers.get('X-Verified-SuperAdmin') === 'true';
    const tenantClaim = ctx.request.headers.get('X-Verified-TenantId');
    const instId = normalizeTenantSlug(this.state.institutionId || this.name || '');
    if (isSuperAdmin || (tenantClaim && normalizeTenantSlug(tenantClaim) === instId)) {
      return false;
    }
    return true;
  }

  override async onConnect(connection: Connection, ctx: ConnectionContext): Promise<void> {
    if (ctx.request.headers.get('X-Auth-Pending') === 'true') {
      // Esperar autenticación explícita en el primer frame `{ type: 'AUTH', token, institutionId }`
      return;
    }

    const isSuperAdmin = ctx.request.headers.get('X-Verified-SuperAdmin') === 'true';
    const tenantClaim = ctx.request.headers.get('X-Verified-TenantId');
    const instId = normalizeTenantSlug(this.state.institutionId || this.name || '');

    // Doble canal de autorización: requiere o SuperAdmin o institución coincidente
    if (!isSuperAdmin && (!tenantClaim || normalizeTenantSlug(tenantClaim) !== instId)) {
      connection.close(4403, 'Aislamiento institucional: acceso denegado');
      return;
    }

    this.authenticatedConnections.add(connection.id);
  }

  override async onClose(connection: Connection): Promise<void> {
    this.authenticatedConnections.delete(connection.id);
  }

  override async onMessage(
    connection: Connection,
    message: string | ArrayBuffer | ArrayBufferView,
  ): Promise<void> {
    const instId = normalizeTenantSlug(this.state.institutionId || this.name || '');
    if (typeof message === 'string') {
      let parsed: { type?: string; token?: string; institutionId?: string } | null = null;
      try {
        parsed = JSON.parse(message) as { type?: string; token?: string; institutionId?: string };
      } catch {
        parsed = null;
      }

      if (parsed?.type === 'AUTH') {
        const token = String(parsed.token || '').trim();
        const claims = await verifyFirebaseIdToken(token, this.env.FIREBASE_PROJECT_IDS);
        if (!claims) {
          connection.close(4403, 'Token inválido');
          return;
        }
        const claimInst = claims.institutionId ? normalizeTenantSlug(claims.institutionId) : '';
        if (!claims.isSuperAdmin && claimInst && claimInst !== instId) {
          connection.close(4403, 'Aislamiento institucional: acceso denegado');
          return;
        }
        this.authenticatedConnections.add(connection.id);
        connection.send(JSON.stringify({ type: 'AUTH_OK', institutionId: instId }));
        return;
      }
    }

    if (!this.authenticatedConnections.has(connection.id)) {
      connection.close(4401, 'Autenticación requerida');
      return;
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
  ): Promise<{ ok: boolean; sealScheduledInSeconds: number; sealed: boolean; error?: string }> {
    // 1. Verificación legal NOM-004: si la nota ya existe y está sellada, es estrictamente inmutable
    const existing = [
      ...this.sql<{ status: string; sealed_at: number; created_at: number }>`SELECT status, sealed_at, created_at FROM clinical_notes WHERE id = ${noteId} LIMIT 1`,
    ];
    if (existing[0]?.status === 'sealed') {
      return {
        ok: false,
        sealScheduledInSeconds: 0,
        sealed: true,
        error: 'Nota médica sellada bajo NOM-004. Las notas selladas son estrictamente inmutables.',
      };
    }

    const now = Date.now();
    if (existing[0]) {
      const elapsedMs = now - existing[0].created_at;
      if (elapsedMs >= 1800 * 1000) {
        // La ventana de 30 minutos expiró: sellar inmediatamente
        await this.sealClinicalNote({ noteId });
        return {
          ok: false,
          sealScheduledInSeconds: 0,
          sealed: true,
          error: 'La ventana de gracia de 30 minutos para edición bajo NOM-004 ha expirado. La nota ha sido sellada permanentemente.',
        };
      }
    }

    const createdAt = existing[0] ? existing[0].created_at : now;
    this.sql`
      INSERT INTO clinical_notes (id, patient_id, doc_type, payload, status, author, created_at)
      VALUES (${noteId}, ${patientId}, ${docType}, ${JSON.stringify(payload)}, 'open', ${author}, ${createdAt})
      ON CONFLICT(id) DO UPDATE SET
        payload = CASE WHEN clinical_notes.status = 'open' THEN excluded.payload ELSE clinical_notes.payload END
    `;

    this.writeAudit(existing[0] ? 'EDIT_OPEN_NOTE' : 'CREATE_NOTE', 'clinical_note', noteId, author, {
      patientId,
      docType,
    });

    // Calcular segundos restantes exactos desde createdAt inicial
    const remainingSec = Math.max(1, Math.floor((createdAt + 1800 * 1000 - Date.now()) / 1000));

    // Solo programar si no existe ya un schedule pendiente para este noteId (evita posponer el sello de 30m)
    const existingSchedules = this.getSchedules();
    const hasScheduledSeal = existingSchedules.some(
      (s) => s.callback === 'sealClinicalNote' && (s.payload as { noteId?: string })?.noteId === noteId,
    );

    if (!hasScheduledSeal) {
      await this.schedule(remainingSec, 'sealClinicalNote', { noteId });
    }

    return { ok: true, sealScheduledInSeconds: remainingSec, sealed: false };
  }

  async sealClinicalNote(data: { noteId: string }): Promise<void> {
    const sealedAt = Date.now();
    this.sql`
      UPDATE clinical_notes
      SET status = 'sealed', sealed_at = ${sealedAt}
      WHERE id = ${data.noteId} AND status = 'open'
    `;
    this.writeAudit('SEAL_CLINICAL_NOTE_30M_NOM004', 'clinical_note', data.noteId, 'server_scheduler');

    // Propagación instantánea a todas las terminales y sesiones conectadas para bloquear edición
    this.broadcast(
      JSON.stringify({
        type: 'CLINICAL_NOTE_SEALED',
        institutionId: this.state.institutionId || this.name,
        noteId: data.noteId,
        sealedAt,
      }),
    );
  }

  @callable()
  getClinicalNote(noteId: string): (ClinicalNoteRecord & { isSealed: boolean }) | null {
    const rows = [
      ...this.sql<{
        id: string;
        patient_id: string;
        doc_type: string;
        payload: string;
        status: 'open' | 'sealed';
        author: string;
        created_at: number;
        sealed_at?: number;
      }>`SELECT * FROM clinical_notes WHERE id = ${noteId} LIMIT 1`,
    ];
    const row = rows[0];
    if (!row) return null;
    let parsedPayload: unknown = row.payload;
    try {
      parsedPayload = JSON.parse(row.payload);
    } catch {}
    return {
      id: row.id,
      patientId: row.patient_id,
      docType: row.doc_type,
      payload: parsedPayload,
      status: row.status,
      author: row.author,
      createdAt: row.created_at,
      sealedAt: row.sealed_at,
      isSealed: row.status === 'sealed',
    };
  }

  @callable()
  indexAttachment(fileRecord: StorageFileRecord): { ok: boolean } {
    this.sql`
      INSERT INTO attachments_index (key, folder, filename, content_type, size_bytes, uploaded_by, created_at)
      VALUES (${fileRecord.key}, ${fileRecord.folder}, ${fileRecord.filename}, ${fileRecord.contentType}, ${fileRecord.sizeBytes}, ${fileRecord.uploadedBy}, ${fileRecord.createdAt})
      ON CONFLICT(key) DO UPDATE SET
        content_type = excluded.content_type,
        size_bytes = excluded.size_bytes,
        created_at = excluded.created_at
    `;
    this.writeAudit('UPLOAD_ATTACHMENT_R2', 'storage', fileRecord.key, fileRecord.uploadedBy, {
      folder: fileRecord.folder,
      size: fileRecord.sizeBytes,
    });
    return { ok: true };
  }

  @callable()
  removeAttachmentIndex(key: string, actor = 'superadmin'): { ok: boolean } {
    this.sql`DELETE FROM attachments_index WHERE key = ${key}`;
    this.writeAudit('DELETE_ATTACHMENT_R2', 'storage', key, actor);
    return { ok: true };
  }

  @callable()
  listStorageIndex(folder?: string): StorageFileRecord[] {
    if (folder) {
      return [
        ...this.sql<StorageFileRecord>`
          SELECT key, folder, filename, content_type as contentType, size_bytes as sizeBytes, uploaded_by as uploadedBy, created_at as createdAt
          FROM attachments_index WHERE folder = ${folder} ORDER BY created_at DESC
        `,
      ];
    }
    return [
      ...this.sql<StorageFileRecord>`
        SELECT key, folder, filename, content_type as contentType, size_bytes as sizeBytes, uploaded_by as uploadedBy, created_at as createdAt
        FROM attachments_index ORDER BY created_at DESC
      `,
    ];
  }

  @callable()
  async triggerManualR2Backup(actor = 'superadmin'): Promise<R2BackupResult> {
    const instId = normalizeTenantSlug(this.state.institutionId || this.name || 'unknown');
    const nowIso = new Date().toISOString();
    const timestamp = Date.now();
    const backupKey = `institutions/${instId}/backups/manual_${timestamp}.json`;

    const configs = [...this.sql`SELECT * FROM config_sections`];
    const patients = [...this.sql`SELECT * FROM patients_mirror`];
    const notes = [...this.sql`SELECT * FROM clinical_notes`];
    const attachments = [...this.sql`SELECT * FROM attachments_index`];
    const audit = [...this.sql`SELECT * FROM audit_log ORDER BY id DESC LIMIT 500`];

    const snapshot = JSON.stringify({
      institutionId: instId,
      type: 'manual_backup',
      exportedAt: nowIso,
      actor,
      summary: {
        configsCount: configs.length,
        patientsCount: patients.length,
        notesCount: notes.length,
        attachmentsCount: attachments.length,
      },
      data: {
        configs,
        patients,
        notes,
        attachments,
        audit,
      },
    });

    if (this.env.CLINIC_STORAGE) {
      await this.env.CLINIC_STORAGE.put(backupKey, snapshot, {
        httpMetadata: { contentType: 'application/json' },
        customMetadata: {
          institutionId: instId,
          actor,
          exportedAt: nowIso,
        },
      });
    }

    this.writeAudit('MANUAL_R2_BACKUP', 'institution', instId, actor, { backupKey });

    return {
      ok: true,
      key: backupKey,
      exportedAt: nowIso,
      institutionId: instId,
      recordsCount: {
        configs: configs.length,
        patients: patients.length,
        notes: notes.length,
        attachments: attachments.length,
      },
    };
  }

  async runDailyR2Backup(): Promise<void> {
    if (!this.env.CLINIC_STORAGE) return;
    const instId = normalizeTenantSlug(this.state.institutionId || this.name || 'unknown');
    const dateKey = new Date().toISOString().slice(0, 10);
    const configs = [...this.sql`SELECT * FROM config_sections`];
    const patients = [...this.sql`SELECT * FROM patients_mirror`];
    const notes = [...this.sql`SELECT * FROM clinical_notes`];
    const attachments = [...this.sql`SELECT * FROM attachments_index`];

    const snapshot = JSON.stringify({
      institutionId: instId,
      type: 'daily_scheduled_backup',
      exportedAt: new Date().toISOString(),
      configs,
      patientsCount: patients.length,
      notesCount: notes.length,
      attachmentsCount: attachments.length,
      patients,
      notes,
      attachments,
    });

    await this.env.CLINIC_STORAGE.put(`institutions/${instId}/backups/${dateKey}.json`, snapshot, {
      httpMetadata: { contentType: 'application/json' },
    });
    this.writeAudit('DAILY_R2_BACKUP', 'institution', instId, 'server_scheduler', { dateKey });
  }

  override async onRequest(request: Request): Promise<Response> {
    const url = new URL(request.url);
    const actor = request.headers.get('X-Verified-Uid') || 'anonymous';
    const isSuperAdmin = request.headers.get('X-Verified-SuperAdmin') === 'true';
    const tenantClaim = request.headers.get('X-Verified-TenantId');
    const instId = normalizeTenantSlug(this.state.institutionId || this.name || '');

    // Doble canal de autorización para operaciones de escritura, RPC o consulta PHI
    const isAuthorized = isSuperAdmin || (Boolean(tenantClaim) && normalizeTenantSlug(tenantClaim) === instId);

    if (request.method === 'POST' && url.pathname.endsWith('/remote-config')) {
      if (!isAuthorized) {
        return Response.json(
          { ok: false, error: 'Aislamiento institucional estricto: acceso denegado a configuración remota' },
          { status: 403 },
        );
      }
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
      if (!isAuthorized) {
        return Response.json(
          { ok: false, error: 'Aislamiento institucional estricto: acceso denegado para invocar métodos remotos' },
          { status: 403 },
        );
      }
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
        return Response.json({ ok: res.ok, result: res });
      }

      if (body.method === 'getClinicalNote') {
        const res = this.getClinicalNote(String(args[0] || ''));
        return Response.json({ ok: true, note: res });
      }

      if (body.method === 'upsertPatientSync') {
        const res = this.upsertPatientSync(
          String(args[0] || ''),
          (args[1] as Record<string, unknown>) || {},
          actor,
        );
        return Response.json({ ok: true, result: res });
      }

      if (body.method === 'triggerManualR2Backup') {
        const res = await this.triggerManualR2Backup(actor);
        return Response.json({ ok: true, result: res });
      }

      if (body.method === 'indexAttachment') {
        const res = this.indexAttachment(args[0] as StorageFileRecord);
        return Response.json({ ok: true, result: res });
      }

      if (body.method === 'removeAttachmentIndex') {
        const res = this.removeAttachmentIndex(String(args[0] || ''), actor);
        return Response.json({ ok: true, result: res });
      }

      if (body.method === 'listStorageIndex') {
        const res = this.listStorageIndex(args[0] ? String(args[0]) : undefined);
        return Response.json({ ok: true, result: res });
      }

      return Response.json({ ok: false, error: `Método RPC no soportado: ${body.method}` }, { status: 400 });
    }

    if (request.method === 'GET' && url.pathname.includes('/notes/')) {
      if (!isAuthorized) {
        return Response.json(
          { ok: false, error: 'Aislamiento institucional estricto: acceso denegado a notas clínicas' },
          { status: 403 },
        );
      }
      const noteId = url.pathname.split('/notes/')[1]?.split('/')[0];
      if (noteId) {
        const note = this.getClinicalNote(noteId);
        if (!note) return Response.json({ ok: false, error: 'Nota no encontrada' }, { status: 404 });
        return Response.json({ ok: true, note });
      }
    }

    if (request.method === 'GET') {
      return Response.json({ ok: true, state: this.state });
    }

    return new Response('Method Not Allowed', { status: 405 });
  }
}
