# Hard Handoff Report: Milestone M3 — Strict Patient Name/Surname Discrete Fields & Mapping

## 1. Observation
- Inspected codebase for patient name handling across types, helpers, adapters, PDF templates, and admission/edit UI components:
  - `src/types.ts`: `StructuredName` interface defined (`primerNombre`, `segundoNombre`, `apellidoPaterno`, `apellidoMaterno`, `nombres`, `nombreCompleto`); `Patient` interface updated with optional discrete name fields (`primerNombre`, `segundoNombre`, `apellidoPaterno`, `apellidoMaterno`).
  - `src/utils/pdfFormHelpers.ts`: Implemented `tokenizeCompound(str)` (handling multi-word Mexican surname/given name particles like "de la", "de las", "de los", "van der", "san", "del", etc. atomically) and `parseMexicanFullName(input: string): StructuredName` (handling single names, 2 tokens [first, last], 3 tokens [first, pat, mat], 4+ tokens [first1 first2, pat, mat], and comma format "Apellidos, Nombres"). Updated `splitPatientName` to return `{ nombres, apellidoPaterno, apellidoMaterno }` without inverting. Added `formatPatientFullName(patient)` which canonicalizes `[primerNombre, segundoNombre, apellidoPaterno, apellidoMaterno]` in Mexican natural order `[Given Names] [Paterno] [Materno]`.
  - `src/utils/acheSwiftAdapter.ts`: Fixed `splitFullName` and `assembleFullName` so they do NOT invert names. `assembleFullName` constructs `[nombres, apellido_paterno, apellido_materno]` in natural order. `acheSwiftToMediSwiftPatient` extracts discrete fields or parses `asData.nombre` into `primerNombre`, `segundoNombre`, `apellidoPaterno`, `apellidoMaterno`. `mediSwiftToAcheSwiftFormData` maps `primerNombre + segundoNombre` -> `nombres`, `apellidoPaterno` -> `apellido_paterno`, `apellidoMaterno` -> `apellido_materno`.
  - `src/utils/chubbFill.ts`: Corrected mapping so `Apellidos del Paciente` receives `[apellidoPaterno, apellidoMaterno]` and `Nombre del Paciente` receives `nombres`.
  - `src/utils/qualitasFill.ts`: Corrected `Text117` and `Text154` to use `formatPatientFullName(patient)` in natural order.
  - `src/utils/informeHcMap.ts`: Updated `resolveHcValue('nombre')` to use `formatPatientFullName(patient)`.
  - `src/components/ReceptionModal.tsx`: Upgraded patient registration form to support structured discrete inputs (`primerNombre`, `segundoNombre`, `apellidoPaterno`, `apellidoMaterno`), auto-populating from OCR or previous patient records and maintaining bidirectional synchronization with `nombre`.
  - `src/components/PatientEditModal.tsx`: Upgraded patient edit form to support structured discrete inputs and canonical full name generation.
  - `scripts/test-ache-swift-sync.mjs`: Added TC-NOM01 & TC-NOM10 testing complex Mexican particles ("María del Carmen De la Rosa Montes", "Juan San Martín López", comma formats) and verifying 10-cycle zero-drift bidirectional synchronization.

## 2. Logic Chain
1. *Mexican Naming Convention*: In Mexico, full names standardly follow `[Nombres de Pila] [Apellido Paterno] [Apellido Materno]`. Previous implementations split by whitespace and assigned `parts[0]` -> `paterno`, `parts[1]` -> `materno`, and `parts[2..]` -> `nombres`, which reversed or rotated names during serialization and PDF generation.
2. *Compound Particle Atomicity*: Surnames like "De la Rosa" or "San Martín" contain prepositions or articles. By pre-tokenizing multi-word compounds ("de la", "de los", "san", "santa", etc.) into single atomic tokens before positional classification, `parseMexicanFullName` correctly preserves compound surnames without mistakenly assigning "De" as a first name.
3. *Round-Trip Sync Parity & Convergence*: In cross-tab/cross-database synchronization between AcheSwift (`nombres`, `apellido_paterno`, `apellido_materno`) and MediSwift (`primerNombre`, `segundoNombre`, `apellidoPaterno`, `apellidoMaterno`, `nombre`), both systems now use identical canonical natural ordering `[Nombres] [Paterno] [Materno]`. Multi-cycle round-trip testing (TC-NOM10) confirms that arbitrary N cycles of sync produce 0% drift, 0% rotation, and 0% data loss.
4. *Insurer PDF Accuracy*: Chubb and Quálitas PDF forms demand distinct separation of Surnames vs Given Names ("Apellidos del Paciente" vs "Nombre del Paciente"). The discrete field mapping ensures forms are populated in strict accordance with insurance claims standards.

## 3. Caveats
- For legacy patient records where only a single unparsed `nombre` string exists, `formatPatientFullName` and `parseMexicanFullName` perform heuristic decomposition using the Mexican convention rules as fallback.
- Explicit titles (such as "Dr.", "Dra.", "Lic.") are preserved when provided in existing full name strings.

## 4. Conclusion
Milestone M3 (Strict Patient Name/Surname Discrete Fields & Mapping) is 100% completed, strictly adhering to Mexican naming conventions, NOM-004-SSA3-2012, and insurer PDF requirements. All TypeScript compilation (`tsc -b`), production build (`npm run build`), and automated sync tests pass with 0 errors.

## 5. Verification Method
1. **Sync & Mapping Test Suite**:
   ```bash
   node scripts/test-ache-swift-sync.mjs
   ```
   *Result*: 54/54 tests passed (100.0% success rate), including TC-NOM01 (particle & comma tests) and TC-NOM10 (10-cycle zero-drift stability).
2. **TypeScript Compilation**:
   ```bash
   npx tsc -b
   ```
   *Result*: Exited with code 0 (0 errors).
3. **Production Build**:
   ```bash
   npm run build
   ```
   *Result*: Exited with code 0 (Vite client production build succeeded in 9.57s).
