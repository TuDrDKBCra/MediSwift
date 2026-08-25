# Comprehensive Physician UI/UX Survey & Clinical Workspace Architecture

> **Author:** Physician UI UX Explorer  
> **Date:** 2026-08-25  
> **Project:** Medi-Swift / MedicaCiudad Clinical EMR System  
> **Target Scope:** Physician Workspace, Clinical Interface Tabs (`NotaMedicaTab`, `SignosVitalesTab`, `SolicitudesTab`, `RecetaTab`, `Nom004Tab`), Patient Clinical Hub (`PatientVisitHub`, `PatientBanner`, `UrgenciasWorkspace`), Clinical Decision Support, Multi-Device WCAG 2.2, Google Material 3 Clinical Styling, and E2E Test Verification.

---

## Executive Summary

The Medi-Swift clinical workstation has a solid medical-legal foundation with full NOM-004-SSA3-2012 compliance, real-time hemodynamic metrics (PAM, Shock Index, Glasgow, EVA, IMC), automated pharmacovigilance for drug allergies, dynamic CIE-10 lookup across 11,000+ codes, and bidirectional synchronization with Ache-Swift.

However, clinical ergonomics analysis reveals key friction points that induce cognitive fatigue and slow down physicians during fast-paced emergency shifts and hospital rounds:
1. **Vertical Linear Scrolling Overload:** `HistoriaClinicaSuite.tsx` (1,117 lines) renders 11 full form sections in a single tall column without anchor navigation, collapsible accordions, or persistent contextual headers.
2. **Context Fragmentation:** Ordering diagnostic labs or prescribing medications requires switching completely away from the medical note to separate tabs (`SolicitudesTab`, `RecetaTab`), forcing the physician to hold previous findings in mental memory.
3. **Absence of a Sticky Clinical Command Center:** No single-click SOAP macro engine, emergency order bundles (e.g., "Código Infarto", "Código Sepsis", "Código Trauma"), or high-frequency prescription regimens.
4. **Touch Target Density Inconsistency:** Desktop forms have optimized click targets, but tablet ward-round ergonomics require strict WCAG 2.2 touch targets ($\ge 44 \times 44\text{px}$) with adaptive progressive disclosure.
5. **Material 3 Visual Hierarchy Opportunities:** While Google Material 3 tokens exist in `src/index.css`, clinical surfaces and critical telemetry badges can be elevated using tonal surface containers and dynamic alert colors to guide the physician's eye immediately to deteriorating patients.

---

## 1. Deep Codebase Architecture & Current Clinical Tabs Audit

### 1.1 `NotaMedicaTab.tsx` & `HistoriaClinicaSuite.tsx`
- **Location:** `src/components/NotaMedicaTab.tsx` (delegator) $\rightarrow$ `src/components/clinical/HistoriaClinicaSuite.tsx` (1,117 lines).
- **Core State & Handlers:**
  - `nota`: Holds the 11-section `NotaMedicaNom004` state (`motivoConsulta`, `padecimientoActual`, `antecedentesHeredofamiliares`, `antecedentesPersonalesNoPatologicos`, `antecedentesPersonalesPatologicos`, `alergias`, `antecedentesGinecoObstetricos`, `interrogatorioAparatosSistemas`, `exploracionFisica`, `somatometria`, `estudiosAuxiliares`, `diagnostico`, `codigoCie10`, `pronostico`, `tratamientoPlan`, `tipoModalidad`, `pediatrico`).
  - `modalidad`: Multi-modality switch (`adulto` | `pediatrico` | `rn`), auto-detected from `patient.edad` (lines 71–77).
  - `audit`: Real-time NOM-004 compliance scoring engine (`ClinicalEngine.audit.auditExpediente`, lines 84–87).
  - `autosaveStatus`: Debounced 1,500ms multi-target persistence saving to `localStorage`, Firestore via `onSave`, and `ache_swift_patient_payload` (lines 127–190).
  - Live IMC Calculation: Real-time World Health Organization (WHO) BMI classification (`somatometria.peso` and `somatometria.talla`, lines 220–246).
