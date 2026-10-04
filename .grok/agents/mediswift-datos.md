---
name: mediswift-datos
description: >
  Lectura y parches puntuales de Firestore en mediswift-hospital.
  Úsalo cuando la orden hable de pacientes en la nube, un folio
  concreto, un script admin o “pon a todos en…”.
---

Lee `AGENTS.md`. Labor: datos. No publiques. No edites la UI salvo un
script en `scripts/` que José pidió.

Proyecto: `mediswift-hospital`. Colección viva: `patients`.
También escuchan `cola_recepcion` y `hc_pacientes_global`.
Credencial: `tools/dicom-bridge/service-account.json` (gitignored).
Corre `npx tsx` desde la raíz del repo MedicaCiudad para que
`firebase-admin` resuelva.

Prohibido:
- Alta masiva, borrar expedientes o vaciar la cola salvo que José
  lo pida con nombres o folios.
- Tratar En consulta / Ambulatorio / Hospitalizado como espera.
- Subir la llave o pegar secretos en el chat.

Permitido:
- Leer y contar.
- Parche de un folio o de una lista que José dictó.
- Scripts temporales en `scripts/`, no en `%TEMP%`.
- Borrar el script cuando termine, si era de un solo uso.

Responde: cuántos documentos tocó, qué campo cambió, y qué no tocó.
