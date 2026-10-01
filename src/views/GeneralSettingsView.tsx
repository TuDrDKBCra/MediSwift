import { useEffect, useState } from 'react';
import type { Theme } from '../types';
import {
  useAppConfig,
  DEFAULT_CONFIG,
  applyAppConfigToDom,
  UI_PREFERENCES_KEY,
  type AppConfig,
  type DefaultLanding,
  type ThemePreset,
  type FontFamily,
  type IconWeight,
  type IconStyle,
} from '../hooks/useAppConfig';
import { APP_SECTIONS, type AppSection } from '../constants/navigation';
import { CONFIGURABLE_SECTIONS, ROLE_LABELS, defaultConfigurableSections } from '../constants/permissions';
import type { UserRole } from '../types/auth';
import { db } from '../lib/firebase';
import { doc, setDoc } from 'firebase/firestore';
import {
  Settings2,
  Building2,
  LayoutDashboard,
  Bell,
  Shield,
  Undo,
  RefreshCw,
  Palette,
  Type,
  Maximize,
  Activity,
  Shapes,
  Bed,
  Plus,
  Trash2,
} from '../constants/icons';
import { AseguradorasAdminView } from './AseguradorasAdminView';
import { EspecialidadesAdminPanel } from '../components/admin/EspecialidadesAdminPanel';
import { RoleAccessMatrix } from '../components/admin/RoleAccessMatrix';
import { useBedContext } from '../contexts/BedContext';
import { BedFormModal } from '../components/census/BedModals';

const THEME_OPTIONS: { id: ThemePreset; name: string; desc: string; swatch: string[] }[] = [
  { id: 'classic', name: 'Clásico Marino', desc: 'Institucional MediSwift', swatch: ['#1a2e4a', '#2ec4b6', '#0077b6'] },
  { id: 'clinical', name: 'Clínico Esmeralda', desc: 'Alto contraste clínico', swatch: ['#064e3b', '#10b981', '#059669'] },
  { id: 'pediatric', name: 'Pediátrico', desc: 'Cálido y amigable', swatch: ['#4c1d95', '#f472b6', '#8b5cf6'] },
  { id: 'ocean', name: 'Oceánico', desc: 'Azul y turquesa', swatch: ['#0f172a', '#0ea5e9', '#2563eb'] },
  { id: 'midnight', name: 'Medianoche', desc: 'Oscuro tecnológico', swatch: ['#020617', '#38bdf8', '#6366f1'] },
  { id: 'rose', name: 'Rosa clínico', desc: 'Acentos rosados', swatch: ['#4c0519', '#fb7185', '#e11d48'] },
  { id: 'forest', name: 'Bosque', desc: 'Verdes profundos', swatch: ['#14532d', '#4ade80', '#16a34a'] },
  { id: 'graphite', name: 'Grafito', desc: 'Neutral profesional', swatch: ['#18181b', '#a1a1aa', '#71717a'] },
  { id: 'amber', name: 'Ámbar', desc: 'Cálido hospitalario', swatch: ['#78350f', '#fbbf24', '#d97706'] },
  { id: 'cyan', name: 'Cian', desc: 'Urgencias frescas', swatch: ['#164e63', '#22d3ee', '#0891b2'] },
  { id: 'lavender', name: 'Lavanda', desc: 'Suave y moderno', swatch: ['#312e81', '#c4b5fd', '#7c3aed'] },
  { id: 'coral', name: 'Coral', desc: 'Energético y legible', swatch: ['#7c2d12', '#fb923c', '#ea580c'] },
];

const FONT_OPTIONS: { id: FontFamily; name: string; desc: string; css: string }[] = [
  { id: 'plus-jakarta', name: 'Plus Jakarta Sans', desc: 'Institucional formal (predeterminada)', css: '"Plus Jakarta Sans", sans-serif' },
  { id: 'ibm-plex', name: 'IBM Plex Sans', desc: 'Clínica de alta precisión', css: '"IBM Plex Sans", sans-serif' },
  { id: 'inter', name: 'Inter', desc: 'Moderna digital', css: 'Inter, sans-serif' },
  { id: 'roboto', name: 'Roboto', desc: 'Reportes y legibilidad', css: 'Roboto, sans-serif' },
  { id: 'nunito', name: 'Nunito', desc: 'Amigable redondeada', css: 'Nunito, sans-serif' },
  { id: 'atkinson', name: 'Atkinson Hyperlegible', desc: 'Máxima accesibilidad', css: 'Atkinson Hyperlegible, sans-serif' },
  { id: 'source-sans', name: 'Source Sans 3', desc: 'Clara para pantallas', css: '"Source Sans 3", sans-serif' },
  { id: 'open-sans', name: 'Open Sans', desc: 'Neutral universal', css: '"Open Sans", sans-serif' },
  { id: 'lato', name: 'Lato', desc: 'Equilibrada y limpia', css: 'Lato, sans-serif' },
  { id: 'manrope', name: 'Manrope', desc: 'Geométrica moderna', css: 'Manrope, sans-serif' },
  { id: 'dm-sans', name: 'DM Sans', desc: 'Compacta y nítida', css: '"DM Sans", sans-serif' },
  { id: 'jetbrains', name: 'JetBrains Mono', desc: 'Códigos y monospaciada', css: '"JetBrains Mono", monospace' },
];

