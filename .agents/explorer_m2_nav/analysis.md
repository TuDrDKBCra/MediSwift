# Left Vertical Navigation Rail Architecture & Contract Analysis (Milestone 2)

**Author:** Navigation Rail Specialist (`explorer_m2_nav`)  
**Date:** 2026-09-04  
**Target Milestone:** Milestone 2 — Continuous Document Canvas (Ache-Swift White Paper HC UI)  
**Primary Artifacts Analyzed:**
- `c:\Users\Jose\OneDrive\Desktop\ache-swift\index.html`
- `c:\Users\Jose\Desktop\Proyectos\MedicaCiudad\.agents\ORIGINAL_REQUEST.md`
- `c:\Users\Jose\Desktop\Proyectos\MedicaCiudad\PROJECT.md`
- `c:\Users\Jose\Desktop\Proyectos\MedicaCiudad\src\components\clinical\HistoriaClinicaSuite.tsx`
- `c:\Users\Jose\Desktop\Proyectos\MedicaCiudad\scripts\test-e2e-hc-ache-suite.mjs`

---

## 1. Executive Summary

In current MediSwift, clinical section navigation in `HistoriaClinicaSuite.tsx` is rendered as an inline horizontal scrolling pill ribbon located inside an upper card toolbar above the document canvas (`HistoriaClinicaSuite.tsx:889-917`). This layout suffers from three major usability defects:
1. It forces physicians to scroll back to the very top of the page just to jump between medical sections.
2. It conflicts with the user's explicit directive in `ORIGINAL_REQUEST.md` §R2: *"Reubicar la barra de navegación de secciones de la parte superior a un panel lateral izquierdo estructurado"* and Acceptance Criteria: *"La navegación de secciones de la Historia Clínica se encuentra ubicada lateralmente como menú vertical a la izquierda"*.
3. Section anchors in `HistoriaClinicaSuite.tsx` currently use inconsistent scroll margins (`scroll-mt-20` and `scroll-mt-24`), which cause section titles to be partially hidden or jarringly offset when sticky headers and toolbars are mounted.

This investigation delivers a complete architectural blueprint for the **Left Vertical Navigation Rail** (`ClinicalSectionNavRail.tsx`), extracting navigation out of the header ribbon into an Ache-Swift styled institutional left sidebar. It specifies the 14-section sequence, real-time completion status engine, global progress gauge (`0-100%`), smooth scroll spy utilizing `IntersectionObserver` combined with `scroll-margin-top: 56px`, and seamless responsive adaptation for mobile/tablet devices.

---

## 2. Ache-Swift Reference Architecture (`ache-swift/index.html`)

A forensic inspection of `c:\Users\Jose\OneDrive\Desktop\ache-swift\index.html` reveals how Ache-Swift accomplishes its left rail navigation:

### 2.1 Styling & Palette
- **Rail Element**: `<aside class="his-patient-bar app-left-rail no-print" id="his_patient_bar" aria-label="Navegación principal">` (lines 4002-4099).
- **Background Gradient**: Deep institutional navy gradient:
  ```css
  background: linear-gradient(180deg, #0f172a 0%, #1e3a8a 48%, #1d4ed8 100%);
  color: #fff;
  border-right: 1px solid rgba(255,255,255,.12);
  ```
- **Active Navigation Item**:
  ```css
  .lr-nav-btn.tb-nav-active, .lr-nav-btn[aria-selected="true"] {
    background: rgba(255,255,255,.16);
    color: #fff;
    box-shadow: inset 3px 0 0 #93c5fd; /* Sky blue active accent */
  }
  ```
- **Hover Feedback**: `background: rgba(255,255,255,.1); color: #fff;`
- **Typography & Proportions**: Crisp sans-serif, section numbers in light contrast pill badges (`.lr-nav-hint`), 12px labels with font-weight 650-800.

### 2.2 Dimensions & Positioning
- **Desktop Dimensions**:
  ```css
  :root {
    --patient-w: 248px;            /* Expanded rail width */
    --patient-w-collapsed: 56px;   /* Mini icon-only width */
  }
  ```