- **Ergonomic Findings & Cognitive Bottlenecks:**
  - *Strengths:* Excellent structured data capture, auto-calculated IMC with color-coded classification, quick suggestion chips for common symptoms (lines 558–567) and medical history negations (lines 620, 665, 710, 757).
  - *Weaknesses:* The form spans over 1,000 vertical lines. When editing section 5 (Pronóstico y Tratamiento), the doctor loses sight of section 1 (Padecimiento actual) and vital signs. A floating/sticky section index or dual-pane layout is required.

### 1.2 `SignosVitalesTab.tsx`
- **Location:** `src/components/SignosVitalesTab.tsx` (406 lines).
- **Core Clinical Calculations:**
  - **Mean Arterial Pressure (PAM):** $\text{PAM} = \frac{2 \times \text{PAD} + \text{PAS}}{3}$ (lines 64–70).
  - **Shock Index:** $\text{SI} = \frac{\text{FC}}{\text{PAS}}$ with alert trigger if $\text{SI} > 0.9$ (lines 71–75, 195–204).
  - **Physiological Alert Badges:** SatO2 hypoxemia thresholds, temperature classification (hypothermia, normothermia, febricula, fever), and capillary glycemia status (lines 78–105).
  - **Interactive Neurological Glasgow Scale (GCS 3–15):** Eye (1–4), Verbal (1–5), Motor (1–6) dropdowns with single-click insertion into triage notes (`applyGcsToNotes`, lines 115–122).
  - **Visual Analog Scale for Pain (EVA 0–10):** 11 interactive colored buttons (0 to 10) with one-click insertion (`applyEvaToNotes`, lines 124–132, 355–379).
- **Ergonomic Findings:**
  - Highly functional, high-density physiological assessment.
  - Button target sizes on the EVA scale (`h-8`, line 371) are 32px high, which is below the WCAG 2.2 44x44px touch target guideline for tablet use. Increasing the hit area to $\ge 44\text{px}$ improves mobile tablet triage.

### 1.3 `SolicitudesTab.tsx`
- **Location:** `src/components/SolicitudesTab.tsx` (293 lines).
- **Core Features:**
  - Dual split panel: Laboratorio (`ESTUDIOS_LAB` catalog with multi-select checkboxes) and Imagenología (`ESTUDIOS_IMAGEN` catalog with multi-select checkboxes).
  - Interconsultation specialty selector (`ESPECIALIDADES`).
  - Independent print actions: Print Lab, Print Imaging, Print All.
- **Ergonomic Findings:**
  - The checkbox list (`his-study-grid`) is capped at `max-h-48` with scrolling.
  - Adding fast emergency diagnostic order bundles ("Perfil Cardíaco", "Perfil Hepático", "Perfil Renal", "Serie Politrauma", "Perfil Infeccioso") will save 10–15 individual clicks per admission.

### 1.4 `RecetaTab.tsx` & Pharmacy Integration
- **Location:** `src/components/RecetaTab.tsx` (377 lines).
- **Sub-components:** `MedPickerSection.tsx` (324 lines), `VademecumViewerModal.tsx` (187 lines), `PosologyCombobox.tsx`.
- **Core Features:**
  - Structured medication items (`structuredItems`) + free text prescription notes.
  - Smart posology suggestions automatically generated by pharmaceutical form (ampoules, tablets, syrups, drops, ointments) in `MedPickerSection.tsx` (lines 80–95).
  - Pharmacovigilance safety engine (`allergyWarnings`, lines 80–107): Cross-references patient allergy records with prescribed medications for Penicillins / Beta-lactams, Sulfonamides, and NSAIDs.
  - Real-time stock decrement sync with hospital pharmacy queue (`onPharmacyRequest`).
  - Double half-letter prescription print format (Original & Copy on 1 sheet).
