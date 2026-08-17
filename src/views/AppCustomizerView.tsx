import { useState, useEffect } from 'react';
import type { Theme } from '../types';
import {
  useAppConfig,
  DEFAULT_CONFIG,
  applyAppConfigToDom,
  type AppConfig,
  type ThemePreset,
  type FontFamily,
  type IconWeight,
  type IconStyle,
} from '../hooks/useAppConfig';
import { db } from '../lib/firebase';
import { doc, setDoc } from 'firebase/firestore';
import { Palette, Type, Maximize, Activity, Settings2, Undo, Shapes } from '../constants/icons';

interface Props {
  theme: Theme;
  onNotify: (msg: string, type: 'success' | 'error' | 'warning') => void;
}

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
  { id: 'inter', name: 'Inter', desc: 'Moderna (predeterminada)', css: 'Inter, sans-serif' },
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

export function AppCustomizerView({ theme, onNotify }: Props) {
  const { config: globalConfig, loading, error } = useAppConfig();
  const [localConfig, setLocalConfig] = useState<AppConfig>(globalConfig);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!loading) setLocalConfig(globalConfig);
  }, [globalConfig, loading]);

  // Vista previa en vivo de los cambios locales
  useEffect(() => {
    applyAppConfigToDom(localConfig);
    return () => applyAppConfigToDom(globalConfig);
  }, [localConfig, globalConfig]);

  const patch = (partial: Partial<AppConfig>) => {
    setLocalConfig((prev) => ({ ...prev, ...partial }));
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await setDoc(doc(db, 'settings', 'hospital'), localConfig, { merge: true });
      onNotify('Apariencia guardada. Se aplica a todos los usuarios del hospital.', 'success');
    } catch (e) {
      console.error(e);
      onNotify(
        e instanceof Error
          ? `No se pudo guardar: ${e.message}`
          : 'Error al guardar. Verifique permisos de administradora/director y reglas Firestore.',
        'error',
      );
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <p className={`p-8 text-sm ${theme.muted}`}>Cargando configuración de apariencia…</p>;
  }

  return (
    <div className="max-w-4xl mx-auto pb-10 space-y-6">
      <div>
        <h2 className={`text-xl font-bold uppercase tracking-wide flex items-center gap-2 ${theme.text}`}>
          <Settings2 className="w-5 h-5 text-mdc-blue" strokeWidth={1.75} />
          Apariencia global
        </h2>
        <p className={`mt-1 text-sm ${theme.muted}`}>
          Colores, tipografía y escala de la interfaz para todo el hospital. Los cambios se ven al instante; pulse
          Guardar para aplicarlos a todos los usuarios.
        </p>
        {error && (
          <p className="mt-2 text-xs text-amber-700 bg-amber-50 dark:bg-amber-900/30 border border-amber-300 rounded px-3 py-2">
            Aviso: no se pudo leer la configuración remota ({error}). Puede editar y guardar de todos modos.
          </p>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <section className={`rounded-xl border overflow-hidden ${theme.panel}`}>
          <header className={`px-4 py-3 border-b flex items-center gap-2 ${theme.border}`}>
            <Palette className="w-4 h-4 text-mdc-teal" strokeWidth={1.75} />
            <h3 className={`font-bold text-sm uppercase ${theme.text}`}>Tema de color</h3>
          </header>
          <div className="p-4 space-y-2">
            {THEME_OPTIONS.map((t) => {
              const selected = localConfig.themePreset === t.id;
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
              const selected = localConfig.fontFamily === f.id;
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
                  const selected = localConfig.iconWeight === w.id;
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
                  const selected = localConfig.iconStyle === s.id;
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

        <section className={`rounded-xl border overflow-hidden ${theme.panel}`}>
          <header className={`px-4 py-3 border-b flex items-center gap-2 ${theme.border}`}>
            <Maximize className="w-4 h-4 text-mdc-teal" strokeWidth={1.75} />
            <h3 className={`font-bold text-sm uppercase ${theme.text}`}>Accesibilidad</h3>
          </header>
          <div className="p-4 space-y-5">
            <div>
              <div className="flex justify-between items-center mb-2">
                <span className={`font-semibold text-sm ${theme.text}`}>Escala de la interfaz</span>
                <span className="text-sm font-bold text-mdc-blue">{Math.round(localConfig.uiScale * 100)}%</span>
              </div>
              <input
                type="range"
                min={0.8}
                max={1.5}
                step={0.05}
                value={localConfig.uiScale}
                onChange={(e) => patch({ uiScale: parseFloat(e.target.value) })}
                className="w-full accent-[var(--mdc-blue)]"
              />
              <p className={`text-xs mt-2 ${theme.muted}`}>Aumente el tamaño de texto y controles en toda la app.</p>
            </div>
            <label className="flex items-start gap-3 cursor-pointer">
              <input
                type="checkbox"
                className="mt-1 accent-[var(--mdc-teal)]"
                checked={localConfig.animationsEnabled}
                onChange={(e) => patch({ animationsEnabled: e.target.checked })}
              />
              <span>
                <span className={`block font-semibold text-sm ${theme.text}`}>Animaciones</span>
                <span className={`block text-xs ${theme.muted}`}>
                  Desactive para menos movimiento (útil en equipos lentos).
                </span>
              </span>
            </label>
          </div>
        </section>
      </div>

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
          <span className="px-3 py-1.5 rounded-lg bg-mdc-gold/20 text-mdc-navy text-sm font-semibold">Acento oro</span>
          <Activity className="w-8 h-8 text-mdc-teal" />
        </div>
        <p className={`text-sm mt-4 ${theme.text}`}>
          Texto de ejemplo con la tipografía y escala actuales del hospital.
        </p>
      </section>

      <div
        className={`sticky bottom-4 flex flex-wrap justify-end gap-3 p-3 rounded-xl border backdrop-blur shadow-md ${theme.panel}`}
      >
        <button
          type="button"
          className="his-btn-secondary"
          disabled={saving}
          onClick={() => setLocalConfig(DEFAULT_CONFIG)}
        >
          <Undo className="w-4 h-4" strokeWidth={1.75} />
          Restaurar
        </button>
        <button type="button" className="his-btn-primary" disabled={saving} onClick={handleSave}>
          {saving ? 'Guardando…' : 'Guardar para todos'}
        </button>
      </div>
    </div>
  );
}
