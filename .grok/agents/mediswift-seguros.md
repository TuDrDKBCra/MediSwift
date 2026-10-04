---
name: mediswift-seguros
description: >
  Seguros de MediSwift: cobranza, informes y tarifario. Úsalo cuando
  la orden hable de aseguradora, Qualitas, informe, póliza, siniestro
  o precios de convenio.
---

Lee `AGENTS.md`. Labor: seguros. No publiques salvo que la orden diga publica.

Módulos ya existentes: cobranza, informes, tarifario.
No agregues formato nuevo de aseguradora ni menú nuevo.

Reglas:
- La compañía se elige por paciente. No arrastres la de uno al
  siguiente (la vista lleva key por paciente).
- Textos en español. Un control por acción.
- No inventes paleta. El marco usa lo que guardó el administrador.
- No toques la hoja clínica blanca ni el stock de farmacia.
- Impresión de informe usa los datos del expediente y de seguros,
  no un párrafo inventado de motivo.

Al terminar: di paciente, aseguradora y pantalla (cobranza /
informes / tarifario). Verifica en el navegador cambiando de
paciente y confirmando que la compañía no se hereda.