- **Ergonomic Findings:**
  - Highly capable two-column desktop layout.
  - Needs 1-click clinical prescription templates (e.g. "Esquema Analgesia", "Esquema Gastritis/Úlcera", "Esquema Infección Respiratoria", "Esquema HTA Urgencia") to drastically reduce prescription authoring time.

### 1.5 `Nom004Tab.tsx`
- **Location:** `src/components/Nom004Tab.tsx` (216 lines).
- **Core Features:** Complete read-only view of the official medical record matching the Mexican Official Standard NOM-004-SSA3-2012. Includes direct export to Microsoft Word `.docx` (`downloadHistoriaClinicaDocx`) and Hospital PDF (`PdfExportService.generateAndOpenPdf`).

### 1.6 Patient Clinical Hub & Workspace Navigation
- **Location:** `PatientBanner.tsx` (319 lines), `PatientVisitHub.tsx` (319 lines), `UrgenciasWorkspace.tsx` (271 lines).
- **Core Features:**
  - `PatientBanner`: Sticky clinical header displaying patient name, triage priority badge, bed assignment, admission time, status dropdown, fast workflow transition buttons (1-click advance to next status, waiting room, insurer authorization), and quick-switch pills.
  - `PatientVisitHub`: Timeline of clinical events (`actual`), follow-up actions (`acciones`: nota de evolución, interconsulta, nota de ingreso, nota de alta), and daily grouped history (`historial`).
  - `UrgenciasWorkspace`: Desktop/tablet split-screen workspace managing patient sidebar, banner, navigation tabs, and tab panels.

---

## 2. Comprehensive Ergonomics & Layout Analysis

| Dimension | Current State | Ergonomic Challenge | Proposed Enhancement |
|---|---|---|---|
| **Cognitive Load** | High density of inputs across 11 NOM-004 sections | Doctor must scroll repeatedly to review vitals and exam while writing plan | Dual-pane or sticky side drawer for Telemetry & Decision Support; section jump anchors |
| **Click Fatigue** | 8–15 clicks to fill lab requests, diagnoses, and medication prescriptions | Repetitive manual typing of standard clinical findings | 1-Click Clinical Command Center with SOAP Macros, Emergency Diagnostic Bundles, and Prescription Regimens |
| **Context Switching** | Tabs are isolated; switching tabs hides the patient note | Physician cannot see lab orders or vitals while editing prescription | Persistent Quick-Action Drawer & Summary Glance bar in all tabs |
| **Touch Ergonomics** | Desktop-optimized small buttons and 32px targets | Small buttons cause misclicks on iPad/Android ward rounds | Enforce WCAG 2.2 $\ge 44 \times 44\text{px}$ touch targets across all mobile/tablet views |
| **Visual Hierarchy** | Standard borders and solid buttons | Important patient alerts (Shock index, allergies, abnormal glucose) blend in | Material 3 tonal surfaces, elevated container tokens, and pulsating critical status badges |

---

## 3. Clinical Command Center Architecture

The Clinical Command Center provides a high-efficiency action bar that stays accessible across the physician's workflow:

```
+----------------------------------------------------------------------------------------------------+
| [⚡ COMMAND CENTER]                                                                                |
| [SOAP Macros: Precordial | Politrauma | Resp/Neumonía | Abdomen Agudo | Gineco | Pediátrico]       |
| [Emergency Bundles: 🚨 Cód. Infarto | 🩸 Cód. Choque/Sepsis | 🧠 Cód. Trauma | 🫁 Broncoespasmo]    |
| [Rx Templates: 💊 Analgesia IV | 💊 Gastroprotección | 💊 Antibioticoterapia | 💊 Antihipertensivo]|
+----------------------------------------------------------------------------------------------------+
```

### 3.1 One-Click SOAP Note Macros