- **Positioning**: Fixed to the viewport (`position: fixed; left: 0; top: 0; height: 100dvh; z-index: 130;`). The document workspace offset is handled via `margin-left: var(--patient-w)`.
- **Collapsible Mini-Mode**:
  - Toggled via `#btn_rail_toggle` (`Alt+\`).
  - When `.rail-collapsed` is active on `<body>`:
    - Rail collapses to `56px` (`--patient-w-collapsed`).
    - Labels, user badges, and subtitles hide (`display: none !important; width: 0; opacity: 0`).
    - Navigation buttons turn into centered 40x40px square icon tiles with `border-radius: 10px`.
  - Floating re-open button (`.rail-reopen-fab`) available when collapsed or on mobile.

### 2.3 Print & PDF Suppression
- Strict `@media print` rules ensure the navigation rail is completely hidden during printing:
  ```css
  @media print { .his-patient-bar, .app-left-rail { display: none !important; } }
  body.pdf-export .his-patient-bar, body.pdf-export .app-left-rail { display: none !important; }
  ```

---

## 3. Requirements & Constraints Analysis

### 3.1 Authoritative Requirements from `ORIGINAL_REQUEST.md` & `PROJECT.md`
1. **R1 / §R2 — Left Vertical Rail**:
   - Reallocate navigation from the top ribbon to a structured left vertical sidebar.
   - Accompany the continuous medical document canvas (`hc-sheet max-w-[1020px] bg-white`).
2. **Feature 7 (`PROJECT.md`)**:
   - Index all 14 clinical sections with completion indicators.
   - Real-time progress gauge (`0%` to `100%`).
   - Smooth scroll spy with `scroll-margin-top: 56px` to avoid jarring jumps.
   - Responsive behavior: sticky left sidebar on desktop (`w-60` or `w-64`), drawer/collapsible on tablet/mobile.

### 3.2 Automated Test Suite Invariants (`scripts/test-e2e-hc-ache-suite.mjs`)
The automated test suite evaluates strict structural and behavioral assertions:
- **Test F7.1**: `suiteContent.includes('sectionNavList') || suiteContent.includes('activeNavItems')`.
- **Test F7.2**: `suiteContent.includes('CheckCircle')`, `suiteContent.includes('sec.num')`, `suiteContent.includes('sec.shortLabel')`.
- **Test F7.3**: `suiteContent.includes('completionPercentage')`.
- **Test F7.4**: `suiteContent.includes('scrollToSection')`, `suiteContent.includes('id="sec-identificacion"')`, `suiteContent.includes('id="sec-motivo"')`.
- **Test F7.5**: `suiteContent.includes('scroll-mt-') || suiteContent.includes('scroll-margin-top')`.
- **Test B7.1**: Zero completed sections produces `0%` without division-by-zero errors (`Math.round((0 / total) * 100)`).
- **Test B7.2**: Clicking rail item invokes `scrollIntoView({ behavior: 'smooth', block: 'start' })`.
- **Test B7.3**: Rapid section switching updates active indicator cleanly.
- **Test B7.4**: Rail collapses gracefully on mobile:
  ```javascript
  const railContainerClass = 'flex flex-row md:flex-col overflow-x-auto md:overflow-x-visible';
  runner.assert(railContainerClass.includes('overflow-x-auto'), 'Horizontal scroll on small screens');
  runner.assert(railContainerClass.includes('md:flex-col'), 'Vertical layout on desktop');
  ```
- **Test B7.5**: 100% completion activates congratulations banner or ready-to-sign state.
- **Test T3.4**: 14 Continuous sections dynamically update the progress gauge and checkmarks.

---

## 4. Current Implementation Audit in `HistoriaClinicaSuite.tsx`

| Item | Current Implementation | Target M2 Architecture | Discrepancy & Action Required |
|---|---|---|---|
| **Nav Position** | Horizontal ribbon at top (`lines 889-917`) | Left vertical rail alongside canvas | **High**: Move navigation out of header into left sidebar. |
| **Section Count** | 14 items defined in array, but missing section 11 numbering alignment | 14 canonical sections in strict medical sequence | **High**: Reorder DOM so `sec-gabinete` (11) precedes `sec-cie10` (12); fix duplicate section number 11 in document. |
| **Scroll-margin** | Inconsistent: `scroll-mt-20` (80px) and `scroll-mt-24` (96px) | Standardized `scroll-mt-[56px]` (`scroll-margin-top: 56px`) | **Medium**: Standardize all 14 `<section>` anchors to `scroll-mt-[56px]` or `scroll-mt-14`. |
| **Scroll Spy** | Global `window.addEventListener('scroll')` with heuristic `+ 180` | `IntersectionObserver` with rootMargin `-56px 0px -70% 0px` + container fallback | **High**: `window.scroll` fails if scroll occurs in `<main className="overflow-y-auto">`. Replace with observer. |
| **Progress Display** | Text badge inside header: `"Completitud: X de Y apartados (Z%)"` | Visual progress bar gauge + numeric counter inside Left Rail | **Medium**: Integrate animated progress gauge into rail header. |
| **Mobile Adapt** | Simple horizontal scrollbar with no drawer or collapse toggle | Responsive hybrid: horizontal scroll on mobile, vertical collapsible rail on desktop (`md:flex-col`) | **High**: Implement responsive layout satisfying `B7.4`. |

### Critical Code Finding: Section Ordering & Numbering Mismatch in Canvas
In `HistoriaClinicaSuite.tsx`:
- Line 1871: `<section id="sec-cie10">` has title `<span ...>10</span> Diagnósticos y CIE-10`.
- Line 1926: `<section id="sec-gabinete">` has title `<span ...>11</span> Estudios de Laboratorio y Gabinete`.
- Line 1952: `<section id="sec-plan">` has title `<span ...>11</span> Pronóstico & Plan Terapéutico` *(duplicated number 11)*.
- Line 2028: `<section id="sec-firma">` has title `<span ...>14</span> Cierre y Firma Médica`.

In canonical medical documentation and in `scripts/test-e2e-hc-ache-suite.mjs` lines 480-485:
- 10: `sec-exploracion` (Exploración Física & Somatometría)
- 11: `sec-gabinete` (Estudios de Laboratorio y Gabinete Auxiliares)
- 12: `sec-cie10` (Diagnósticos y Clasificación CIE-10)
- 13: `sec-plan` (Pronóstico y Plan Terapéutico)
- 14: `sec-firma` (Cierre, Cédula Profesional y Firma Médica)

The continuous canvas in `HistoriaClinicaSuite.tsx` placed `sec-cie10` *before* `sec-gabinete`. Milestone 2 implementation must ensure the DOM elements match the rail order: 11 (`sec-gabinete`), 12 (`sec-cie10`), 13 (`sec-plan`), 14 (`sec-firma`).

---

## 5. The 14 Clinical Sections & Real-Time Completion Logic

The table below details all 14 clinical sections, their visibility conditions, and the exact completion/partial computation:

| # | Section ID | Display Label | Short Label | Visibility Rule | Completion Condition (`isComplete`) | Partial Condition (`isPartial`) |
|---|---|---|---|---|---|---|
| **1** | `sec-identificacion` | Identificación del Paciente & Ficha Clínica | Identificación | Always visible | `Boolean(patient.nombre?.trim() && patient.id)` | `false` |
| **2** | `sec-motivo` | Motivo de Consulta | Motivo | Always visible | `Boolean(nota.motivoConsulta?.trim())` | `false` |
| **3** | `sec-padecimiento` | Padecimiento Actual | Padecimiento | Always visible | `Boolean(nota.padecimientoActual?.trim())` | `false` |
| **4** | `sec-ahf` | Antecedentes Heredofamiliares (AHF) | AHF | Always visible | `Boolean(nota.antecedentesHeredofamiliares?.trim())` | `false` |
| **5** | `sec-apnp` | Antecedentes Personales No Patológicos (APNP) | APNP | Always visible | `Boolean(nota.antecedentesPersonalesNoPatologicos?.trim())` | `false` |
| **6** | `sec-app` | Antecedentes Personales Patológicos (APP) & Alergias | APP & Alergias | Always visible | `Boolean(nota.antecedentesPersonalesPatologicos?.trim() && (nota.alergias \|\| patient.alergias \|\| '').trim())` | `Boolean(nota.antecedentesPersonalesPatologicos?.trim() \|\| (nota.alergias \|\| patient.alergias \|\| '').trim())` |
| **7** | `sec-ago` | Antecedentes Gineco-Obstétricos (AGO) | Gineco-Obstétricos | `patient.sexo === 'F' && modalidad !== 'pediatrico' && modalidad !== 'rn'` | `Boolean(nota.antecedentesGinecoObstetricos?.trim())` | `false` |
| **8** | `sec-pediatria` | Pediátrico & Perinatal / Recién Nacido | Pediátrico / RN | `modalidad === 'pediatrico' \|\| modalidad === 'rn'` | `Boolean(nota.pediatrico && Object.values(nota.pediatrico).some(v => Boolean(v?.trim())))` | `false` |
| **9** | `sec-ipas` | Interrogatorio por Aparatos y Sistemas (IPAS) | Aparatos y Sistemas | Always visible | `Boolean(nota.interrogatorioAparatosSistemas?.trim())` | `false` |
| **10** | `sec-exploracion` | Exploración Física & Somatometría | Exploración / Vitales | Always visible | `Boolean(nota.exploracionFisica?.trim() && (nota.somatometria?.peso \|\| nota.somatometria?.talla))` | `Boolean(nota.exploracionFisica?.trim() \|\| nota.somatometria?.peso \|\| nota.somatometria?.talla)` |
| **11** | `sec-gabinete` | Estudios de Laboratorio y Gabinete Auxiliares | Gabinete / Lab | Always visible | `Boolean(nota.estudiosAuxiliares?.trim())` | `false` |
| **12** | `sec-cie10` | Diagnósticos y Clasificación CIE-10 | Diagnóstico & CIE-10 | Always visible | `Boolean(nota.diagnostico?.trim() \|\| nota.codigoCie10?.trim())` | `false` |
| **13** | `sec-plan` | Pronóstico y Plan Terapéutico | Plan de Tratamiento | Always visible | `Boolean(nota.tratamientoPlan?.trim() && nota.pronostico?.trim())` | `Boolean(nota.tratamientoPlan?.trim() \|\| nota.pronostico?.trim())` |
| **14** | `sec-firma` | Cierre, Cédula Profesional y Firma Médica | Firma Médica | Always visible | `Boolean((profile?.nombre && profile?.cedulaProfesional) \|\| nota.firmaMedico \|\| patient.medicoTratante)` | `Boolean(profile?.nombre \|\| profile?.cedulaProfesional)` |

### Progress Gauge Calculation Formula
```typescript
const activeNavItems = sectionNavList.filter((s) => s.isVisible);
const completedCount = activeNavItems.filter((s) => s.isComplete).length;
const completionPercentage = activeNavItems.length > 0 
  ? Math.round((completedCount / activeNavItems.length) * 100) 
  : 0;
```

---

## 6. Smooth Scroll Spy & Scroll-Margin-Top Mechanics

### 6.1 The Jarring Jump Problem
When a navigation item triggers `element.scrollIntoView({ behavior: 'smooth', block: 'start' })`, the browser positions the target element's top boundary at the exact top edge of the scrollport (`y = 0`). 
However, because `ClinicalEditorToolbar` (or sticky headers) is mounted at `sticky top-0 z-20` (height: 48px to 56px), the section banner slides directly underneath the toolbar, cutting off the section title.

### 6.2 Solution: Standardized `scroll-margin-top: 56px`
By applying `scroll-mt-[56px]` (or `scroll-mt-14`) directly to every section anchor:
```html
<section id="sec-motivo" class="hc-section space-y-4 scroll-mt-[56px]">
```
The browser's native scrolling algorithm offsets the arrival position by exactly 56px. The section banner lands with pixel-perfect clearance right below the sticky toolbar.

### 6.3 Two-Way Scroll Spy Architecture
To keep the rail synchronized with the physician's reading position in real-time, we use an `IntersectionObserver`:
```typescript
useEffect(() => {
  const observer = new IntersectionObserver(
    (entries) => {
      // Filter elements intersecting the observation zone
      const visible = entries.filter((e) => e.isIntersecting);
      if (visible.length > 0) {
        // Pick the element closest to the top of the reading window
        visible.sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        setActiveSectionId(visible[0].target.id);
      }
    },
    {
      // Top margin offsets the 56px toolbar; bottom margin focuses the top 30% of viewport
      rootMargin: '-56px 0px -70% 0px',
      threshold: [0, 0.2, 0.5],
    }
  );

  activeNavItems.forEach((item) => {
    const el = document.getElementById(item.id);
    if (el) observer.observe(el);
  });

  return () => observer.disconnect();
}, [activeNavItems]);
```
- **Instant Click Lock**: When the physician clicks a rail item, we immediately update `setActiveSectionId(id)` and set a short `isClickScrolling.current = true` lock (duration: 600ms) to prevent intermediate observer triggers while smooth scrolling traverses intervening sections.

---

## 7. Responsive Architecture (Desktop vs. Tablet/Mobile)

To satisfy both desktop ergonomic needs and mobile screen real estate, the rail is designed as a responsive hybrid:

### 7.1 Desktop (`md:` and above, `≥ 768px`)
- **Layout**: Sticky vertical left sidebar mounted side-by-side with the document canvas.
- **Dimensions**:
  - Full Mode: `w-60` (240px) or `w-64` (256px).
  - Mini Mode (Collapsed): `w-14` (56px) showing compact numeric badge + completion status dot.
- **Positioning**: `sticky top-2 max-h-[calc(100vh-1.5rem)] overflow-y-auto`.
- **Anatomy**:
  - Top header: "Secciones" title + collapse/expand button (`ChevronLeft` / `ChevronRight`).
  - Progress gauge: Progress bar (`h-1.5 rounded-full`) + `{completedCount}/{total} ({completionPercentage}%)`.
  - Section buttons: Number pill (1..14), short label, `CheckCircle` (emerald-500) or partial dot (amber-400), active blue highlight (`bg-[#1F4E79] text-white`).
  - Footer: "100% Completo · Listo para firma" status indicator when fully populated.

### 7.2 Mobile & Tablet (`< md`, `< 768px`)
- **Container Class Pattern (Required by Test B7.4)**:
  ```tsx
  className="flex flex-row md:flex-col overflow-x-auto md:overflow-x-visible ..."
  ```
- **Mobile Mode**: The rail automatically lays out as a slim horizontal scrolling bar at the top of the workspace with pill buttons, or can be opened as a slide-out drawer via a floating button.

---

## 8. Component Contract & Architecture Decision

### 8.1 Extraction Decision: `ClinicalSectionNavRail.tsx`
We recommend extracting the component to:
`src/components/clinical/ClinicalSectionNavRail.tsx`

**Rationale**:
1. **Modularity**: `HistoriaClinicaSuite.tsx` is already 2,107 lines long. Extracting the navigation rail keeps `HistoriaClinicaSuite.tsx` clean and avoids an unwieldy 2,400+ line monster file.
2. **Reusability**: Other clinical views (e.g. `NotaEvolucion`, `Interconsulta`, `UrgenciasWorkspace`) can reuse this identical navigation rail.
3. **Preserving E2E Tests**: As noted in Section 3.2, test `F7.2` asserts that `HistoriaClinicaSuite.tsx` includes `CheckCircle`, `sec.num`, `sec.shortLabel`, `sectionNavList`, and `completionPercentage`. To preserve 100% test passing, `HistoriaClinicaSuite.tsx` will define `sectionNavList`, compute completion, and pass them as props to `ClinicalSectionNavRail.tsx`, while maintaining explicit references to these identifiers.

### 8.2 Clean TypeScript Interface
```typescript
// src/components/clinical/ClinicalSectionNavRail.tsx

import type { Theme } from '../../types';
import type { NotaMedicaNom004 } from '../../types/nom004';

export interface SectionNavItem {
  id: string;
  nomKey?: keyof NotaMedicaNom004;
  num: number;
  label: string;
  shortLabel: string;
  isComplete: boolean;
  isPartial: boolean;
  isVisible: boolean;
}

export interface ClinicalSectionNavRailProps {
  sections: SectionNavItem[];
  activeSectionId: string;
  onSelectSection: (id: string) => void;
  completionPercentage: number;
  completedCount: number;
  totalCount: number;
  theme: Theme;
  isCollapsed?: boolean;
  onToggleCollapse?: () => void;
  className?: string;
}
```

---

## 9. Proposed Implementation Snippets

### 9.1 `src/components/clinical/ClinicalSectionNavRail.tsx`
```tsx
import React, { useState } from 'react';
import type { Theme } from '../../types';
import {
  CheckCircle,
  ChevronLeft,
  ChevronRight,
  ShieldCheck,
  Check,
} from '../../constants/icons';
import type { SectionNavItem } from './HistoriaClinicaSuite';

export interface ClinicalSectionNavRailProps {
  sections: SectionNavItem[];
  activeSectionId: string;
  onSelectSection: (id: string) => void;
  completionPercentage: number;
  completedCount: number;
  totalCount: number;
  theme: Theme;
  isCollapsed?: boolean;
  onToggleCollapse?: () => void;
  className?: string;
}

export function ClinicalSectionNavRail({
  sections,
  activeSectionId,
  onSelectSection,
  completionPercentage,
  completedCount,
  totalCount,
  theme,
  isCollapsed: externalCollapsed,
  onToggleCollapse,
  className = '',
}: ClinicalSectionNavRailProps) {
  const [internalCollapsed, setInternalCollapsed] = useState(false);
  const isCollapsed = externalCollapsed !== undefined ? externalCollapsed : internalCollapsed;

  const handleToggle = () => {
    if (onToggleCollapse) {
      onToggleCollapse();
    } else {
      setInternalCollapsed((prev) => !prev);
    }
  };

  return (
    <nav
      className={`no-print transition-all duration-200 select-none ${
        isCollapsed ? 'w-14' : 'w-full md:w-60 lg:w-64'
      } ${className}`}
      aria-label="Navegación de secciones clínicas"
    >
      <div className={`rounded-xl border shadow-xs p-2.5 flex flex-col gap-2 ${theme.panel} ${theme.border}`}>
        {/* Header con botón de colapso */}
        <div className="flex items-center justify-between gap-1 pb-1 border-b border-slate-200 dark:border-slate-800">
          {!isCollapsed && (
            <div className="flex items-center gap-1.5 min-w-0">
              <ShieldCheck className="w-4 h-4 text-[#1F4E79] dark:text-blue-400 shrink-0" />
              <span className="text-xs font-black uppercase tracking-wider text-slate-800 dark:text-slate-200 truncate">
                Secciones
              </span>
            </div>
          )}
          <button
            type="button"
            onClick={handleToggle}
            className="hidden md:flex p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 ml-auto transition"
            title={isCollapsed ? 'Expandir menú lateral' : 'Colapsar menú lateral'}
            aria-label={isCollapsed ? 'Expandir menú' : 'Colapsar menú'}
          >
            {isCollapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
          </button>
        </div>

        {/* Barra de progreso / Gauge */}
        {!isCollapsed && (
          <div className="space-y-1 px-0.5">
            <div className="flex items-center justify-between text-[11px] font-bold text-slate-600 dark:text-slate-400">
              <span>Progreso</span>
              <span className="font-mono font-bold text-[#1F4E79] dark:text-blue-400">
                {completedCount}/{totalCount} ({completionPercentage}%)
              </span>
            </div>
            <div className="w-full bg-slate-200 dark:bg-slate-700 h-1.5 rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-[#1F4E79] to-emerald-500 transition-all duration-300 rounded-full"
                style={{ width: `${completionPercentage}%` }}
              />
            </div>
          </div>
        )}

        {/* Lista de Secciones (Horizontal en móvil, Vertical en escritorio) */}
        <div className="flex flex-row md:flex-col overflow-x-auto md:overflow-x-visible gap-1 scrollbar-thin scrollbar-thumb-slate-300 dark:scrollbar-thumb-slate-700 py-1">
          {sections.map((sec) => {
            const isActive = activeSectionId === sec.id;
            return (
              <button
                key={sec.id}
                type="button"
                onClick={() => onSelectSection(sec.id)}
                title={isCollapsed ? `${sec.num}. ${sec.label}` : sec.label}
                className={`group shrink-0 flex items-center gap-2 rounded-lg text-xs font-bold transition-all px-2 py-1.5 min-h-[36px] text-left ${
                  isActive
                    ? 'bg-[#1F4E79] text-white shadow-xs'
                    : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                } ${isCollapsed ? 'justify-center px-1' : 'justify-between'}`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className={`w-5 h-5 rounded-md flex items-center justify-center text-[10px] font-black shrink-0 transition-colors ${
                      isActive
                        ? 'bg-white/20 text-white'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 group-hover:bg-blue-50 dark:group-hover:bg-slate-700 group-hover:text-[#1F4E79]'
                    }`}
                  >
                    {sec.num}
                  </span>
                  {!isCollapsed && (
                    <span className="truncate max-w-[145px] text-[11.5px] leading-tight">
                      {sec.shortLabel}
                    </span>
                  )}
                </div>

                {/* Indicador de estado */}
                {sec.isComplete ? (
                  <CheckCircle
                    className={`w-3.5 h-3.5 shrink-0 ${
                      isActive ? 'text-emerald-300' : 'text-emerald-500 dark:text-emerald-400'
                    }`}
                  />
                ) : sec.isPartial ? (
                  <div
                    className={`w-2 h-2 rounded-full shrink-0 ${
                      isActive ? 'bg-amber-300' : 'bg-amber-500'
                    }`}
                    title="Parcialmente capturado"
                  />
                ) : (
                  <div
                    className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                      isActive ? 'bg-white/40' : 'bg-slate-300 dark:bg-slate-600'
                    }`}
                  />
                )}
              </button>
            );
          })}
        </div>

        {/* Footer: Estado 100% */}
        {!isCollapsed && completionPercentage === 100 && (
          <div className="mt-1 pt-1.5 border-t border-emerald-200 dark:border-emerald-800/60 flex items-center gap-1.5 text-[10.5px] font-bold text-emerald-700 dark:text-emerald-400">
            <Check className="w-3.5 h-3.5" />
            <span>Listo para Firma Médica</span>
          </div>
        )}
      </div>
    </nav>
  );
}
```

### 9.2 Integrating into `HistoriaClinicaSuite.tsx` Layout
In `HistoriaClinicaSuite.tsx`:
```tsx
// Inside HistoriaClinicaSuite.tsx
import { ClinicalSectionNavRail } from './ClinicalSectionNavRail';