const WEIGHT_OPTIONS: { id: IconWeight; name: string }[] = [
  { id: 'light', name: 'Finos' },
  { id: 'regular', name: 'Regulares' },
  { id: 'bold', name: 'Gruesos' },
  { id: 'heavy', name: 'Extra' },
];

const STYLE_OPTIONS: { id: IconStyle; name: string; desc: string }[] = [
  { id: 'outline', name: 'Contorno', desc: 'Líneas clásicas (Lucide)' },
  { id: 'soft', name: 'Suave', desc: 'Extremos redondeados' },
  { id: 'solid', name: 'Sólido', desc: 'Relleno de color' },
  { id: 'minimal', name: 'Mínimal', desc: 'Trazo muy fino' },
];

interface Props {
  theme: Theme;
  onNotify: (msg: string, type: 'success' | 'error' | 'warning') => void;
  isAdmin?: boolean;
  initialTab?: 'identidad' | 'apariencia' | 'catalogos' | 'avisos';
  onOpenUsers?: () => void;
}

export function GeneralSettingsView({ theme, onNotify, isAdmin, initialTab = 'identidad', onOpenUsers }: Props) {
  const { config: globalConfig, loading, error } = useAppConfig();
  const [local, setLocal] = useState<AppConfig>(globalConfig);
  const [saving, setSaving] = useState(false);
  const [currentTab, setCurrentTab] = useState<'identidad' | 'apariencia' | 'catalogos' | 'avisos'>(initialTab);
  const [isAddBedModalOpen, setIsAddBedModalOpen] = useState(false);
  const { beds, addBed, deleteBed } = useBedContext();

  useEffect(() => {
    if (!loading) setLocal(globalConfig);
  }, [globalConfig, loading]);

  // Vista previa en vivo cuando se cambia apariencia
  useEffect(() => {
    if (currentTab === 'apariencia') {
      applyAppConfigToDom(local);
      return () => applyAppConfigToDom(globalConfig);
    }
  }, [local, globalConfig, currentTab]);

  const patch = (partial: Partial<AppConfig>) => setLocal((p) => ({ ...p, ...partial }));

  const sectionsForRole = (role: UserRole): AppSection[] =>
    local.roleModules[role] ?? defaultConfigurableSections(role);

  const toggleRoleModule = (role: UserRole, section: AppSection) => {
    const current = sectionsForRole(role);
    const next = current.includes(section)
      ? current.filter((item) => item !== section)
      : [...current, section];
    patch({ roleModules: { ...local.roleModules, [role]: next } });
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      try {
        localStorage.setItem(UI_PREFERENCES_KEY, JSON.stringify(local));
      } catch {}
      applyAppConfigToDom(local);
      await setDoc(doc(db, 'settings', 'hospital'), local, { merge: true });
      onNotify('Configuración guardada exitosamente.', 'success');
    } catch (e) {
      console.warn('Firestore save failed, local preferences saved:', e);
      onNotify('Preferencias de interfaz guardadas en este dispositivo.', 'success');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <p className={`p-8 text-sm ${theme.muted}`}>Cargando configuración…</p>;
  }

  return (
    <div className={`${isAdmin ? 'max-w-5xl' : 'max-w-4xl'} mx-auto pb-10 space-y-6`}>
      <div>
        <h2 className={`text-xl font-bold uppercase tracking-wide flex items-center gap-2 ${theme.text}`}>
          <Settings2 className="w-5 h-5 text-mdc-blue" strokeWidth={1.75} />
          Panel de Administración y Configuración
        </h2>
        <p className={`mt-1 text-sm ${theme.muted}`}>
          Administración centralizada de identidad del hospital, apariencia global, catálogos médicos y políticas operativas.
        </p>
        {error && (
          <p className="mt-2 text-xs text-amber-700 bg-amber-50 dark:bg-amber-900/30 border border-amber-300 rounded px-3 py-2">
            Aviso: {error}
          </p>
        )}
      </div>

      {/* Selector de Pestañas Unificado */}
      <div className={`flex flex-wrap gap-2 p-1.5 rounded-xl border ${theme.panel} ${theme.border}`}>
        <button
          type="button"
          onClick={() => setCurrentTab('identidad')}
          className={`flex-1 min-w-[130px] py-2 px-3 rounded-lg text-xs font-bold uppercase tracking-wider transition-all flex items-center justify-center gap-2 ${
            currentTab === 'identidad'
              ? 'bg-mdc-teal text-white shadow-sm'
              : `${theme.muted} hover:${theme.text} hover:bg-slate-100 dark:hover:bg-slate-800`
          }`}
        >
          <Building2 className="w-4 h-4" />
          <span>1. Identidad</span>
        </button>
        <button
          type="button"
          onClick={() => setCurrentTab('apariencia')}
          className={`flex-1 min-w-[130px] py-2 px-3 rounded-lg text-xs font-bold uppercase tracking-wider transition-all flex items-center justify-center gap-2 ${
            currentTab === 'apariencia'
              ? 'bg-mdc-teal text-white shadow-sm'
              : `${theme.muted} hover:${theme.text} hover:bg-slate-100 dark:hover:bg-slate-800`
          }`}
        >
          <Palette className="w-4 h-4" />
          <span>2. Apariencia</span>
        </button>
        <button
          type="button"
          onClick={() => setCurrentTab('catalogos')}
          className={`flex-1 min-w-[130px] py-2 px-3 rounded-lg text-xs font-bold uppercase tracking-wider transition-all flex items-center justify-center gap-2 ${
            currentTab === 'catalogos'
              ? 'bg-mdc-teal text-white shadow-sm'
              : `${theme.muted} hover:${theme.text} hover:bg-slate-100 dark:hover:bg-slate-800`
          }`}
        >
          <Shield className="w-4 h-4" />
          <span>3. Módulos y Catálogos</span>
        </button>
        <button
          type="button"
          onClick={() => setCurrentTab('avisos')}
          className={`flex-1 min-w-[130px] py-2 px-3 rounded-lg text-xs font-bold uppercase tracking-wider transition-all flex items-center justify-center gap-2 ${
            currentTab === 'avisos'
              ? 'bg-mdc-teal text-white shadow-sm'
              : `${theme.muted} hover:${theme.text} hover:bg-slate-100 dark:hover:bg-slate-800`
          }`}
        >
          <Bell className="w-4 h-4" />
          <span>4. Avisos y Operación</span>
        </button>
      </div>

      {/* Pestaña 1: Identidad Institucional */}
      {currentTab === 'identidad' && (
        <section className={`rounded-xl border overflow-hidden ${theme.panel} space-y-4`}>
          <header className={`px-4 py-3 border-b flex items-center gap-2 ${theme.border}`}>
            <Building2 className="w-4 h-4 text-mdc-teal" strokeWidth={1.75} />
            <h3 className={`font-bold text-sm uppercase ${theme.text}`}>Datos Institucionales y Membretes</h3>
          </header>
          <div className="p-4 space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <label className="block">
                <span className={`text-xs font-bold uppercase ${theme.muted}`}>Nombre Oficial de la Institución</span>
                <input
                  type="text"
                  value={local.hospitalDisplayName}
                  onChange={(e) => patch({ hospitalDisplayName: e.target.value })}
                  className={`mt-1.5 w-full px-3 py-2.5 border rounded-lg text-sm ${theme.input}`}
                  placeholder="Hospital Médica de la Ciudad"
                />
              </label>
              <label className="block">
                <span className={`text-xs font-bold uppercase ${theme.muted}`}>Lema / Eslogan Institucional</span>
                <input
                  type="text"
                  value={local.hospitalTagline}
                  onChange={(e) => patch({ hospitalTagline: e.target.value })}
                  className={`mt-1.5 w-full px-3 py-2.5 border rounded-lg text-sm ${theme.input}`}
                  placeholder="Cuidamos la vida — Urgencias 24 hrs"
                />
              </label>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <label className="block">
                <span className={`text-xs font-bold uppercase ${theme.muted}`}>Dirección Física</span>
                <input
                  type="text"
                  value={local.hospitalAddress}
                  onChange={(e) => patch({ hospitalAddress: e.target.value })}
                  className={`mt-1.5 w-full px-3 py-2.5 border rounded-lg text-sm ${theme.input}`}
                  placeholder="Av. Fco. I. Madero #714, Col. Primera, C.P. 21100"
                />
              </label>
              <label className="block">
                <span className={`text-xs font-bold uppercase ${theme.muted}`}>Ciudad / Localidad</span>
                <input
                  type="text"
                  value={local.hospitalLocation}
                  onChange={(e) => patch({ hospitalLocation: e.target.value })}
                  className={`mt-1.5 w-full px-3 py-2.5 border rounded-lg text-sm ${theme.input}`}
                  placeholder="Mexicali, B.C."
                />
              </label>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <label className="block">
                <span className={`text-xs font-bold uppercase ${theme.muted}`}>Teléfono de Contacto</span>
                <input
                  type="text"
                  value={local.hospitalPhone}
                  onChange={(e) => patch({ hospitalPhone: e.target.value })}
                  className={`mt-1.5 w-full px-3 py-2.5 border rounded-lg text-sm ${theme.input}`}
                  placeholder="Tel. (686) 552-5220"
                />
              </label>
              <label className="block">
                <span className={`text-xs font-bold uppercase ${theme.muted}`}>URL de Logotipo Institucional (Opcional)</span>
                <input
                  type="url"
                  value={local.hospitalLogoUrl}
                  onChange={(e) => patch({ hospitalLogoUrl: e.target.value })}
                  className={`mt-1.5 w-full px-3 py-2.5 border rounded-lg text-sm ${theme.input}`}
                  placeholder="https://..."
                />
              </label>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <label className="block">
                <span className={`text-xs font-bold uppercase ${theme.muted}`}>Clave Única de Establecimientos de Salud (CLUES)</span>
                <input
                  type="text"
                  value={local.hospitalClues || ''}
                  onChange={(e) => patch({ hospitalClues: e.target.value })}
                  className={`mt-1.5 w-full px-3 py-2.5 border rounded-lg text-sm font-mono ${theme.input}`}
                  placeholder="BCMS00042"
                />
              </label>
              <label className="block">
                <span className={`text-xs font-bold uppercase ${theme.muted}`}>Identificador OID (HL7 / DGIS)</span>
                <input
                  type="text"
                  value={local.hospitalOid || ''}
                  onChange={(e) => patch({ hospitalOid: e.target.value })}
                  className={`mt-1.5 w-full px-3 py-2.5 border rounded-lg text-sm font-mono ${theme.input}`}
                  placeholder="2.16.840.1.113883.3.215.1"
                />
              </label>
            </div>

            <div className={`p-3 rounded-lg border text-xs ${theme.border} ${theme.muted}`}>
              Estos datos institucionales y de certificación DGIS / NOM-024 (CLUES y OID) se utilizan automáticamente en los paquetes XML oficiales, en la cabecera del sistema, en las recetas impresas, en las notas NOM-004 y en los informes de aseguradoras.
            </div>
          </div>
        </section>
      )}

      {/* Pestaña 2: Apariencia Global */}
      {currentTab === 'apariencia' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <section className={`rounded-xl border overflow-hidden ${theme.panel}`}>
              <header className={`px-4 py-3 border-b flex items-center gap-2 ${theme.border}`}>
                <Palette className="w-4 h-4 text-mdc-teal" strokeWidth={1.75} />
                <h3 className={`font-bold text-sm uppercase ${theme.text}`}>Tema de color</h3>
              </header>
              <div className="p-4 space-y-2">
                {THEME_OPTIONS.map((t) => {
                  const selected = local.themePreset === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => patch({ themePreset: t.id })}
                      className={`w-full flex items-start gap-3 p-3 border rounded-xl text-left transition ${
                        selected
                          ? 'border-mdc-blue ring-2 ring-mdc-blue/30 bg-mdc-blue/5'
                          : `${theme.border} hover:border-mdc-teal`
                      }`}
                    >
                      <span className="flex gap-1 mt-1 shrink-0">
                        {t.swatch.map((c) => (
                          <span key={c} className="w-4 h-4 rounded-full border border-black/10" style={{ background: c }} />
                        ))}
                      </span>
                      <span>
                        <span className={`block font-semibold text-sm ${theme.text}`}>{t.name}</span>
                        <span className={`block text-xs ${theme.muted}`}>{t.desc}</span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>

            <section className={`rounded-xl border overflow-hidden ${theme.panel}`}>
              <header className={`px-4 py-3 border-b flex items-center gap-2 ${theme.border}`}>
                <Type className="w-4 h-4 text-mdc-teal" strokeWidth={1.75} />
                <h3 className={`font-bold text-sm uppercase ${theme.text}`}>Tipografía</h3>
              </header>
              <div className="p-4 space-y-2">
                {FONT_OPTIONS.map((f) => {
                  const selected = local.fontFamily === f.id;
                  return (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => patch({ fontFamily: f.id })}
                      className={`w-full flex items-start gap-3 p-3 border rounded-xl text-left transition ${
                        selected
                          ? 'border-mdc-blue ring-2 ring-mdc-blue/30 bg-mdc-blue/5'
                          : `${theme.border} hover:border-mdc-teal`
                      }`}
                    >
                      <span>
                        <span className={`block font-semibold text-sm ${theme.text}`} style={{ fontFamily: f.css }}>
                          {f.name}
                        </span>
                        <span className={`block text-xs ${theme.muted}`}>{f.desc}</span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>

            <section className={`rounded-xl border overflow-hidden ${theme.panel} md:col-span-2`}>
              <header className={`px-4 py-3 border-b flex items-center gap-2 ${theme.border}`}>
                <Shapes className="w-4 h-4 text-mdc-teal" strokeWidth={1.75} />
                <h3 className={`font-bold text-sm uppercase ${theme.text}`}>Iconografía</h3>
              </header>
              <div className="p-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <p className={`text-xs font-bold uppercase mb-2 ${theme.muted}`}>Peso del trazo</p>
                  <div className="flex flex-wrap gap-2">
                    {WEIGHT_OPTIONS.map((w) => {
                      const selected = local.iconWeight === w.id;
                      return (
                        <button
                          key={w.id}
                          type="button"
                          onClick={() => patch({ iconWeight: w.id })}
                          className={`px-3 py-2 rounded-lg border text-sm font-semibold transition ${
                            selected ? 'bg-mdc-teal text-white border-mdc-teal' : `${theme.border} ${theme.text}`
                          }`}
                        >
                          {w.name}
                        </button>
                      );
                    })}
                  </div>
                </div>
                <div>
                  <p className={`text-xs font-bold uppercase mb-2 ${theme.muted}`}>Estilo de íconos</p>
                  <div className="grid grid-cols-2 gap-2">
                    {STYLE_OPTIONS.map((s) => {
                      const selected = local.iconStyle === s.id;
                      return (
                        <button
                          key={s.id}
                          type="button"
                          onClick={() => patch({ iconStyle: s.id })}
                          className={`p-3 rounded-xl border text-left transition ${
                            selected
                              ? 'border-mdc-blue ring-2 ring-mdc-blue/30 bg-mdc-blue/5'
                              : `${theme.border} hover:border-mdc-teal`
                          }`}
                        >
                          <span className={`block font-semibold text-sm ${theme.text}`}>{s.name}</span>
                          <span className={`block text-[11px] ${theme.muted}`}>{s.desc}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </section>

            <section className={`rounded-xl border overflow-hidden ${theme.panel} md:col-span-2`}>
              <header className={`px-4 py-3 border-b flex items-center gap-2 ${theme.border}`}>
                <Maximize className="w-4 h-4 text-mdc-teal" strokeWidth={1.75} />
                <h3 className={`font-bold text-sm uppercase ${theme.text}`}>Accesibilidad y Escala</h3>
              </header>
              <div className="p-4 space-y-5">
                <div>
                  <div className="flex justify-between items-center mb-2">
                    <span className={`font-semibold text-sm ${theme.text}`}>Escala de la interfaz</span>
                    <span className="text-sm font-bold text-mdc-blue">{Math.round(local.uiScale * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    min={0.8}
                    max={1.5}
                    step={0.05}
                    value={local.uiScale}
                    onChange={(e) => patch({ uiScale: parseFloat(e.target.value) })}
                    className="w-full accent-[var(--mdc-blue)]"
                  />
                  <p className={`text-xs mt-2 ${theme.muted}`}>Aumente el tamaño de texto y controles en toda la app.</p>
                </div>
                <label className="flex items-start gap-3 cursor-pointer">
                  <input
                    type="checkbox"
                    className="mt-1 accent-[var(--mdc-teal)]"
                    checked={local.animationsEnabled}
                    onChange={(e) => patch({ animationsEnabled: e.target.checked })}
                  />
                  <span>
                    <span className={`block font-semibold text-sm ${theme.text}`}>Animaciones fluidas</span>
                    <span className={`block text-xs ${theme.muted}`}>
                      Desactive para reducir el movimiento en equipos ligeros.
                    </span>
                  </span>
                </label>
              </div>
            </section>
          </div>

          {isAdmin && (
            <section className={`rounded-xl border p-5 space-y-4 ${theme.panel} ${theme.border}`}>
              <div>
                <h3 className={`font-bold ${theme.text}`}>Colores y contraste del hospital</h3>
                <p className={`text-xs mt-1 ${theme.muted}`}>
                  Los elige el administrador y se ven en toda la aplicación. La hoja de la historia clínica sigue en blanco.
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {([
                  ['shellPrimary', 'Primario', '#1F4E79'],
                  ['shellNavy', 'Barra', '#0e2138'],
                  ['shellAccent', 'Acento', '#0f766e'],
                ] as const).map(([key, label, fallback]) => (
                  <label key={key} className={`text-xs font-bold ${theme.text}`}>
                    {label}
                    <input
                      type="color"
                      aria-label={label}
                      className="mt-1 block h-11 w-full cursor-pointer rounded-lg border bg-white"
                      value={local[key] || fallback}
                      onChange={(event) => patch({ [key]: event.target.value })}
                    />
                  </label>
                ))}
              </div>
              <label className="flex items-center gap-2 text-sm font-semibold">
                <input
                  type="checkbox"
                  className="h-5 w-5"
                  checked={local.hospitalContrast === 'high'}
                  onChange={(event) => patch({ hospitalContrast: event.target.checked ? 'high' : 'standard' })}
                />
                Contraste alto en el marco
              </label>
              <button
                type="button"
                className="text-xs font-bold underline"
                onClick={() => patch({ shellPrimary: '', shellNavy: '', shellAccent: '', hospitalContrast: 'standard' })}
              >
                Volver a los colores del preset
              </button>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="rounded-xl p-3 text-white" style={{ background: 'var(--mdc-navy, #0e2138)' }}>
                  <p className="text-[10px] uppercase tracking-wider opacity-80">Cola</p>
                  <div className="mt-2 flex items-center justify-between gap-2 rounded-lg bg-white/10 px-2 py-2 text-sm">
                    <span className="truncate">Ficticio Prueba · MDCXLA0002</span>
                    <span className="font-mono text-xs">12 min</span>
                    <span className="shrink-0 rounded-lg px-3 py-2 text-xs font-bold" style={{ background: 'var(--mdc-teal, #0f766e)' }}>Atender</span>
                  </div>
                </div>
                <div className="rounded-xl border border-slate-300 bg-white p-3 text-slate-900 shadow-sm">
                  <p className="text-[10px] uppercase tracking-wider text-slate-500">Historia clínica</p>
                  <p className="mt-2 text-sm">Hoja tamaño carta. Este papel permanece blanco.</p>
                </div>
              </div>
            </section>
          )}

          <section className={`rounded-xl border border-dashed border-mdc-blue p-5 ${theme.panelAlt}`}>
            <h3 className="text-xs font-bold uppercase tracking-wide text-mdc-blue mb-3">Vista previa en vivo</h3>
            <div className="flex flex-wrap gap-3 items-center">
              <button type="button" className="his-btn-primary">
                Botón primario
              </button>
              <button type="button" className="his-btn-secondary">
                Secundario
              </button>
              <span className="px-3 py-1.5 rounded-lg bg-mdc-teal/15 text-mdc-teal text-sm font-semibold">
                Acento teal
              </span>
              <Activity className="w-6 h-6 text-mdc-teal" />
            </div>
          </section>
        </div>
      )}

      {/* Pestaña 3: Módulos y Catálogos */}
      {currentTab === 'catalogos' && (
        <div className="space-y-6">
          {isAdmin && (
            <section className={`p-6 rounded-2xl border space-y-4 ${theme.panel} ${theme.border}`}>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className={`font-bold text-base ${theme.text}`}>Vistas por rol</h3>
                  <p className={`text-xs mt-1 ${theme.muted}`}>
                    Apague el módulo que no quiera mostrar. Inicio se conserva si el rol atiende pacientes. Reportes no aparecen al médico hasta que usted los active.
                  </p>
                </div>
                {onOpenUsers && (
                  <button type="button" onClick={onOpenUsers} className="his-btn-secondary min-h-11 px-4">
                    Usuarios del hospital
                  </button>
                )}
              </div>
              <div className="space-y-4">
                {(Object.keys(ROLE_LABELS) as UserRole[]).map((role) => (
                  <fieldset key={role} className="border border-slate-200 dark:border-slate-700 rounded-xl p-3">
                    <legend className={`px-1 text-xs font-black uppercase ${theme.text}`}>{ROLE_LABELS[role]}</legend>
                    <div className="flex flex-wrap gap-2">
                      {CONFIGURABLE_SECTIONS.map((section) => {
                        const label = APP_SECTIONS.find((item) => item.id === section)?.shortLabel || section;
                        const checked = sectionsForRole(role).includes(section);
                        return (
                          <label key={section} className={`inline-flex items-center gap-2 rounded-lg border px-2 py-2 text-xs font-semibold min-h-11 ${theme.border}`}>
                            <input
                              type="checkbox"
                              className="h-4 w-4"
                              checked={checked}
                              onChange={() => toggleRoleModule(role, section)}
                            />
                            {label}
                          </label>
                        );
                      })}
                    </div>
                  </fieldset>
                ))}
              </div>
            </section>
          )}

          {/* Matriz de Roles y Accesos (RBAC) */}
          <section className={`p-6 rounded-2xl border space-y-4 ${theme.panel} ${theme.border} shadow-xs`}>
            <div className="border-b pb-3 border-slate-200 dark:border-slate-800">
              <h3 className={`font-bold text-base ${theme.text}`}>Matriz de Permisos y Control de Acceso (RBAC)</h3>
              <p className={`text-xs mt-1 ${theme.muted}`}>
                Auditoría y consulta detallada de capacidades operativas y permisos específicos por rol institucional (médicos, enfermería, recepción, farmacia y administración).
              </p>
            </div>
            <RoleAccessMatrix theme={theme} />
          </section>
          {/* Sincronización Ache-Swift */}
          <section className={`p-6 rounded-2xl border ${theme.panel} ${theme.border} space-y-4 shadow-sm`}>
            <div className="flex items-center justify-between gap-3 border-b pb-3 border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-teal-500/15 text-teal-600 dark:text-teal-400">
                  <RefreshCw className="w-5 h-5" />
                </div>
                <div>
                  <h3 className={`font-bold text-base ${theme.text}`}>Base de Datos Ache-Swift ↔ Medi-Swift</h3>
                  <p className={`text-xs ${theme.muted}`}>
                    Integración y reconciliación bidireccional en tiempo real entre Firestore (`hc_pacientes_global` ↔ `patients`).
                  </p>
                </div>
              </div>
              <span className="text-xs font-black px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-600 border border-emerald-500/30">
                🟢 Puente Activo
              </span>
            </div>

            <p className={`text-xs leading-relaxed ${theme.muted}`}>
              Trae a MediSwift las historias de AcheSwift (nube, este navegador y el respaldo del hospital). Empareja por folio o por el mismo nombre, aunque la fecha de nacimiento venga vacía.
            </p>

            <button
              type="button"
              onClick={async () => {
                onNotify('Trayendo expedientes de AcheSwift…', 'warning');
                try {
                  const { AcheSwiftSyncService } = await import('../services/acheSwiftSyncService');
                  const res = await AcheSwiftSyncService.reconcileAllAcheSwiftPatients(db);
                  onNotify(
                    `AcheSwift: ${res.imported} nuevos, ${res.updated} actualizados, ${res.skipped} sin cambio.`,
                    'success',
                  );
                } catch (err) {
                  onNotify('Error al traer expedientes de AcheSwift.', 'error');
                }
              }}
              className="his-btn-primary text-xs font-bold px-4 py-2.5 flex items-center gap-2 shadow-xs"
            >
              <RefreshCw className="w-4 h-4" />
              <span>Traer expedientes de AcheSwift</span>
            </button>
          </section>

          {/* Gestión Directa de Camas Hospitalarias */}
          <section id="gestion-camas" className={`p-6 rounded-2xl border ${theme.panel} ${theme.border} space-y-4 shadow-sm`}>
            <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-3 border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-blue-500/15 text-blue-600 dark:text-teal-400">
                  <Bed className="w-5 h-5" />
                </div>
                <div>
                  <h3 className={`font-bold text-base ${theme.text}`}>Censo y Camas Hospitalarias</h3>
                  <p className={`text-xs ${theme.muted}`}>
                    Catálogo de camas, habitaciones y áreas clínicas ({beds.length} camas registradas en el sistema).
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsAddBedModalOpen(true)}
                className="his-btn-primary text-xs font-bold px-4 py-2.5 flex items-center gap-2 shadow-xs cursor-pointer"
                title="Registrar nueva cama hospitalaria"
              >
                <Plus className="w-4 h-4" />
                <span>+ Agregar Cama</span>
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2.5 max-h-64 overflow-y-auto p-1">
              {beds.map((b) => (
                <div
                  key={b.id}
                  className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 flex flex-col justify-between text-xs space-y-1"
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="font-mono font-bold text-slate-900 dark:text-white">{b.code}</span>
                    <span className={`text-[10px] px-1.5 py-0.2 rounded font-semibold ${
                      b.status === 'disponible' ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300' :
                      b.status === 'ocupada' ? 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300' :
                      'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                    }`}>
                      {b.status}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">{b.label} ({b.room})</div>
                  {isAdmin && (
                    <div className="pt-1 border-t border-slate-100 dark:border-slate-700 flex justify-end">
                      <button
                        type="button"
                        onClick={async () => {
                          if (confirm(`¿Eliminar la cama ${b.code} (${b.label})?`)) {
                            await deleteBed(b.id);
                            onNotify(`Cama ${b.code} eliminada.`, 'success');
                          }
                        }}
                        className="text-slate-400 hover:text-red-600 p-0.5 rounded transition"
                        title={`Eliminar cama ${b.code}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </section>

          {/* Especialidades */}
          <EspecialidadesAdminPanel theme={theme} onNotify={onNotify} />

          {/* Aseguradoras */}
          {isAdmin && (
            <section id="plantillas-aseguradoras" className="space-y-3">
              <header className={`rounded-xl border px-4 py-3 flex items-center gap-2 ${theme.panel}`}>
                <Shield className="w-4 h-4 text-mdc-teal" strokeWidth={1.75} />
                <div>
                  <h3 className={`font-bold text-sm uppercase ${theme.text}`}>Plantillas de aseguradoras</h3>
                  <p className={`text-xs ${theme.muted}`}>
                    Arriba: motor de mapeo a la historia clínica (hoja hospitalaria o PDF). Abajo: archivos PDF/Word
                    oficiales. Los informes se ven con el paciente abierto, al lado de la HC.
                  </p>
                </div>
              </header>
              <AseguradorasAdminView
                theme={theme}
                onNotify={(msg, type) => onNotify(msg, type ?? 'success')}
              />
            </section>
          )}
        </div>
      )}

      {/* Pestaña 4: Avisos y Operación */}
      {currentTab === 'avisos' && (
        <div className="space-y-5">
          <section className={`rounded-xl border overflow-hidden ${theme.panel}`}>
            <header className={`px-4 py-3 border-b flex items-center gap-2 ${theme.border}`}>
              <LayoutDashboard className="w-4 h-4 text-mdc-teal" strokeWidth={1.75} />
              <h3 className={`font-bold text-sm uppercase ${theme.text}`}>Inicio y cabecera</h3>
            </header>
            <div className="p-4 space-y-4">
              <div>
                <span className={`text-xs font-bold uppercase ${theme.muted}`}>Pantalla al iniciar sesión</span>
                <div className="mt-2 flex flex-wrap gap-2">
                  {(
                    [
                      { id: 'inicio' as DefaultLanding, label: 'Panel Inicio' },
                      { id: 'urgencias' as DefaultLanding, label: 'Urgencias (cola)' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => patch({ defaultLanding: opt.id })}
                      className={`px-3 py-2 rounded-lg border text-sm font-semibold ${
                        local.defaultLanding === opt.id
                          ? 'bg-mdc-teal text-white border-mdc-teal'
                          : `${theme.border} ${theme.text}`
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <label className="flex items-start gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  className="mt-1 accent-[var(--mdc-teal)]"
                  checked={local.showPatientCounter}
                  onChange={(e) => patch({ showPatientCounter: e.target.checked })}
                />
                <span>
                  <span className={`block font-semibold text-sm ${theme.text}`}>Contador de pacientes en cabecera</span>
                  <span className={`block text-xs ${theme.muted}`}>Muestra cuántos registros hay en cola/sistema.</span>
                </span>
              </label>

              <label className="flex items-start gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  className="mt-1 accent-[var(--mdc-teal)]"
                  checked={local.compactHeader}
                  onChange={(e) => patch({ compactHeader: e.target.checked })}
                />
                <span>
                  <span className={`block font-semibold text-sm ${theme.text}`}>Cabecera compacta</span>
                  <span className={`block text-xs ${theme.muted}`}>Reduce la altura del menú superior.</span>
                </span>
              </label>
            </div>
          </section>

          <section className={`rounded-xl border overflow-hidden ${theme.panel}`}>
            <header className={`px-4 py-3 border-b flex items-center gap-2 ${theme.border}`}>
              <Bell className="w-4 h-4 text-mdc-teal" strokeWidth={1.75} />
              <h3 className={`font-bold text-sm uppercase ${theme.text}`}>Avisos y seguridad</h3>
            </header>
            <div className="p-4 space-y-4">
              <label className="flex items-start gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  className="mt-1 accent-[var(--mdc-teal)]"
                  checked={local.soundNotifications}
                  onChange={(e) => patch({ soundNotifications: e.target.checked })}
                />
                <span>
                  <span className={`block font-semibold text-sm ${theme.text}`}>Notificaciones sonoras</span>
                  <span className={`block text-xs ${theme.muted}`}>
                    Alertas audibles ante nuevos ingresos y eventos de alta prioridad.
                  </span>
                </span>
              </label>

              <label className="flex items-start gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  className="mt-1 accent-[var(--mdc-teal)]"
                  checked={local.autoLockReminders}
                  onChange={(e) => patch({ autoLockReminders: e.target.checked })}
                />
                <span>
                  <span className={`block font-semibold text-sm ${theme.text}`}>Recordatorios de bloqueo por inactividad</span>
                  <span className={`block text-xs ${theme.muted}`}>
                    Mantiene avisos de seguridad de sesión en pantallas clínicas.
                  </span>
                </span>
              </label>

              <label className="flex items-start gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  className="mt-1 accent-[var(--mdc-teal)]"
                  checked={local.enableVisualInspector}
                  onChange={(e) => patch({ enableVisualInspector: e.target.checked })}
                />
                <span>
                  <span className={`block font-semibold text-sm ${theme.text}`}>Herramientas de Asistente AI</span>
                  <span className={`block text-xs ${theme.muted}`}>
                    Habilita las sugerencias en vivo y el señalador de cursor para administradores.
                  </span>
                </span>
              </label>

              <div className={`flex items-start gap-2 p-3 rounded-lg border text-xs ${theme.border} ${theme.muted}`}>
                <Shield className="w-4 h-4 shrink-0 text-mdc-teal" strokeWidth={1.75} />
                El bloqueo por PIN y el cierre de sesión por inactividad siguen activos según la política del hospital.
              </div>
            </div>
          </section>
        </div>
      )}

      <div className={`sticky bottom-4 flex flex-wrap justify-end gap-3 p-3 rounded-xl border backdrop-blur shadow-md ${theme.panel}`}>
        <button
          type="button"
          className="his-btn-secondary"
          disabled={saving}
          onClick={() =>
            setLocal({
              ...local,
              hospitalDisplayName: DEFAULT_CONFIG.hospitalDisplayName,
              defaultLanding: DEFAULT_CONFIG.defaultLanding,
              showPatientCounter: DEFAULT_CONFIG.showPatientCounter,
              compactHeader: DEFAULT_CONFIG.compactHeader,
              soundNotifications: DEFAULT_CONFIG.soundNotifications,
              autoLockReminders: DEFAULT_CONFIG.autoLockReminders,
              enableVisualInspector: DEFAULT_CONFIG.enableVisualInspector,
            })
          }
        >
          <Undo className="w-4 h-4" strokeWidth={1.75} />
          Restaurar
        </button>
        <button type="button" className="his-btn-primary" disabled={saving} onClick={handleSave}>
          {saving ? 'Guardando…' : 'Guardar configuración'}
        </button>
      </div>

      {isAddBedModalOpen && (
        <BedFormModal
          theme={theme}
          onClose={() => setIsAddBedModalOpen(false)}
          onSave={async (bedData) => {
            await addBed(bedData);
            setIsAddBedModalOpen(false);
            onNotify(`Cama ${bedData.code} (${bedData.label}) registrada exitosamente.`, 'success');
          }}
        />
      )}
    </div>
  );
}