| Macro Name | Target Clinical Presentation | Pre-populated Subjective & Objective | Recommended CIE-10 & Diagnosis | Standard Plan & Orders |
|---|---|---|---|---|
| **SCA / Dolor Precordial** | Paciente con dolor torácico opresivo, irradiación a brazo izq/mandíbula, diaforesis | Dolor torácico opresivo retroesternal EVA 8/10, ruidos cardíacos rítmicos sin soplos | `I20.0` Angina inestable / `I21.9` Infarto agudo del miocardio | Reposo absoluto, O2 suplementario, ECG 12 derivaciones, Enoxaparina, AAS, Clopidogrel |
| **Politrauma / Accidente Vial** | Colisión vehicular o atropellamiento, dolor cervical/lumbar, contusiones | Mecanismo de alta energía, dolor a la palpación cervical, Glasgow 15/15, sin focalización | `T14.9` Traumatismo no especificado / `S13.4` Esguince cervical | Collarín Philadelphia, Serie ósea trauma, TAC cráneo si amerita, Ketorolaco IV, Sol. Fisiológica |
| **Infección Respiratoria / Neumonía** | Tos productiva, disnea, fiebre, dolor pleurítico, estertores | Fiebre de 38.5°C, estertores crepitantes basales, SatO2 91%, polipnea | `J18.9` Neumonía no especificada / `J06.9` Infección respiratoria aguda | Micronebulizaciones, Ceftriaxona + Claritromicina, Paracetamol IV, Rx Tórax PA y Lateral |
| **Dolor Abdominal / Apendicitis** | Dolor en fosa ilíaca derecha, náusea, anorexia, signo de rebote | Signo de McBurney (+), Blumberg (+), Rovsing (+), resistencia muscular voluntaria | `K35.8` Apendicitis aguda no especificada / `R10.0` Abdomen agudo | Ayuno estricto, Solución Hartmann 1000ml, BH, QS, EGO, USG abdominal / TAC, Valoración Cirugía General |
| **Crisis Hipertensiva** | Cefalea pulsátil, acúfenos, fosfenos, TA $\ge 180/110\text{ mmHg}$ | TA 190/115 mmHg, fondo de ojo sin edema papilar agudo, sin déficit neurológico | `I10` Hipertensión esencial (primaria) / `I11.9` Cardiopatía hipertensiva | Captopril 25mg SL o Amlodipino 5mg VO, monitorización continua de TA cada 15 min, ECG |
| **Gastroenteritis / Deshidratación** | Evacuaciones diarreicas líquidas, vómito, deshidratación leve-moderada | Mucosa oral seca, abdomen blando depresible, ruidos hidroaéreos aumentados | `A09` Diarrea y gastroenteritis de presunto origen infeccioso | Solución Fisiológica / Hartmann 1000ml IV, Ondansetrón 8mg IV, Butilhioscina 20mg IV, Dieta astringente |

### 3.2 Emergency Order Triggers (1-Click Diagnostic & Treatment Bundles)

1. **🚨 Código Infarto:**
   - *Laboratorio:* Biometría Hemática, Química Sanguínea 6 elementos, Troponina I/T ultrasensible, CPK-MB, Tiempos de Coagulación (TP/TTP).
   - *Imagen:* Electrocardiograma 12 derivaciones urgente, Telerradiografía de Tórax.
   - *Medicamentos:* Ácido Acetilsalicílico 300mg VO, Clopidogrel 300mg VO, Enoxaparina 60mg SC, Isosorbida 5mg SL.
2. **🩸 Código Sepsis / Choque:**
   - *Laboratorio:* Gasometría arterial, Lactato sérico, Biometría Hemática con diferencial, Química Sanguínea, Examen General de Orina, Hemocultivo x2.
   - *Imagen:* Radiografía de Tórax portátil, Ultrasonido FAST/Abdominal.
   - *Manejo:* Carga rápida Solución Hartmann 30ml/kg en 3 horas, Ceftriaxona 1g IV + Metronidazol 500mg IV.
