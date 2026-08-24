# Multi-Device Simulator, WCAG 2.2 Touch-Target Accessibility Auditing, & Mock Component Sandbox Specification

**Document Version**: 1.0.0  
**Target File**: `public/ui-design-studio.html`  
**Host Application**: MediSwift Hospital (Ache-Swift HIS)  
**Authoritative Sources**: `ORIGINAL_REQUEST.md`, WCAG 2.2 Recommendation (W3C), Apple Human Interface Guidelines (Touch Targets), Google Material Design 3 (Accessibility Guidelines), NOM-004-SSA3-2012 / NOM-016-SSA3-2012 Clinical Standards.

---

## 1. Executive Summary & Specification Scope

The **UI Design Studio** (`public/ui-design-studio.html`) is a standalone, browser-executable, zero-dependency engineering and design workbench designed for MediSwift Hospital. It empowers developers, designers, and clinical administrators to:

1. **Simulate Multi-Device Viewports**: Dynamically render clinical workflows inside authentic hardware bezels across Desktop (1440×900), Tablet (768×1024), and Mobile (375×812) viewports with orientation toggling, canvas scaling, and fluid drag-to-resize handles.
2. **Audit Touch-Target Ergonomics (WCAG 2.2 Live Engine)**: Scan and annotate all interactive elements against WCAG 2.2 SC 2.5.8 (Target Size Minimum $\ge 24\times24\text{px}$) and touch-screen accessibility standards ($\ge 44\times44\text{px}$), displaying real-time dimension badges, a compliance scorecard, and an instantaneous one-click auto-fix density toggle.
3. **Interact with Clinical Component Sandboxes**: Test 5 interactive mock medical components faithfully modeling Medi-Swift hospital operations:
   - *Patient Vital Monitor*: Dynamic real-time ECG waveform canvas, vital signs, arrhythmia selector, and alarm silence.
   - *Medication Dispenser / Prescriptions Checklist*: Status pill workflows, dosage selectors, and 5-Rights electronic dispense verification modal.
   - *Bedside Clinical Chart (SOAP Note Editor)*: Tabbed SOAP navigation, 1-click clinical symptom chips, and NOM-004 note save simulation.
   - *Shift Roster & Staff Schedule*: Ward shift boards, role badges, bed reassignments, and live nurse-to-patient ratio indicators.
   - *Emergency Alert & Code Blue Banner*: High-urgency flashing alarms, Web Audio synthesized chimes, response team triggers, and resolution dialogs.
4. **Guarantee Standalone Integrity & E2E Testability**: 100% client-side execution with zero runtime build dependencies, inline resilient SVG assets, and a fully typed `window.DesignStudio` test API with strict `data-testid` attributes.

---

## 2. System Architecture & Core Design Principles

```
+--------------------------------------------------------------------------------------------------+
|                                    UI DESIGN STUDIO HOST                                         |
|  +-----------------------+ +-------------------------+ +--------------------------------------+  |
|  | Studio Header & Tools | | Device & Zoom Toolbar   | | WCAG 2.2 Audit & Scorecard HUD       |  |
|  +-----------------------+ +-------------------------+ +--------------------------------------+  |
|  +--------------------------------------------------------------------------------------------+  |
|  | Multi-Device Simulator Viewport Canvas (Centered & Scaled)                                 |  |
|  |  +--------------------------------------------------------------------------------------+  |  |
|  |  | Device Bezel Frame (Mobile Notch / Tablet / Desktop Browser Bar)                      |  |  |
|  |  |  +--------------------------------------------------------------------------------+  |  |  |
|  |  |  | Active Clinical Component Sandbox                                              |  |  |  |
|  |  |  |  [Vital Monitor] [Medication Checklist] [SOAP Note] [Roster] [Emergency Alert]   |  |  |  |
|  |  |  +--------------------------------------------------------------------------------+  |  |  |
|  |  |  +--------------------------------------------------------------------------------+  |  |  |
|  |  |  | WCAG 2.2 Live Overlay Layer (Pass ✓ / Warn ⚠ / Fail ✗ Badges + Outlines)         |  |  |  |
|  |  |  +--------------------------------------------------------------------------------+  |  |  |
|  |  +--------------------------------------------------------------------------------------+  |  |
|  |  [East Handle] [South Handle] [South-East Diagonal Handle]                                 |  |
|  +--------------------------------------------------------------------------------------------+  |
|  +--------------------------------------------------------------------------------------------+  |
|  | Global Testability API: window.DesignStudio (State, Setters, Getters, Event Hooks)          |  |
+--+--------------------------------------------------------------------------------------------+--+
```

### 2.1 Core Architectural Requirements
1. **Zero External Runtime Dependencies**: Standalone single-file HTML/CSS/JS. No CDN crashes if offline or blocked. All icons rendered via inline SVG paths.
2. **Persistence Engine**: Automatically synchronize state (selected device, orientation, scale, a11y audit mode, auto-fix density, active sandbox component) to `localStorage.getItem('mediswift_design_studio_state')`.
3. **Frame Isolation**: Viewport container uses CSS container queries (`container-type: inline-size`) and custom variables so components automatically adapt dynamically to any viewport width.
4. **Performance Target**: 60 FPS animation on ECG canvas and emergency strobe; <16ms response time for live audit DOM scans; zero layout thrashing during drag-to-resize.

---

## 3. Section I: Multi-Device Simulator Specification

### 3.1 Viewport Presets & Geometry Matrix

