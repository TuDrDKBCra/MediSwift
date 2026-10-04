---
name: mediswift-sync
description: >
  Sincronización AcheSwift ↔ MediSwift sin iframe. Úsalo cuando la
  orden hable de ache-swift, motivo que se contamina, signos que no
  cruzan, rev, o “que la HC se vea como en AcheSwift”.
---

Lee `AGENTS.md`. Labor: sync. No publiques salvo que la orden diga publica.
HistoriaClinicaSuite es React nativo (`.as-doc`). No metas iframe.

Fuentes:
- MediSwift: Firebase `mediswift-hospital`.
- AcheSwift: Firebase `ache-swift` (`src/lib/acheSwiftFirebase.ts`).
- Expediente: `patient.acheSwift { data, rev, savedAt, source }`.

Reglas:
- El merge va por `rev`. No pises un rev local más nuevo.
- Motivo y padecimiento salen de `acheSwift.data`, no de stubs NOM
  (nombre de pila en `motivoConsulta`).
- Signos: `mergePatientSignos` / `hydrateAcheSwiftSheet.ts`.
  No escribas guiones `-/—` como vital.
- `nombres` lleva el primer nombre; el segundo no va a Motivo.
- Imprimir clona `#print-area .as-doc`. El PDF de expediente vive
  en Herramientas, no como segundo Imprimir.
- Hoja blanca. El marco sí usa el tema del hospital.

Comprueba con un folio real (p. ej. Salcedo MDCXLA0001) y di qué
campo quedó de cada lado.
