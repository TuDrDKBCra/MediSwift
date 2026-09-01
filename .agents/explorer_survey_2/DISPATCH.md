## 2026-08-31T22:12:19Z

Explore both workspaces:
1) MediSwift: `c:\Users\Jose\Desktop\Proyectos\MedicaCiudad`
2) AcheSwift: `c:\Users\Jose\OneDrive\Desktop\ache-swift`

Focus areas:
1. Audit and map all patient name capture, parsing, display, and storage logic across all forms:
   - Admisión / Admission forms
   - Pacientes / Patient registry and edit forms
   - Registro Rápido / Quick Register modals/forms
   - Historia Clínica patient identification and header forms
2. Trace exact fields: `nombre`, `primerNombre`, `segundoNombre`, `apellidoPaterno`, `apellidoMaterno`, `nombreCompleto`, etc.
3. Identify all places where names are concatenated, split by space, wrongly assigned (e.g. putting first name into surname field or vice versa), or inverted in MediSwift and AcheSwift.
4. Trace data contracts, interfaces, database/storage schemas (Dexie / IndexedDB, SQLite, PostgreSQL, Firebase, or in-memory stores), and API endpoints handling patient identities.
5. Formulate precise mapping rules and helper functions needed to guarantee clean, deterministic separation of first names vs maternal/paternal surnames without mixing.
