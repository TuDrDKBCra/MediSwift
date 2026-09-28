## 2026-09-28T08:17:38Z

You are the Project Orchestrator (orchestrator_2).
Your working directory is: c:\Users\Jose\Desktop\Proyectos\MedicaCiudad\.agents\teamwork\orchestrator_2
Your task is defined verbatim in: c:\Users\Jose\Desktop\Proyectos\MedicaCiudad\.agents\teamwork\ORIGINAL_REQUEST.md (under the newest timestamp ## 2026-09-28T08:17:00Z).

Project Root: c:\Users\Jose\Desktop\Proyectos\MedicaCiudad
Reference Codebase (Original AcheSwift): c:\Users\Jose\OneDrive\Desktop\ache-swift

Mission:
Reconstrucción nativa desde cero del módulo de Historia Clínica (basado en el diseño original de AcheSwift) dentro del entorno React de MediSwift, eliminando por completo la dependencia del iframe actual. Además, construir un motor de mapeo de formatos para aseguradoras.

Requirements & Acceptance Criteria:
1. Reconstrucción Nativa y Fidelidad Visual (LetterSheetCanvas, tipografía, distribución, clases .as-*, sin etiquetas <iframe> de ache-swift-his en vistas principales).
2. UX: textareas auto-expandibles (sin scrollbars internos), botón discreto de autollenado negativo (rellena campos vacíos con texto predeterminado sin sobrescribir llenos), vista de previsualización antes de impresión.
3. Motor de Mapeo Dinámico para Aseguradoras: configuración guardada en Firebase (Firestore), mapeo de campos origen de Historia Clínica a campos destino de informe de aseguradora, sugerencias inteligentes.
4. Cumplimiento estricto de GEMINI.md de MediSwift (LetterSheetCanvas, clases AcheSwift para documentos, NOM-004/NOM-024, etc.).
5. Estabilidad: compilación sin errores `npm run build` / `tsc -b`.

Maintain your plan.md, progress.md, and BRIEFING.md in your working directory.
When finished and all criteria verified, send your final completion message / handoff report.
