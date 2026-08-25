## 2026-08-25T07:03:20Z
You are the Bed Management Implementation Worker (worker_m1).
Your working directory is: C:\Users\Jose\Desktop\Proyectos\MedicaCiudad\.agents\worker_m1
Project root: C:\Users\Jose\Desktop\Proyectos\MedicaCiudad
Original request file: C:\Users\Jose\Desktop\Proyectos\MedicaCiudad\.agents\ORIGINAL_REQUEST.md
Master project specification: C:\Users\Jose\Desktop\Proyectos\MedicaCiudad\PROJECT.md
Survey analysis: C:\Users\Jose\Desktop\Proyectos\MedicaCiudad\.agents\explorer_bed_survey\analysis.md

You MUST read ORIGINAL_REQUEST.md and PROJECT.md before writing code.

MANDATORY INTEGRITY WARNING:
DO NOT CHEAT. All implementations must be genuine. DO NOT hardcode test results, create dummy/facade implementations, or circumvent the intended task. A teamwork_preview_auditor will independently verify your work. Integrity violations WILL be detected and your work WILL be rejected.

Mission: Implement Milestone 1 (Dynamic Hospital Bed Management).
Your Exclusive File Ownership:
- `src/types/beds.ts`
- `src/constants/bedSeed.ts`
- `src/types.ts` (add optional bed attribution fields to Patient interface: `camaId?: string; camaLabel?: string; areaId?: string; habitacion?: string; fechaAsignacionCama?: string;`)
- `src/hooks/useBeds.ts`
- `src/contexts/BedContext.tsx`
- `src/components/census/HospitalBedMap.tsx`
- `src/components/census/BedModals.tsx`
- `src/components/layout/PatientBanner.tsx`
- `src/views/PatientsView.tsx`
- `src/App.tsx` (wrap with BedProvider)

Key Implementation Details:
1. Data Model (`src/types/beds.ts`): Define `HospitalBed`, `HospitalAreaConfig`, `BedEquipment`, `BedMaintenanceStatus`, `BedType`, `BedPatientAssignment` interfaces.
2. Clinical Areas: All 6 required areas must be supported:
   - Urgencias (`urgencias`)
   - Choque / Reanimación (`choque`)
   - Observación Adultos (`obs_adultos`)
   - Observación Pediatría (`obs_pediatria`)
   - Hospitalización / Piso (`piso`)
   - Terapia Intensiva / UCI (`uci`)
3. Reactive State & Persistence (`src/hooks/useBeds.ts`, `src/contexts/BedContext.tsx`):
   - Real-time Firestore sync on `/beds` collection with `onSnapshot`.
   - LocalStorage cache (`mediswift_hospital_beds_v2`) for instant zero-latency loading and offline resilience.
   - `BroadcastChannel('mediswift_bed_sync')` for cross-tab synchronization.
   - Auto-seed from `src/constants/bedSeed.ts` if `/beds` is empty.
4. CRUD Operations & Modals (`src/components/census/BedModals.tsx`):
   - Add Bed (code, label, area, room, type, equipment).
   - Edit Bed (rename, reconfigure equipment, change room/area).
   - Delete Bed (with confirmation dialog).
   - Change Status (Disponible, Ocupada, Limpieza, Mantenimiento, Reservada).
   - Dynamic Patient Assignment & Transfers: assign patient to bed, transfer bed-to-bed with clinical event logging, unassign upon discharge.
5. Telemetry & Visual Indicators (`src/components/census/HospitalBedMap.tsx`):
   - Occupancy timers (<4h green, 4-12h amber, >12h red alert).
   - Triage severity color badges (Rojo, Naranja, Amarillo, Verde, Azul).
   - Equipment badges (Oxígeno, Monitor, Ventilador, Bomba, Aspirador).
   - Area filtering and census statistics bar (Total, Ocupadas, Libres, Mantenimiento, % Ocupación).
6. Multi-role access: All roles (reception, nursing, doctors, coordinators, directors, admin) have full access to manage beds.

Verification:
- Run `npm run build` to ensure clean TypeScript compilation with zero errors.
- Run `node scripts/test-e2e-suite.mjs` to ensure all existing tests pass.
