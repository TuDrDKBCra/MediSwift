# Blueprint: Interactive Hospital Sandbox Components, Real-Time Theme Customizer & One-Click Exporters

**Author**: Explorer 3 Subagent (`teamwork_preview_explorer_m2_3`)  
**Parent Orchestrator**: `9b9fe787-b519-4750-b1c7-4385a169628d`  
**Target File**: `public/ui-design-studio.html`  
**Project**: Medi-Swift Hospital Information System (HIS / EMR)  
**Date**: 2026-08-24  
**Version**: 1.0.0  

---

## 1. Executive Summary & Scope

The Medi-Swift Standalone UI Design Studio (`public/ui-design-studio.html`) serves as the central visual, ergonomic, and clinical testing bench for the Medi-Swift HIS ecosystem. Within this standalone single-page application, three mission-critical subsystems must be engineered with zero external build dependencies:

1. **5 Interactive Mock Hospital Sandbox Components**:
   - *Patient Vital Monitor*: Real-time HTML5 2D canvas ECG curve, animated P-Q-R-S-T wave sweep, live hemodynamic pulse oscillation, Shock Index and Mean Arterial Pressure (PAM) calculation, arrhythmia simulator (Normal, Tachycardia, Bradycardia, V-Fib), and 120-second alarm mute countdown.
   - *Medication Dispenser*: Interactive medication prescription checklist, dosage toggles, route selectors, clinical status pills, and 5-Rights electronic double-check dispense verification modal with nurse PIN authorization.
   - *Bedside SOAP Note Editor*: 4-phase clinical evaluation (Subjective, Objective, Assessment, Plan), interactive EVA pain scale (0-10) with facial expression emojis, 1-click quick clinical symptom chips, CIE-10 diagnosis search and tagging, and NOM-004-SSA3-2012 compliant digital save action.
   - *Shift Roster & Staff Schedule*: Ward selector (Urgencias, UCI, Cirugía), shift filter tabs (Matutino, Vespertino, Nocturno), institutional role badges, interactive bed/shift reassignment, and real-time nurse-to-patient staffing ratio HUD (NOM-016-SSA3-2012).
   - *Emergency Alert & Code Blue Banner*: High-urgency dual-rate strobe pulsation card, emergency code selector (Code Blue, Code Red, Code Gold, Code Trauma), live ticking elapsed timer, Web Audio API synthesized alert chimes, response team acknowledgment, and resolution/triage modal.

2. **Real-Time Theme Customizer & One-Click Exporters**:
   - Reactive parameter store binding customizer sliders (Primary/Accent hue, Canvas mode, Corner radius, Density, Typography, Monospace, Elevation, WCAG contrast boost, Reduce motion) to CSS custom variables in the sandbox container.
   - 3 dynamic code generation formats:
     - **Format A: CSS Custom Properties** (`:root { ... }` & `[data-theme='dark']`)
     - **Format B: Tailwind CSS Configuration** (`module.exports = { theme: { extend: { ... } } }`)
     - **Format C: W3C Standard JSON Design Tokens** (conforming to Design Tokens Community Group standard)
   - One-click clipboard copy with visual animated checkmark/tooltip and client-side browser file download (`mediswift-theme.css`, `tailwind.config.js`, `mediswift-tokens.json`).

3. **Global `window.DesignStudio` JavaScript API & DOM `data-testid` Schema**:
   - Comprehensive, fully typed programmatic API enabling automated opaque-box E2E test runners (`scripts/test-design-studio-e2e.mjs`) to manipulate and query all features.
   - Robust dual-aliasing for method calls and container testids to guarantee 100% test compatibility across all test tiers.

---

## 2. Interactive Hospital Sandbox Components Blueprint

```
+---------------------------------------------------------------------------------------------------+
|                              5 CLINICAL SANDBOX COMPONENTS SELECTOR                               |
| [1. Patient Vital Monitor] [2. Medication Dispenser] [3. SOAP Editor] [4. Shift Roster] [5. Alert]|
+---------------------------------------------------------------------------------------------------+
```

### 2.1 Component 1: Patient Vital Monitor (`data-testid="sandbox-vital-monitor"` / `data-testid="component-vital-monitor"`)

#### A. Physiological & Waveform Mathematical Model
The ECG canvas renders a continuous clinical oscilloscope sweep at 25 mm/s simulated speed across a 2D canvas grid.
- **Canvas Element**: `data-testid="ecg-canvas"`, standard dimensions 600×180 px (responsive `100%` width).
- **Medical Grid**: 1mm sub-divisions (light green grid lines `rgba(34, 197, 94, 0.1)`) and 5mm major divisions (grid lines `rgba(34, 197, 94, 0.25)`).
- **P-Q-R-S-T Cardiac Wave Synthesis Function**:
  $$\text{ECG}(t) = \text{Baseline} + V_P(t) + V_Q(t) + V_R(t) + V_S(t) + V_T(t)$$
  Where:
  - $V_P(t)$: Gaussian bump representing atrial depolarization ($A = 0.15$, $\sigma = 0.04$).
  - $V_Q(t)$: Negative deflection ($A = -0.15$, $\sigma = 0.02$).
  - $V_R(t)$: Sharp positive QRS spike ($A = 1.0$, $\sigma = 0.025$).
  - $V_S(t)$: Negative deflection below baseline ($A = -0.25$, $\sigma = 0.025$).
  - $V_T(t)$: Smooth ventricular repolarization wave ($A = 0.25$, $\sigma = 0.08$).