| Preset ID | Label | Viewport Dimensions (W × H) | Aspect Ratio | Target Device Reference | Default Frame Type |
|---|---|---|---|---|---|
| `desktop` | Desktop HD | 1440 × 900 px | 16:10 | Modern Laptop / Hospital Workstation | macOS Safari Browser Chrome |
| `desktop-wide` | Desktop Full HD | 1920 × 1080 px | 16:9 | Clinical Nursing Station Monitor | Windows / Clean Browser Bar |
| `tablet` | Tablet (iPad) | 768 × 1024 px | 3:4 | Apple iPad 10.2" / Bedside Tablet | Tablet Bezel with Camera Dot |
| `tablet-landscape`| Tablet Landscape | 1024 × 768 px | 4:3 | Doctor's Medical Cart Tablet | Tablet Bezel (Horizontal) |
| `mobile` | Mobile (iPhone) | 375 × 812 px | 9:19.5 | iPhone X / 12 / 13 / 14 / 15 Standard | Mobile Notch & Home Indicator |
| `mobile-large` | Mobile Plus/Max | 414 × 896 px | 9:19.5 | iPhone 11 Pro Max / Pixel 7 | Mobile Notch & Home Indicator |
| `responsive` | Fluid Responsive | 100% × 100% | Dynamic | Unconstrained Browser Window | Naked (No Bezel) |

### 3.2 Orientation Engine
- **Mechanism**: Dedicated toggle button (`data-testid="sim-orientation-toggle"`).
- **Behavior**: Swaps width and height for fixed presets (`[w, h] = [h, w]`).
- **Transition**: CSS `transition: width 0.35s cubic-bezier(0.4, 0, 0.2, 1), height 0.35s cubic-bezier(0.4, 0, 0.2, 1)`.
- **State Indicator**: Real-time HUD badge displaying `Portrait (375 × 812)` or `Landscape (812 × 375)`.

### 3.3 Hardware Bezel & Frame Rendering Specification

#### 1. Mobile Bezel (`data-testid="frame-mobile"`)
- Outer shell: 12px dark graphite/aluminum bezel with `border-radius: 44px` and realistic drop shadow (`box-shadow: 0 25px 50px -12px rgba(0,0,0,0.4)`).
- Top Notch / Dynamic Island: 120px × 28px pill centered at top containing front camera lens (blue reflective gradient) and speaker ear piece.
- Bottom Home Bar: 134px × 5px white/translucent pill centered at bottom with 8px bottom margin.
- Safe Area Insets: Injected CSS variables `--safe-area-top: 44px; --safe-area-bottom: 34px;`.

#### 2. Tablet Bezel (`data-testid="frame-tablet"`)
- Outer shell: 16px uniform dark bezel with `border-radius: 28px`.
- Camera dot: 8px circular front-facing camera centered on top bezel.
- Safe Area Insets: `--safe-area-top: 24px; --safe-area-bottom: 16px;`.

#### 3. Desktop Browser Chrome (`data-testid="frame-desktop"`)
- Window Header Bar: Height 40px, subtle neutral background (`#1E293B` or `#F1F5F9`).
- macOS Traffic Lights: 3 circular buttons (12×12px):
  - Close: `#FF5F56`
  - Minimize: `#FFBD2E`
  - Maximize: `#27C93F`
- Browser Navigation Controls: Back (`<`), Forward (`>`), and Reload (↻) icons.
- URL Address Bar: Pill-shaped input container displaying:
  - Security icon: SVG Padlock (`#10B981` Green).
  - URL text: `https://mediswift.hospital/urgencias/vitals`
  - Protocol badge: `HTTPS · NOM-024 Secure`
- Window Tab: Active tab labeled `MediSwift HIS · Design Studio` with favicon.

#### 4. Bezel Toggle Control
- Button (`data-testid="sim-toggle-bezel"`): Allows switching between `Hardware Frame` and `Naked Viewport` for unobstructed layout inspection.

### 3.4 Custom Drag-to-Resize Viewport Engine
- **Handles**:
  1. `[data-testid="resize-handle-e"]` (East / Right edge): Resizes width (`cursor: ew-resize`).
  2. `[data-testid="resize-handle-s"]` (South / Bottom edge): Resizes height (`cursor: ns-resize`).
  3. `[data-testid="resize-handle-se"]` (South-East Corner): Simultaneous width and height resize (`cursor: nwse-resize`).
- **Event Lifecycle**:
  - `pointerdown`: Capture initial pointer coordinates `(startX, startY)` and container dimensions `(startW, startH)`. Sets `user-select: none` and attaches global `pointermove` and `pointerup` to `window`.
  - `pointermove`: Calculates delta adjusted for current zoom scale:  
    $$\Delta W = \frac{e.clientX - startX}{\text{zoomScale}}$$
    $$\Delta H = \frac{e.clientY - startY}{\text{zoomScale}}$$
    Clamps dimensions: $320\text{px} \le W \le 2560\text{px}$, $400\text{px} \le H \le 1800\text{px}$.
  - `pointerup`: Releases pointer capture, persists dimensions, and triggers a debounced WCAG audit recalculation.
- **Floating Dimension HUD Tooltip**: Real-time floating badge displaying during drag: `784 × 912 px · Custom (Aspect 1:1.16)`.

### 3.5 Canvas Zoom & Viewport Scale Engine
- **Zoom Presets**: `50%`, `75%`, `100%`, `125%`, and `Fit-to-Window`.
- **Fit-to-Window Algorithm**:
  $$\text{Scale}_{\text{fit}} = \min\left(\frac{\text{CanvasWidth} - 64}{\text{DeviceWidth}}, \frac{\text{CanvasHeight} - 64}{\text{DeviceHeight}}, 1.0\right)$$
- **CSS Transformation**: Container applies `transform: scale(var(--studio-scale)); transform-origin: top center;` ensuring zero scroll distortion.

---

## 4. Section II: WCAG 2.2 Touch-Target Accessibility Auditing Specification

```
+----------------------------------------------------------------------------------------------+
| WCAG 2.2 TOUCH-TARGET AUDIT OVERLAY ENGINE                                                   |
|                                                                                              |
|  [ ✓ PASS >= 44x44px ]    [ ⚠ WARN 24px - 43px (WCAG 2.5.8 AA) ]    [ ✗ FAIL < 24x24px ]     |
|  +--------------------+   +------------------------------------+   +---------------------+   |
|  | Button: "Guardar"  |   | Icon Button: "Mute"                |   | Tiny Link: "Detalle"|   |
|  | 120 x 48 px        |   | 32 x 32 px                         |   | 18 x 18 px          |   |
|  | [✓ 120x48px Badge] |   | [⚠ 32x32px Badge]                  |   | [✗ 18x18px Badge]   |   |
|  +--------------------+   +------------------------------------+   +---------------------+   |
|                                                                                              |
|  SCORECARD: Total: 48 | Passed: 42 (87.5%) | Warning: 4 (8.3%) | Failed: 2 (4.2%) | Grade: A |
|  AUTO-FIX TOGGLE: [ ON / OFF ] (Injects 44px min-target padding & transparent hit areas)     |
+----------------------------------------------------------------------------------------------+
```

