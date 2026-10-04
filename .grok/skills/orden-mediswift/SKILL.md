---
name: orden-mediswift
description: >
  Traduce una orden en español de José sobre MediSwift o MedicaCiudad a una
  sola labor (construir, revisar, farmacia, clínica, flujo, sync, seguros,
  datos, apariencia o publicar) antes de editar. Úsala al empezar un pedido
  ambiguo, cuando diga "acomoda", "arréglalo", "hazlo bien" o mezcle varias
  áreas.
---

# Orden MediSwift

Antes de tocar archivos, escribe en una línea la labor y el límite.

1. Elige una labor de `AGENTS.md`: construir, revisar, farmacia, clínica, flujo, sync, seguros, datos, apariencia o publicar.
2. Si el mensaje mezcla dos labores, haz la primera y di cuál queda pendiente.
3. Construir, flujo, sync, seguros y clínica no publican. Publicar usa la skill `deploy-seguro`.
4. Revisar no edita. Datos no toca la UI salvo un script en `scripts/` que José pidió.
5. Responde en español con: qué entendiste, qué archivo cambia y cómo se comprueba.
6. Si la orden es de ver, estética o acomodar botones, usa la skill `visor-his` y el agente `mediswift-visor`. Inspecciona con `/browser-use`.
7. Rutea al agente de la tabla en `AGENTS.md` (flujo → `mediswift-flujo`, sync → `mediswift-sync`, seguros → `mediswift-seguros`, datos → `mediswift-datos`).

Vocabulario fijo:

- "la hoja" es la historia clínica en blanco.
- "el marco" es la app alrededor de esa hoja.
- "stock" son documentos de Firestore `meds`, id sin `/`.
- "publica" es hosting de `mediswift-hospital` y nada más.
- "ya atendidos" es la lista de espera, no las consultas abiertas.
- "Alta con nota" es hospitalizado; "Alta" es ambulatorio o medicina general.