- **Rhythm Engine Modes**:
  1. `normal` (Sinus Rhythm): $74\text{ BPM}$, regular P-Q-R-S-T complexes, phosphor green `#22C55E` trace with fading tail.
  2. `tachycardia` (Sinus Tachycardia): $128\text{ BPM}$, compressed R-R interval, elevated baseline slope, amber trace `#F59E0B`.
  3. `bradycardia` (Sinus Bradycardia): $42\text{ BPM}$, prolonged R-R interval, blue trace `#3B82F6`.
  4. `vfib` (Ventricular Fibrillation): Chaotic irregular high-frequency oscillations without distinct QRS complexes, fluctuating amplitude, flashing crimson trace `#EF4444`, audio/visual critical alarm trigger.

#### B. Hemodynamic Metrics & Real-Time Oscillation
Every 1000ms, the monitor applies natural physiological micro-fluctuations:
1. **Heart Rate (FC / BPM)** (`data-testid="vital-fc-card"`):
   - Display: `74 BPM` (fluctuates $\pm 2\text{ bpm}$ in normal mode; displays `---` in V-Fib).
   - Visual: Pulsing red heart SVG icon animating synchronously with R-wave peak.
2. **Oxygen Saturation ($\text{SpO}_2$)** (`data-testid="vital-spo2-card"`):
   - Display: `98%` (fluctuates between 97% and 99%).
   - Visual: Live cyan plethysmograph bar indicator (`#06B6D4`).
3. **Non-Invasive Blood Pressure (NIBP / TA)** (`data-testid="vital-ta-card"`):
   - Display: `120 / 80 mmHg`.
   - **PAM (Mean Arterial Pressure)** Calculation:
     $$\text{PAM} = \frac{2 \times \text{PAD} + \text{PAS}}{3} = \frac{2 \times 80 + 120}{3} = 93.3\text{ mmHg}$$
   - **Shock Index** Calculation:
     $$\text{Shock Index} = \frac{\text{FC}}{\text{PAS}} = \frac{74}{120} = 0.62\quad (\text{Normal: } 0.5 - 0.7)$$
     *(Turns amber if $> 0.9$ or crimson if $> 1.1$ indicating occult shock)*.
4. **Respiratory Rate (FR)** (`data-testid="vital-fr-card"`):
   - Display: `16 rpm` (Amber `#F59E0B`).
5. **Temperature (Temp)** (`data-testid="vital-temp-card"`):
   - Display: `36.7 °C` (Purple `#8B5CF6`).

#### C. Interactive Medical Controls
- **Rhythm Selector** (`data-testid="vital-rhythm-select"`): Select dropdown with options `normal`, `tachycardia`, `bradycardia`, `vfib`. Changing rhythm immediately updates ECG wave animation speed, color, FC card, and alarm state.
- **120s Alarm Mute Button** (`data-testid="vital-alarm-silence"`):
  - Mutes active alarms for 120 seconds.
  - Renders a live ticking countdown badge: `🔇 Silenciado (119s)`.
  - Re-clicking resets countdown to full 120 seconds.
- **NIBP Trigger Button** (`data-testid="vital-nibp-measure"`):
  - Simulates blood pressure cuff inflation: button shows `Inflando manguito...` with a 3-second progress animation, then updates TA with newly measured values and recalculates PAM and Shock Index.

---

### 2.2 Component 2: Medication Dispenser (`data-testid="sandbox-medication-dispenser"` / `data-testid="component-med-dispenser"`)

#### A. Prescription Checklist State Model
The component manages a reactive checklist of active hospital orders:
```javascript
const initialMedications = [
  { id: 'med-1', name: 'Paracetamol', dose: '1g', route: 'IV', interval: 'Cada 8 hrs', scheduled: '08:00', status: 'administrado', urgency: 'normal', nurse: 'Lic. E. Beltrán' },
  { id: 'med-2', name: 'Ceftriaxona', dose: '1g', route: 'IV', interval: 'Cada 12 hrs', scheduled: '12:00', status: 'pendiente', urgency: 'alta', nurse: null },
  { id: 'med-3', name: 'Enoxaparina', dose: '40mg', route: 'SC', interval: 'Cada 24 hrs', scheduled: '16:00', status: 'programado', urgency: 'normal', nurse: null },
  { id: 'med-4', name: 'Omeprazol', dose: '40mg', route: 'IV', interval: 'Cada 24 hrs', scheduled: '20:00', status: 'programado', urgency: 'normal', nurse: null },
  { id: 'med-5', name: 'Ketorolaco', dose: '30mg', route: 'IV', interval: 'PRN (Rescate)', scheduled: 'A demanda', status: 'pendiente', urgency: 'urgente', nurse: null }
];
```

#### B. Interactive Controls per Prescription Row (`data-testid="med-row-{id}"`)
1. **Dosage Segmented Toggle** (`data-testid="med-dose-toggle-{id}"`):
   - Segmented buttons for standard dosages (e.g. `500mg`, `1g`, `2g`).
   - Clicking immediately updates dosage in state and prescription summary.
2. **Route Selector** (`data-testid="med-route-select-{id}"`):
   - Dropdown options: `IV (Intravenosa)`, `VO (Vía Oral)`, `SC (Subcutánea)`, `IM (Intramuscular)`.
