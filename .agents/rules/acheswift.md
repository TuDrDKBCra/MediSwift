---
description: Reglas unificadas del agente Medi-Ache Swift para actualización y propagación de Ache-Swift
trigger: model_decision
---

# Ache-Swift Update & Sync Rules (Medi-Ache Swift)

> Esta regla está unificada bajo el protocolo del agente **Medi-Ache Swift**. Consulta la guía integral en [.agents/rules/mediswift_to_acheswift_sync.md](file:///c:/Users/Jose/Desktop/Proyectos/MedicaCiudad/.agents/rules/mediswift_to_acheswift_sync.md).

Al realizar cambios o sincronizaciones con Ache-Swift:

1. **Prioridad AcheSwift-First:** Los cambios de expediente, plantillas y hoja clínica se originan e implementan en AcheSwift (`c:\Users\Jose\OneDrive\Desktop\ache-swift\`) y se replican a `public/ache-swift/` y MediSwift.
2. **Propagar cambios al espejo local:** Inmediatamente después de editar la fuente, ejecutar obligatoriamente:
   ```bash
   node scripts/build-ache-mirror.mjs
   ```
   para reflejar los cambios en la versión integrada local (`public/ache-swift-his/`).
3. **Paridad de datos:** Mantener la sincronización bidireccional 1:1 de pacientes e historias clínicas sin iframes.
4. **Despliegue Dual Obligatorio (AcheSwift Independiente):** Todo cambio en AcheSwift debe desplegarse y verificarse en **ambos** sitios de Firebase Hosting:
   - AcheSwift Independiente: `https://ache-swift.web.app` ejecutando `npx firebase deploy --only hosting` en `c:\Users\Jose\OneDrive\Desktop\ache-swift`.
   - MediSwift: `https://mediswift-hospital.web.app` ejecutando el deploy de MediSwift.