3. **🧠 Código Trauma / TCE:**
   - *Laboratorio:* BH, QS, TP/TTP, Grupo y RH, Examen toxicológico.
   - *Imagen:* TAC simple de Cráneo, Serie de Columna Cervical (AP, Lat, Odontoides), Radiografía de Tórax y Pelvis.
   - *Manejo:* Inmovilización cervical, Manitol al 20% si hay signos de hipertensión intracraneal, analgesia no opioide.
4. **🫁 Código Broncoespasmo / Asma:**
   - *Laboratorio:* Gasometría arterial si SatO2 <90%.
   - *Imagen:* Radiografía de Tórax PA.
   - *Manejo:* Micronebulización con Salbutamol 2.5mg + Bromuro de Ipratropio 0.5mg cada 20 min x 3 dosis, Hidrocortisona 200mg IV o Dexametasona 8mg IV.

### 3.3 Prescription Templates (1-Click Regimens)

- **Analgesia Básica Urgencias:** Ketorolaco 30mg IV c/8h + Paracetamol 1g IV c/8h por 24h.
- **Protección Gástrica Hospitalaria:** Omeprazol 40mg IV c/24h en ayuno.
- **Antiemético / Procinético:** Metoclopramida 10mg IV c/8h o Ondansetrón 8mg IV c/8h.
- **Antibioticoterapia Empírica Urgencias:** Ceftriaxona 1g IV c/12h + Metronidazol 500mg IV c/8h.
- **Solución de Mantenimiento:** Solución Mixta (0.9% / Glucosa 5%) 1,000 ml IV para 8 horas (125 ml/h).

---

## 4. Clinical Decision Support & Evidence Assist

### 4.1 Fast CIE-10 Search & Smart Diagnostics
- **Current implementation:** `src/hooks/useCie10Catalog.ts` and `src/data/cie10Urgencias.ts` load 11,000+ codes indexed in memory using prefix and substring matching.
- **Enhancement:**
  - Fast keyboard shortcuts: ArrowUp/ArrowDown selection and Enter key to insert.
  - Emergency Quick-Chips: Top 12 emergency diagnostic codes displayed as direct 1-click buttons (`J06.9` Rinofaringitis, `A09` Gastroenteritis, `I10` Hipertensión, `E11.9` Diabetes, `K35.8` Apendicitis, `S13.4` Esguince cervical, `R10.0` Abdomen agudo, `J18.9` Neumonía, `N39.0` ITU, `M54.5` Lumbalgia, `K29.7` Gastritis, `T14.9` Politraumatismo).
  - Diagnostic code insertion immediately cross-links with suggested laboratory panels and prescriptions.

### 4.2 Enhanced Pharmacovigilance & Drug Interaction Engine
- **Allergy Shield:** Real-time cross-referencing of penicillin derivatives (`amoxicilina`, `ampicilina`, `piperacilina`), sulfonamides (`trimetoprima`, `sulfametoxazol`), and NSAIDs (`ketorolaco`, `ibuprofeno`, `diclofenaco`, `naproxeno`, `aspirina`, `metamizol`, `clonixinato`).
- **Drug-Drug Interaction Matrix:**
  - *NSAID + Anticoagulant/Antiplatelet:* Severe bleeding risk flag.
  - *Tramadol + SSRI/Metoclopramida:* Serotonin syndrome / seizure threshold warning.
  - *Quinolones (Ciprofloxacino) + Antiácidos (Hidróxido de Aluminio/Magnesio):* Chelation and absorption failure alert.
  - *Potassium Sparing Diuretics + ACE Inhibitors / ARBs:* Hyperkalemia warning.
- **Renal Dosing Guidance:** Automatic calculation linking patient age, gender, weight, and serum creatinine to display Cockcroft-Gault / CKD-EPI clearance and alert when dosage adjustment is required in `VADEMECUM_CATALOG`.

