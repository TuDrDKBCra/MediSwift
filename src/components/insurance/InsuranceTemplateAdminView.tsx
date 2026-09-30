import { useMemo, useState } from 'react';
import type { Theme } from '../../types';
import type { InsuranceTemplate, InsuranceTemplateKind } from '../../types/insuranceTemplate';
import { useInsuranceTemplates } from '../../hooks/useInsuranceTemplates';
import { newBlankInsuranceTemplate } from '../../services/insuranceTemplatesService';
import { InsuranceMappingEditor } from './InsuranceMappingEditor';
import { FileText, Plus, Shield, Trash2 } from '../../constants/icons';
import { firestoreErrorMessage } from '../../utils/firestore';

interface Props {
  theme: Theme;
  onNotify: (text: string, type?: 'success' | 'error') => void;
}

const INSURER_KEYS: Array<{ id: string; label: string }> = [
  { id: 'qualitas', label: 'Quálitas' },
  { id: 'chubb', label: 'CHUBB' },
  { id: 'gnp', label: 'GNP' },
  { id: 'mapfre', label: 'MAPFRE' },
  { id: 'axa', label: 'AXA' },
  { id: 'inbursa', label: 'Inbursa' },
  { id: 'general-seguros', label: 'General de Seguros' },
  { id: 'otra', label: 'Otra / convenio' },
];

export function InsuranceTemplateAdminView({ theme, onNotify }: Props) {
  const { templates, loading, error, save, remove } = useInsuranceTemplates(true);
  const [selectedId, setSelectedId] = useState<string>('');
  const [draft, setDraft] = useState<InsuranceTemplate | null>(null);
  const [saving, setSaving] = useState(false);
  const [newName, setNewName] = useState('');
  const [newKind, setNewKind] = useState<InsuranceTemplateKind>('sheet');
  const [newInsurer, setNewInsurer] = useState('gnp');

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
          Cree un formato, elija si es hoja del hospital o PDF oficial, y diga qué recuadro se llena con cada dato de
          la historia clínica. El médico lo verá autollenado junto al expediente.
        </p>
      </header>

      <div className="flex flex-col lg:flex-row gap-2">
        <input
          value={newName}
          onChange={(e) => setNewName(e.target.value)}
          placeholder="Nombre del formato (ej. GNP Gastos Médicos)"
          className={`flex-1 px-3 py-2 rounded-lg border min-h-[44px] ${theme.input}`}
          aria-label="Nombre del nuevo formato"
        />
        <select
          value={newInsurer}
          onChange={(e) => setNewInsurer(e.target.value)}
          className={`px-3 py-2 rounded-lg border min-h-[44px] ${theme.input}`}
          aria-label="Aseguradora"
        >
          {INSURER_KEYS.map((k) => (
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
                  value={selected.kind}
                  onChange={(e) => setDraft({ ...selected, kind: e.target.value as InsuranceTemplateKind })}
                  className={`px-3 py-2 rounded-lg border ${theme.input}`}
                >
                  <option value="sheet">Hoja hospitalaria</option>
                  <option value="pdf">PDF oficial</option>
                </select>
                <button type="button" disabled={saving} onClick={() => void handleSave()} className="his-btn-primary">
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
                <input
                  value={selected.pdfUrl || ''}
                  onChange={(e) => setDraft({ ...selected, pdfUrl: e.target.value || undefined })}
                  placeholder="Ruta o URL del PDF (ej. /pdfs/qualitas_informe.pdf)"
                  className={`w-full px-3 py-2 rounded-lg border text-xs ${theme.input}`}
                  aria-label="URL del PDF oficial"
                />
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