### 4.1 Evaluation Standards & Compliance Tiers

| Tier | Standard | Threshold Criteria | Overlay Visual Style | Badge Format |
|---|---|---|---|---|
| **Pass** | Apple HIG / Material 3 / WCAG AAA | $W \ge 44\text{px}$ AND $H \ge 44\text{px}$ | Solid emerald green border (`#10B981`, 2px) + soft green glow | `✓ {W}×{H}px` (Green) |
| **Warning** | WCAG 2.2 SC 2.5.8 (Level AA Minimum) | $W \ge 24\text{px}$ AND $H \ge 24\text{px}$, but $< 44\text{px}$ in at least 1 axis | Dashed amber border (`#F59E0B`, 2px) | `⚠ {W}×{H}px` (Amber) |
| **Failure** | Sub-Minimum (< 24px) | $W < 24\text{px}$ OR $H < 24\text{px}$ | Pulsing solid crimson border (`#EF4444`, 2px) + red hazard glow | `✗ {W}×{H}px` (Crimson) |

### 4.2 DOM Target Crawler & Hit-Test Engine
The crawler scans the active sandbox container for all interactive and focusable nodes:
- Native tags: `button`, `input:not([type="hidden"])`, `select`, `textarea`, `a[href]`, `summary`
- ARIA interactive roles: `[role="button"]`, `[role="tab"]`, `[role="checkbox"]`, `[role="radio"]`, `[role="switch"]`, `[role="menuitem"]`, `[role="option"]`, `[role="combobox"]`
- Clinical UI elements: `.btn`, `.chip`, `.badge-interactive`, `.tab-item`, `.close-btn`, `.vital-toggle`, `.roster-assign-btn`
- **Calculation Formula**:
  - Element rect: `rect = el.getBoundingClientRect()`
  - Computed size: `effectiveWidth = rect.width / currentZoomScale`, `effectiveHeight = rect.height / currentZoomScale`
  - Spacing / Clearance check: Calculates minimum Euclidean distance to nearest adjacent interactive target center. If $< 24\text{px}$ center-to-center clearance without target expansion, mark as spacing violation.

### 4.3 Live Audit Scorecard HUD
The studio toolbar renders a live interactive scorecard (`data-testid="a11y-scorecard"`):
1. **Total Scanned Count**: `data-testid="a11y-total-count"`
2. **Passing Count & Percentage**: `data-testid="a11y-pass-count"` (e.g. `42 (87.5%)`)
3. **Warning Count**: `data-testid="a11y-warn-count"` (e.g. `4 (8.3%)`)
4. **Failing Count**: `data-testid="a11y-fail-count"` (e.g. `2 (4.2%)`)
5. **A11y Health Grade**: Computed badge (`A+` if 100% pass, `A` if $\ge 90\%$, `B` if $\ge 80\%$, `C` if $\ge 70\%$, `F` if $< 70\%$).
6. **Violations Drawer / Element Inspector**: Clicking the scorecard opens a drawer listing each offending element with a 1-click focus button that smooth-scrolls to and pulses the target inside the simulator.

### 4.4 Auto-Fix Touch Density Engine ("Touch-Friendly Density Toggle")
- **Control**: Toggle switch (`data-testid="a11y-autofix-toggle"`).
- **Mechanism**: Dynamically injects or toggles the CSS class `.a11y-touch-enforced` onto the sandbox container.
- **CSS Rules Injected**:
  ```css
  .a11y-touch-enforced button,
  .a11y-touch-enforced [role="button"],
  .a11y-touch-enforced input,
  .a11y-touch-enforced select,
  .a11y-touch-enforced .btn,
  .a11y-touch-enforced .interactive-chip,
  .a11y-touch-enforced .tab-trigger {
    min-width: 44px !important;
    min-height: 44px !important;
    padding-top: max(10px, env(safe-area-inset-top)) !important;
    padding-bottom: max(10px, env(safe-area-inset-bottom)) !important;
    display: inline-flex !important;
    align-items: center !important;
    justify-content: center !important;
  }
  .a11y-touch-enforced .icon-only-btn {
    min-width: 44px !important;
    min-height: 44px !important;
    position: relative;
  }
  .a11y-touch-enforced .icon-only-btn::after {
    content: '';
    position: absolute;
    top: 50%;
    left: 50%;
    transform: translate(-50%, -50%);
    min-width: 44px;
    min-height: 44px;
    width: 100%;
    height: 100%;
  }
  ```
- **Live Reactivity**: Toggling instantly triggers the audit scanner; badges immediately recalculate and transition from Red/Amber to Green in real time.

---

## 5. Section III: Hospital Component Sandbox Specification (5 Medical Components)

```
+--------------------------------------------------------------------------------------------------+
| HOSPITAL COMPONENT SANDBOX SELECTOR                                                              |
| [1. Patient Vital Monitor] [2. Medication Dispenser] [3. SOAP Note] [4. Shift Roster] [5. Alert] |
+--------------------------------------------------------------------------------------------------+
```

### 5.1 Component 1: Patient Vital Monitor (`data-testid="sandbox-vital-monitor"`)

#### 1. Visual & Interactive Structure
- **Patient Banner**: `Carlos Mendoza García · 58 años · Cama 302-A · Diagnóstico: Síndrome Coronario Agudo / Hipertensión`.
- **Real-Time ECG Waveform Display**:
  - HTML5 Canvas 2D (`data-testid="ecg-canvas"`) with medical oscilloscope grid (1mm and 5mm grid lines).
  - Smooth P-Q-R-S-T cardiac waveform animation drawn with phosphor green `#22C55E` and fading phosphor tail.
  - Sweep bar moving continuously from left to right at 25 mm/s simulated speed.
