import { FOCUS_RING } from './focus';
import { useMemo, useRef, useState, type MouseEvent as ReactMouseEvent } from 'react';
import { Check, Plus, RefreshCw, Trash2 } from 'lucide-react';
import type { Theme } from '../../../types';
import { useAuth } from '../../../hooks/useAuth';
import { useFormatVersions, useInsurerFormatsDocs, useInsurers } from '../../../hooks/useInsurers';
import { useInsurerFormats } from '../../../hooks/useInsurerFormats';
import { normalizeInsurerKey, slugInsurerKey } from '../../../insurance/autofillCapabilities';
import * as E from '../../../engine/insurance';
import * as Repo from '../../../insurance/insurersRepository';
import { fillFieldsForPatient } from '../../../insurance/fillInsurerPdf';
import { SAMPLE_PATIENT, SAMPLE_PROFILE } from '../../../insurance/samplePatient';
import { TemplateFieldsTable } from './TemplateFieldsTable';
import { UploadTemplateDialog } from './UploadTemplateDialog';
import { ConfirmDialog, type ConfirmRequest } from './ConfirmDialog';
import type { SuggestionSet } from '../../../engine/insurance/ai';

interface Props {
  theme: Theme;
  onNotify: (text: string, type?: 'success' | 'error') => void;
}

const STATUS_BADGE: Record<string, string> = {
  listo: 'bg-emerald-100 text-emerald-800',
  en_integracion: 'bg-sky-100 text-sky-800',
  pendiente_de_integrar: 'bg-amber-100 text-amber-900',
  por_agregar: 'bg-slate-200 text-slate-700',
};
const VERSION_BADGE: Record<string, string> = {
  draft: 'bg-slate-200 text-slate-700', proposed: 'bg-sky-100 text-sky-800', published: 'bg-emerald-100 text-emerald-800',
  archived: 'bg-slate-300 text-slate-800', rejected: 'bg-rose-100 text-rose-800',
};
const VERSION_LABEL: Record<string, string> = {
  draft: 'Borrador', proposed: 'Propuesta', published: 'Publicada', archived: 'Archivada', rejected: 'Rechazada',
};

const NO_FIELDS: E.FormatField[] = [];

function download(name: string, text: string) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

/**
 * Motor de mapeo de aseguradoras (Hito A): catálogo único, Quálitas y Chubb primero, versiones
 * con flujo borrador → propuesta → publicada, rollback, paquete exportable/importable.
 */
