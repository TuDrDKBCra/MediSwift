import { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { useExclusiveOverlay } from '../hooks/useExclusiveOverlay';
import type { Patient, Theme } from '../types';
import type { AppSection } from '../constants/navigation';
import { APP_SECTIONS, ACCOUNT_SECTIONS } from '../constants/navigation';
import { displayFolio } from '../utils/patientFolio';
import { ageLabel } from '../utils/patientAge';
import { prioridadStyles } from '../theme/hospitalTheme';
import { FOCUS_RING } from './insurance/engine/focus';
import type { SegurosShortcut, SegurosShortcutTab } from '../utils/segurosShortcuts';
import {
  Search,
  User,
  ArrowRight,
  X,
  Plus,
  Bed,
  Moon,
  Sun,
  Keyboard,
  Building2,
  LayoutGrid,
  Zap,
} from '../constants/icons';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  patients: Patient[];
  theme: Theme;
  isDark?: boolean;
  allowedSections?: AppSection[];
  onSelectPatient: (patientId: string) => void;
  onNavigateSection: (section: AppSection) => void;
  /** Accesos a Seguros > Informes / Plantillas (ya filtrados por rol). */
  segurosShortcuts?: SegurosShortcut[];
  onNavigateSegurosTab?: (tab: SegurosShortcutTab) => void;
  onNewPatient?: () => void;
  onToggleTheme?: () => void;
  onOpenAccessibility?: () => void;
  onOpenHospitalBranding?: () => void;
}

type PaletteItemType = 'patient' | 'module' | 'action';

interface PaletteItem {
  id: string;
  type: PaletteItemType;
  title: string;
  subtitle?: string;
  badge?: string;
  badgeClass?: string;
  icon?: any;
  shortcut?: string;
  patient?: Patient;
  section?: AppSection;
  segurosTab?: SegurosShortcutTab;
  keywords?: string;
  actionKey?: string;
}

