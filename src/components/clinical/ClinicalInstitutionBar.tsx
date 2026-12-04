import React, { useEffect, useState } from 'react';
import {
  Building2,
  Clipboard,
  Sliders,
  Type,
  LayoutGrid,
  Settings,
  Plus,
  Trash2,
  Edit2,
  Upload,
  Check,
  X,
  ShieldCheck,
  Cloud,
  Palette,
  Keyboard,
  ArrowRight,
} from 'lucide-react';
import {
  clinicalInstitutionService,
  INSTITUTION_CHANGED_EVENT,
  FORMAT_CHANGED_EVENT,
  DEFAULT_CLINICAL_FORMAT_SETTINGS,
  type ClinicalInstitution,
  type ClinicalFormatSettings,
} from '../../services/clinicalInstitutionService';
import {
  cleanImageSource,
  pasteImageOrUrlFromClipboard,
} from '../../utils/imageInputHelper';
import { isOriginLockedToSingleTenant, normalizeSwiftTenantId } from '../../utils/bootBrandingSync';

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
  const [formatSettings, setFormatSettings] = useState<ClinicalFormatSettings>(() =>
    clinicalInstitutionService.getFormatSettings(),
  );

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<'logo' | 'typo' | 'boxes' | 'modules'>('logo');
  const [editingId, setEditingId] = useState<string | null>(null);

  // Institution form fields
  const [name, setName] = useState('');
  const [logoUrl, setLogoUrl] = useState('');
  const [templateId, setTemplateId] = useState('hc');
  const [address, setAddress] = useState('');
  const [phone, setPhone] = useState('');
  const [tagline, setTagline] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  // Format form fields
  const [logoHeight, setLogoHeight] = useState(formatSettings.logoHeight || 98);
  const [fontFamily, setFontFamily] = useState(formatSettings.fontFamily || 'Inter');
  const [secTitleSize, setSecTitleSize] = useState(formatSettings.secTitleSize || 12);
  const [lblSize, setLblSize] = useState(formatSettings.lblSize || 9);
  const [valSize, setValSize] = useState(formatSettings.valSize || 12.5);
  const [boxDensity, setBoxDensity] = useState(formatSettings.boxDensity || 'standard');
  const [boxPaddingY, setBoxPaddingY] = useState(formatSettings.boxPaddingY || 3.5);
  const [boxMinHeight, setBoxMinHeight] = useState(formatSettings.boxMinHeight || 28);

  useEffect(() => {
    const syncInst = () => {
      const list = clinicalInstitutionService.getInstitutions();
      setInstitutions(list);
      const current = clinicalInstitutionService.getActiveInstitution();
      if (current && current.id !== activeInstitution.id) {
        onInstitutionChange(current, false);
      }
    };
    const syncFmt = () => {
      const fmt = clinicalInstitutionService.getFormatSettings();
      setFormatSettings(fmt);
      setLogoHeight(fmt.logoHeight || 98);
      setFontFamily(fmt.fontFamily || 'Inter');
      setSecTitleSize(fmt.secTitleSize || 12);
      setLblSize(fmt.lblSize || 9);
      setValSize(fmt.valSize || 12.5);
      setBoxDensity(fmt.boxDensity || 'standard');
      setBoxPaddingY(fmt.boxPaddingY || 3.5);
      setBoxMinHeight(fmt.boxMinHeight || 28);
    };

    window.addEventListener(INSTITUTION_CHANGED_EVENT, syncInst);
    window.addEventListener(FORMAT_CHANGED_EVENT, syncFmt);
    return () => {
      window.removeEventListener(INSTITUTION_CHANGED_EVENT, syncInst);
      window.removeEventListener(FORMAT_CHANGED_EVENT, syncFmt);
    };
  }, [activeInstitution.id, onInstitutionChange]);

  const openFormatModal = (tab: 'logo' | 'typo' | 'boxes' | 'modules' = 'logo') => {
    setEditingId(activeInstitution.id);
    setName(activeInstitution.name);
    setLogoUrl(activeInstitution.logoUrl);
    setTemplateId(activeInstitution.templateId || 'hc');
    setAddress(activeInstitution.address || '');
    setPhone(activeInstitution.phone || '');
    const rawTag = String(activeInstitution.tagline || '').trim();
    setTagline(/^expediente\s+cl[ií]nico\s+oficial$/i.test(rawTag) ? '' : rawTag);
    if (activeInstitution.fontFamily) setFontFamily(activeInstitution.fontFamily as any);
    if (activeInstitution.logoHeight) setLogoHeight(activeInstitution.logoHeight);
    if (activeInstitution.secTitleSize) setSecTitleSize(activeInstitution.secTitleSize);
    setFeedback(null);
    setConfirmReset(false);
    setActiveTab(tab);
    setIsModalOpen(true);
  };

  useEffect(() => {
    if (!isModalOpen) return;
    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') {
        setConfirmReset(false);
        setIsModalOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isModalOpen]);

  const handleSelectChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const val = e.target.value;
    if (val === '__new__') {
      setEditingId(null);
      setName('');
      setLogoUrl('');
      setTemplateId('hc');
      setAddress('');
      setPhone('');
      setTagline('');
      setActiveTab('logo');
      setIsModalOpen(true);
      return;
    }
    const found = institutions.find((i) => i.id === val);
    if (found) {
      clinicalInstitutionService.setActiveInstitution(found.id);
      if (found.fontFamily) setFontFamily(found.fontFamily as any);
      if (found.logoHeight) setLogoHeight(found.logoHeight);
      if (found.secTitleSize) setSecTitleSize(found.secTitleSize);
      onInstitutionChange(found, true);
    }
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    // 1. Guardar institución con su identidad tipográfica y visual propia
    const saved = clinicalInstitutionService.saveInstitution({
      id: editingId || undefined,
      name,
      logoUrl,
      templateId,
      address,
      phone,
      tagline,
      fontFamily,
      logoHeight,
      secTitleSize,
    });

    // 2. Guardar ajustes de formato
    const updatedFmt = clinicalInstitutionService.saveFormatSettings({
      logoHeight,
      fontFamily,
      secTitleSize,
      lblSize,
      valSize,
      boxDensity,
      boxPaddingY,
      boxPaddingX: boxPaddingY * 1.7,
      boxMinHeight,
    });

    setFormatSettings(updatedFmt);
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

  const applyDensityPreset = (density: 'compact' | 'standard' | 'spacious') => {
    setBoxDensity(density);
    if (density === 'compact') {
      setBoxPaddingY(2);
      setBoxMinHeight(22);
      setSecTitleSize(11);
      setLblSize(8.5);
      setValSize(11.5);
    } else if (density === 'spacious') {
      setBoxPaddingY(6);
      setBoxMinHeight(36);
      setSecTitleSize(13);
      setLblSize(10);
      setValSize(13.5);
    } else {
      setBoxPaddingY(3.5);
      setBoxMinHeight(28);
      setSecTitleSize(12);
      setLblSize(9);
      setValSize(12.5);
    }
  };

  const resetToFactoryDefaults = () => {
    if (!confirmReset) {
      setConfirmReset(true);
      return;
    }
    const def = clinicalInstitutionService.saveFormatSettings(DEFAULT_CLINICAL_FORMAT_SETTINGS);
    setFormatSettings(def);
    setLogoHeight(def.logoHeight);
    setFontFamily(def.fontFamily);
    setSecTitleSize(def.secTitleSize);
    setLblSize(def.lblSize);
    setValSize(def.valSize);
    setBoxDensity(def.boxDensity);
    setBoxPaddingY(def.boxPaddingY);
    setBoxMinHeight(def.boxMinHeight);
    setConfirmReset(false);
    setFeedback('Dimensiones de formato y tipografía restablecidas a valores predeterminados.');
  };

  const originLocked = isOriginLockedToSingleTenant();
  const isFlagshipInstitution =
    editingId !== null && normalizeSwiftTenantId(editingId) === 'mediswift-flagship';
  const previewLogoSrc = logoUrl.trim() || (isFlagshipInstitution ? '/logo-mediswift.png' : '');

  return (
    <div className="no-print print:hidden mb-1.5 rounded-lg border border-slate-200/80 dark:border-slate-800 bg-slate-50/90 dark:bg-slate-900/60 px-2.5 py-1 flex flex-wrap items-center justify-between gap-1.5 text-xs shadow-2xs">
      <div className="flex items-center gap-1.5 flex-wrap min-w-0">
        <span className="inline-flex items-center gap-1 font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wide text-[10px]">
          <Building2 className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400 shrink-0" />
          Hospital / Institución:
        </span>

        {originLocked ? (
          <span className="px-2 py-0.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 font-semibold text-xs max-w-xs truncate">
            {activeInstitution.name}
          </span>
        ) : (
          <select
            value={activeInstitution.id}
            onChange={handleSelectChange}
            disabled={readOnly}
            aria-label="Seleccionar hospital o institución para la historia clínica"
            className="px-2 py-0.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 font-semibold text-xs focus:outline-none focus:ring-1 focus:ring-sky-500 cursor-pointer max-w-xs truncate"
          >
            {institutions.map((inst) => (
              <option key={inst.id} value={inst.id}>
                {inst.name} {inst.templateId ? `[Plantilla: ${inst.templateId}]` : ''}
              </option>
            ))}
            {!readOnly && <option value="__new__">+ Agregar otra institución u hospital…</option>}
          </select>
        )}

        {activeInstitution.templateId && (
          <span className="px-1.5 py-0.2 rounded bg-sky-100 dark:bg-sky-900/50 text-sky-800 dark:text-sky-200 border border-sky-300 dark:border-sky-700 font-mono text-[9.5px] font-bold">
            {activeInstitution.templateId}
          </span>
        )}
      </div>

      {!readOnly && (
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => openFormatModal('logo')}
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#0B2F64] hover:bg-sky-900 text-white font-bold text-xs shadow-xs transition-colors cursor-pointer"
            title="Centro unificado de formato, maquetación y módulos"
          >
            <Sliders className="w-3.5 h-3.5 text-sky-300" />
            <span>Formato y Configuración</span>
          </button>
        </div>
      )}

      {/* MODAL UNIFICADO: CENTRO DE FORMATO Y MAQUETACIÓN CLÍNICA */}
      {isModalOpen && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
          onClick={() => setIsModalOpen(false)}
        >
          <div
            className="bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 rounded-xl shadow-2xl border border-slate-200 dark:border-slate-700 max-w-2xl w-full flex flex-col max-h-[92vh] overflow-hidden font-sans"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Cabecera */}
            <div className="flex items-center justify-between px-5 py-3.5 bg-[#0B2F64] text-white">
              <div>
                <h3 className="text-sm font-bold uppercase tracking-wider flex items-center gap-2">
                  <Sliders className="w-4 h-4 text-sky-300" />
                  Centro de Formato y Maquetación
                </h3>
                <p className="text-[11px] text-sky-200 mt-0.5">
                  Ajuste en vivo de membrete, tipografía, recuadros y módulos
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="p-1 rounded-lg text-white/80 hover:text-white hover:bg-white/10"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Pestañas (Tabs) */}
            <div className="flex bg-slate-100 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700 px-4 py-1.5 gap-2 overflow-x-auto">
              <button
                type="button"
                onClick={() => setActiveTab('logo')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors inline-flex items-center gap-1.5 cursor-pointer ${
                  activeTab === 'logo'
                    ? 'bg-sky-600 text-white'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                <Building2 className="w-3.5 h-3.5" />
                Logotipo y Encabezado
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('typo')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors inline-flex items-center gap-1.5 cursor-pointer ${
                  activeTab === 'typo'
                    ? 'bg-sky-600 text-white'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                <Type className="w-3.5 h-3.5" />
                Tipografía y Letras
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('boxes')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors inline-flex items-center gap-1.5 cursor-pointer ${
                  activeTab === 'boxes'
                    ? 'bg-sky-600 text-white'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                Recuadros y Cajas
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('modules')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors inline-flex items-center gap-1.5 cursor-pointer ${
                  activeTab === 'modules'
                    ? 'bg-sky-600 text-white'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                <Settings className="w-3.5 h-3.5" />
                Módulos del Sistema
              </button>
            </div>

            {/* Contenido con Scroll */}
            <form onSubmit={handleSave} className="flex-1 overflow-y-auto p-5 space-y-4 text-xs">
              {/* TAB 1: LOGOTIPO Y ENCABEZADO */}
              {activeTab === 'logo' && (
                <div className="space-y-3.5">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">
                        Nombre del Hospital o Institución *
                      </label>
                      <input
                        type="text"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder=""
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                        required
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">
                        Plantilla Predeterminada
                      </label>
                      <input
                        type="text"
                        value={templateId}
                        onChange={(e) => setTemplateId(e.target.value)}
                        placeholder=""
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 font-mono"
                      />
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="font-bold text-slate-700 dark:text-slate-200">
                        URL o Archivo de Imagen del Logo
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
                    <input
                      type="text"
                      value={logoUrl}
                      onChange={(e) => setLogoUrl(cleanImageSource(e.target.value))}
                      placeholder=""
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 font-mono text-[11px]"
                    />
                  </div>

                  {/* SLIDER DE TAMAÑO DE LOGO */}
                  <div className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 space-y-2">
                    <div className="flex items-center justify-between">
                      <div>
                        <strong className="text-slate-800 dark:text-slate-200 text-xs">
                          Ajuste de Altura y Escala del Logotipo
                        </strong>
                        <p className="text-[11px] text-slate-500">
                          Aumenta o reduce la imagen institucional en tiempo real sin distorsión
                        </p>
                      </div>
                      <span className="px-2 py-0.5 rounded bg-sky-100 dark:bg-sky-900/50 text-sky-800 dark:text-sky-200 font-mono font-bold text-xs">
                        {logoHeight} px
                      </span>
                    </div>
                    <input
                      type="range"
                      min={48}
                      max={140}
                      step={2}
                      value={logoHeight}
                      onChange={(e) => setLogoHeight(Number(e.target.value))}
                      className="w-full accent-sky-600 cursor-pointer"
                    />
                    <div className="flex items-center justify-between text-[10.5px] text-slate-500 pt-1">
                      <span>48 px (Compacto)</span>
                      <div className="flex gap-1.5">
                        <button
                          type="button"
                          onClick={() => setLogoHeight(72)}
                          className="px-2 py-0.5 rounded bg-white dark:bg-slate-700 border border-slate-300 dark:border-slate-600 text-[10.5px]"
                        >
                          72 px
                        </button>
                        <button
                          type="button"
                          onClick={() => setLogoHeight(98)}
                          className="px-2 py-0.5 rounded bg-sky-100 dark:bg-sky-900/50 border border-sky-300 text-sky-800 dark:text-sky-200 font-bold text-[10.5px]"
                        >
                          98 px
                        </button>
                        <button
                          type="button"
                          onClick={() => setLogoHeight(120)}
                          className="px-2 py-0.5 rounded bg-white dark:bg-slate-700 border border-slate-300 dark:border-slate-600 text-[10.5px]"
                        >
                          120 px (Grande)
                        </button>
                      </div>
                      <span>140 px (Máximo)</span>
                    </div>
                  </div>

                  {/* VISTA PREVIA EN VIVO */}
                  <div className="p-3 rounded-lg border border-slate-200 dark:border-slate-600 bg-white text-slate-900 flex flex-col items-center justify-center min-h-[110px] shadow-inner">
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2">
                      Vista previa proporcional en tiempo real
                    </span>
                    {previewLogoSrc ? (
                      <img
                        src={previewLogoSrc}
                        alt="Logo institucional"
                        style={{
                          height: `${logoHeight}px`,
                          maxHeight: `${logoHeight + 12}px`,
                          maxWidth: '380px',
                          objectFit: 'contain',
                          transition: 'height 0.1s ease',
                        }}
                      />
                    ) : (
                      <div
                        className="flex items-center justify-center text-slate-400 text-[11px] italic px-4 text-center"
                        style={{ height: `${Math.min(logoHeight, 96)}px` }}
                      >
                        Sin logotipo personalizado cargado (pega una URL o sube un archivo)
                      </div>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">
                        Teléfono / Contacto
                      </label>
                      <input
                        type="text"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder=""
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">
                        Domicilio del Establecimiento
                      </label>
                      <input
                        type="text"
                        value={address}
                        onChange={(e) => setAddress(e.target.value)}
                        placeholder=""
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 2: TIPOGRAFÍA Y LETRAS */}
              {activeTab === 'typo' && (
                <div className="space-y-4">
                  <div>
                    <label className="block font-bold text-slate-800 dark:text-slate-200 mb-2">
                      Familia Tipográfica Institucional
                    </label>
                    <div className="grid grid-cols-3 gap-2">
                      {(['Inter', 'Outfit', 'Roboto', 'Montserrat', 'Poppins', 'Open Sans', 'Lato', 'Playfair Display', 'Merriweather', 'Courier Prime', 'Roboto Mono', 'Arial', 'Times New Roman'] as const).map((font) => (
                        <button
                          key={font}
                          type="button"
                          onClick={() => setFontFamily(font)}
                          className={`p-2.5 rounded-lg text-xs font-bold border transition-colors cursor-pointer text-left ${
                            fontFamily === font
                              ? 'border-sky-500 bg-sky-50 dark:bg-sky-900/30 text-sky-800 dark:text-sky-200'
                              : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300'
                          }`}
                        >
                          <span style={{ fontFamily: font }}>{font}</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 space-y-3.5">
                    <div>
                      <div className="flex justify-between items-center mb-1">
                        <label className="font-bold text-slate-700 dark:text-slate-200">
                          1. Tamaño de Títulos de Sección (.as-sec)
                        </label>
                        <span className="px-2 py-0.5 rounded bg-sky-100 dark:bg-sky-900/50 text-sky-800 dark:text-sky-200 font-mono font-bold text-xs">
                          {secTitleSize} px
                        </span>
                      </div>
                      <input
                        type="range"
                        min={10}
                        max={16}
                        step={0.5}
                        value={secTitleSize}
                        onChange={(e) => setSecTitleSize(Number(e.target.value))}
                        className="w-full accent-sky-600 cursor-pointer"
                      />
                    </div>

                    <div>
                      <div className="flex justify-between items-center mb-1">
                        <label className="font-bold text-slate-700 dark:text-slate-200">
                          2. Tamaño de Etiquetas de Campo (label)
                        </label>
                        <span className="px-2 py-0.5 rounded bg-sky-100 dark:bg-sky-900/50 text-sky-800 dark:text-sky-200 font-mono font-bold text-xs">
                          {lblSize} px
                        </span>
                      </div>
                      <input
                        type="range"
                        min={8}
                        max={13}
                        step={0.5}
                        value={lblSize}
                        onChange={(e) => setLblSize(Number(e.target.value))}
                        className="w-full accent-sky-600 cursor-pointer"
                      />
                    </div>

                    <div>
                      <div className="flex justify-between items-center mb-1">
                        <label className="font-bold text-slate-700 dark:text-slate-200">
                          3. Tamaño de Textos / Notas Clínicas (input / textarea)
                        </label>
                        <span className="px-2 py-0.5 rounded bg-sky-100 dark:bg-sky-900/50 text-sky-800 dark:text-sky-200 font-mono font-bold text-xs">
                          {valSize} px
                        </span>
                      </div>
                      <input
                        type="range"
                        min={10}
                        max={16}
                        step={0.5}
                        value={valSize}
                        onChange={(e) => setValSize(Number(e.target.value))}
                        className="w-full accent-sky-600 cursor-pointer"
                      />
                    </div>
                  </div>

                  {/* Muestra de tipografía */}
                  <div
                    className="p-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                    style={{ fontFamily }}
                  >
                    <div
                      className="bg-[#1F4E79] text-white font-bold p-1 px-2 rounded-t"
                      style={{ fontSize: `${secTitleSize}px` }}
                    >
                      EXPLORACIÓN FÍSICA Y NOTA DE EVOLUCIÓN
                    </div>
                    <div className="border border-[#1F4E79] border-t-0 p-2 space-y-1">
                      <div
                        className="bg-sky-100 dark:bg-sky-900/40 text-sky-900 dark:text-sky-100 font-bold px-1.5 py-0.5 inline-block uppercase"
                        style={{ fontSize: `${lblSize}px` }}
                      >
                        Signos Vitales y Estado Clínico
                      </div>
                      <p className="text-slate-800 dark:text-slate-200" style={{ fontSize: `${valSize}px` }}>
                        Paciente consciente, alerta, afebril, orientado en sus 3 esferas. Presión arterial: 120/80 mmHg, Frecuencia cardíaca: 74 lpm.
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 3: RECUADROS Y CAJAS */}
              {activeTab === 'boxes' && (
                <div className="space-y-4">
                  <div>
                    <label className="block font-bold text-slate-800 dark:text-slate-200 mb-2">
                      Densidad de Recuadros y Cuadrícula Clínica
                    </label>
                    <div className="grid grid-cols-3 gap-2.5">
                      <button
                        type="button"
                        onClick={() => applyDensityPreset('compact')}
                        className={`p-3 rounded-lg border text-left cursor-pointer transition-colors ${
                          boxDensity === 'compact'
                            ? 'border-sky-500 bg-sky-50 dark:bg-sky-900/30'
                            : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        <strong className="block text-slate-900 dark:text-slate-100 mb-1">Compacto</strong>
                        <span className="text-[11px] text-slate-500">
                          Maximiza el contenido para que todo quepa en 1 sola hoja de impresión.
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => applyDensityPreset('standard')}
                        className={`p-3 rounded-lg border text-left cursor-pointer transition-colors ${
                          boxDensity === 'standard'
                            ? 'border-sky-500 bg-sky-50 dark:bg-sky-900/30'
                            : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        <strong className="block text-sky-700 dark:text-sky-300 mb-1">Estándar (Recomendado)</strong>
                        <span className="text-[11px] text-slate-500">
                          Equilibrio oficial de lectura y captura.
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => applyDensityPreset('spacious')}
                        className={`p-3 rounded-lg border text-left cursor-pointer transition-colors ${
                          boxDensity === 'spacious'
                            ? 'border-sky-500 bg-sky-50 dark:bg-sky-900/30'
                            : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        <strong className="block text-slate-900 dark:text-slate-100 mb-1">Amplio / Cómodo</strong>
                        <span className="text-[11px] text-slate-500">
                          Mayor relleno interno y separación generosa entre secciones.
                        </span>
                      </button>
                    </div>
                  </div>

                  <div className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 space-y-3.5">
                    <div>
                      <div className="flex justify-between items-center mb-1">
                        <label className="font-bold text-slate-700 dark:text-slate-200">
                          Relleno Interior de Recuadros (Padding vertical)
                        </label>
                        <span className="px-2 py-0.5 rounded bg-sky-100 dark:bg-sky-900/50 text-sky-800 dark:text-sky-200 font-mono font-bold text-xs">
                          {boxPaddingY} px
                        </span>
                      </div>
                      <input
                        type="range"
                        min={2}
                        max={10}
                        step={0.5}
                        value={boxPaddingY}
                        onChange={(e) => setBoxPaddingY(Number(e.target.value))}
                        className="w-full accent-sky-600 cursor-pointer"
                      />
                    </div>

                    <div>
                      <div className="flex justify-between items-center mb-1">
                        <label className="font-bold text-slate-700 dark:text-slate-200">
                          Altura Mínima de Cajas de Texto (Textareas)
                        </label>
                        <span className="px-2 py-0.5 rounded bg-sky-100 dark:bg-sky-900/50 text-sky-800 dark:text-sky-200 font-mono font-bold text-xs">
                          {boxMinHeight} px
                        </span>
                      </div>
                      <input
                        type="range"
                        min={22}
                        max={48}
                        step={2}
                        value={boxMinHeight}
                        onChange={(e) => setBoxMinHeight(Number(e.target.value))}
                        className="w-full accent-sky-600 cursor-pointer"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 4: MÓDULOS DEL SISTEMA */}
              {activeTab === 'modules' && (
                <div className="space-y-3">
                  <p className="text-slate-600 dark:text-slate-400 text-xs">
                    Acceso unificado y centralizado a todas las herramientas y configuraciones del expediente:
                  </p>
                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        setIsModalOpen(false);
                        window.dispatchEvent(
                          new CustomEvent('mediswift:navigate', {
                            detail: { view: 'dashboard', section: 'seguros', segurosTab: 'formatos' },
                          })
                        );
                      }}
                      className="p-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 hover:border-sky-500 hover:bg-sky-50/60 dark:hover:bg-sky-900/20 text-left space-y-1 transition-all cursor-pointer group"
                    >
                      <strong className="text-slate-800 dark:text-slate-200 group-hover:text-sky-700 dark:group-hover:text-sky-300 flex items-center justify-between gap-1.5 text-xs">
                        <span className="inline-flex items-center gap-1.5">
                          <Building2 className="w-3.5 h-3.5 text-sky-600" />
                          Gestor de Aseguradoras
                        </span>
                        <span className="text-[10px] font-bold text-sky-600 inline-flex items-center gap-0.5">
                          Abrir <ArrowRight className="w-2.5 h-2.5" />
                        </span>
                      </strong>
                      <p className="text-[11px] text-slate-500">
                        Formatos de aseguradoras, convenios, informes médicos y tarifarios.
                      </p>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setIsModalOpen(false);
                        window.dispatchEvent(
                          new CustomEvent('mediswift:navigate', {
                            detail: { view: 'settings', settingsTab: 'nube' },
                          })
                        );
                      }}
                      className="p-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 hover:border-sky-500 hover:bg-sky-50/60 dark:hover:bg-sky-900/20 text-left space-y-1 transition-all cursor-pointer group"
                    >
                      <strong className="text-slate-800 dark:text-slate-200 group-hover:text-sky-700 dark:group-hover:text-sky-300 flex items-center justify-between gap-1.5 text-xs">
                        <span className="inline-flex items-center gap-1.5">
                          <Cloud className="w-3.5 h-3.5 text-sky-600" />
                          Sincronización en la Nube
                        </span>
                        <span className="text-[10px] font-bold text-sky-600 inline-flex items-center gap-0.5">
                          Configurar <ArrowRight className="w-2.5 h-2.5" />
                        </span>
                      </strong>
                      <p className="text-[11px] text-slate-500">
                        Datos sincronizados con la nube en tiempo real.
                      </p>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setIsModalOpen(false);
                        window.dispatchEvent(
                          new CustomEvent('mediswift:navigate', {
                            detail: { view: 'settings', settingsTab: 'apariencia' },
                          })
                        );
                      }}
                      className="p-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 hover:border-sky-500 hover:bg-sky-50/60 dark:hover:bg-sky-900/20 text-left space-y-1 transition-all cursor-pointer group"
                    >
                      <strong className="text-slate-800 dark:text-slate-200 group-hover:text-sky-700 dark:group-hover:text-sky-300 flex items-center justify-between gap-1.5 text-xs">
                        <span className="inline-flex items-center gap-1.5">
                          <Palette className="w-3.5 h-3.5 text-sky-600" />
                          Paletas y Temas Visuales
                        </span>
                        <span className="text-[10px] font-bold text-sky-600 inline-flex items-center gap-0.5">
                          Personalizar <ArrowRight className="w-2.5 h-2.5" />
                        </span>
                      </strong>
                      <p className="text-[11px] text-slate-500">
                        Modo Quirófano, Slate Ejecutivo o Nocturno para el personal.
                      </p>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setIsModalOpen(false);
                        window.dispatchEvent(
                          new CustomEvent('mediswift:navigate', {
                            detail: { view: 'settings', settingsTab: 'medico' },
                          })
                        );
                      }}
                      className="p-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 hover:border-sky-500 hover:bg-sky-50/60 dark:hover:bg-sky-900/20 text-left space-y-1 transition-all cursor-pointer group"
                    >
                      <strong className="text-slate-800 dark:text-slate-200 group-hover:text-sky-700 dark:group-hover:text-sky-300 flex items-center justify-between gap-1.5 text-xs">
                        <span className="inline-flex items-center gap-1.5">
                          <ShieldCheck className="w-3.5 h-3.5 text-sky-600" />
                          Auditoría y Firmas Clínicas
                        </span>
                        <span className="text-[10px] font-bold text-sky-600 inline-flex items-center gap-0.5">
                          Revisar <ArrowRight className="w-2.5 h-2.5" />
                        </span>
                      </strong>
                      <p className="text-[11px] text-slate-500">
                        Verificación de trazabilidad, cédulas y campos obligatorios.
                      </p>
                    </button>
                  </div>
                </div>
              )}

              {feedback && (
                <div className="p-2 rounded bg-sky-50 dark:bg-sky-950/40 border border-sky-200 dark:border-sky-800 text-sky-800 dark:text-sky-200 flex items-center gap-1.5">
                  <Check className="w-3.5 h-3.5 shrink-0" />
                  <span>{feedback}</span>
                </div>
              )}

              {/* Botones de acción */}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-200 dark:border-slate-700">
                {confirmReset ? (
                  <div className="flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 dark:bg-amber-950/40 dark:border-amber-700 px-2.5 py-1">
                    <span className="text-[11px] font-semibold text-amber-900 dark:text-amber-200">
                      ¿Restablecer dimensiones y fuentes?
                    </span>
                    <button
                      type="button"
                      onClick={resetToFactoryDefaults}
                      className="px-2 py-0.5 rounded bg-amber-600 hover:bg-amber-700 text-white font-bold text-[11px] cursor-pointer"
                    >
                      Confirmar
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmReset(false)}
                      className="px-2 py-0.5 rounded border border-amber-300 dark:border-amber-700 text-amber-800 dark:text-amber-200 text-[11px] cursor-pointer"
                    >
                      No
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={resetToFactoryDefaults}
                    className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-400 font-medium text-xs transition-colors cursor-pointer"
                  >
                    Restablecer Predeterminados
                  </button>
                )}
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setConfirmReset(false);
                      setIsModalOpen(false);
                    }}
                    className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 font-medium text-xs transition-colors cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-700 text-white font-bold text-xs shadow-xs transition-colors cursor-pointer"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>Guardar y Aplicar</span>
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