export function InsurerEnginePanel({ theme, onNotify }: Props) {
  const { profile } = useAuth();
  const role = profile?.role;
  const isSuperAdmin = Boolean(profile?.isSuperAdmin);
  const actor = profile?.uid || 'desconocido';
  const { insurers, collectionsCount, migrationStatus, source, loading, error } = useInsurers(true);
  const { insurers: legacyInsurers, addInsurer: addLegacyInsurer, removeInsurer: removeLegacyInsurer } = useInsurerFormats(true);
  const [onlyReady, setOnlyReady] = useState(false);
  const [insurerId, setInsurerId] = useState('qualitas');
  const formats = useInsurerFormatsDocs(collectionsCount ? insurerId : null);
  const [formatId, setFormatId] = useState<string | null>(null);
  const effFormatId = formats.some((f) => f.id === formatId) ? formatId : (formats[0]?.id ?? null);
  const versions = useFormatVersions(collectionsCount ? insurerId : null, effFormatId);
  const [versionN, setVersionN] = useState<number | null>(null);
  const [fields, setFields] = useState<E.FormatField[]>([]);
  const [dirty, setDirty] = useState(false);
  const [suggestions, setSuggestions] = useState<SuggestionSet | null>(null);
  const [busy, setBusy] = useState(false);
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [newDraft, setNewDraft] = useState<{ bytes: Uint8Array; name: string } | null>(null);
  const [writeDenied, setWriteDenied] = useState(false);
  const [confirmReq, setConfirmReq] = useState<ConfirmRequest | null>(null);
  const [showAddInsurer, setShowAddInsurer] = useState(false);
  const [newInsurerName, setNewInsurerName] = useState('');
  const [newInsurerTipo, setNewInsurerTipo] = useState<E.InsurerDoc['tipo']>('aseguradora');
  const fileRef = useRef<HTMLInputElement>(null);
  const importRef = useRef<HTMLInputElement>(null);
  const openerRef = useRef<HTMLElement | null>(null);
  const settleRef = useRef<((v: string | null) => void) | null>(null);

  const allInsurers = useMemo<E.InsurerDoc[]>(() => {
    const merged = [...insurers];
    const seenIds = new Set(merged.map((i) => i.id));
    const seenNorms = new Set(merged.map((i) => normalizeInsurerKey(i.nombre)));
    legacyInsurers.forEach((leg, idx) => {
      const id = leg.id || slugInsurerKey(leg.nombre);
      const norm = normalizeInsurerKey(leg.nombre);
      if (!id || seenIds.has(id) || seenIds.has(slugInsurerKey(leg.nombre)) || seenNorms.has(norm)) return;
      const hasPdf = (leg.formatos || []).some((f) => Boolean(f.pdfUrl || f.pdfStoragePath));
      merged.push({
        id,
        nombre: leg.nombre,
        aliases: [],
        tipo: id.includes('convenio') ? 'convenio' : 'aseguradora',
        activa: true,
        priority: 'normal',
        sortOrder: 100 + idx,
        integrationStatus: hasPdf ? 'en_integracion' : 'por_agregar',
        products: ['mediswift', 'acheswift'],
        camposExtra: [],
        rev: 0,
        createdAt: 0,
        updatedAt: 0,
      });
    });
    return merged;
  }, [insurers, legacyInsurers]);

  const visible = useMemo(() => allInsurers.filter((i) => !onlyReady || i.integrationStatus === 'listo'), [allInsurers, onlyReady]);
  const insurer = allInsurers.find((i) => i.id === insurerId) ?? allInsurers[0];
  const isUnregisteredInEngine = insurer ? !insurers.some((i) => i.id === insurer.id) : false;
  const builtin = E.getBuiltinTemplate(insurer?.id ?? '');
  const format = formats.find((f) => f.id === effFormatId) ?? null;
  const lastV = versions.length ? versions[versions.length - 1].version : null;
  const curV = format?.currentVersion ?? lastV;
  const effVersionN = versions.some((v) => v.version === versionN) ? versionN : (versions.some((v) => v.version === curV) ? curV : lastV);
  const version = versions.find((v) => v.version === effVersionN) ?? null;
  const factoryMode = !collectionsCount; // colecciones aún no migradas
  // Reglas nuevas sin publicar (lectura o escritura rechazadas por permisos) o sin migrar → solo lectura, sin botones que fallen.
  const gate = E.engineWriteGate({ readDenied: E.isPermissionDenied(error ? { message: error } : null), writeDenied, collectionsMissing: factoryMode });
  const canWrite = gate.canWrite;

  // Ajuste de estado durante el render (no en un efecto): al cambiar la fuente de casillas (mapa de fábrica o versión), se recargan.
  const srcFields = (factoryMode || !version) ? (builtin?.fields ?? NO_FIELDS) : (version?.fields ?? null);
  const [prevSrc, setPrevSrc] = useState<E.FormatField[] | null | undefined>(undefined);
  if (srcFields !== prevSrc) {
    setPrevSrc(srcFields);
    if (srcFields) { setFields(srcFields); setDirty(false); if (!factoryMode) setSuggestions(null); }
  }

  const canEditTemplates = canWrite && E.can(role, 'editDraft', isSuperAdmin);
  const canEditExistingOrBuiltin = Boolean(version || newDraft || (builtin && formats.length === 0));
  const readOnlyVersion = !canEditTemplates || !canEditExistingOrBuiltin;
  const run = async (label: string, fn: () => Promise<void>) => {
    setBusy(true);
    try { await fn(); onNotify(label); }
    catch (e) {
      if (E.isPermissionDenied(e)) {
        setWriteDenied(true);
        onNotify('Las reglas de Firestore/Storage aún no permiten esta acción: el panel queda en solo lectura hasta publicarlas.', 'error');
      } else onNotify(e instanceof Error ? e.message : 'No se pudo completar la acción', 'error');
    }
    finally { setBusy(false); }
  };

  /** Reemplaza los diálogos nativos del navegador por uno accesible. Resuelve con el texto (o '') al confirmar, null al cancelar. */
  const ask = (r: Omit<ConfirmRequest, 'onConfirm'>) => new Promise<string | null>((resolve) => {
    settleRef.current = resolve;
    setConfirmReq({ ...r, onConfirm: (v) => settle(v) });
  });
  const settle = (v: string | null) => { settleRef.current?.(v); settleRef.current = null; setConfirmReq(null); };

  const openFilePicker = (e: ReactMouseEvent<HTMLButtonElement>) => { openerRef.current = e.currentTarget; fileRef.current?.click(); };
  const closeUpload = () => {
    setPendingFile(null);
    window.setTimeout(() => { const o = openerRef.current; if (o && o.isConnected) o.focus({ preventScroll: true }); }, 0);
  };

  const loadPdf = async (): Promise<Uint8Array> => {
    if (newDraft) return newDraft.bytes;
    if (version?.storagePath) return Repo.downloadStoragePdf(version.storagePath);
    if (builtin) return new Uint8Array(await (await fetch(builtin.templatePublicPath)).arrayBuffer());
    throw new Error('Este formato no tiene PDF base.');
  };

  const preview = () => run('Vista previa generada (paciente ficticio)', async () => {
    const { bytes } = await fillFieldsForPatient(await loadPdf(), fields, SAMPLE_PATIENT, SAMPLE_PROFILE);
    window.open(URL.createObjectURL(new Blob([bytes as BlobPart], { type: 'application/pdf' })), '_blank', 'noopener');
  });

  const exportPkg = () => run('Paquete exportado', async () => {
    const v: E.FormatVersion = version ?? E.newDraftVersion({ version: 1, fields, by: actor, now: Date.now() });
    const pdfBytes = await loadPdf().catch(() => undefined);
    const pkg = await E.exportTemplatePackage({
      insurerId: insurer.id, insurerName: insurer.nombre, formatId: format?.id ?? builtin?.formatId ?? 'formato',
      formatName: format?.nombre ?? builtin?.nombre ?? 'Formato', version: { ...v, fields }, pdfBytes, from: 'mediswift', by: actor, now: Date.now(),
    });
    download(`${insurer.id}.${pkg.manifest.formatId}.v${v.version}.paquete.json`, JSON.stringify(pkg, null, 2));
  });

  const importPkg = (file: File | undefined) => file && run('Paquete importado como propuesta', async () => {
    const res = await E.importTemplatePackage(JSON.parse(await file.text()), actor, Date.now());
    if (!res.ok) throw new Error(res.errors.join(' '));
    if (res.warnings.length) {
      const yes = await ask({ title: 'Avisos del paquete', message: `- ${res.warnings.join('\n- ')}\n\n¿Importar de todos modos?`, confirmLabel: 'Importar' });
      if (yes === null) return;
    }
    if (factoryMode) throw new Error('Aún no hay colecciones: ejecuta primero la migración (scripts/migrate-insurers.mjs).');
    if (isUnregisteredInEngine) {
      try {
        await Repo.createInsurer({ id: insurer.id, nombre: insurer.nombre, tipo: insurer.tipo, actor, role: role ?? '', isSuperAdmin });
      } catch {
        /* ya existe en colección */
      }
    }
    const out = await Repo.importPackageAsProposed({ insurerId: insurer.id, importResult: res, actor, role: role ?? '', isSuperAdmin });
    setFormatId(out.formatId); setVersionN(out.version);
  });

  const saveDraft = () => run(
    version && ['published', 'archived'].includes(version.status)
      ? 'Nueva versión borrador guardada'
      : 'Borrador guardado',
    async () => {
      if (!insurer) throw new Error('Selecciona una aseguradora.');
      if (!format && builtin) {
        if (isUnregisteredInEngine) {
          try {
            await Repo.createInsurer({ id: insurer.id, nombre: insurer.nombre, tipo: insurer.tipo, actor, role: role ?? '', isSuperAdmin, activa: true });
          } catch {
            /* ya existe en colección */
          }
        }
        const created = await Repo.createFormat({
          insurerId: insurer.id,
          formatId: builtin.formatId,
          nombre: builtin.nombre,
          fields,
          actor,
          role: role ?? '',
          isSuperAdmin,
        });
        setFormatId(created.format.id);
        setVersionN(created.version.version);
        setDirty(false);
        return;
      }
      if (!format || !version) throw new Error('Selecciona o sube un formato primero.');
      const n = await Repo.saveDraftFields({ insurerId: insurer.id, formatId: format.id, baseVersion: version.version, fields, actor, role: role ?? '', isSuperAdmin });
      setVersionN(n); setDirty(false);
    },
  );
  const common = () => ({ insurerId: insurer.id, formatId: format!.id, version: version!.version, actor, role: role ?? '', expectedFormatRev: format!.rev, isSuperAdmin });

  const createNewInsurer = () => {
    const cleanName = newInsurerName.trim();
    if (!cleanName) {
      onNotify('Escribe el nombre de la aseguradora o convenio.', 'error');
      return;
    }
    void run(`Aseguradora "${cleanName}" agregada`, async () => {
      const created = await Repo.createInsurer({
        nombre: cleanName,
        tipo: newInsurerTipo,
        actor,
        role: role ?? '',
        isSuperAdmin,
        activa: true,
      });
      try {
        await addLegacyInsurer(cleanName);
      } catch {
        /* ya existía en catálogo legado */
      }
      setInsurerId(created.id);
      setFormatId(null);
      setVersionN(null);
      setNewDraft(null);
      setNewInsurerName('');
      setNewInsurerTipo('aseguradora');
      setShowAddInsurer(false);
    });
  };

  const deleteCurrentFormat = async () => {
    if (!insurer || !format) return;
    const yes = await ask({
      title: 'Eliminar plantilla',
      message: `¿Eliminar permanentemente la plantilla "${format.nombre}" de "${insurer.nombre}" junto con todas sus versiones y archivos PDF?\n\nEsta acción no se puede deshacer.`,
      confirmLabel: 'Eliminar plantilla',
    });
    if (yes === null) return;
    await run(`Plantilla "${format.nombre}" eliminada`, async () => {
      await Repo.deleteFormat({
        insurerId: insurer.id,
        formatId: format.id,
        actor,
        role: role ?? '',
        isSuperAdmin,
      });
      setFormatId(null);
      setVersionN(null);
      setDirty(false);
    });
  };

  const deleteCurrentInsurer = async () => {
    if (!insurer) return;
    const yes = await ask({
      title: 'Eliminar aseguradora',
      message: `¿Eliminar permanentemente "${insurer.nombre}" y todas sus plantillas de esta institución?\n\nEsta acción no se puede deshacer.`,
      confirmLabel: 'Eliminar aseguradora',
    });
    if (yes === null) return;
    const removedId = insurer.id;
    const removedName = insurer.nombre;
    const fallbackId = allInsurers.find((i) => i.id !== removedId)?.id ?? '';
    await run(`Aseguradora "${removedName}" eliminada`, async () => {
      if (!isUnregisteredInEngine) {
        await Repo.deleteInsurer({
          insurerId: removedId,
          actor,
          role: role ?? '',
          isSuperAdmin,
        });
      }
      try {
        await removeLegacyInsurer(removedId);
      } catch {
        /* no existía en catálogo legado */
      }
      setInsurerId(fallbackId);
      setFormatId(null);
      setVersionN(null);
      setNewDraft(null);
      setDirty(false);
    });
  };

  const resetToFactory = () => run('Plantilla restablecida a coordenadas maestras de fábrica', async () => {
    if (!builtin) throw new Error('No hay plantilla de fábrica disponible para esta aseguradora.');
    const yes = await ask({
      title: 'Restablecer plantilla de fábrica',
      message: `¿Deseas restablecer el formato de "${insurer.nombre}" a sus coordenadas maestras oficiales de fábrica (Quálitas/Chubb)?`,
      confirmLabel: 'Restablecer',
    });
    if (yes === null) return;
    setFields(builtin.fields);
    setDirty(true);
    if (format) {
      const n = await Repo.resetFactoryBuiltinFormat({
        insurerId: insurer.id,
        formatId: format.id,
        actor,
        role: role ?? '',
        isSuperAdmin,
      });
      setVersionN(n);
      setDirty(false);
    }
  });

  const toggleInsurerActive = () => run(insurer.activa ? 'Aseguradora desactivada en la clínica' : 'Aseguradora activada', async () => {
    await Repo.updateInsurer(insurer.id, { activa: !insurer.activa }, insurer.rev, actor, role ?? '', undefined, isSuperAdmin);
  });

  const reject = async () => {
    const c = await ask({ title: 'Rechazar propuesta', message: 'Indica el motivo para que quien la propuso pueda corregirla.', inputLabel: 'Motivo del rechazo', confirmLabel: 'Rechazar' });
    if (c) await run('Propuesta rechazada', () => Repo.rejectFormatVersion({ ...common(), comment: c }));
  };
  const archive = async () => {
    const yes = await ask({ title: 'Archivar versión', message: '¿Archivar esta versión? Dejará de usarse.', confirmLabel: 'Archivar' });
    if (yes !== null) await run('Versión archivada', () => Repo.archiveFormatVersion(common()));
  };
  const rollback = async () => {
    if (!format || !version) return;
    const yes = await ask({ title: 'Volver a una versión anterior', message: `¿Volver a la v${version.version}? (queda en el historial)`, confirmLabel: 'Volver a esta versión' });
    if (yes !== null) {
      await run('Rollback aplicado', () => Repo.rollbackFormatVersion({ insurerId: insurer.id, formatId: format.id, toVersion: version.version, mode: version.status === 'published' ? 'pointer' : 'copy', actor, role: role ?? '', expectedFormatRev: format.rev, isSuperAdmin }));
    }
  };

  if (loading) return <p role="status" className={theme.muted}>Cargando motor de aseguradoras…</p>;

  const blockTitle = canWrite ? undefined : gate.notice;
  const showRawError = error && !E.isPermissionDenied({ message: error });

  return (
    <div className="space-y-4">
      <header className={`rounded-xl border px-4 py-3 ${theme.panel}`}>
        <h3 className={`font-bold text-sm uppercase ${theme.text}`}>Motor de mapeo de aseguradoras</h3>
        <p className={`text-xs mt-1 ${theme.muted}`}>
          Origen: <b>{source === 'legacy' ? 'catálogo legado' : source === 'dual' ? 'colecciones + legado (dual)' : 'colecciones activas'}</b>
          {' · '}Tu rol: <b>{isSuperAdmin ? 'SuperAdmin' : (role ?? 'sin sesión')}</b>
          {isSuperAdmin
            ? ' (privilegios totales: crear, editar, publicar, archivar y eliminar)'
            : E.can(role, 'publish', isSuperAdmin)
              ? ' (puedes publicar, archivar, eliminar y revertir)'
              : E.can(role, 'editDraft', isSuperAdmin)
                ? ' (editas borradores y propones; la coordinadora publica)'
                : ' (solo lectura)'}
          {migrationStatus && migrationStatus !== 'legacy' ? ` · estado: ${migrationStatus}` : ''}
        </p>
        {showRawError ? <p role="alert" className="text-xs text-rose-600 dark:text-rose-300 mt-1">{error}</p> : null}
        {!canWrite ? (
          <div role="status" className="flex flex-wrap items-center gap-2 text-xs font-semibold text-amber-800 dark:text-amber-300 mt-1">
            <span><span className="font-bold">Aviso: </span>{gate.notice}</span>
            {writeDenied ? (
              <button
                type="button"
                onClick={() => setWriteDenied(false)}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-amber-500/40 bg-amber-500/10 hover:bg-amber-500/20 text-amber-900 dark:text-amber-200 cursor-pointer"
              >
                <RefreshCw className="w-3 h-3" aria-hidden="true" />
                Reintentar
              </button>
            ) : null}
          </div>
        ) : null}
      </header>

      <div className="flex items-center justify-between flex-wrap gap-2">
        <div className="flex items-center gap-3 flex-wrap">
          <label className="text-xs flex items-center gap-2 min-h-[44px] cursor-pointer"><input type="checkbox" className={`w-5 h-5 ${FOCUS_RING} focus-visible:shadow-none`} checked={onlyReady} onChange={(e) => setOnlyReady(e.target.checked)} /> Solo listas</label>
          {E.can(role, 'createInsurer', isSuperAdmin) ? (
            <button
              type="button"
              className="his-btn-primary text-xs inline-flex items-center gap-1.5"
              disabled={busy || !canWrite}
              title={blockTitle || 'Agregar nueva aseguradora o convenio'}
              onClick={() => setShowAddInsurer((v) => !v)}
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              Agregar aseguradora
            </button>
          ) : null}
        </div>
        <span className={`text-xs ${theme.muted}`}>Orden: {visible.map((i) => i.nombre).join(', ') || 'sin aseguradoras visibles'}</span>
      </div>

      {showAddInsurer ? (
        <div className={`rounded-xl border p-4 space-y-3 ${theme.panel}`}>
          <div className="flex flex-wrap items-end gap-3">
            <label className="flex-1 min-w-[200px] block text-xs font-bold">
              Nombre de la aseguradora o convenio
              <input
                type="text"
                value={newInsurerName}
                onChange={(e) => setNewInsurerName(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter') createNewInsurer(); }}
                placeholder="Ej. GNP Seguros, AXA, Convenio Empresarial..."
                className={`mt-1 w-full px-3 py-2 min-h-[40px] rounded-lg border text-sm font-normal ${theme.input} ${FOCUS_RING}`}
                autoFocus
              />
            </label>
            <label className="w-44 block text-xs font-bold">
              Tipo
              <select
                value={newInsurerTipo}
                onChange={(e) => setNewInsurerTipo(e.target.value as E.InsurerDoc['tipo'])}
                className={`mt-1 w-full px-3 py-2 min-h-[40px] rounded-lg border text-sm font-normal ${theme.input} ${FOCUS_RING}`}
              >
                <option value="aseguradora">Aseguradora</option>
                <option value="convenio">Convenio</option>
                <option value="privado">Privado</option>
              </select>
            </label>
            <div className="flex items-center gap-2">
              <button type="button" className="his-btn-primary text-xs" disabled={busy || !newInsurerName.trim()} onClick={createNewInsurer}>
                Guardar aseguradora
              </button>
              <button type="button" className="his-btn-secondary text-xs" onClick={() => { setShowAddInsurer(false); setNewInsurerName(''); }}>
                Cancelar
              </button>
            </div>
          </div>
        </div>
      ) : null}

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {visible.map((i) => {
          const sel = insurer?.id === i.id;
          return (
            <button key={i.id} type="button" aria-pressed={sel}
              onClick={() => { setInsurerId(i.id); setFormatId(null); setVersionN(null); setNewDraft(null); }}
              className={`p-3 rounded-lg border-2 text-left text-sm min-h-[44px] ${FOCUS_RING} ${sel ? 'border-mdc-blue bg-blue-50 dark:bg-slate-700' : `border-transparent ${theme.panel}`}`}>
              <div className="font-bold flex items-center gap-1.5">{sel ? <Check className="w-3.5 h-3.5 text-mdc-blue shrink-0" aria-hidden="true" /> : null}<span>{i.sortOrder}. {i.nombre}</span>{sel ? <span className="sr-only"> (seleccionada)</span> : null}</div>
              <span className={`inline-block mt-1 text-xs px-1.5 py-0.5 rounded font-bold ${STATUS_BADGE[i.integrationStatus]}`}>{E.INTEGRATION_STATUS_LABEL[i.integrationStatus]}</span>
            </button>
          );
        })}
      </div>

      {insurer ? (
        <div className={`rounded-xl border p-4 space-y-3 ${theme.panel}`}>
          {insurer.integrationStatus !== 'listo' && formats.length === 0 && !newDraft ? (
            <div className="rounded-lg border border-sky-500/30 bg-sky-500/5 p-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-xs font-bold">{insurer.nombre}: {E.INTEGRATION_STATUS_LABEL[insurer.integrationStatus]}</p>
                <p className={`text-xs ${theme.muted}`}>Sube el PDF oficial de esta compañía o convenio para mapear sus recuadros y habilitar su autollenado.</p>
              </div>
              {E.can(role, 'createFormat', isSuperAdmin) ? (
                <button type="button" className="his-btn-primary text-xs" disabled={!canWrite} title={blockTitle} onClick={openFilePicker}>Subir formato / iniciar integración</button>
              ) : null}
            </div>
          ) : null}
          <div className="flex flex-wrap items-center gap-2">
            <b className="text-sm">{insurer.nombre}</b>
            {formats.length ? (
              <select className={`px-2 py-1 min-h-[44px] rounded border text-xs ${theme.input} ${FOCUS_RING}`} value={effFormatId ?? ''} onChange={(e) => { setFormatId(e.target.value); setVersionN(null); }} aria-label="Formato">
                {formats.map((f) => <option key={f.id} value={f.id}>{f.nombre}{f.archived ? ' (archivado)' : ''}</option>)}
              </select>
            ) : <span className="text-xs">{builtin?.nombre ?? 'Sin formatos'}</span>}
            {versions.length ? (
              <select className={`px-2 py-1 min-h-[44px] rounded border text-xs ${theme.input} ${FOCUS_RING}`} value={effVersionN ?? ''} onChange={(e) => setVersionN(Number(e.target.value))} aria-label="Versión">
                {versions.map((v) => <option key={v.version} value={v.version}>v{v.version} — {VERSION_LABEL[v.status]}{format?.currentVersion === v.version ? ' (vigente)' : ''}</option>)}
              </select>
            ) : null}
            {version ? <span className={`text-xs px-1.5 py-0.5 rounded font-bold ${VERSION_BADGE[version.status]}`}>{VERSION_LABEL[version.status]}</span> : null}
            {version?.rejectionNote ? <span className="text-xs text-rose-600 dark:text-rose-300">Rechazo: {version.rejectionNote}</span> : null}
            {canEditTemplates && version && ['published', 'archived'].includes(version.status) ? (
              <span className={`text-xs ${theme.muted}`}>· Editable: modifica cualquier casilla y guarda como nueva versión</span>
            ) : null}
          </div>

          <TemplateFieldsTable theme={theme} fields={fields} readOnly={readOnlyVersion && !newDraft}
            onChange={(f) => { setFields(f); setDirty(true); }} suggestions={suggestions} />

          <div className="flex flex-wrap gap-2">
            <button type="button" className="his-btn-secondary" disabled={busy} onClick={() => void preview()}>
              Vista previa con paciente de prueba <span className="font-normal text-xs">(se abre en otra pestaña)</span>
            </button>
            {suggestions && !readOnlyVersion ? (
              <button type="button" className="his-btn-secondary" onClick={() => { setFields(E.applySuggestions(fields, suggestions, { aboveThreshold: E.AUTO_SELECT_THRESHOLD })); setDirty(true); }}>Aceptar ≥ 85 %</button>
            ) : null}
            {builtin ? (
              <button
                type="button"
                className="his-btn-secondary"
                disabled={busy || !canWrite}
                title="Restablece las coordenadas maestras de fábrica oficiales (Quálitas / Chubb)"
                onClick={() => void resetToFactory()}
              >
                Restablecer plantilla de fábrica
              </button>
            ) : null}
            {E.can(role, 'toggleActive', isSuperAdmin) && !isUnregisteredInEngine ? (
              <button
                type="button"
                className="his-btn-secondary"
                disabled={busy || !canWrite}
                title={insurer.activa ? 'Desactivar esta aseguradora en la clínica (sin borrar plantilla)' : 'Activar aseguradora'}
                onClick={() => void toggleInsurerActive()}
              >
                {insurer.activa ? 'Desactivar aseguradora' : 'Activar aseguradora'}
              </button>
            ) : null}
            {E.can(role, 'editDraft', isSuperAdmin) && !factoryMode && (version || (builtin && formats.length === 0)) ? (
              <button type="button" className="his-btn-primary" disabled={busy || !dirty || !canWrite} title={blockTitle} onClick={() => void saveDraft()}>
                {!format && builtin
                  ? 'Guardar plantilla editable (v1)'
                  : version && ['published', 'archived'].includes(version.status)
                    ? 'Guardar como nueva versión'
                    : 'Guardar borrador'}
              </button>
            ) : null}
            {E.can(role, 'propose', isSuperAdmin) && !factoryMode && version?.status === 'draft' && !dirty ? (
              <button type="button" className="his-btn-secondary" disabled={busy || !canWrite} title={blockTitle} onClick={() => void run('Propuesta enviada a la coordinadora', () => Repo.proposeFormatVersion(common()))}>Proponer para publicación</button>
            ) : null}
            {E.can(role, 'publish', isSuperAdmin) && !factoryMode && version && ['draft', 'proposed'].includes(version.status) && !dirty ? (
              <button type="button" className="his-btn-primary" disabled={busy || !canWrite} title={blockTitle} onClick={() => void run('Versión publicada', () => Repo.publishFormatVersion(common()))}>Publicar</button>
            ) : null}
            {E.can(role, 'reject', isSuperAdmin) && !factoryMode && version?.status === 'proposed' ? (
              <button type="button" className="his-btn-secondary" disabled={busy || !canWrite} title={blockTitle} onClick={() => void reject()}>Rechazar</button>
            ) : null}
            {E.can(role, 'archive', isSuperAdmin) && !factoryMode && version && version.status === 'published' ? (
              <button type="button" className="his-btn-secondary" disabled={busy || !canWrite} title={blockTitle} onClick={() => void archive()}>Archivar</button>
            ) : null}
            {E.can(role, 'rollback', isSuperAdmin) && !factoryMode && format && version && ['published', 'archived'].includes(version.status) && format.currentVersion !== version.version ? (
              <button type="button" className="his-btn-secondary" disabled={busy || !canWrite} title={blockTitle} onClick={() => void rollback()}>Volver a esta versión</button>
            ) : null}
            {E.can(role, 'exportPackage', isSuperAdmin) ? <button type="button" className="his-btn-secondary" disabled={busy} onClick={() => void exportPkg()}>Exportar paquete</button> : null}
            {E.can(role, 'importPackage', isSuperAdmin) ? <button type="button" className="his-btn-secondary" disabled={busy || !canWrite} title={blockTitle} onClick={(e) => { openerRef.current = e.currentTarget; importRef.current?.click(); }}>Importar paquete</button> : null}
            {E.can(role, 'createFormat', isSuperAdmin) ? <button type="button" className="his-btn-secondary" disabled={busy || !canWrite} title={blockTitle} onClick={openFilePicker}>Subir formato nuevo</button> : null}
            {E.can(role, 'deleteFormat', isSuperAdmin) && !factoryMode && format ? (
              <button
                type="button"
                className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[40px] rounded-lg border border-rose-300 dark:border-rose-700 bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 hover:bg-rose-100 dark:hover:bg-rose-900/60 text-xs font-bold cursor-pointer disabled:opacity-50"
                disabled={busy || !canWrite}
                title={blockTitle || 'Eliminar esta plantilla y todas sus versiones'}
                onClick={() => void deleteCurrentFormat()}
              >
                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                Eliminar plantilla
              </button>
            ) : null}
            {E.can(role, 'deleteInsurer', isSuperAdmin) && !factoryMode ? (
              <button
                type="button"
                className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[40px] rounded-lg border border-rose-400 dark:border-rose-600 bg-rose-600 text-white hover:bg-rose-700 text-xs font-bold cursor-pointer disabled:opacity-50"
                disabled={busy || !canWrite}
                title={blockTitle || 'Eliminar esta aseguradora de la institución'}
                onClick={() => void deleteCurrentInsurer()}
              >
                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                Eliminar aseguradora
              </button>
            ) : null}
          </div>
          {version?.migratedFrom ? <p className={`text-xs ${theme.muted}`}>Migrado de {version.migratedFrom.doc} (hash {version.migratedFrom.legacyHash}).</p> : null}
          {newDraft ? (
            <div className="flex items-center gap-2">
              <span className="text-xs">Formato nuevo «{newDraft.name}» sin guardar.</span>
              <button type="button" className="his-btn-primary" disabled={busy || !canWrite} title={blockTitle} onClick={() => void run('Formato creado como borrador', async () => {
                E.assertCan(role, 'createFormat', isSuperAdmin);
                if (isUnregisteredInEngine) {
                  try {
                    await Repo.createInsurer({ id: insurer.id, nombre: insurer.nombre, tipo: insurer.tipo, actor, role: role ?? '', isSuperAdmin, activa: true });
                  } catch {
                    /* ya existe en colección */
                  }
                }
                const fid = `${E.slugify(newDraft.name)}-${Math.random().toString(36).slice(2, 8)}`;
                const sha256 = await E.sha256Hex(newDraft.bytes);
                const path = await Repo.uploadDraftPdf(insurer.id, fid, newDraft.bytes);
                const created = await Repo.createFormat({ insurerId: insurer.id, formatId: fid, nombre: newDraft.name, fields, actor, role: role ?? '', storagePath: path, sha256, isSuperAdmin });
                setNewDraft(null); setSuggestions(null); setFormatId(created.format.id); setVersionN(1);
              })}>Crear borrador</button>
            </div>
          ) : null}
        </div>
      ) : null}

      <input ref={fileRef} type="file" accept=".pdf,application/pdf" className="hidden" tabIndex={-1} aria-hidden="true" onChange={(e) => { const f = e.target.files?.[0]; if (f) setPendingFile(f); if (fileRef.current) fileRef.current.value = ''; }} />
      <input ref={importRef} type="file" accept="application/json,.json" className="hidden" tabIndex={-1} aria-hidden="true" onChange={(e) => { void importPkg(e.target.files?.[0]); if (importRef.current) importRef.current.value = ''; }} />

      {pendingFile && insurer ? (
        <UploadTemplateDialog theme={theme} insurerName={insurer.nombre} role={role} isSuperAdmin={isSuperAdmin} file={pendingFile}
          onCancel={closeUpload}
          onReady={(r) => { closeUpload(); setFields(r.fields); setSuggestions(r.suggestions); setNewDraft({ bytes: r.bytes, name: r.name }); setDirty(true);
            onNotify(r.suggestions.aiUsed ? 'Sugerencias de reglas + IA listas: revísalas y acepta.' : 'Sugerencias de reglas locales listas: revísalas y acepta.'); }} />
      ) : null}

      <ConfirmDialog theme={theme} request={confirmReq} onCancel={() => settle(null)} />

      {version ? (
        <p className={`text-xs ${theme.muted}`}>
          v{version.version}: creada por {version.createdBy}{version.approvedBy ? ` · aprobada por ${version.approvedBy}` : ''}{version.changeNote ? ` · ${version.changeNote}` : ''}
        </p>
      ) : null}
    </div>
  );
}