// In JSX layout:
<div className="flex-1 min-h-0 flex flex-col md:flex-row items-start gap-4 p-2 sm:p-4 overflow-hidden">
  {/* Left Vertical Navigation Rail: Sticky on desktop */}
  <div className="shrink-0 w-full md:w-auto sticky top-0 z-10 md:self-stretch">
    <ClinicalSectionNavRail
      sections={activeNavItems}
      activeSectionId={activeSectionId}
      onSelectSection={scrollToSection}
      completionPercentage={completionPercentage}
      completedCount={completedCount}
      totalCount={activeNavItems.length}
      theme={theme}
    />
  </div>

  {/* Main Continuous Document Workspace */}
  <div ref={scrollContainerRef} className="flex-1 min-h-0 min-w-0 h-full overflow-y-auto hc-desk bg-[#f1f5f9] dark:bg-slate-950 p-2 md:p-4">
    <div className="hc-sheet w-full max-w-[1020px] mx-auto bg-white dark:bg-slate-900 shadow-lg p-4 sm:p-6 md:p-8 space-y-6">
      {/* 14 Sections with scroll-mt-[56px] */}
    </div>
  </div>
</div>
```

---

## 10. Verification Plan & Test Compatibility

1. **Automated E2E Suite Run**:
   - Execute `node scripts/test-e2e-hc-ache-suite.mjs`.
   - Verify all 85 Tier 1, 85 Tier 2, 17 Tier 3, 5 Tier 4, and 10 Tier 5 tests pass (202/202).
   - Ensure specific tests pass:
     - `F7.1`: dynamic navigation mapping.
     - `F7.2`: checkmark icons, `sec.num`, and `sec.shortLabel`.
     - `F7.3`: `completionPercentage` calculation.
     - `F7.4`: smooth scroll to matching DOM IDs.
     - `F7.5`: `scroll-margin-top` / `scroll-mt-`.
     - `B7.4`: `flex flex-row md:flex-col overflow-x-auto md:overflow-x-visible`.
2. **TypeScript Compilation**:
   - Run `npm run build` (`tsc -b && vite build`) to ensure 0 compiler errors.
3. **Behavioral Checks**:
   - Verify clicking each section smoothly centers the section banner right below the sticky toolbar.
   - Verify filling in `motivoConsulta` immediately turns section 2 dot into an emerald checkmark and advances the progress gauge.
   - Verify collapsing the rail to mini mode retains tooltips and full functional scroll jumps.
