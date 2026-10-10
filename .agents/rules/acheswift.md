---
description: Reglas unificadas del agente Medi-Ache Swift para actualización y propagación de Ache-Swift
trigger: model_decision
---

# Ache-Swift Update & Sync Rules (Medi-Ache Swift)

> Esta regla está unificada bajo el protocolo del agente **Medi-Ache Swift**. Consulta la guía integral en [.agents/rules/mediswift_to_acheswift_sync.md](file:///c:/Users/Jose/Desktop/Proyectos/MedicaCiudad/.agents/rules/mediswift_to_acheswift_sync.md).

Al realizar cambios o sincronizaciones con Ache-Swift:

1. **Autorización previa obligatoria:** **NUNCA** modificar Ache-Swift en automático. Siempre presentar la propuesta de cambios con pros y contras a José y esperar su autorización explícita.
2. **Modificar en la fuente:** Todas las modificaciones deben realizarse en el directorio principal: `public/ache-swift/`.
3. **Propagar cambios:** Inmediatamente después de editar la fuente, ejecutar obligatoriamente:
   ```bash
   node scripts/build-ache-mirror.mjs
   ```
   para reflejar los cambios en la versión integrada local (`public/ache-swift-his/`).
4. **Paridad de datos:** Mantener la sincronización bidireccional 1:1 de pacientes e historias clínicas sin iframes.