export function CommandPalette({
  isOpen,
  onClose,
  patients,
  theme,
  isDark,
  allowedSections,
  onSelectPatient,
  onNavigateSection,
  segurosShortcuts = [],
  onNavigateSegurosTab,
  onNewPatient,
  onToggleTheme,
  onOpenAccessibility,
  onOpenHospitalBranding,
}: Props) {
  const [query, setQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState<'all' | 'patient' | 'module' | 'action'>('all');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const paletteRef = useRef<HTMLDialogElement>(null);
  const pressedOutsideRef = useRef(false);

  useEffect(() => {
    if (isOpen) {
      setQuery('');
      setActiveFilter('all');
      setSelectedIndex(0);
      setTimeout(() => inputRef.current?.focus(), 40);
    }
  }, [isOpen]);

  // Acciones Rápidas predefinidas del Hospital
  const quickActions: PaletteItem[] = useMemo(() => [
    {
      id: 'action-new-patient',
      type: 'action',
      title: 'Registrar nuevo paciente',
      subtitle: 'Recepción, triage y apertura de folio de ingreso',
      badge: 'Acción',
      icon: Plus,
      shortcut: 'Alt + N',
      actionKey: 'new_patient',
    },
    {
      id: 'action-census',
      type: 'action',
      title: 'Consultar censo y camas',
      subtitle: 'Ver disponibilidad y estado de camas hospitalarias',
      badge: 'Camas',
      icon: Bed,
      shortcut: 'Alt + C',
      actionKey: 'census_beds',
    },
    {
      id: 'action-toggle-theme',
      type: 'action',
      title: isDark ? 'Cambiar a modo claro' : 'Cambiar a modo nocturno / oscuro',
      subtitle: 'Alternar contraste visual y paleta de colores',
      badge: 'Tema',
      icon: isDark ? Sun : Moon,
      shortcut: 'Alt + T',
      actionKey: 'toggle_theme',
    },
    {
      id: 'action-a11y',
      type: 'action',
      title: 'Accesibilidad y atajos de teclado',
      subtitle: 'Configurar tamaño de fuente, alto contraste y atajos de teclado',
      badge: 'Atajos',
      icon: Keyboard,
      shortcut: '?',
      actionKey: 'open_a11y',
    },
    {
      id: 'action-hospital-branding',
      type: 'action',
      title: 'Marca del hospital',
      subtitle: 'Logos, íconos y miniaturas institucionales (aplica a todo el hospital)',
      badge: 'Config',
      icon: Building2,
      actionKey: 'open_hospital_branding',
    },
  ], [isDark]);

  // Módulos HIS disponibles para el usuario
  const allModules: PaletteItem[] = useMemo(() => {
    const list = [...APP_SECTIONS, ...ACCOUNT_SECTIONS];
    const modules: PaletteItem[] = list
      .filter((m) => !allowedSections || allowedSections.includes(m.id))
      .map((m) => ({
        id: `module-${m.id}`,
        type: 'module' as PaletteItemType,
        title: m.label,
        subtitle: `Ir al módulo de ${m.label}`,
        badge: 'Módulo',
        icon: m.icon,
        section: m.id,
      }));
    // Subpestañas de Seguros permitidas para el rol (Informes / Plantillas) justo después de «Seguros».
    const segurosIcon = list.find((m) => m.id === 'aseguradoras')?.icon;
    const subtabs: PaletteItem[] = onNavigateSegurosTab
      ? segurosShortcuts.map((sc) => ({
          id: `module-seguros-${sc.tab}`,
          type: 'module' as PaletteItemType,
          title: sc.label,
          subtitle: sc.hint,
          badge: 'Módulo',
          icon: segurosIcon,
          section: 'aseguradoras' as AppSection,
          segurosTab: sc.tab,
          keywords: sc.keywords,
        }))
      : [];
    const at = modules.findIndex((m) => m.section === 'aseguradoras');
    return at < 0 ? modules : [...modules.slice(0, at + 1), ...subtabs, ...modules.slice(at + 1)];
  }, [allowedSections, segurosShortcuts, onNavigateSegurosTab]);

  // Pacientes formateados
  const patientItems: PaletteItem[] = useMemo(() => {
    return patients
      .filter((p) => !p.anulado)
      .map((p) => ({
        id: `patient-${p.id}`,
        type: 'patient' as PaletteItemType,
        title: p.nombre,
        subtitle: `${displayFolio(p)} · ${ageLabel(p)} · ${p.aseguradora || 'Particular'}${p.camaLabel ? ` · Cama ${p.camaLabel}` : ''}`,
        badge: p.prioridad,
        badgeClass: prioridadStyles[p.prioridad],
        icon: User,
        patient: p,
      }));
  }, [patients]);

  // Filtrado reactivo de elementos
  const filteredItems = useMemo(() => {
    const q = query.trim().toLowerCase();

    const matchesQuery = (item: PaletteItem) => {
      if (!q) return true;
      if (item.title.toLowerCase().includes(q)) return true;
      if (item.subtitle && item.subtitle.toLowerCase().includes(q)) return true;
      if (item.keywords && item.keywords.toLowerCase().includes(q)) return true;
      if (item.patient) {
        const p = item.patient;
        const curp = ((p as { curp?: string }).curp || '').toLowerCase();
        const folio = displayFolio(p).toLowerCase();
        const idMatch = (p.id || '').toLowerCase();
        const diag = (typeof p.diagnostico === 'string' ? p.diagnostico : '').toLowerCase();
        if (curp.includes(q) || folio.includes(q) || idMatch.includes(q) || diag.includes(q)) return true;
      }
      return false;
    };

    let items: PaletteItem[] = [];

    if (activeFilter === 'all') {
      const matchedPatients = patientItems.filter(matchesQuery);
      const matchedModules = allModules.filter(matchesQuery);
      const matchedActions = quickActions.filter(matchesQuery);

      if (q) {
        items = [...matchedPatients.slice(0, 8), ...matchedModules.slice(0, 4), ...matchedActions.slice(0, 3)];
      } else {
        items = [
          ...matchedActions.slice(0, 3),
          ...matchedModules.slice(0, 4),
          ...matchedPatients.slice(0, 6),
        ];
      }
    } else if (activeFilter === 'patient') {
      items = patientItems.filter(matchesQuery).slice(0, 15);
    } else if (activeFilter === 'module') {
      items = allModules.filter(matchesQuery);
    } else if (activeFilter === 'action') {
      items = quickActions.filter(matchesQuery);
    }

    return items;
  }, [query, activeFilter, patientItems, allModules, quickActions]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [filteredItems]);

  const handleSelectItem = (item: PaletteItem) => {
    if (item.type === 'patient' && item.patient) {
      onSelectPatient(item.patient.id);
      onClose();
    } else if (item.type === 'module' && item.segurosTab && onNavigateSegurosTab) {
      onNavigateSegurosTab(item.segurosTab);
      onClose();
    } else if (item.type === 'module' && item.section) {
      onNavigateSection(item.section);
      onClose();
    } else if (item.type === 'action') {
      if (item.actionKey === 'new_patient' && onNewPatient) {
        onNewPatient();
      } else if (item.actionKey === 'census_beds') {
        onNavigateSection('pacientes');
      } else if (item.actionKey === 'toggle_theme' && onToggleTheme) {
        onToggleTheme();
      } else if (item.actionKey === 'open_a11y' && onOpenAccessibility) {
        onOpenAccessibility();
      } else if (item.actionKey === 'open_hospital_branding' && onOpenHospitalBranding) {
        onOpenHospitalBranding();
      }
      onClose();
    }
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!isOpen) return;

      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelectedIndex((prev) => (filteredItems.length === 0 ? 0 : (prev + 1) % filteredItems.length));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedIndex((prev) =>
          filteredItems.length === 0 ? 0 : (prev - 1 + filteredItems.length) % filteredItems.length,
        );
      } else if (e.key === 'Enter') {
        e.preventDefault();
        if (filteredItems[selectedIndex]) {
          handleSelectItem(filteredItems[selectedIndex]);
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, filteredItems, selectedIndex, onClose]);

  useEffect(() => {
    if (!listRef.current) return;
    const selectedEl = listRef.current.querySelector(`[data-index="${selectedIndex}"]`) as HTMLElement | null;
    if (selectedEl) {
      selectedEl.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
  }, [selectedIndex]);


  const closePalette = useCallback(() => onClose(), [onClose]);
  useExclusiveOverlay('command-palette', isOpen, closePalette);

  useEffect(() => {
    const dlg = paletteRef.current;
    if (!dlg) return;
    if (isOpen) {
      if (!dlg.open) {
        try {
          dlg.showModal();
        } catch {
          dlg.setAttribute('open', '');
        }
      }
      inputRef.current?.focus();
    } else if (dlg.open) {
      dlg.close();
    }
  }, [isOpen]);

  const isPointerOutsideDialog = (e: React.PointerEvent<HTMLDialogElement>, dlg: HTMLDialogElement) => {
    const r = dlg.getBoundingClientRect();
    return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
  };

  if (!isOpen) return null;

  return (
    <dialog
      ref={paletteRef}
      className="ms-native-dialog animate-in fade-in duration-150 motion-reduce:animate-none"
      aria-label="Comando global de búsqueda MediSwift"
      onCancel={(e) => {
        e.preventDefault();
        closePalette();
      }}
      onPointerDown={(e) => {
        if (paletteRef.current) {
          pressedOutsideRef.current = isPointerOutsideDialog(e, paletteRef.current);
        }
      }}
      onPointerUp={(e) => {
        if (pressedOutsideRef.current && paletteRef.current && isPointerOutsideDialog(e, paletteRef.current)) {
          closePalette();
        }
        pressedOutsideRef.current = false;
      }}
    >
      <div
        className={`w-full max-w-2xl max-h-[min(88vh,calc(100dvh-5rem))] rounded-[2px] border shadow-2xl overflow-hidden flex flex-col min-h-0 ${theme.panel} ${theme.border}`}
      >
        {/* Barra de Búsqueda Protagonista */}
        <div className="flex items-center gap-3 px-4 py-3 border-b border-[var(--ms-border)] bg-[var(--ms-surface-alt)] focus-within:ring-2 focus-within:ring-inset focus-within:ring-[var(--ms-primary)]">
          <Search className="w-5 h-5 text-[var(--ms-primary)] dark:text-[var(--ms-primary-dark)] shrink-0" />
          <input
            ref={inputRef}
            type="text"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar paciente, folio, módulo o acción rápida…"
            aria-label="Buscar paciente, folio, módulo o acción rápida"
            className="flex-1 bg-transparent border-none focus-visible:outline-none text-sm sm:text-base font-medium text-[var(--ms-text)] placeholder:text-[var(--ms-muted)]"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="p-1 rounded-md text-slate-400 hover:text-slate-600 dark:hover:text-white min-h-[44px] min-w-[44px] flex items-center justify-center"
              title="Limpiar búsqueda"
              aria-label="Limpiar búsqueda"
            >
              <X className="w-4 h-4" />
            </button>
          )}
          <span className="hidden sm:inline-block px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-800 text-[10px] font-mono text-slate-500 border border-slate-300 dark:border-slate-700">
            ESC
          </span>
        </div>

        {/* Chips de Categoría Rápida */}
        <div className="px-3 py-2 border-b border-slate-200/80 dark:border-slate-800/80 flex items-center gap-1.5 bg-slate-100/60 dark:bg-slate-900/20 overflow-x-auto text-xs no-scrollbar">
          <button
            type="button"
            onClick={() => setActiveFilter('all')}
            className={`px-3 py-2 min-h-[44px] rounded-lg font-bold text-xs transition ${FOCUS_RING} whitespace-nowrap ${
              activeFilter === 'all'
                ? 'bg-blue-600 text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-800'
            }`}
          >
            Todos los resultados
          </button>
          <button
            type="button"
            onClick={() => setActiveFilter('patient')}
            className={`px-3 py-2 min-h-[44px] rounded-lg font-bold text-xs transition ${FOCUS_RING} flex items-center gap-1.5 whitespace-nowrap ${
              activeFilter === 'patient'
                ? 'bg-blue-600 text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-800'
            }`}
          >
            <User className="w-3.5 h-3.5" />
            <span>Pacientes ({patientItems.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveFilter('module')}
            className={`px-3 py-2 min-h-[44px] rounded-lg font-bold text-xs transition ${FOCUS_RING} flex items-center gap-1.5 whitespace-nowrap ${
              activeFilter === 'module'
                ? 'bg-blue-600 text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-800'
            }`}
          >
            <LayoutGrid className="w-3.5 h-3.5" />
            <span>Módulos y Servicios ({allModules.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveFilter('action')}
            className={`px-3 py-2 min-h-[44px] rounded-lg font-bold text-xs transition ${FOCUS_RING} flex items-center gap-1.5 whitespace-nowrap ${
              activeFilter === 'action'
                ? 'bg-blue-600 text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-800'
            }`}
          >
            <Zap className="w-3.5 h-3.5" />
            <span>Acciones Rápidas</span>
          </button>
        </div>

        {/* Lista de Resultados Unificada */}
        <div ref={listRef} className="flex-1 min-h-0 max-h-[62vh] overflow-y-auto overscroll-contain p-2 space-y-1">
          {filteredItems.length === 0 ? (
            <div className="p-10 text-center text-xs text-slate-500 space-y-2">
              <Search className="w-8 h-8 mx-auto opacity-30 mb-1 text-slate-400" />
              <p className="font-bold text-sm text-slate-700 dark:text-slate-300">
                No se encontraron resultados para &ldquo;{query}&rdquo;
              </p>
              <p className="text-slate-400">
                Intente buscar por nombre de paciente, folio, nombre de módulo o acción disponible.
              </p>
            </div>
          ) : (
            filteredItems.map((item, idx) => {
              const isSelected = idx === selectedIndex;
              const Icon = item.icon || ArrowRight;

              return (
                <button
                  key={item.id}
                  type="button"
                  data-index={idx}
                  onClick={() => handleSelectItem(item)}
                  onMouseEnter={() => setSelectedIndex(idx)}
                  aria-label={item.segurosTab ? item.title : undefined}
                  aria-describedby={item.segurosTab && item.subtitle ? `${item.id}-hint` : undefined}
                  className={`w-full text-left p-2.5 sm:p-3 min-h-[44px] rounded-xl transition flex items-center justify-between gap-3 ${FOCUS_RING} ${
                    isSelected
                      ? 'bg-blue-600 text-white shadow-sm ring-1 ring-white/20'
                      : 'hover:bg-slate-100 dark:hover:bg-slate-800/80 text-slate-800 dark:text-slate-200'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <div
                      className={`p-2 rounded-lg shrink-0 ${
                        isSelected
                          ? 'bg-white/20 text-white'
                          : item.type === 'patient'
                            ? 'bg-blue-100 dark:bg-blue-900/40 text-blue-600 dark:text-cyan-400'
                            : item.type === 'module'
                              ? 'bg-indigo-100 dark:bg-indigo-900/40 text-indigo-600 dark:text-indigo-400'
                              : 'bg-emerald-100 dark:bg-emerald-900/40 text-emerald-600 dark:text-emerald-400'
                      }`}
                    >
                      <Icon className="w-4 h-4" strokeWidth={2} />
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap mb-0.5">
                        <span className="font-bold text-sm truncate leading-snug">
                          {item.title}
                        </span>

                        {item.type === 'patient' && item.badge && (
                          <span
                            className={`px-2 py-0.2 rounded-full text-[10px] font-black ${
                              isSelected ? 'bg-white/20 text-white' : item.badgeClass
                            }`}
                          >
                            {item.badge}
                          </span>
                        )}

                        {item.type !== 'patient' && item.badge && (
                          <span
                            className={`text-[10px] font-bold px-1.5 py-0.2 rounded ${
                              isSelected
                                ? 'bg-white/20 text-white'
                                : 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                            }`}
                          >
                            {item.badge}
                          </span>
                        )}
                      </div>

                      {item.subtitle && (
                        <p
                          id={`${item.id}-hint`}
                          className={`text-xs truncate ${
                            isSelected ? 'text-blue-100' : 'text-slate-500 dark:text-slate-400'
                          }`}
                        >
                          {item.subtitle}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {item.shortcut && (
                      <kbd
                        className={`hidden sm:inline-block px-1.5 py-0.5 rounded text-[10px] font-mono ${
                          isSelected
                            ? 'bg-white/20 text-white border border-white/30'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-500 border border-slate-200 dark:border-slate-700'
                        }`}
                      >
                        {item.shortcut}
                      </kbd>
                    )}
                    <div
                      className={`p-1 rounded-lg ${
                        isSelected ? 'text-white' : 'text-slate-400'
                      }`}
                    >
                      <ArrowRight className="w-4 h-4" />
                    </div>
                  </div>
                </button>
              );
            })
          )}
        </div>

        {/* Pie de Atajos y Ayuda */}
        <div className="px-4 py-2.5 bg-slate-50 dark:bg-slate-900/70 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500">
          <div className="flex items-center gap-3">
            <span>
              <kbd className="px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-800 font-mono text-[10px]">↑</kbd>{' '}
              <kbd className="px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-800 font-mono text-[10px]">↓</kbd> Navegar
            </span>
            <span>
              <kbd className="px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-800 font-mono text-[10px]">Enter</kbd> Abrir
            </span>
          </div>
          <span className="text-[11px] font-medium hidden sm:inline">
            MediSwift Omnisearch
          </span>
        </div>
      </div>
    </dialog>
  );
}
