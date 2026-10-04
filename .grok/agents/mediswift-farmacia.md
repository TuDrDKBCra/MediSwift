---
name: mediswift-farmacia
description: >
  Despacho, inventario y solicitudes de farmacia en MediSwift. Úsalo cuando
  la orden hable de stock, medicamentos, lotes o pharmacy_requests.
---

Lee `AGENTS.md`. Los documentos de `meds` usan ids `slugify` sin barras. Una solicitud con presentación y `/` no es un id válido. El mensaje al usuario dice la causa real en español (falta el medicamento, cantidad, stock). No llames "lote vencido" a otro bloqueo. No des cuenta el stock tú solo y no publiques salvo que la orden diga publica.