- **Hemodynamic Metrics Grid**:
  1. **Heart Rate (FC / BPM)** (`data-testid="vital-fc-card"`):
     - Value: `74 BPM` (live fluctuation $\pm 2\text{ bpm}$ with beating red heart icon).
     - Color: Emerald green (`#10B981`).
  2. **Oxygen Saturation ($\text{SpO}_2$)** (`data-testid="vital-spo2-card"`):
     - Value: `98%` with live plethysmograph pulse bar.
     - Color: Cyan (`#06B6D4`).
  3. **Non-Invasive Blood Pressure (NIBP / TA)** (`data-testid="vital-ta-card"`):
     - Value: `120 / 80 mmHg`.
     - Calculated PAM (Mean Arterial Pressure): `93 mmHg` ($\text{PAM} = \frac{2 \times \text{PAD} + \text{PAS}}{3}$).
     - Calculated Shock Index: `0.62` (Normal: $0.5 - 0.7$).
     - Color: Indigo/Blue (`#3B82F6`).
  4. **Respiratory Rate (FR)** (`data-testid="vital-fr-card"`):
     - Value: `16 rpm`.
     - Color: Amber (`#F59E0B`).
  5. **Temperature (Temp)** (`data-testid="vital-temp-card"`):
     - Value: `36.7 °C`.
     - Color: Purple (`#8B5CF6`).

#### 2. Interactive Medical Controls
- **Arrhythmia / Rhythm Selector** (`data-testid="vital-rhythm-select"`):
  - `normal` (Sinus Rhythm, 74 bpm)
  - `tachycardia` (Sinus Tachycardia, 128 bpm, rapid ECG sweep, amber warning)
  - `bradycardia` (Sinus Bradycardia, 42 bpm, slow ECG sweep, blue badge)
  - `vfib` (Ventricular Fibrillation, chaotic waveform, high-priority audible/visual alarm)
- **Alarm Silence Button** (`data-testid="vital-alarm-silence"`): Mutes audio alarms for 120s with an animated countdown ring.
- **NIBP Trigger Button** (`data-testid="vital-nibp-measure"`): Starts 3-second simulated cuff inflation with live reading update.

---

### 5.2 Component 2: Medication Dispenser / Prescriptions Checklist (`data-testid="sandbox-medication-dispenser"`)

#### 1. Visual & Interactive Structure
- **Medication Order Checklist**:
  1. `Paracetamol 1g IV cada 8h` (Programado: 08:00 · Estado: `Administrado` · Enfermero: E. Beltrán)
  2. `Ceftriaxona 1g IV cada 12h` (Programado: 12:00 · Estado: `Pendiente / Por Administrar` · Urgencia: Alta)
  3. `Enoxaparina 40mg SC cada 24h` (Programado: 16:00 · Estado: `Programado`)
  4. `Omeprazol 40mg IV cada 24h` (Programado: 20:00 · Estado: `Programado`)
  5. `Ketorolaco 30mg IV PRN` (Dosis de rescate por dolor EVA > 6)

#### 2. Interactive Dosage & Status Controls
- **Dosage Segmented Toggles** (`data-testid="med-dose-toggle-{id}"`):
  - Allows selecting standard clinical doses (e.g. `500mg`, `1g`, `2g`).
- **Route Selector** (`data-testid="med-route-select-{id}"`):
  - Options: `IV (Intravenosa)`, `VO (Vía Oral)`, `SC (Subcutánea)`, `IM (Intramuscular)`.
- **Status Pills** (`data-testid="med-status-pill-{id}"`):
  - Color-coded interactive pills:
    - `Pendiente` (Amber `#F59E0B`)
    - `En Proceso` (Blue `#3B82F6`)
    - `Administrado` (Green `#10B981`)
    - `Omitido / Rehusado` (Gray `#64748B`)
  - Clicking pill opens the Dispense Confirmation Modal.

#### 3. 5-Rights Electronic Dispense Verification Modal (`data-testid="med-dispense-modal"`)
- **Safety Verification Checklist**:
  1. [x] Paciente Correcto (*Carlos Mendoza García - Cama 302-A*)
  2. [x] Medicamento Correcto (*Ceftriaxona 1g Solución Inyectable*)
  3. [x] Dosis Correcta (*1g*)
  4. [x] Vía Correcta (*Intravenosa lenta en 30 min*)
  5. [x] Horario Correcto (*12:00 hrs*)
- **Nurse Signature / PIN Verification**: Input field (`data-testid="dispense-nurse-pin"`) and "Confirmar Administración" button (`data-testid="dispense-confirm-btn"`).
- **Audit Trail**: Logs timestamp, nurse ID, and changes pill status to `Administrado` with a confirmation toast.

---

### 5.3 Component 3: Bedside Clinical Chart / SOAP Note Editor (`data-testid="sandbox-soap-editor"`)

#### 1. Visual & Interactive Structure
- **Patient Header**: `Expediente: EXP-2026-0881 · Paciente: Carlos Mendoza García · Edad: 58a · Servicio: Urgencias Adultos`.
- **Tabbed SOAP Navigation**:
  1. `S - Subjetivo` (`data-testid="soap-tab-s"`):
     - Motivo de consulta y padecimiento actual.
     - Pain Scale EVA (Visual Analog Scale) Interactive Slider (`0` = Sin dolor, `10` = Dolor insoportable) with dynamic facial expression emojis.
  2. `O - Objetivo` (`data-testid="soap-tab-o"`):
     - Exploración física segmentada (Habitus exterior, Cabeza/Cuello, Cardiopulmonar, Abdomen, Extremidades).
     - Auto-populated vital signs summary from Vital Monitor.
  3. `A - Análisis / Diagnóstico` (`data-testid="soap-tab-a"`):
     - CIE-10 Autocomplete Search & Selection (`data-testid="soap-cie10-input"`):
       - Sample search hits: `J18.9 - Neumonía no especificada`, `I10 - Hipertensión esencial (primaria)`, `I20.0 - Angina inestable`, `E11.9 - Diabetes mellitus tipo 2`.
     - Diagnósticos seleccionados representados como tags eliminables.
  4. `P - Plan de Tratamiento` (`data-testid="soap-tab-p"`):
     - Órdenes médicas, dieta, soluciones parenterales, estudios de gabinete y laboratorio, criterios de vigilancia y signos de alarma.