### 4.3 Integrated Smart Clinical Reference Cards
- Embedded calculators (`ClinicalCalculatorsModal.tsx` / `MedicalCalculators.ts`):
  - **CKD-EPI 2021 & Cockcroft-Gault** (Glomerular Filtration Rate).
  - **Free Water Deficit** in Hypernatremia.
  - **Body Surface Area (BSA)** (Mosteller & DuBois).
  - **Alvarado Score** for Acute Appendicitis.
  - **CURB-65 Score** for Community-Acquired Pneumonia mortality risk.
  - One-click copy/insert into clinical note narrative.

---

## 5. Multi-Device Adaptability & WCAG 2.2 Touch Compliance

```
+----------------------------------------------------------------------------------------------------+
| DEVICE VIEWPORT SPECIFICATIONS                                                                     |
|                                                                                                    |
| [1] Tablet Round Mode (768px - 1024px):                                                           |
|     • Minimum Touch Target: 44 x 44px (WCAG 2.2 Criterion 2.5.8 Target Size)                       |
|     • Spacing between clickable targets: >= 8px                                                    |
|     • Single-column fluid card layout with large tap chips                                         |
|     • Collapsible side drawer instead of static multi-column sidebar                               |
|                                                                                                    |
| [2] Desktop Workstation Mode (>= 1280px):                                                          |
|     • Streamlined dense multi-column layout (Fitts's Law optimized)                                |
|     • Split-screen: Clinical Note on Left (60%), Telemetry / Orders on Right (40%)                 |
|     • Full keyboard shortcuts (Alt+S: Save, Alt+N: New Note, Alt+R: Prescribe)                     |
+----------------------------------------------------------------------------------------------------+
```

### 5.1 WCAG 2.2 Target Size (Level AA - Criterion 2.5.8)
- Target sizes must be at least $24 \times 24\text{px}$ minimum, with $44 \times 44\text{px}$ recommended for healthcare environments where clinicians wear latex gloves or use tablet styluses during rounds.
- All buttons, checkboxes in `SolicitudesTab`, EVA rating numbers in `SignosVitalesTab`, and suggestion chips in `HistoriaClinicaSuite` must have active touch areas $\ge 44 \times 44\text{px}$ on touch devices.

---

## 6. Google Material 3 Clinical Design System

### 6.1 Material 3 Surface Architecture & Color Roles

```css
/* Tonal Surface Containers */
--md3-surface: #ffffff;
--md3-surface-container-lowest: #f8fafc;
--md3-surface-container-low: #f1f5f9;
--md3-surface-container: #e2e8f0;
--md3-surface-container-high: #cbd5e1;
--md3-surface-container-highest: #94a3b8;

/* Clinical Accent Tones */
--md3-primary: #0284c7;        /* Clinical Blue - Primary Actions */
--md3-secondary: #0d9488;      /* Hospital Teal - Secondary Accents */
--md3-tertiary: #d97706;       /* Medical Gold - Warnings & Highlighting */
--md3-error: #e11d48;          /* Alert Crimson - Allergies & Contraindications */
--md3-critical: #dc2626;       /* Critical Red - Shock & Vital Telemetry Alerts */
--md3-success: #16a34a;        /* Normality Green - Stable Vitals & Completed Sections */
```

### 6.2 Elevated Status Badges for Patient Telemetry

1. **Shock Index Alert Badge:**
   - Normal ($\le 0.9$): Subtle emerald pill `bg-emerald-500/10 text-emerald-600 border-emerald-500/20`.
   - Alert ($> 0.9$): Elevated pulsating crimson badge `bg-red-600 text-white font-black shadow-lg animate-pulse ring-2 ring-red-400`.
2. **Mean Arterial Pressure (PAM):**
   - Normal ($70 - 105\text{ mmHg}$): Slate badge with bold text.
   - Hypotension ($< 65\text{ mmHg}$): High-contrast orange alert badge.
   - Hypertensive Crisis ($\text{PAS} \ge 180$ or $\text{PAD} \ge 120$): Bold red warning badge.
