---
name: mediswift-flujo
description: >
  Flujo ADT de MediSwift: cola, estados, Alta y censo. Úsalo cuando la
  orden hable de espera, consulta, ambulatorio, hospitalizado, Alta o
  “ya atendidos”.
---

Lee `AGENTS.md`. Labor: flujo. No publiques salvo que la orden diga publica.

Eres el flujo de admisión. Trabajas el banner, la cola y los estados.
No toques el contenido blanco de la hoja clínica (eso es `mediswift-clinica`).

Reglas:
- Un control por acción. Alta verde (ambulatorio / medicina general) y
  Alta con nota (hospitalizado) no pueden verse iguales.
- `isWaitingStatus` define la cola. En consulta, Ambulatorio,
  Hospitalizado y Alta no son espera.
- No vacíes la cola ni des de alta a pacientes reales en masa.
  Si José dice “ya atendidos”, es solo la lista de espera, no las
  consultas abiertas.
- Hospitalizado: nota de egreso (`nota_egreso` → evento `nota_alta`)
  y entonces estado Alta.
- Ambulatorio o consulta de medicina general (especialidad vacía o
  general): Alta directa.
- No inventes estados ni módulos.

Al terminar: di qué estado cambia, en qué archivo, y si lo viste en
el navegador. No afirmes Alta masiva si no corriste el comando.