#### 2. Quick-Insert Clinical Symptom Chips
Interactive chips at top of the active SOAP section (`data-testid="soap-chip-{slug}"`):
- `+ Febril (38.2°C)`
- `+ Disnea de medianos esfuerzos`
- `+ Dolor torácico opresivo`
- `+ Normotenso y rítmico`
- `+ Abdomen blando no doloroso`
- `+ Alerta y orientado (Glasgow 15/15)`
- **Behavior**: Clicking any chip instantaneously appends the standardized clinical text snippet into the active textarea with cursor preservation.

#### 3. Save & NOM-004 Audit Action
- **Button** (`data-testid="soap-save-btn"`): "Guardar Nota Médica de Evolución".
- **Validation**: Checks for non-empty Subjetivo and at least 1 CIE-10 diagnosis.
- **Outcome**: Renders signed timestamp, locking badge (`NOM-004-SSA3-2012 Certificada`), and triggers a green success toast notification.

---

### 5.4 Component 4: Shift Roster & Staff Schedule (`data-testid="sandbox-shift-roster"`)

#### 1. Visual & Interactive Structure
- **Hospital Area Selector** (`data-testid="roster-area-select"`):
  - `Urgencias Adultos (Capacidad: 16 camas)`
  - `Unidad de Cuidados Intensivos - UCI (Capacidad: 8 camas)`
  - `Piso 3 Cirugía General (Capacidad: 24 camas)`
- **Shift Filter Tabs**: `Matutino (07:00 - 15:00)`, `Vespertino (15:00 - 23:00)`, `Nocturno (23:00 - 07:00)`.
- **Live Staffing Ratio HUD** (`data-testid="roster-ratio-indicator"`):
  - Displays: `Relación Enfermero : Paciente = 1:4 (Óptimo según NOM-016-SSA3-2012)`.
  - Turns Amber if ratio reaches `1:6` and Crimson if $> 1:7$ (Understaffed Alert).

#### 2. Staff Member Cards (`data-testid="staff-card-{id}"`)
- Each card contains:
  - Avatar placeholder with initials and online availability dot.
  - Name & Title: e.g. `Dr. Alejandro Ramos Morales`, `Lic. Enf. Elena Beltrán`.
  - Role Badge with institutional color-coding:
    - **Médico Adscrito / Especialista**: Solid Navy/Blue badge (`bg-blue-600`)
    - **Médico Residente (R2/R3)**: Teal/Cyan badge (`bg-teal-600`)
    - **Enfermera Jefa de Piso**: Purple/Violet badge (`bg-purple-600`)
    - **Enfermero General**: Emerald Green badge (`bg-emerald-600`)
    - **Camillero / Paramédico**: Amber badge (`bg-amber-600`)
  - Assigned Beds: e.g. `Camas: 301 - 304` or `Área: Choque y Reanimación`.
  - Shift Status: `En Turno (Activo)` / `Descanso` / `En Traslado`.

#### 3. Interactive Shift Reassignment
- **Action Button** (`data-testid="staff-reassign-btn-{id}"`): Opens 1-click reassignment popup.
- **Reassignment Dropdown**: Allows swapping assigned bed clusters or handing over shift to an on-call nurse/physician. Updates bed badges and staffing ratio immediately.

---

### 5.5 Component 5: Emergency Alert & Code Blue Banner (`data-testid="sandbox-emergency-alert"`)

#### 1. Visual & High-Urgency Motion Structure
- **Urgency Alert Banner Card** (`data-testid="emergency-banner-card"`):
  - High-contrast crimson card (`#DC2626` / `#991B1B`) with dual-rate strobe pulsation border (`animation: pulse-strobe 1.2s infinite`).
  - Emergency Type Title: `🚨 CÓDIGO AZUL · PARO CARDIORRESPIRATORIO`.
  - Location: `Ubicación: Cama 304 - UCI Adultos · Paciente: Roberto Garza (64a)`.
  - Elapsed Time Counter (`data-testid="emergency-timer"`): Live ticking timer `02:34 min transcurridos`.
  - Assigned Response Team: `Equipo de Reanimación Avanzada: Dr. Ramos (Líder), Enf. Beltrán (Vía Aérea), Enf. Morales (Compresiones), Camillero Peña (Desfibrilador)`.

#### 2. Audio-Visual Emergency Simulator Controls
- **Code Type Trigger Selector** (`data-testid="emergency-code-select"`):
  - `code-blue`: Paro Cardiorrespiratorio (Crimson `#DC2626`)
  - `code-red`: Incendio / Evacuación Inmediata (Orange-Red `#EA580C`)
  - `code-gold`: Código Mater / Emergencia Obstétrica (Gold `#D97706`)
  - `code-trauma`: Politraumatizado / Shock Severo (Purple `#7C3AED`)
- **Audio Siren Toggle** (`data-testid="emergency-audio-toggle"`):
  - Synthesizes an emergency hospital alert tone via standard Web Audio API (`AudioContext`, oscillating between 880 Hz and 440 Hz).
  - Default state: Muted (`🔇 Audio Silenciado`) for browser safety. 1-click activates audio with volume slider.

#### 3. Interactive Emergency Response Workflow
- **"Responder al Código" Button** (`data-testid="emergency-ack-btn"`):
  - Immediately transitions status to `Equipo en Sitio · Reanimación en Progreso`.
  - Stops strobe alarm pulsation, turns card into solid clinical status view.
- **"Resolver y Registrar Código" Button** (`data-testid="emergency-resolve-btn"`):
  - Opens Resolution Modal (`data-testid="emergency-resolve-modal"`):
    - Input: Tiempo total de reanimación (minutos).
    - Outcome selector: `Retorno de Circulación Espontánea (RCE)`, `Traslado a Hemodinamia`, `Defunción`.
    - Resuscitation physician sign-off.
  - Submitting archives the alert and resets banner to `Todos los Servicios en Normalidad`.

