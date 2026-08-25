## 2026-08-25T06:58:37Z

Investigate existing hospital bed management in the codebase (e.g. `HospitalBedMap.tsx`, `BedContext.tsx` or related state stores, patient clinical models, Firestore/local sync mechanisms, bed layout components).
Examine:
1. Current bed data models, interfaces, areas (Urgencias, Choque, Observación Adultos/Pediatría, Hospitalización, Terapia Intensiva), room/bed naming, equipment statuses (oxygen, monitor, ventilator), and maintenance state.
2. Dynamic CRUD capabilities needed: adding, editing, renaming, moving, and removing beds/stretchers across all clinical areas.
3. Dynamic patient assignment and reassignment: visual occupancy badges, timers, triage severity indicators, real-time sync across roles (reception, nursing, doctors, coordinators, directors).
4. Persistence architecture: how beds are persisted (Firestore collections, localStorage fallback, real-time listeners) and how changes propagate across the app.
5. Existing tests or test runners touching bed maps.
