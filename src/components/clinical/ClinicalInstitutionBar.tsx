import React, { useEffect, useState } from 'react';
import { Building2, Clipboard, Link as LinkIcon, Plus, Trash2, Edit2, Upload, Check, X } from 'lucide-react';
import {
  clinicalInstitutionService,
  INSTITUTION_CHANGED_EVENT,
  type ClinicalInstitution,
} from '../../services/clinicalInstitutionService';
import {
  cleanImageSource,
  extractFromClipboardEvent,
  pasteImageOrUrlFromClipboard,
} from '../../utils/imageInputHelper';

interface Props {
  activeInstitution: ClinicalInstitution;
  onInstitutionChange: (inst: ClinicalInstitution, applyTemplate?: boolean) => void;
  readOnly?: boolean;
}

export const ClinicalInstitutionBar: React.FC<Props> = ({
  activeInstitution,
  onInstitutionChange,
  readOnly = false,
}) => {
  const [institutions, setInstitutions] = useState<ClinicalInstitution[]>(() =>
    clinicalInstitutionService.getInstitutions(),
  );
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [logoUrl, setLogoUrl] = useState('');
  const [templateId, setTemplateId] = useState('hc');
  const [address, setAddress] = useState('');
  const [phone, setPhone] = useState('');
  const [tagline, setTagline] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    const sync = () => {
      const list = clinicalInstitutionService.getInstitutions();
      setInstitutions(list);
      const current = clinicalInstitutionService.getActiveInstitution();
      if (current && current.id !== activeInstitution.id) {
        onInstitutionChange(current, false);
      }
    };
    window.addEventListener(INSTITUTION_CHANGED_EVENT, sync);
    return () => window.removeEventListener(INSTITUTION_CHANGED_EVENT, sync);
  }, [activeInstitution.id, onInstitutionChange]);

  const openNewModal = () => {
    setEditingId(null);
    setName('');
    setLogoUrl('');
    setTemplateId('hc');
    setAddress('');
    setPhone('');
    setTagline('Expediente Clínico Oficial NOM-004-SSA3-2012');
    setFeedback(null);
    setIsModalOpen(true);
  };

  const openEditModal = (inst: ClinicalInstitution) => {
    setEditingId(inst.id);
    setName(inst.name);
    setLogoUrl(inst.logoUrl);
    setTemplateId(inst.templateId || 'hc');
    setAddress(inst.address || '');
    setPhone(inst.phone || '');
    setTagline(inst.tagline || 'Expediente Clínico Oficial NOM-004-SSA3-2012');
    setFeedback(null);
    setIsModalOpen(true);
  };

  const handleSelectChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const val = e.target.value;
    if (val === '__new__') {
      openNewModal();
      return;
    }
    const chosen = clinicalInstitutionService.setActiveInstitution(val);
    onInstitutionChange(chosen, true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setFeedback('Escribe el nombre del hospital o institución.');
      return;
    }
    const saved = clinicalInstitutionService.saveInstitution({
      id: editingId || undefined,
      name,
      logoUrl,
      templateId,
      address,
      phone,
      tagline,
    });
    setInstitutions(clinicalInstitutionService.getInstitutions());
    onInstitutionChange(saved, true);
    setIsModalOpen(false);
  };

  const handleDelete = (id: string) => {
    if (institutions.length <= 1) return;
    const next = clinicalInstitutionService.deleteInstitution(id);
    setInstitutions(next);
    const active = clinicalInstitutionService.getActiveInstitution();
    onInstitutionChange(active, true);
    if (editingId === id) {
      setIsModalOpen(false);
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setLogoUrl(reader.result);
        setFeedback('Logo cargado desde archivo local.');
      }
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="no-print print:hidden mb-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-100/90 dark:bg-slate-800/90 px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs shadow-sm">
      <div className="flex items-center gap-2 flex-wrap min-w-0">
        <span className="inline-flex items-center gap-1.5 font-bold text-slate-800 dark:text-slate-100 uppercase tracking-wide text-[11px]">
          <Building2 className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />
          Institución / Hospital:
        </span>

        <select
          value={activeInstitution.id}
          onChange={handleSelectChange}
          disabled={readOnly}
          aria-label="Seleccionar hospital o institución para la historia clínica"
          className="px-2.5 py-1 rounded-md border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 font-semibold text-xs focus:outline-none focus:ring-2 focus:ring-sky-500 cursor-pointer max-w-xs truncate"
        >
          {institutions.map((inst) => (
            <option key={inst.id} value={inst.id}>
              {inst.name} {inst.templateId ? `[Plantilla: ${inst.templateId}]` : ''}
            </option>
          ))}
          {!readOnly && <option value="__new__">＋ Agregar otra institución u hospital…</option>}
        </select>

        {activeInstitution.templateId && (
          <span className="px-2 py-0.5 rounded bg-sky-100 dark:bg-sky-900/50 text-sky-800 dark:text-sky-200 border border-sky-300 dark:border-sky-700 font-mono text-[10px] font-bold">
            ID Plantilla: {activeInstitution.templateId}
          </span>
        )}
      </div>

      {!readOnly && (
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => openEditModal(activeInstitution)}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 font-semibold text-[11px] transition-colors cursor-pointer"
            title="Editar nombre, logo (URL/path/portapapeles) o ID de plantilla de esta institución"
          >
            <Edit2 className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
            Configurar actual
          </button>
          <button
            type="button"
            onClick={openNewModal}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-sky-600 hover:bg-sky-700 text-white font-bold text-[11px] shadow-xs transition-colors cursor-pointer"
            title="Definir un nuevo hospital o institución con su logo y plantilla"
          >
            <Plus className="w-3.5 h-3.5" />
            Nueva institución
          </button>
        </div>
      )}

      {isModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
          onClick={() => setIsModalOpen(false)}
        >
          <div
            className="bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 rounded-xl shadow-2xl border border-slate-200 dark:border-slate-700 max-w-lg w-full p-5 font-sans"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-700">
              <div className="flex items-center gap-2">
                <Building2 className="w-5 h-5 text-sky-600 dark:text-sky-400" />
                <h3 className="text-sm font-bold uppercase tracking-wide">
                  {editingId ? 'Editar Institución / Hospital' : 'Definir Institución u Hospital'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSave} className="mt-4 space-y-3.5 text-xs">
              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">
                  Nombre del Hospital o Institución *
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ej. Hospital Médica de la Ciudad, Clínica Santa María, Consultorio..."
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
                  required
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="font-bold text-slate-700 dark:text-slate-200">
                    URL, Path o Imagen del Logo Institucional
                  </label>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={async () => {
                        const res = await pasteImageOrUrlFromClipboard();
                        if (res) {
                          setLogoUrl(res.value);
                          setFeedback(
                            res.type === 'image'
                              ? 'Imagen pegada desde el portapapeles.'
                              : 'URL o ruta pegada correctamente.',
                          );
                        }
                      }}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-sky-100 dark:bg-sky-900/50 text-sky-800 dark:text-sky-200 hover:bg-sky-200 text-[11px] font-bold cursor-pointer"
                    >
                      <Clipboard className="w-3 h-3" />
                      Pegar
                    </button>
                    <label className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-200 dark:bg-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-300 text-[11px] font-semibold cursor-pointer">
                      <Upload className="w-3 h-3" />
                      Archivo
                      <input type="file" accept="image/*" className="hidden" onChange={handleFileUpload} />
                    </label>
                  </div>
                </div>
                <div className="relative flex items-center">
                  <LinkIcon className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 pointer-events-none" />
                  <input
                    type="text"
                    value={logoUrl}
                    onChange={(e) => setLogoUrl(cleanImageSource(e.target.value))}
                    onPaste={async (e) => {
                      const res = await extractFromClipboardEvent(e);
                      if (res) {
                        e.preventDefault();
                        setLogoUrl(res.value);
                        setFeedback(
                          res.type === 'image'
                            ? 'Imagen extraída del portapapeles.'
                            : 'URL o ruta aplicada.',
                        );
                      }
                    }}
                    placeholder="Pega aquí https://..., /ruta/logo.png, C:\ruta\logo.png o Ctrl+V imagen"
                    className="w-full pl-8 pr-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 font-mono text-[11px] focus:outline-none focus:ring-2 focus:ring-sky-500"
                  />
                </div>
                {logoUrl && (
                  <div className="mt-2 p-2 rounded-lg border border-dashed border-slate-300 dark:border-slate-700 flex items-center justify-between gap-3">
                    <img
                      src={logoUrl}
                      alt="Vista previa de logo"
                      className="max-h-12 w-auto object-contain"
                    />
                    <span className="text-[10px] text-slate-500 dark:text-slate-400">
                      Vista previa transparente (se aplicará al membrete de la hoja blanca e impresión)
                    </span>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">
                    ID de Plantilla Predeterminada *
                  </label>
                  <input
                    type="text"
                    list="ache-swift-template-ids"
                    value={templateId}
                    onChange={(e) => setTemplateId(e.target.value)}
                    placeholder="Ej. hc, nota_evolucion, qualitas..."
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 font-mono focus:outline-none focus:ring-2 focus:ring-sky-500"
                  />
                  <datalist id="ache-swift-template-ids">
                    <option value="hc">Historia Clínica General (hc)</option>
                    <option value="hc_ped">Historia Clínica Pediátrica (hc_ped)</option>
                    <option value="hc_rn">Historia Clínica Recién Nacido (hc_rn)</option>
                    <option value="nota_evolucion">Nota de Evolución (nota_evolucion)</option>
                    <option value="sol_interconsulta">Interconsulta (sol_interconsulta)</option>
                    <option value="nota_ingreso">Nota de Ingreso (nota_ingreso)</option>
                    <option value="nota_egreso">Nota de Egreso / Alta (nota_egreso)</option>
                    <option value="qualitas">Informe Aseguradora Quálitas (qualitas)</option>
                    <option value="chubb">Informe Aseguradora CHUBB (chubb)</option>
                  </datalist>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">
                    Teléfono / Urgencias
                  </label>
                  <input
                    type="text"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="Ej. Tel. (686) 552-5220"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">
                    Domicilio del Establecimiento
                  </label>
                  <input
                    type="text"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="Calle, número, colonia, ciudad..."
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">
                    Subtítulo / Lema en Membrete
                  </label>
                  <input
                    type="text"
                    value={tagline}
                    onChange={(e) => setTagline(e.target.value)}
                    placeholder="Ej. Expediente Clínico NOM-004"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
                  />
                </div>
              </div>

              {feedback && (
                <div className="text-[11px] font-semibold text-sky-600 dark:text-sky-400">
                  {feedback}
                </div>
              )}

              {/* Lista rápida de instituciones guardadas */}
              <div className="pt-2 border-t border-slate-200 dark:border-slate-700">
                <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400 mb-1.5">
                  Instituciones registradas ({institutions.length}):
                </div>
                <div className="max-h-28 overflow-y-auto space-y-1 pr-1">
                  {institutions.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700"
                    >
                      <div className="min-w-0 flex-1">
                        <span className="font-bold truncate block">{item.name}</span>
                        <span className="text-[10px] text-slate-500 font-mono">
                          ID: {item.id} · Plantilla: {item.templateId || 'hc'}
                        </span>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => openEditModal(item)}
                          className="px-2 py-0.5 rounded bg-sky-100 dark:bg-sky-900/40 text-sky-700 dark:text-sky-300 text-[10px] font-semibold cursor-pointer"
                        >
                          Editar
                        </button>
                        {institutions.length > 1 && (
                          <button
                            type="button"
                            onClick={() => handleDelete(item.id)}
                            className="p-1 rounded text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
                            title="Eliminar institución"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-700">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-3.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-300 font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-700 text-white font-bold shadow-sm cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5" />
                  Guardar y Aplicar Plantilla
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