---

## 6. Section IV: Integration, Standalone Architecture & E2E Testability Hooks

### 6.1 Zero-Dependency Standalone File Architecture
- **Single Target File**: `public/ui-design-studio.html`.
- **CSS Architecture**:
  - Embedded CSS custom properties for color palettes, spacing, typography, radii, and device frames.
  - Responsive flex/grid container queries allowing full zoom and frame resizing without horizontal overflow bugs.
  - Inline SVG icons: All icons (heart, activity, pills, user, alert-triangle, check, eye, settings, devices) embedded directly via `<svg>` tags.
- **Script Architecture**:
  - Pure Vanilla Modern ES6+ JavaScript.
  - Fully self-contained inside a modular `<script>` block.
  - Zero external CDN dependencies required for runtime operation.

### 6.2 Global Test API Contract (`window.DesignStudio`)
To ensure bulletproof automated E2E testing (via Playwright, Puppeteer, or Node test runners), the application exposes `window.DesignStudio`:

```typescript
interface DesignStudioAPI {
  // Device Simulator Controls
  setDevice: (preset: 'desktop' | 'desktop-wide' | 'tablet' | 'tablet-landscape' | 'mobile' | 'mobile-large' | 'responsive') => void;
  getDevice: () => string;
  setOrientation: (orientation: 'portrait' | 'landscape') => void;
  getOrientation: () => string;
  setCustomViewport: (width: number, height: number) => void;
  getViewportDimensions: () => { width: number; height: number };
  setScale: (scale: number | 'fit') => void;
  getScale: () => number;
  toggleBezel: (show?: boolean) => boolean;

  // WCAG 2.2 Accessibility Auditing Controls
  toggleA11yAudit: (enable?: boolean) => boolean;
  isA11yAuditActive: () => boolean;
  toggleAutoFixDensity: (enable?: boolean) => boolean;
  isAutoFixDensityActive: () => boolean;
  runA11yAuditScan: () => A11yAuditReport;
  getA11yAuditReport: () => A11yAuditReport;

  // Hospital Sandbox Controls
  setActiveSandboxComponent: (componentId: 'vital-monitor' | 'medication-dispenser' | 'soap-editor' | 'shift-roster' | 'emergency-alert') => void;
  getActiveSandboxComponent: () => string;
  
  // Medical Component Actions
  setPatientRhythm: (rhythm: 'normal' | 'tachycardia' | 'bradycardia' | 'vfib') => void;
  silenceVitalAlarm: (durationSeconds?: number) => void;
  dispenseMedication: (medId: string, nursePin: string) => boolean;
  insertSoapSymptomChip: (chipSlug: string) => void;
  saveSoapNote: (noteData?: any) => { success: boolean; timestamp: string };
  reassignStaffShift: (staffId: string, targetBedOrShift: string) => boolean;
  triggerEmergencyCode: (codeType: 'code-blue' | 'code-red' | 'code-gold' | 'code-trauma') => void;
  acknowledgeEmergencyCode: () => void;
  resolveEmergencyCode: (resolutionData: { outcome: string; notes: string }) => boolean;
}

interface A11yAuditReport {
  timestamp: string;
  totalElementsScanned: number;
  passCount: number;
  warnCount: number;
  failCount: number;
  compliancePercentage: number;
  grade: 'A+' | 'A' | 'B' | 'C' | 'F';
  autoFixActive: boolean;
  elements: Array<{
    selector: string;
    tagName: string;
    textSnippet: string;
    width: number;
    height: number;
    status: 'pass' | 'warn' | 'fail';
    reason?: string;
  }>;
}
```

### 6.3 Standardized DOM `data-testid` Selectors Schema

