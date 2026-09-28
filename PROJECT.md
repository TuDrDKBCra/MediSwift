# Project: Reconstrucción Nativa de Historia Clínica y Motor de Mapeo de Aseguradoras

## Architecture
- **Environment**: React 18 + TypeScript + Vite + Tailwind CSS + Firebase (Firestore/Storage).
- **Clinical Document Rendering**: Native React component rendered inside `LetterSheetCanvas` simulating a letter-size physical page (816px × 1056px @ 96 DPI) using canonical AcheSwift CSS classes (`.as-doc`, `.as-header`, `.as-sec`, `.as-sub`, `.as-grid`, `.as-field`, `.as-val`, `.as-block-label`, `.as-block-body`, `.as-sv`) and `@media print` rules.
- **Form State & Clinical Logic**: Direct React two-way state binding to `nota` (`NotaMedicaNom004`) and `patient` (`Patient`), auto-calculating BMI/BP, auto-filling negative defaults, and synchronizing with Firestore through `usePatients` / `onSavePatient`.
- **UX & Paper Simulation**: Auto-expanding textareas that grow dynamically with content (`scrollHeight`), avoiding internal scrollbars; discrete "Autollenado Negativo" button that only fills empty fields with standardized clinical negative values without overwriting existing data.
- **Dynamic Insurance Mapping Engine**: Extensible administrative UI and service layer (`useInsurerFormats`, `informeHcMap`, Firestore collection `settings/aseguradoras` or `insurance_formats`) to configure insurance medical report formats, map destination AcroForm fields to clinical source keys, and provide smart mapping suggestions.

## Feature Inventory
| # | Feature | Description | Milestone | Source |
|---|---------|-------------|-----------|--------|
| 1 | Native Paper Canvas Rendering | Render clinical history inside `LetterSheetCanvas` using `.as-*` classes | M1 | ORIGINAL_REQUEST R1 |
| 2 | 14 Clinical Sections & 184 Fields | Faithful layout of all 14 clinical sections and fields from original AcheSwift | M1 | ORIGINAL_REQUEST R1, AcheSwift Spec |
| 3 | AcheSwift Design System & Typography | Standard fonts, blue palette headers, compact grids (.as-g2, .as-g3, .as-g4) | M1 | GEMINI.md, AcheSwift Spec |
| 4 | State & Persistence Binding | Two-way binding with `nota` and `patient` state, persisting directly to Firestore | M1 | React Explorer |
| 5 | Auto-Expanding Textareas | Textareas expand dynamically with text height (`scrollHeight`), zero inner scrollbars | M1 | ORIGINAL_REQUEST R2 |
| 6 | Non-Destructive Negative Autofill | Button to fill only empty fields with standard negative phrases ("NEG", "Niega", etc.) | M1 | ORIGINAL_REQUEST R2, AcheSwift Spec |
| 7 | Dynamic Gender Rules | Lock Gynecological fields with "No aplica" if patient is male | M1 | AcheSwift Spec |
| 8 | Somatometry & Vital Signs Calculations | Real-time BMI calculation and blood pressure formatting | M1 | AcheSwift Spec |
| 9 | Print Preview & Print Support | Pre-print modal/view and clean print stylesheet output | M1 | ORIGINAL_REQUEST R2, GEMINI.md |
| 10 | Dynamic Insurance Format Editor UI | Admin interface to create and edit insurer medical report templates | M2 | ORIGINAL_REQUEST R3 |
| 11 | Source-to-Destination Field Mapping | Map insurer fields to Historia Clínica source keys (`HcSourceKey`) | M2 | ORIGINAL_REQUEST R3, Insurance Explorer |
| 12 | Smart Suggestion Heuristic Engine | Heuristic engine that suggests mappings based on field name similarity | M2 | ORIGINAL_REQUEST R3, Insurance Explorer |
| 13 | Firestore Format Persistence | Save and retrieve insurer format configurations and mappings in Firebase | M2 | ORIGINAL_REQUEST R3, GEMINI.md |
| 14 | Elimination of Iframe from Suite | Remove `<AcheSwiftIframe>` from `HistoriaClinicaSuite.tsx` for `doc === 'hc'` | M3 | ORIGINAL_REQUEST R1 & Acceptance |
| 15 | Native Section Navigation & ScrollSpy | Native DOM querySelector navigation and scrollspy on `#sec-*` elements | M3 | React Explorer |
| 16 | Final E2E Verification & Build Integrity | 100% pass on acceptance criteria and clean `npm run build` / `tsc -b` | M3 | ORIGINAL_REQUEST Acceptance |