3. **Status Pill** (`data-testid="med-status-pill-{id}"`):
   - Color-coded badges:
     - `Pendiente`: Amber `#F59E0B` (clickable to trigger dispense modal)
     - `En Proceso`: Blue `#3B82F6`
     - `Administrado`: Green `#10B981` (shows checkmark + administering nurse)
     - `Omitido / Rehusado`: Gray `#64748B`

#### C. 5-Rights Electronic Dispense Verification Modal (`data-testid="med-dispense-modal"`)
Clicking any `Pendiente` status pill or the "Despachar" action opens the 5-Rights Safety Modal:
1. **The 5 Rights Checklist**:
   - [x] **Paciente Correcto**: Carlos Mendoza García (Expediente #EXP-2026-0881, Cama 302-A)
   - [x] **Medicamento Correcto**: Ceftriaxona Solución Inyectable
   - [x] **Dosis Correcta**: 1g
   - [x] **Vía Correcta**: Intravenosa lenta en infusión de 30 min
   - [x] **Horario Correcto**: 12:00 hrs (Dosis correspondiente a turno matutino)
2. **Nurse Electronic Signature / PIN**:
   - PIN input field: `data-testid="dispense-nurse-pin"` (placeholder: `PIN de 4 dígitos`, e.g. `1234`).
   - Error container: displays `Ingrese PIN de enfermería para autorizar` if submitted empty.
3. **Confirmation Action**:
   - Confirm button: `data-testid="dispense-confirm-btn"`.
   - On valid submit: closes modal, transitions medication status pill to `Administrado`, adds timestamp & nurse ID, and triggers a floating success toast: `✓ Medicamento Ceftriaxona 1g administrado correctamente`.

---

### 2.3 Component 3: Bedside SOAP Note Editor (`data-testid="sandbox-soap-editor"` / `data-testid="component-soap-editor"`)

#### A. Tabbed S-O-A-P Clinical Evaluation
Tab triggers allow seamless switching between the 4 sections of the Mexican clinical note standard:
1. **`S - Subjetivo`** (`data-testid="soap-tab-s"`):
   - Motivo de consulta y evolución sintomática.
   - **Interactive Pain Scale EVA (0-10) Slider** (`data-testid="soap-eva-slider"`):
     - Sliders values $0 \dots 10$.
     - Dynamic facial emoji indicator: `0: 😊 Sin dolor`, `2: 😐 Leve`, `5: 😟 Moderado`, `8: 😣 Severo`, `10: 😭 Insoportable`.
2. **`O - Objetivo`** (`data-testid="soap-tab-o"`):
   - Physical examination fields (Habitus exterior, Cabeza, Cardiopulmonar, Abdomen, Extremidades).
   - Auto-populated vital signs summary: `TA: 120/80 mmHg | FC: 74 bpm | SpO2: 98% | Temp: 36.7°C | Glasgow: 15/15`.
3. **`A - Análisis / Diagnóstico`** (`data-testid="soap-tab-a"`):
   - **CIE-10 Autocomplete Search & Selection** (`data-testid="soap-cie10-input"`):
     - Real-time catalog filtering against standard codes (`I10`, `I20.0`, `J18.9`, `E11.9`, `K35.8`, `S06.0`).
     - Selected diagnoses render as removable chip tags with code and description.
4. **`P - Plan de Tratamiento`** (`data-testid="soap-tab-p"`):
   - Medical orders, diet, parenteral hydration, diagnostic studies, warning signs, and surveillance criteria.

#### B. 1-Click Clinical Symptom Quick Chips (`data-testid="soap-chip-{slug}"`)
A ribbon of interactive clinical chips at the top of the editor:
- `data-testid="soap-chip-febril"`: `+ Febril (38.2°C)`
- `data-testid="soap-chip-disnea"`: `+ Disnea de medianos esfuerzos`
- `data-testid="soap-chip-dolor-toracico"`: `+ Dolor torácico opresivo`
- `data-testid="soap-chip-normotenso"`: `+ Normotenso y rítmico`
- `data-testid="soap-chip-abdomen-blando"`: `+ Abdomen blando no doloroso`
- `data-testid="soap-chip-glasgow-15"`: `+ Alerta y orientado (Glasgow 15/15)`
- **Behavior**: Clicking any chip immediately appends the standardized clinical text into the active section textarea and maintains editor focus.

#### C. NOM-004 Compliant Save Action
- **Button**: `data-testid="soap-save-btn"` ("Guardar Nota Médica de Evolución").
- **Validation**: Requires non-empty Subjetivo text and at least 1 CIE-10 diagnosis.
- **Audit Stamp**: Displays signed timestamp (`Firmado electrónicamente por Dr. Alejandro Ramos M. - Céd. Prof. 8492019 - NOM-004-SSA3-2012`), locks note fields, and displays green success toast.

---

### 2.4 Component 4: Shift Roster & Staff Schedule (`data-testid="sandbox-shift-roster"` / `data-testid="component-shift-roster"`)

#### A. Ward & Shift Navigation
1. **Hospital Ward Selector** (`data-testid="roster-area-select"`):
   - `Urgencias Adultos (16 camas)` (Default)
   - `Unidad de Cuidados Intensivos - UCI (8 camas)`
   - `Piso 3 Cirugía General (24 camas)`
2. **Shift Filter Tabs**:
   - `Matutino (07:00 - 15:00)`
   - `Vespertino (15:00 - 23:00)`
   - `Nocturno (23:00 - 07:00)`

#### B. Real-Time Nurse-to-Patient Staffing Ratio HUD (`data-testid="roster-ratio-indicator"`)
Calculated dynamically from active on-duty nurses and total occupied beds:
$$\text{Ratio} = 1 : \left\lceil \frac{\text{Total Beds}}{\text{Active Nurses}} \right\rceil$$
- **Ratio Thresholds**:
  - `1:3` to `1:4`: Green badge (`✓ Relación 1:4 - Óptimo según NOM-016-SSA3-2012`)
  - `1:5` to `1:6`: Amber warning badge (`⚠ Relación 1:6 - Carga límite`)
  - `> 1:6` or `0 nurses`: Crimson alert badge (`🚨 Relación Crítica - Sobrecarga de Personal`)

#### C. Staff Member Cards (`data-testid="staff-card-{id}"`)
- Profile details: Avatar with initials, online status indicator, staff name, and professional title.
- **Institutional Role Badges** (`data-testid="staff-role-badge-{id}"`):
  - **Médico Adscrito / Especialista**: Navy blue (`bg-blue-600 text-white`)
  - **Médico Residente (R2/R3)**: Teal (`bg-teal-600 text-white`)
  - **Enfermera Jefa de Piso**: Purple (`bg-purple-600 text-white`)
  - **Enfermero General**: Emerald green (`bg-emerald-600 text-white`)
  - **Camillero / Paramédico**: Amber (`bg-amber-600 text-white`)
- **Assigned Beds**: Displays assigned bed range (e.g. `Camas: 301 - 304`).
- **Interactive Reassignment Button** (`data-testid="staff-reassign-btn-{id}"`):
  - Opens 1-click popup allowing shift swapping or bed reassignment.
  - Submitting immediately updates bed tags and recalculates the staffing ratio HUD.

---

### 2.5 Component 5: Emergency Alert & Code Blue Banner (`data-testid="sandbox-emergency-alert"` / `data-testid="component-emergency-alert"`)

#### A. Visual & High-Urgency Motion Structure
- **Alert Banner Card** (`data-testid="emergency-banner-card"`):
  - High-contrast crimson container (`#DC2626` / `#991B1B`) with dual-rate strobe pulsation animation:
    ```css
    @keyframes pulse-strobe {
      0% { box-shadow: 0 0 0 0 rgba(220, 38, 38, 0.7), inset 0 0 10px rgba(255, 255, 255, 0.3); }
      50% { box-shadow: 0 0 25px 8px rgba(220, 38, 38, 0.9), inset 0 0 20px rgba(255, 255, 255, 0.6); }
      100% { box-shadow: 0 0 0 0 rgba(220, 38, 38, 0.7), inset 0 0 10px rgba(255, 255, 255, 0.3); }
    }
    ```
  - Emergency Title: `🚨 CÓDIGO AZUL · PARO CARDIORRESPIRATORIO`.
  - Location Details: `Ubicación: Cama 304 - UCI Adultos · Paciente: Roberto Garza (64a)`.
  - Assigned Resuscitation Team: `Líder: Dr. Ramos | Vía Aérea: Enf. Beltrán | Compresiones: Enf. Morales | Desfibrilador: Camillero Peña`.

#### B. Real-Time Elapsed Ticking Timer (`data-testid="emergency-timer"`)
- Displays exact elapsed resuscitation time formatted as `MM:SS` (e.g. `02:34 min transcurridos`).
- Updates every 1000ms via `setInterval`.

#### C. Web Audio API Alert Chime Generator (`data-testid="emergency-audio-toggle"`)
- Synthesizes authentic hospital emergency tones using standard browser `AudioContext`:
  ```javascript
  function playEmergencyChime(audioCtx, codeType) {
    if (!audioCtx || audioCtx.state === 'suspended') return;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = 'sine';
    // Alternates between 880Hz (A5) and 440Hz (A4)
    osc.frequency.setValueAtTime(880, audioCtx.currentTime);
    osc.frequency.setValueAtTime(440, audioCtx.currentTime + 0.25);
    gain.gain.setValueAtTime(0.2, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.5);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start();
    osc.stop(audioCtx.currentTime + 0.5);
  }
  ```
- Default state: `🔇 Audio Silenciado` (adheres strictly to browser autoplay policies); clicking unmutes and starts tone loop.

#### D. Emergency Code Selector (`data-testid="emergency-code-select"`)
Dropdown selector supporting:
- `code-blue`: Paro Cardiorrespiratorio (Crimson `#DC2626`)
- `code-red`: Incendio / Evacuación Inmediata (Orange-Red `#EA580C`)
- `code-gold`: Código Mater / Emergencia Obstétrica (Gold `#D97706`)
- `code-trauma`: Politraumatizado / Shock Severo (Purple `#7C3AED`)

#### E. Emergency Workflow Actions & Resolution Modal
1. **"Responder al Código" Button** (`data-testid="emergency-ack-btn"`):
   - Transitions status to `Equipo en Sitio · Reanimación en Progreso`.
   - Stops strobe flashing, transitions banner into solid clinical telemetry view.
2. **"Resolver Código" Button** (`data-testid="emergency-resolve-btn"`):
   - Opens Resolution Modal (`data-testid="emergency-resolve-modal"`):
     - Total resuscitation duration.
     - Clinical outcome selector: `Retorno de Circulación Espontánea (RCE)`, `Traslado a Hemodinamia`, `Defunción`.
     - Resuscitation physician notes and sign-off.
   - Submitting resolves the event, resets banner to `Todos los Servicios en Normalidad`, and logs record to audit trail.

---

## 3. Real-Time Theme Customizer Controls & One-Click Exporters Blueprint

```
+---------------------------------------------------------------------------------------------------+
|                                REAL-TIME THEME CUSTOMIZER CONTROLS                                |
|  [ Theme Presets: MD3 | Shadcn | Apple Health | Clinical Dark | Nordic Slate ]                    |
|  [ Primary Color: #0284c7 ] [ Accent Color: #0d9488 ] [ Canvas Mode: Light | Dark | OLED ]        |
|  [ Corner Radius: 0px -> 9999px ] [ Density: Compact | Comfortable | Spacious ]                   |
|  [ Typography: Inter | Roboto | Segoe UI ... ] [ Clinical Monospace: [x] ]                        |
+---------------------------------------------------------------------------------------------------+
|                                ONE-CLICK THEME EXPORTERS DRAWER                                   |
|  [ Tabs: CSS Variables | Tailwind Config | JSON Design Tokens ]   [ Copy Code ] [ Download File ] |
|  +---------------------------------------------------------------------------------------------+  |
|  | <pre><code data-testid="export-code-output"> ... </code></pre>                              |  |
|  +---------------------------------------------------------------------------------------------+  |
+---------------------------------------------------------------------------------------------------+
```

### 3.1 Customizer Reactive State Store
```javascript
const customizerState = {
  themeId: 'material3', // 'material3' | 'shadcn' | 'apple-health' | 'clinical-dark' | 'nordic'
  primary: '#0284c7',
  accent: '#0d9488',
  canvasMode: 'light', // 'light' | 'dark' | 'oled'
  radius: '12px',      // '0px' | '4px' | '8px' | '12px' | '16px' | '9999px'
  density: 'comfortable', // 'compact' | 'comfortable' | 'spacious'
  fontSans: 'Inter',
  fontMono: true,
  elevation: 'floating', // 'flat' | 'subtle' | 'floating' | 'elevated'
  contrastBoost: false,
  reduceMotion: false
};
```

### 3.2 Dynamic CSS Variables Injection Engine
When any customizer slider or selector is modified, the engine updates CSS custom properties on the preview container `#preview-sandbox`:
```javascript
function applyCustomizerToDOM(state) {
  const container = document.getElementById('preview-sandbox');
  if (!container) return;
  
  container.style.setProperty('--mdc-primary', state.primary);
  container.style.setProperty('--mdc-accent', state.accent);
  container.style.setProperty('--his-radius', state.radius);
  container.style.setProperty('--his-font-sans', `'${state.fontSans}', system-ui, sans-serif`);
  container.style.setProperty('--his-font-mono', state.fontMono ? "'JetBrains Mono', Consolas, monospace" : "inherit");
  
  if (state.density === 'compact') {
    container.style.setProperty('--his-density-padding', '6px 10px');
    container.style.setProperty('--his-density-gap', '6px');
    container.style.setProperty('--his-btn-h', '36px');
    container.style.setProperty('--his-font-size', '13px');
  } else if (state.density === 'spacious') {
    container.style.setProperty('--his-density-padding', '16px 24px');
    container.style.setProperty('--his-density-gap', '16px');
    container.style.setProperty('--his-btn-h', '52px');
    container.style.setProperty('--his-font-size', '16px');
  } else {
    container.style.setProperty('--his-density-padding', '10px 16px');
    container.style.setProperty('--his-density-gap', '12px');
    container.style.setProperty('--his-btn-h', '44px');
    container.style.setProperty('--his-font-size', '15px');
  }
  
  // Re-generate active code export output
  renderActiveExportSnippet();
}
```

---

### 3.3 One-Click Exporter Engines (3 Formats)

#### A. Format 1: CSS Variables (`:root { ... }`)
- **Button**: `data-testid="export-btn-css"`
- **File**: `mediswift-theme.css`
- **Generator**:
```javascript
function generateCssExport(state) {
  return `/* Medi-Swift HIS — Generated Design System Tokens (${state.themeId.toUpperCase()}) */
:root {
  --mdc-primary: ${state.primary};
  --mdc-primary-hover: ${shadeColor(state.primary, -15)};
  --mdc-primary-contrast: #ffffff;
  --mdc-accent: ${state.accent};
  --mdc-accent-hover: ${shadeColor(state.accent, -15)};
  --his-bg: ${state.canvasMode === 'dark' ? '#0f172a' : state.canvasMode === 'oled' ? '#000000' : '#f8fafc'};
  --his-surface: ${state.canvasMode === 'dark' ? '#1e293b' : state.canvasMode === 'oled' ? '#080c14' : '#ffffff'};
  --his-border: ${state.canvasMode === 'dark' ? '#334155' : state.canvasMode === 'oled' ? '#1e293b' : '#cbd5e1'};
  --his-radius: ${state.radius};
  --his-font-sans: '${state.fontSans}', system-ui, -apple-system, sans-serif;
  --his-font-mono: ${state.fontMono ? "'JetBrains Mono', Consolas, monospace" : "inherit"};
  --his-density-padding: ${state.density === 'compact' ? '6px 10px' : state.density === 'spacious' ? '16px 24px' : '10px 16px'};
  --his-density-gap: ${state.density === 'compact' ? '6px' : state.density === 'spacious' ? '16px' : '12px'};
  --his-touch-target: 44px;
}`;
}
```

#### B. Format 2: Tailwind CSS Configuration (`theme.extend`)
- **Button**: `data-testid="export-btn-tailwind"`
- **File**: `tailwind.config.js`
- **Generator**:
```javascript
function generateTailwindExport(state) {
  return `/** @type {import('tailwindcss').Config} */
module.exports = {
  theme: {
    extend: {
      colors: {
        'mdc-primary': {
          DEFAULT: '${state.primary}',
          hover: '${shadeColor(state.primary, -15)}',
          contrast: '#ffffff',
        },
        'mdc-accent': {
          DEFAULT: '${state.accent}',
          hover: '${shadeColor(state.accent, -15)}',
        },
        'his-surface': '${state.canvasMode === 'dark' ? '#1e293b' : state.canvasMode === 'oled' ? '#080c14' : '#ffffff'}',
        'his-canvas': '${state.canvasMode === 'dark' ? '#0f172a' : state.canvasMode === 'oled' ? '#000000' : '#f8fafc'}',
        'his-border': '${state.canvasMode === 'dark' ? '#334155' : state.canvasMode === 'oled' ? '#1e293b' : '#cbd5e1'}',
      },
      borderRadius: {
        'his': '${state.radius}',
      },
      fontFamily: {
        sans: ['${state.fontSans}', 'system-ui', 'sans-serif'],
        mono: ['JetBrains Mono', 'Consolas', 'monospace'],
      },
      minHeight: {
        'touch': '44px',
      },
    },
  },
  plugins: [],
};`;
}
```

#### C. Format 3: W3C Standard JSON Design Tokens
- **Button**: `data-testid="export-btn-json"`
- **File**: `mediswift-tokens.json`
- **Generator**:
```javascript
function generateJsonExport(state) {
  const tokens = {
    "$schema": "https://design-tokens.github.io/community-group/format/",
    "color": {
      "primary": { "$type": "color", "$value": state.primary, "$description": "Primary brand action color" },
      "accent": { "$type": "color", "$value": state.accent, "$description": "Clinical teal accent" },
      "background": { "$type": "color", "$value": state.canvasMode === 'dark' ? '#0f172a' : state.canvasMode === 'oled' ? '#000000' : '#f8fafc' },
      "surface": { "$type": "color", "$value": state.canvasMode === 'dark' ? '#1e293b' : state.canvasMode === 'oled' ? '#080c14' : '#ffffff' },
      "border": { "$type": "color", "$value": state.canvasMode === 'dark' ? '#334155' : state.canvasMode === 'oled' ? '#1e293b' : '#cbd5e1' }
    },
    "dimension": {
      "radius": { "$type": "dimension", "$value": state.radius, "$description": "Corner radius for cards" },
      "touchTarget": { "$type": "dimension", "$value": "44px", "$description": "WCAG 2.2 touch target minimum" }
    },
    "fontFamily": {
      "sans": { "$type": "fontFamily", "$value": `${state.fontSans}, system-ui, sans-serif` },
      "mono": { "$type": "fontFamily", "$value": "JetBrains Mono, Consolas, monospace" }
    }
  };
  return JSON.stringify(tokens, null, 2);
}
```

#### D. Copy to Clipboard & File Download Actions
- **Code Container**: `<code data-testid="export-code-output">`
- **Copy Button**: `data-testid="export-copy-btn"`
  - Invokes `navigator.clipboard.writeText(...)` with graceful fallback to `<textarea>` selection.
  - Shows animated checkmark and green toast: `✓ Código copiado al portapapeles`.
- **Download Button**: `data-testid="export-download-btn"`
  - Creates a client-side `Blob` with MIME type `text/css`, `application/javascript`, or `application/json` and triggers programmatic anchor download.

---

## 4. Global `window.DesignStudio` JavaScript API Specification

To enable 100% automated opaque-box testing by `scripts/test-design-studio-e2e.mjs` and project test harnesses, the Design Studio exposes `window.DesignStudio` with full method implementations and dual aliases:

```typescript
interface DesignStudioAPI {
  // Theme Presets & Customizer
  setTheme: (themeId: 'material3' | 'shadcn' | 'apple-health' | 'clinical-dark' | 'nordic') => void;
  getTheme: () => string;
  updateCustomizer: (params: {
    primary?: string;
    accent?: string;
    canvasMode?: 'light' | 'dark' | 'oled';
    radius?: string;
    density?: 'compact' | 'comfortable' | 'spacious';
    fontSans?: string;
    fontMono?: boolean;
    elevation?: string;
  }) => void;
  getCustomizerState: () => Record<string, any>;
  exportTheme: (format: 'css' | 'tailwind' | 'json') => string;

  // Multi-Device Simulator
  setDevice: (preset: 'desktop' | 'desktop-wide' | 'tablet' | 'tablet-landscape' | 'mobile' | 'mobile-large' | 'responsive') => void;
  setDevicePreset: (preset: 'desktop' | 'tablet' | 'mobile' | 'fluid') => void; // Dual alias
  getDevice: () => string;
  setOrientation: (orientation: 'portrait' | 'landscape') => void;
  getOrientation: () => string;
  setCustomViewport: (width: number, height: number) => void;
  getViewportDimensions: () => { width: number; height: number };
  setScale: (scale: number | 'fit') => void;
  getScale: () => number;
  toggleBezel: (show?: boolean) => boolean;

  // WCAG 2.2 Accessibility Auditing
  toggleA11yAudit: (enable?: boolean) => boolean;
  isA11yAuditActive: () => boolean;
  toggleTouchEnforce: (enable?: boolean) => boolean;
  toggleAutoFixDensity: (enable?: boolean) => boolean; // Dual alias
  isAutoFixDensityActive: () => boolean;
  getA11yScorecard: () => { total: number; pass: number; warn: number; fail: number; score: number; grade: string };
  getA11yAuditReport: () => any; // Dual alias
  runA11yAuditScan: () => any;

  // Hospital Sandbox Components Navigation
  setActiveSandboxTab: (tabId: 'vitals' | 'meds' | 'soap' | 'roster' | 'emergency') => void;
  setActiveSandboxComponent: (componentId: 'vital-monitor' | 'medication-dispenser' | 'soap-editor' | 'shift-roster' | 'emergency-alert') => void; // Dual alias
  getActiveSandboxComponent: () => string;

  // Medical Sandbox Actions
  setPatientRhythm: (rhythm: 'normal' | 'tachycardia' | 'bradycardia' | 'vfib') => void;
  silenceVitalAlarm: (durationSeconds?: number) => void;
  triggerNIBP: () => void;
  dispenseMedication: (medId: string, nursePin: string) => boolean;
  insertSoapSymptomChip: (chipSlug: string) => void;
  saveSoapNote: (noteData?: any) => { success: boolean; timestamp: string };
  reassignStaffShift: (staffId: string, targetBedOrShift: string) => boolean;
  triggerEmergencyCode: (codeType: 'code-blue' | 'code-red' | 'code-gold' | 'code-trauma') => void;
  triggerCodeBlue: (codeType: string) => void; // Dual alias
  acknowledgeEmergencyCode: () => void;
  resolveEmergencyCode: (resolutionData: { outcome: string; notes?: string }) => boolean;
}
```

---

## 5. Standardized DOM `data-testid` Reference Matrix

| Feature Domain | `data-testid` Attribute | Element Type | Description / Interaction |
|---|---|---|---|
| **Theme Switching** | `theme-select-material3` | `<button>` | Select Google Material 3 preset |
| | `theme-select-shadcn` | `<button>` | Select Shadcn/Radix UI preset |
| | `theme-select-apple-health`| `<button>` | Select Apple Health HIG preset |
| | `theme-select-clinical-dark`| `<button>` | Select High-Contrast Clinical Dark preset |
| | `theme-select-nordic` | `<button>` | Select Nordic Slate preset |
| **Customizer Controls**| `customizer-primary-picker`| `<input type="color">` | Primary color picker |
| | `customizer-primary-hex` | `<input type="text">` | Primary hex text input |
| | `customizer-accent-picker` | `<input type="color">` | Accent color picker |
| | `customizer-radius-slider` | `<input type="range">` | Corner radius slider |
| | `customizer-density-select`| `<select>` / buttons | Layout density switcher |
| | `customizer-font-select` | `<select>` | Typography family dropdown |
| | `customizer-mono-toggle` | `<input type="checkbox">` | Monospace numbers toggle |
| **Exporters** | `export-btn-css` | `<button>` | Switch to CSS Variables export tab |
| | `export-btn-tailwind` | `<button>` | Switch to Tailwind config export tab |
| | `export-btn-json` | `<button>` | Switch to JSON Design Tokens export tab |
| | `export-code-output` | `<code>` | Preformatted code output display |
| | `export-copy-btn` | `<button>` | 1-Click Copy to clipboard |
| | `export-download-btn` | `<button>` | 1-Click Download file |
| **Sandbox Tabs** | `sandbox-tab-vitals` / `sandbox-tab-vital-monitor` | `<button>` | Switch to Patient Vital Monitor |
| | `sandbox-tab-meds` / `sandbox-tab-medication-dispenser` | `<button>` | Switch to Medication Dispenser |
| | `sandbox-tab-soap` / `sandbox-tab-soap-editor` | `<button>` | Switch to Bedside SOAP Note Editor |
| | `sandbox-tab-roster` / `sandbox-tab-shift-roster` | `<button>` | Switch to Shift Roster |
| | `sandbox-tab-emergency` / `sandbox-tab-emergency-alert` | `<button>` | Switch to Emergency Alert Banner |
| **Vital Monitor** | `component-vital-monitor` / `sandbox-vital-monitor` | `<div>` | Vital Monitor sandbox container |
| | `ecg-canvas` | `<canvas>` | Real-time ECG waveform canvas |
| | `vital-fc-card` | `<div>` | Heart Rate (BPM) readout |
| | `vital-spo2-card` | `<div>` | SpO2 (%) readout |
| | `vital-ta-card` | `<div>` | Blood pressure & PAM readout |
| | `vital-rhythm-select` | `<select>` | Rhythm selector (normal, vfib, etc.) |
| | `vital-alarm-silence` | `<button>` | 120s Alarm silence countdown button |
| | `vital-nibp-measure` | `<button>` | Start NIBP measurement |
| **Medication Dispenser**| `component-med-dispenser` / `sandbox-medication-dispenser` | `<div>` | Medication Dispenser container |
| | `med-row-{id}` | `<div>` / `<tr>` | Medication row in checklist |
| | `med-dose-toggle-{id}` | `<div>` | Dosage selector buttons |
| | `med-route-select-{id}` | `<select>` | Route selector (IV, VO, etc.) |
| | `med-status-pill-{id}` | `<button>` / `<span>` | Interactive status pill (Pendiente, etc.) |
| | `med-dispense-modal` | `<div>` | 5-Rights nurse verification modal |
| | `dispense-nurse-pin` | `<input>` | Nurse 4-digit PIN input |
| | `dispense-confirm-btn` | `<button>` | Confirm dispense button |
| **SOAP Note Editor** | `component-soap-editor` / `sandbox-soap-editor` | `<div>` | SOAP Editor container |
| | `soap-tab-s` | `<button>` | Subjetivo tab |
| | `soap-tab-o` | `<button>` | Objetivo tab |
| | `soap-tab-a` | `<button>` | Análisis / Diagnóstico tab |
| | `soap-tab-p` | `<button>` | Plan de Tratamiento tab |
| | `soap-eva-slider` | `<input type="range">` | Pain EVA 0-10 slider |
| | `soap-cie10-input` | `<input>` | CIE-10 search bar |
| | `soap-chip-{slug}` | `<button>` | Quick clinical symptom tag button |
| | `soap-save-btn` | `<button>` | Guardar Nota de Evolución button |
| **Shift Roster** | `component-shift-roster` / `sandbox-shift-roster` | `<div>` | Shift Roster container |
| | `roster-area-select` | `<select>` | Ward selector (Urgencias, UCI, etc.) |
| | `roster-ratio-indicator`| `<div>` | Live nurse-to-patient staffing ratio HUD |
| | `staff-card-{id}` | `<div>` | Staff member profile card |
| | `staff-role-badge-{id}` | `<span>` | Colored role badge |
| | `staff-reassign-btn-{id}`| `<button>` | Bed / shift reassignment button |
| **Emergency Alert** | `component-emergency-alert` / `sandbox-emergency-alert` | `<div>` | Emergency Alert container |
| | `emergency-banner-card` | `<div>` | Strobe flashing emergency banner |
| | `emergency-code-select` | `<select>` | Code Blue/Red/Gold/Trauma dropdown |
| | `emergency-timer` | `<span>` | Live elapsed ticker |
| | `emergency-audio-toggle`| `<button>` | Web Audio chime mute/unmute toggle |
| | `emergency-ack-btn` | `<button>` | Responder al Código button |
| | `emergency-resolve-btn`| `<button>` | Resolver Código button |
| | `emergency-resolve-modal`| `<div>` | Emergency resolution modal dialog |

---

## 6. Edge Cases & Resilience Strategy

| # | Edge Case | Potential Issue | Mitigation / Blueprint Guarantee |
|---|---|---|---|
| 1 | **Web Audio Autoplay Policy** | AudioContext blocked by browser before user interaction | Alert chime begins muted (`🔇`); user must explicitly click audio toggle or trigger code button to activate audio. |
| 2 | **Canvas Resizing in ECG Sweep** | Resizing device frame distorts canvas aspect ratio | Waveform rendering listens to `ResizeObserver` on container, resets canvas internal pixel buffer to match bounding client rect, and rescales wave amplitude proportionally. |
| 3 | **Alarm Silence Expiry & Reset** | User clicks 120s silence button when countdown is already active | Clears existing `setInterval`, resets timer to 120 seconds, and refreshes UI countdown smoothly. |
| 4 | **Medication Dispense without PIN** | User submits 5-Rights modal with empty PIN | Submitting is blocked, input border turns red (`border-red-500`), error helper appears, and focus remains in input field. |
| 5 | **Empty SOAP Note Submission** | User clicks "Guardar Nota" without entering text or diagnosis | Validates note contents; highlights missing Subjetivo or CIE-10 field with clinical toast warning. |
| 6 | **Shift Reassignment Leaving Ward Empty** | Reassigning nurses leaves ICU with 0 nurses | Recalculates ratio as `1 : ∞`, flags critical crimson badge `🚨 Relación Crítica - UCI Sin Enfermeros`, and displays warning toast. |
| 7 | **Clipboard API Failure** | `navigator.clipboard` blocked in cross-origin / insecure context | Catches promise rejection, selects preformatted text automatically in a hidden `<textarea>`, and prompts user with `Ctrl+C`. |
| 8 | **Extreme Corner Radius on Data Tables** | User selects 9999px pill radius | Radius is applied strictly to outer card containers and buttons; tabular cells maintain structured layout alignment. |
| 9 | **Multiple Concurrent Code Blues** | Triggering a new code while previous is active | Automatically escalates to new code, resets elapsed timer, and records transition in event audit trail. |
| 10 | **Offline Execution** | Running `ui-design-studio.html` without internet connection | All JS is inline vanilla ES6+; all icons are embedded SVGs; zero CDN network calls required. |

---

## 7. Verification Method

To verify the implementation of the Sandbox components, Customizer, Exporters, and API:

1. **Verify Automated E2E Test Suite**:
   ```bash
   node scripts/test-design-studio-e2e.mjs
   ```
   *Expected*: 100% pass rate across Tiers 1-4.

2. **Verify Core App Build & Regression Tests**:
   ```bash
   npm run build
   node scripts/test-e2e-suite.mjs
   ```
   *Expected*: Clean build exit code 0; 52/52 core tests passing.

3. **Verify Programmatic API via Browser Console / Node**:
   - `window.DesignStudio.setTheme('clinical-dark')` -> Updates theme tokens.
   - `window.DesignStudio.setActiveSandboxTab('vitals')` -> Displays Vital Monitor.
   - `window.DesignStudio.setPatientRhythm('vfib')` -> Triggers chaotic wave & alarm.
   - `window.DesignStudio.exportTheme('tailwind')` -> Returns valid Tailwind config string.