| Module / Component | Data-TestId Selector | Purpose / Role |
|---|---|---|
| **Studio Header** | `studio-header` | Main top navigation bar of UI Design Studio |
| | `studio-brand-logo` | Institutional MediSwift logo & title |
| **Simulator Controls** | `sim-preset-select` | Viewport preset dropdown selector |
| | `sim-preset-desktop` | Desktop 1440x900 button |
| | `sim-preset-tablet` | Tablet 768x1024 button |
| | `sim-preset-mobile` | Mobile 375x812 button |
| | `sim-orientation-toggle` | Landscape / Portrait toggle button |
| | `sim-scale-select` | Zoom scale dropdown (50%, 75%, 100%, Fit) |
| | `sim-toggle-bezel` | Toggle hardware bezel frames on/off |
| | `sim-viewport-canvas` | Main canvas area containing viewport |
| | `sim-viewport-frame` | The active hardware frame element |
| | `sim-dimension-hud` | Real-time width × height HUD pill |
| | `resize-handle-e` | East (horizontal) resize handle |
| | `resize-handle-s` | South (vertical) resize handle |
| | `resize-handle-se` | South-East (diagonal) resize handle |
| **WCAG 2.2 A11y Audit** | `a11y-audit-toggle` | Interactive toggle for WCAG 2.2 audit overlay |
| | `a11y-autofix-toggle` | Auto-Fix Touch Target Density toggle switch |
| | `a11y-scorecard` | Audit summary scorecard card |
| | `a11y-total-count` | Total interactive elements count badge |
| | `a11y-pass-count` | Passed targets (>=44x44px) count badge |
| | `a11y-warn-count` | Warning targets (24-43px) count badge |
| | `a11y-fail-count` | Failing targets (<24px) count badge |
| | `a11y-grade-badge` | Computed letter grade badge (A+, A, B, etc.) |
| | `a11y-violations-drawer` | Drawer listing elements needing attention |
| **Sandbox Navigation** | `sandbox-tab-vital-monitor` | Switch to Patient Vital Monitor component |
| | `sandbox-tab-medication-dispenser` | Switch to Medication Dispenser component |
| | `sandbox-tab-soap-editor` | Switch to Bedside SOAP Note Editor |
| | `sandbox-tab-shift-roster` | Switch to Shift Roster & Staff Schedule |
| | `sandbox-tab-emergency-alert` | Switch to Emergency Alert & Code Blue Banner |
| **1. Vital Monitor** | `sandbox-vital-monitor` | Container for Patient Vital Monitor |
| | `ecg-canvas` | 2D HTML5 Canvas rendering ECG sweep curve |
| | `vital-fc-card` | Heart rate numerical card (BPM) |
| | `vital-spo2-card` | Oxygen saturation numerical card (%) |
| | `vital-ta-card` | Blood pressure card (Sys/Dia + PAM) |
| | `vital-fr-card` | Respiratory rate card (rpm) |
| | `vital-temp-card` | Temperature card (°C) |
| | `vital-rhythm-select` | Dropdown to trigger Tachycardia, Bradycardia, V-Fib |
| | `vital-alarm-silence` | 120s Alarm mute button |
| | `vital-nibp-measure` | Trigger simulated NIBP measurement |
| **2. Medication Dispenser** | `sandbox-medication-dispenser` | Container for Medication Checklist |
| | `med-row-{id}` | Checklist row for a specific medication |
| | `med-dose-toggle-{id}` | Segmented dose selector (500mg, 1g, 2g) |
| | `med-route-select-{id}` | Route selector (IV, VO, SC, IM) |
| | `med-status-pill-{id}` | Clickable status pill (Pendiente, etc.) |
| | `med-dispense-modal` | 5-Rights nurse verification modal dialog |
| | `dispense-nurse-pin` | Nurse PIN / signature input field |
| | `dispense-confirm-btn` | Confirm administration button |
| **3. SOAP Editor** | `sandbox-soap-editor` | Container for Bedside SOAP Note Editor |
| | `soap-tab-s` | Tab button for Subjetivo section |
| | `soap-tab-o` | Tab button for Objetivo section |
| | `soap-tab-a` | Tab button for Análisis section |
| | `soap-tab-p` | Tab button for Plan section |
| | `soap-eva-slider` | Pain EVA 0-10 slider |
| | `soap-cie10-input` | CIE-10 diagnosis search input |
| | `soap-chip-{slug}` | Quick clinical symptom tag button |
| | `soap-save-btn` | Guardar Nota de Evolución button |
| **4. Shift Roster** | `sandbox-shift-roster` | Container for Shift Roster board |
| | `roster-area-select` | Hospital ward/area dropdown |
| | `roster-ratio-indicator`| Nurse-to-Patient staffing ratio badge |
| | `staff-card-{id}` | Staff card for nurse/doctor |
| | `staff-role-badge-{id}` | Colored role badge (Adscrito, etc.) |
| | `staff-reassign-btn-{id}`| Reassign bed/shift button |
| **5. Emergency Alert** | `sandbox-emergency-alert` | Container for Emergency Alert banner |
| | `emergency-banner-card` | High-contrast flashing alert card |
| | `emergency-code-select` | Trigger Code Blue, Red, Gold, Trauma dropdown |
| | `emergency-timer` | Live elapsed timer display |
| | `emergency-audio-toggle`| Web Audio alert chime mute/unmute button |
| | `emergency-ack-btn` | "Responder al Código" action button |
| | `emergency-resolve-btn`| "Resolver Código" action button |
| | `emergency-resolve-modal`| Code Blue resolution modal dialog |

---

## 7. Features Discovered Table

| # | Category | Feature | Description | Inputs | Outputs | Error Behavior | Discovered Via |
|---|---|---|---|---|---|---|---|
| 1 | Multi-Device Simulator | Viewport Presets | Instant switching between Desktop (1440x900), Tablet (768x1024), Mobile (375x812), and Fluid | Preset key selection | Resizes viewport container with CSS transition | Defaults to Desktop (1440x900) if preset invalid | ORIGINAL_REQUEST.md & UX Best Practices |
| 2 | Multi-Device Simulator | Orientation Toggle | Swaps Width and Height for mobile and tablet viewports | Click toggle button | Inverts dimensions (e.g. 375x812 -> 812x375) | Disabled on unconstrained fluid desktop | UX Mobile Guidelines |
| 3 | Multi-Device Simulator | Hardware Bezels | Renders authentic phone notch & home bar, tablet bezels, or macOS browser chrome | Device preset & bezel toggle state | Visual CSS-rendered bezel wrapping preview | Graceful fallback to naked container if bezel disabled | Apple HIG & Material 3 Specs |
| 4 | Multi-Device Simulator | Drag-to-Resize Handles | Interactive East, South, and South-East drag handles for continuous pixel resizing | Pointer drag events | Dynamic dimension update + live HUD tooltip | Clamps between min 320x400 and max 2560x1800 | Browser DevTools Emulation Paradigm |
| 5 | Multi-Device Simulator | Canvas Scale / Zoom | Scales viewport to 50%, 75%, 100%, 125%, or auto Fit-to-Window | Zoom preset or window resize | Applies CSS transform scale with top-center origin | Clamps fit scale between 0.25 and 1.5 | Figma / Chrome Viewport Canvas Standards |
| 6 | WCAG 2.2 Audit | Hit-Target Crawler | Scans DOM for all clickable and focusable targets (buttons, inputs, tabs, chips) | Active DOM tree inside sandbox | Array of element dimensions & hit regions | Ignores hidden / zero-opacity nodes | WCAG 2.2 Success Criterion 2.5.8 |
| 7 | WCAG 2.2 Audit | Visual Target Overlays | Overlays color-coded borders and floating exact dimension badges (Green >=44px, Amber 24-43px, Red <24px) | Target dimensions & a11y toggle | Live visual bounding boxes + dimension badges | Repositions accurately on zoom / window resize | Accessibility Evaluation Tools (Axe/WAVE) |
| 8 | WCAG 2.2 Audit | Live Scorecard HUD | Summarizes total elements, pass count, warn count, fail count, and compliance grade | Audit scan results | Interactive HUD bar with score & letter grade | Displays 100% (Grade A+) on clean passes | WCAG Compliance Dashboards |
| 9 | WCAG 2.2 Audit | Auto-Fix Density Toggle | Dynamically applies 44px touch min-targets and safe tap padding across all components | Toggle switch state (On/Off) | Injects `.a11y-touch-enforced` CSS rules | Instantly updates audit scan & scorecard in real time | Ergonomic Healthcare Design Standards |
| 10 | Clinical Sandbox | Patient Vital Monitor | Dynamic real-time ECG curve, pulse fluctuation, SpO2, NIBP with PAM and Shock Index | Rhythm mode, NIBP trigger | Live 60 FPS Canvas wave + reactive numeric metrics | Highlights severe arrhythmia in pulsing crimson | NOM-004-SSA3-2012 & ICU Monitor Standards |
| 11 | Clinical Sandbox | Medication Dispenser | Prescription checklist with clickable dosage toggles, route selectors, and status pills | Click dosage, route, or status pill | State transitions & 5-Rights Dispense Modal | Validates nurse PIN before confirming administration | Clinical Pharmacy & Patient Safety Protocols |
| 12 | Clinical Sandbox | Bedside SOAP Editor | Tabbed S-O-A-P navigation, 1-click clinical symptom chips, CIE-10 search, and save | Tab click, chip insert, save button | Appends formatted clinical text, validates note | Requires Subjective & Diagnosis before saving | NOM-004-SSA3-2012 Clinical Note Regulations |
| 13 | Clinical Sandbox | Shift Roster & Staff | Shift board by area (Emergency, ICU, Ward 3), role badges, and nurse-to-patient ratio | Area select, shift tabs, reassign click | Updates staff assignments & recalculates ratio | Flags warning if ratio exceeds 1:6 | NOM-016-SSA3-2012 Hospital Infrastructure |
| 14 | Clinical Sandbox | Emergency Alert / Code Blue | High-urgency flashing card, elapsed timer, Web Audio alert chime, acknowledge & resolve | Trigger code, acknowledge, resolve modal | Strobe animation, audio tone, elapsed clock | Mutes audio safely by default until user activates | Hospital Emergency Response Protocols |
| 15 | Testability & Integration | Standalone JS API | `window.DesignStudio` global object exposing full programmatic test API and state getters | JS method invocations | JSON reports, state mutations, event dispatches | Validates input arguments and throws descriptive errors | E2E Testing Automation Standards |