## Milestones
| # | Name | Scope | Dependencies | Status |
|---|------|-------|-------------|--------|
| M1 | Reconstrucción Nativa de Historia Clínica y UX | Construir componente nativo `AcheSwiftHistoriaClinicaSheet.tsx` con 14 secciones, 184 campos, `.as-*` CSS, `AutoExpandTextarea`, Autollenado Negativo no-destructivo, reglas de género, somatometría y vista previa de impresión | none | IN_PROGRESS |
| M2 | Motor Dinámico de Mapeo para Aseguradoras | Implementar/mejorar UI de administración en Firebase, mapeo de campos origen-destino, motor de sugerencias inteligentes con heurística y persistencia en Firestore | none | PLANNED |
| M3 | Integración General, Eliminación de Iframe y Verificación E2E | Conectar el nuevo componente nativo a `HistoriaClinicaSuite.tsx`, retirar `<AcheSwiftIframe>`, actualizar scrollspy/nav y verificar compilación `tsc -b` y `npm run build` | M1, M2 | PLANNED |

## Interface Contracts

### M1: `AcheSwiftHistoriaClinicaSheet` Component
```typescript
export interface AcheSwiftHistoriaClinicaSheetProps {
  patient: Patient;
  nota: NotaMedicaNom004;
  onChangeNota: (updater: (prev: NotaMedicaNom004) => NotaMedicaNom004) => void;
  readOnly?: boolean;
  onAutorellenarNeg?: () => void;
  printPreviewMode?: boolean;
}
```

### M1: `AutoExpandTextarea` Component
```typescript
export interface AutoExpandTextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  value: string;
  onChange: (e: React.ChangeEvent<HTMLTextAreaElement>) => void;
  minRows?: number;
  maxRows?: number;
}
```

### M2: Insurance Mapping Data Model
```typescript
export interface InsuranceFieldMapping {
  pdfField: string;
  hcKey: HcSourceKey | string;
  confidence?: number;
  transform?: 'uppercase' | 'date_iso' | 'split_first_name' | 'split_paternal' | 'split_maternal';
  defaultValue?: string;
}

export interface InsuranceFormatDocument {
  id: string;
  aseguradoraId: string;
  nombre: string;
  tipo: 'gmm' | 'autos' | 'general';
  version: number;
  storagePdfPath?: string;
  fieldMap: InsuranceFieldMapping[];
  activo: boolean;
  createdAt: string;
  updatedAt: string;
}
```

## Code Layout
- `src/components/clinical/AcheSwiftHistoriaClinicaSheet.tsx`: The 100% native Historia Clínica document sheet with all 14 sections and `.as-*` styling.
- `src/components/common/AutoExpandTextarea.tsx`: Dynamic auto-growing textarea component.
- `src/components/clinical/LetterSheetCanvas.tsx`: Virtual Letter paper container.
- `src/components/clinical/HistoriaClinicaSuite.tsx`: Main clinical suite integrating the native sheet, toolbar, autollenado button, and navigation.
- `src/utils/informeHcMap.ts`: Source key definitions, resolution logic, and smart suggestion heuristic engine.
- `src/hooks/useInsurerFormats.ts`: Firestore persistence hook for insurer formats.
- `src/components/insurance/PdfFormFieldEditor.tsx`: Administrative builder for insurer format mappings.
- `src/views/AseguradorasAdminView.tsx`: Insurer formats administration view.
