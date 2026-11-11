import { useMemo, useRef, useState } from 'react';
import type { Theme } from '../../types';
import type {
  InsuranceTemplate,
  InsuranceTemplateField,
  InsuranceTemplateKind,
} from '../../types/insuranceTemplate';
import { useInsuranceTemplates } from '../../hooks/useInsuranceTemplates';
import { useInsurerFormats } from '../../hooks/useInsurerFormats';
import { newBlankInsuranceTemplate } from '../../services/insuranceTemplatesService';
import { InsuranceMappingEditor } from './InsuranceMappingEditor';
import { FileText, Plus, Search, Shield, Trash2, Upload } from '../../constants/icons';
import { firestoreErrorMessage } from '../../utils/firestore';
import { inspectPdfForm } from '../../utils/pdfFormEditor';
import { suggestHcField } from '../../utils/hcFieldSuggest';
import { slugInsurerKey } from '../../insurance/autofillCapabilities';
import { getBytes, getDownloadURL, ref as storageRef, uploadBytes } from 'firebase/storage';
import { storage } from '../../lib/firebase';
import { sortedCatalog } from '../../engine/insurance/catalog';

interface Props {
  theme: Theme;
  onNotify: (text: string, type?: 'success' | 'error') => void;
}

export function InsuranceTemplateAdminView({ theme, onNotify }: Props) {
  const { templates, loading, error, save, remove } = useInsuranceTemplates(true);
  const { insurers: customInsurers } = useInsurerFormats(true);
  const [selectedId, setSelectedId] = useState<string>('');
  const [draft, setDraft] = useState<InsuranceTemplate | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploadingPdf, setUploadingPdf] = useState(false);
  const [newName, setNewName] = useState('');
  const [newKind, setNewKind] = useState<InsuranceTemplateKind>('sheet');
  const [newInsurer, setNewInsurer] = useState('qualitas');
  const pdfFileRef = useRef<HTMLInputElement>(null);

  const insurerOptions = useMemo(() => {
    const map = new Map<string, string>();
    for (const c of sortedCatalog()) map.set(c.id, c.nombre);
    for (const ins of customInsurers) {
      const slug = slugInsurerKey(ins.id || ins.nombre);
      if (!slug || slug === 'particular' || slug === 'consultas-privadas') continue;
      if (!map.has(slug)) map.set(slug, ins.nombre);
    }
    return [
      ...Array.from(map.entries()).map(([id, label]) => ({ id, label })),
      { id: 'otra', label: 'Otra / convenio' },
    ];
  }, [customInsurers]);

  const selected = useMemo(() => {
    if (draft && draft.id === selectedId) return draft;
    return templates.find((t) => t.id === (selectedId || templates[0]?.id)) ?? templates[0] ?? null;
  }, [draft, selectedId, templates]);

  const select = (tpl: InsuranceTemplate) => {
    setSelectedId(tpl.id);
    setDraft(tpl);
  };

  const handleCreate = async () => {
    const tpl = newBlankInsuranceTemplate({
      name: newName.trim() || 'Nuevo formato',
      kind: newKind,
      insurerKey: newInsurer,
    });
    setSaving(true);
    try {
      await save(tpl);
      setNewName('');
      select(tpl);
      onNotify('Formato creado');
    } catch (e) {
      onNotify(firestoreErrorMessage(e, 'No se pudo crear el formato'), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleSave = async () => {
    if (!selected) return;
    setSaving(true);
    try {
      await save(selected);
      setDraft(selected);
      onNotify('Mapeo guardado');
    } catch (e) {
      onNotify(firestoreErrorMessage(e, 'No se pudo guardar'), 'error');
    } finally {
      setSaving(false);
    }
  };

  const applyDetectedAcroFields = async (
    tpl: InsuranceTemplate,
    bytes: Uint8Array,
    extraPatch?: Partial<InsuranceTemplate>,
  ): Promise<{ next: InsuranceTemplate; detectedCount: number }> => {
    const info = await inspectPdfForm(bytes);
    const detectedFields: InsuranceTemplateField[] = info.fields.map((f) => {
      const existing = tpl.fields.find((prev) => prev.id === f.name || prev.label === f.name);
      return {
        id: f.name,
        label: existing?.label || f.name,
        mappedHcField: existing?.mappedHcField ?? suggestHcField(f.name)?.field.key ?? null,
        defaultValue: existing?.defaultValue,
        multiline: Boolean(f.multiline || existing?.multiline),
      };
    });
    const next: InsuranceTemplate = {
      ...tpl,
      ...extraPatch,
      fields: detectedFields.length > 0 ? detectedFields : tpl.fields,
    };
    return { next, detectedCount: detectedFields.length };
  };

  const handleUploadPdfFile = async (file: File | undefined) => {
    if (!file || !selected) return;
    if (!file.name.toLowerCase().endsWith('.pdf')) {
      onNotify('Seleccione un archivo PDF válido (.pdf).', 'error');
      return;
    }
    setUploadingPdf(true);
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const storagePath = `aseguradoras/_templates/${selected.id}/plantilla.pdf`;
      const ref = storageRef(storage, storagePath);
      await uploadBytes(ref, bytes, { contentType: 'application/pdf' });
      const pdfUrl = await getDownloadURL(ref);
      const { next, detectedCount } = await applyDetectedAcroFields(selected, bytes, {
        kind: 'pdf',
        pdfUrl,
        pdfStoragePath: storagePath,
      });
      setDraft(next);
      await save(next);
      onNotify(
        detectedCount > 0
          ? `PDF subido y ${detectedCount} recuadro(s) detectados para mapear`
          : 'PDF subido (sin recuadros AcroForm; asigne campos desde Aseguradoras > Campos y HC)',
      );
    } catch (e) {
      onNotify(firestoreErrorMessage(e, 'No se pudo subir el PDF a Firebase Storage'), 'error');
    } finally {
      setUploadingPdf(false);
      if (pdfFileRef.current) pdfFileRef.current.value = '';
    }
  };

  const handleDetectFromLoadedPdf = async () => {
    if (!selected || (!selected.pdfUrl && !selected.pdfStoragePath)) return;
    setUploadingPdf(true);
    try {
      let bytes: Uint8Array;
      if (selected.pdfStoragePath) {
        bytes = new Uint8Array(await getBytes(storageRef(storage, selected.pdfStoragePath)));
      } else {
        const res = await fetch(selected.pdfUrl!);
        if (!res.ok) throw new Error(`No se pudo descargar el PDF (${res.status})`);
        bytes = new Uint8Array(await res.arrayBuffer());
      }
      const { next, detectedCount } = await applyDetectedAcroFields(selected, bytes);
      setDraft(next);
      if (detectedCount > 0) {
        await save(next);
        onNotify(`Se detectaron ${detectedCount} recuadro(s) rellenables en el PDF`);
      } else {
        onNotify('Este PDF no tiene recuadros AcroForm detectables; use Aseguradoras > Campos y HC para añadirlos', 'error');
      }
    } catch (e) {
      onNotify(e instanceof Error ? e.message : 'No se pudieron inspeccionar los campos del PDF', 'error');
    } finally {
      setUploadingPdf(false);
    }
  };

  const handleDelete = async (tpl: InsuranceTemplate) => {
    if (!confirm(`¿Eliminar el formato "${tpl.name}"?`)) return;
    try {
      await remove(tpl.id);
      if (selectedId === tpl.id) {
        setSelectedId('');
        setDraft(null);
      }
      onNotify('Formato eliminado');
    } catch (e) {
      onNotify(firestoreErrorMessage(e, 'No se pudo eliminar'), 'error');
    }
  };

  return (
    <div className="space-y-4">
      <header className={`rounded-xl border px-4 py-3 ${theme.panel}`}>
        <h3 className={`font-bold text-sm uppercase flex items-center gap-2 ${theme.text}`}>
          <Shield className="w-4 h-4 text-mdc-teal" />
          Motor de informes de aseguradora
        </h3>
        <p className={`text-xs mt-1 ${theme.muted}`}>
          Cree un formato para cualquier aseguradora o convenio, elija si es hoja del hospital o PDF oficial, suba el
          PDF o enlace sus recuadros con cada dato de la historia clínica para autollenado inmediato.
        </p>
      </header>

      <div className="flex flex-col lg:flex-row gap-2">
        <input
          value={newName}
          onChange={(e) => setNewName(e.target.value)}
          placeholder=""
          className={`flex-1 px-3 py-2 rounded-lg border min-h-[44px] ${theme.input}`}
          aria-label="Nombre del nuevo formato"
        />
        <select
          value={newInsurer}
          onChange={(e) => setNewInsurer(e.target.value)}
          className={`px-3 py-2 rounded-lg border min-h-[44px] ${theme.input}`}
          aria-label="Aseguradora"
        >
          {insurerOptions.map((k) => (
            <option key={k.id} value={k.id}>
              {k.label}
            </option>
          ))}
        </select>
        <select
          value={newKind}
          onChange={(e) => setNewKind(e.target.value as InsuranceTemplateKind)}
          className={`px-3 py-2 rounded-lg border min-h-[44px] ${theme.input}`}
          aria-label="Tipo de formato"
        >
          <option value="sheet">Hoja hospitalaria</option>
          <option value="pdf">PDF oficial</option>
        </select>
        <button type="button" disabled={saving} onClick={() => void handleCreate()} className="his-btn-primary shrink-0">
          <Plus className="w-4 h-4" />
          Crear
        </button>
      </div>

      {loading ? <p className={theme.muted}>Cargando plantillas…</p> : null}
      {error ? <p className="text-sm text-rose-600">{error}</p> : null}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <ul className="lg:col-span-4 space-y-2">
          {templates.map((tpl) => (
            <li key={tpl.id}>
              <button
                type="button"
                onClick={() => select(tpl)}
                className={`w-full text-left p-3 rounded-xl border transition ${
                  selected?.id === tpl.id
                    ? 'border-mdc-blue bg-blue-50 dark:bg-slate-700'
                    : `${theme.panel} hover:border-mdc-teal`
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-sm font-bold truncate">{tpl.name}</p>
                    <p className={`text-[11px] ${theme.muted}`}>
                      {tpl.kind === 'pdf' ? 'PDF oficial' : 'Hoja hospitalaria'} · {tpl.fields.length} campos
                    </p>
                  </div>
                  <FileText className="w-4 h-4 text-mdc-teal shrink-0" />
                </div>
              </button>
            </li>
          ))}
        </ul>

        <div className="lg:col-span-8 space-y-3">
          {selected ? (
            <>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  value={selected.name}
                  onChange={(e) => setDraft({ ...selected, name: e.target.value })}
                  className={`flex-1 min-w-[180px] px-3 py-2 rounded-lg border font-bold ${theme.input}`}
                  aria-label="Nombre de la plantilla"
                />
                <select
                  value={selected.insurerKey}
                  onChange={(e) => setDraft({ ...selected, insurerKey: e.target.value })}
                  className={`px-3 py-2 rounded-lg border ${theme.input}`}
                  aria-label="Aseguradora de la plantilla"
                >
                  {!insurerOptions.some((o) => o.id === selected.insurerKey) && selected.insurerKey ? (
                    <option value={selected.insurerKey}>{selected.insurerKey}</option>
                  ) : null}
                  {insurerOptions.map((k) => (
                    <option key={k.id} value={k.id}>
                      {k.label}
                    </option>
                  ))}
                </select>
                <select
                  value={selected.kind}
                  onChange={(e) => setDraft({ ...selected, kind: e.target.value as InsuranceTemplateKind })}
                  className={`px-3 py-2 rounded-lg border ${theme.input}`}
                  aria-label="Tipo de plantilla"
                >
                  <option value="sheet">Hoja hospitalaria</option>
                  <option value="pdf">PDF oficial</option>
                </select>
                <button type="button" disabled={saving || uploadingPdf} onClick={() => void handleSave()} className="his-btn-primary">
                  Guardar mapeo
                </button>
                <button
                  type="button"
                  onClick={() => void handleDelete(selected)}
                  className="p-2 rounded-lg text-rose-500 hover:bg-rose-50"
                  title="Eliminar formato"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
              {selected.kind === 'pdf' ? (
                <div className="space-y-2">
                  <input
                    ref={pdfFileRef}
                    type="file"
                    accept=".pdf,application/pdf"
                    className="hidden"
                    onChange={(e) => void handleUploadPdfFile(e.target.files?.[0])}
                  />
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={uploadingPdf || saving}
                      onClick={() => pdfFileRef.current?.click()}
                      className="his-btn-secondary text-xs min-h-[44px]"
                    >
                      <Upload className="w-4 h-4" />
                      {uploadingPdf ? 'Subiendo PDF…' : 'Subir PDF y detectar campos'}
                    </button>
                    {(selected.pdfUrl || selected.pdfStoragePath) ? (
                      <button
                        type="button"
                        disabled={uploadingPdf || saving}
                        onClick={() => void handleDetectFromLoadedPdf()}
                        className="his-btn-secondary text-xs min-h-[44px]"
                      >
                        <Search className="w-4 h-4" />
                        Detectar campos del PDF
                      </button>
                    ) : null}
                  </div>
                  <input
                    value={selected.pdfUrl || ''}
                    onChange={(e) => setDraft({ ...selected, pdfUrl: e.target.value || undefined })}
                    placeholder=""
                    className={`w-full px-3 py-2 rounded-lg border text-xs ${theme.input}`}
                    aria-label="URL del PDF oficial"
                  />
                </div>
              ) : null}
              <InsuranceMappingEditor
                theme={theme}
                template={selected}
                onChange={(next) => setDraft(next)}
              />
            </>
          ) : (
            <p className={theme.muted}>Cree un formato para empezar a mapear campos.</p>
          )}
        </div>
      </div>
    </div>
  );
}