---

## 8. Edge Cases & Resilience Matrix

| # | Feature | Input / Condition | Observed / Required Behavior |
|---|---|---|---|
| 1 | Device Simulator | Dragging handle beyond maximum screen size | Width and height are strictly clamped to max 2560 × 1800 px; drag handles do not detach from cursor; dimension HUD updates smoothly without text selection. |
| 2 | Device Simulator | Switching orientation on unconstrained fluid desktop | Orientation toggle button is disabled (`opacity: 0.5; pointer-events: none`) with tooltip "Only applicable to fixed device presets". |
| 3 | Device Simulator | Window resize while in "Fit-to-Window" mode | Auto-calculates new scale factor via `ResizeObserver` on parent canvas and smoothly scales preview without triggering scrollbars. |
| 4 | WCAG 2.2 Audit | Interactive element hidden with `display: none` or `visibility: hidden` | Crawler skips hidden elements and elements with $0\times0$ bounding rects so audit counts are never polluted by inactive tabs or closed modals. |
| 5 | WCAG 2.2 Audit | Rapid continuous dragging of viewport handles with A11y overlay ON | Overlay badge positions are debounced (requestAnimationFrame throttle) so FPS stays at 60 without layout thrashing. |
| 6 | WCAG 2.2 Audit | Auto-Fix Density toggle activated when multiple small icon buttons are adjacent | CSS rules expand touch areas with `::after` transparent bounding hitboxes while preserving tight visual layout spacing. |
| 7 | Vital Monitor | Switching rhythm from Normal to Ventricular Fibrillation (V-Fib) | ECG canvas transitions immediately to chaotic irregular fibrillation waveform; FC displays `---`; alarm sounds (if unmuted); silence button resets timer. |
| 8 | Vital Monitor | Muting alarm when already muted | Extends alarm silence timer back to full 120s countdown; countdown text updates smoothly. |
| 9 | Medication Dispenser | Attempting to dispense medication without entering nurse PIN | Form highlights PIN input in red with error text "Ingrese PIN de enfermería para autorizar"; modal prevents state change. |
| 10 | SOAP Note Editor | Clicking symptom chip when focus is not inside any textarea | Automatically switches to active section textarea (e.g. Subjetivo or Objetivo), appends chip text with leading newline, and scrolls to bottom. |
| 11 | Shift Roster | Reassigning all nurses away from ICU | Staffing ratio indicator turns crimson and displays `CRITICAL: Understaffed ICU (0 nurses for 8 beds)`; triggers warning toast. |
| 12 | Emergency Code Blue | Triggering Code Blue when another emergency is active | Replaces active emergency with highest priority code; resets elapsed timer to `00:00`; logs escalation in audit trail. |
| 13 | Standalone Architecture | Application opened in completely offline browser without internet | Zero external script failures; all SVGs render flawlessly; Web Audio API generates tone locally; 100% of simulator and sandbox works without network. |
| 14 | Test API | Calling `window.DesignStudio.setDevice('invalid_preset')` | Throws descriptive error `[DesignStudio] Unknown device preset: invalid_preset. Valid options: desktop, desktop-wide, tablet, tablet-landscape, mobile, mobile-large, responsive`. |

---

## 9. Conclusion & Implementation Checklist

This specification provides the comprehensive, authoritative design and engineering blueprint for the Multi-Device Simulator, WCAG 2.2 Accessibility Auditing, and Mock Medical Sandbox modules within `public/ui-design-studio.html`. 

Implementers and reviewers must ensure:
1. All elements strictly implement the specified `data-testid` attributes.
2. `window.DesignStudio` matches the defined TypeScript interface.
3. CSS container queries and standalone SVG assets ensure complete independence from build steps and external CDNs.
4. All clinical scenarios (ECG, 5-Rights dispense, SOAP, staff ratio, Code Blue) function interactively with realistic Mexican healthcare standards (NOM-004, NOM-016).
