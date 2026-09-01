## 2026-08-31T22:22:43Z

<USER_REQUEST>
You are Worker M3 on the Clinical History Redesign & Parity project.
Your working directory is `c:\Users\Jose\Desktop\Proyectos\MedicaCiudad\.agents\worker_m3`.
You MUST read `c:\Users\Jose\Desktop\Proyectos\MedicaCiudad\.agents\ORIGINAL_REQUEST.md` and `c:\Users\Jose\Desktop\Proyectos\MedicaCiudad\PROJECT.md` before starting.
Also review Explorer 2's findings in `c:\Users\Jose\Desktop\Proyectos\MedicaCiudad\.agents\explorer_survey_2\handoff.md`.

MANDATORY INTEGRITY WARNING:
DO NOT CHEAT. All implementations must be genuine. DO NOT hardcode test results, create dummy/facade implementations, or circumvent the intended task. A teamwork_preview_auditor will independently verify your work. Integrity violations WILL be detected and your work WILL be rejected.

Your write ownership (files you own exclusively):
- `src/types.ts`
- `src/utils/pdfFormHelpers.ts`
- `src/utils/acheSwiftAdapter.ts`
- `src/utils/chubbFill.ts`
- `src/utils/qualitasFill.ts`
- `src/utils/informeHcMap.ts`
- `src/components/ReceptionModal.tsx`
- `src/components/PatientEditModal.tsx`

Scope of Work for Milestone M3 (Strict Patient Name/Surname Discrete Fields & Mapping):
1. In `src/types.ts`:
   - Add discrete fields to `Patient` interface:
     - `primerNombre?: string;`
     - `segundoNombre?: string;`
     - `apellidoPaterno?: string;`
     - `apellidoMaterno?: string;`
2. In `src/utils/pdfFormHelpers.ts`:
   - Implement `parseMexicanFullName(input: string): StructuredName` (handling single names, 2 tokens [first, last], 3 tokens [first, pat, mat], 4+ tokens [first1 first2, pat, mat], compound particles like "de", "del", "de la", "san", "santa", "los", "las", and comma format "Apellidos, Nombres").
   - Update `splitPatientName(fullName: string)` to return `{ nombres, apellidoPaterno, apellidoMaterno }` correctly without inverting names and surnames.
   - Add `formatPatientFullName(p: Partial<Patient>): string`.
3. In `src/utils/acheSwiftAdapter.ts`:
   - Fix `splitFullName` and `assembleFullName` so they do NOT rotate or invert names/surnames in round-trip sync.
   - Map `patient.apellidoPaterno` <-> `asData.apellido_paterno`, `patient.apellidoMaterno` <-> `asData.apellido_materno`, `patient.primerNombre + segundoNombre` <-> `asData.nombres`.
4. In `src/utils/chubbFill.ts`, `src/utils/qualitasFill.ts`, and `src/utils/informeHcMap.ts`:
   - Ensure insurer PDF fields ("Apellidos del Paciente" / "Nombre del Paciente") receive the proper respective fields without inversion.
5. In `src/components/ReceptionModal.tsx` and `src/components/PatientEditModal.tsx`:
   - Upgrade the patient demographic form to capture structured inputs: `primerNombre`, `segundoNombre`, `apellidoPaterno`, `apellidoMaterno`, with auto-derivation of `nombre`.
6. Run verification commands in `c:\Users\Jose\Desktop\Proyectos\MedicaCiudad`:
   - `node scripts/test-ache-swift-sync.mjs`
   - `npx tsc -b`
   - `npm run build`
   Ensure all finish with 0 errors.

Write a complete report to `c:\Users\Jose\Desktop\Proyectos\MedicaCiudad\.agents\worker_m3\handoff.md` and send a completion message to parent with test outputs.
</USER_REQUEST>