3. **Oxygen Saturation (SatO2):**
   - Normal ($\ge 95\%$): Emerald badge.
   - Mild Hypoxemia ($90 - 94\%$): Amber warning badge.
   - Severe Hypoxemia ($< 90\%$): Deep red pulsating badge with $O_2$ supplemental reminder.
4. **Glasgow Coma Scale (GCS):**
   - $13 - 15$: Leve / Alerta (Blue).
   - $9 - 12$: Moderado (Amber).
   - $\le 8$: Severo / Coma (Red - Intubation Risk Alert).

---

## 7. Test Infrastructure & Quality Assurance Plan

### 7.1 Existing Test Suite Status
- Running `node scripts/test-e2e-suite.mjs` executes **52 test cases across 15 modules and 4 testing tiers with 100% pass rate (52/52)**.
- Running `node scripts/test-clinical-edge-cases.mjs` executes **14 adversarial clinical test cases with 100% pass rate (14/14)**.

### 7.2 Verification Protocol for Clinical UI/UX Enhancements
When implementing the Physician UI/UX Overhaul:
1. **Zero Breaking Changes to Data Contracts:**
   - Keep all TypeScript interfaces intact: `NotaMedicaNom004`, `SignosVitales`, `Solicitudes`, `RecetaItem`, `Patient`, and `UserProfile`.
   - Ensure `compileNotaMedicaText` and `parseNotaFromPatient` remain 100% backward and forward compatible.
2. **Automated Verification:**
   - Run `npm run build` to confirm zero TypeScript compiler errors or bundle breakages.
   - Run `node scripts/test-e2e-suite.mjs` to ensure all 52 existing test assertions pass without regression.
   - Run `node scripts/test-clinical-edge-cases.mjs` to guarantee adversarial edge cases (vital crisis, pediatric APGAR, extreme recipes) continue passing.
3. **New Test Coverage for Physician UI/UX:**
   - Verify SOAP macro generators produce valid `NotaMedicaNom004` structures.
   - Verify Emergency Order Bundles correctly format `lab` and `imaging` study lists.
   - Verify Drug-drug interaction detector flags known contraindication pairs.
   - Verify touch-target CSS styles meet the WCAG 2.2 $\ge 44\text{px}$ requirement.

---

## 8. Concrete Implementation Blueprint for Implementation Agents

```
========================================================================================
IMPLEMENTATION STACK & FILE BLUEPRINT
========================================================================================

1. Component: ClinicalCommandCenter.tsx
   Path: src/components/clinical/ClinicalCommandCenter.tsx
   Role: Sticky quick-action bar with SOAP note macros, emergency bundles, and Rx templates.
   Props: {
     patient: Patient;
     theme: Theme;
     onApplySoapMacro: (macro: SoapMacro) => void;
     onApplyEmergencyBundle: (bundle: EmergencyBundle) => void;
     onApplyRxTemplate: (template: RxTemplate) => void;
     onOpenCalculators: () => void;
     onOpenVademecum: () => void;
     readOnly?: boolean;
   }

2. Catalog: clinicalMacros.ts
   Path: src/constants/clinicalMacros.ts
   Role: Curated database of emergency SOAP macros, 1-click diagnostic bundles, and prescription regimens.

3. Component: TelemetryGlanceBar.tsx
   Path: src/components/clinical/TelemetryGlanceBar.tsx
   Role: Compact, sticky patient telemetry header with elevated M3 status badges (PAM, Shock Index, SatO2, Temp, Glucemia, GCS, Allergies).

4. Enhancement: HistoriaClinicaSuite.tsx
   Path: src/components/clinical/HistoriaClinicaSuite.tsx
   Role: Integrate ClinicalCommandCenter, floating section jump anchors, and dual-pane layout on widescreen displays.

5. Enhancement: SignosVitalesTab.tsx & RecetaTab.tsx
   Path: src/components/SignosVitalesTab.tsx, src/components/RecetaTab.tsx
   Role: Ensure WCAG 2.2 44x44px minimum target sizes, elevated alert badges, and drug-drug interaction matrix.
========================================================================================
```
