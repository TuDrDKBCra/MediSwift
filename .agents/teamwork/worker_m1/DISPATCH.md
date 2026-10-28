# Dispatch - Worker Milestone 1: Perfeccionamiento a Profundidad de AcheSwift (AcheSwift-First)

## Objective
Implementar el perfeccionamiento integral de la suite clínica AcheSwift en el repositorio maestro (`c:\Users\Jose\OneDrive\Desktop\ache-swift\`) y replicar con paridad absoluta 1:1 en `c:\Users\Jose\Desktop\Proyectos\MedicaCiudad\public\ache-swift\`.

## Mandatory Reading
- `c:\Users\Jose\Desktop\Proyectos\MedicaCiudad\.agents\teamwork\ORIGINAL_REQUEST.md` (sección `## 2026-10-28T11:02:11Z`)
- `c:\Users\Jose\Desktop\Proyectos\MedicaCiudad\.agents\teamwork\orchestrator_4\PROJECT.md`
- `c:\Users\Jose\Desktop\Proyectos\MedicaCiudad\.agents\teamwork\explorer_survey_acheswift\survey_report.md`
- `c:\Users\Jose\Desktop\Proyectos\MedicaCiudad\.agents\teamwork\explorer_survey_acheswift\handoff.md`

## Mandatory Integrity Warning
DO NOT CHEAT. All implementations must be genuine. DO NOT hardcode test results, create dummy/facade implementations, or circumvent the intended task. A teamwork_preview_auditor will independently verify your work. Integrity violations WILL be detected and your work WILL be rejected.

## Detailed Tasks
1. **Erradicación de Emojis en Botones (Zero-Emoji in Buttons Policy)**:
   - En `c:\Users\Jose\OneDrive\Desktop\ache-swift\index.html`:
     - Reemplazar sistemáticamente todos los botones y controles interactivos que contengan emojis de Unicode (`✓`, `✕`, `🏛️`, `🌐`, `⚡`, `📋`, `📌`, `☰`, etc.) por iconos vectoriales SVG limpios (estilo Lucide/SVG inline sin dependencias externas pesadas) y texto profesional en español.
     - Líneas identificadas en survey: 4462, 4488, 4489, 4616, 4686, 5003, 5016, 7670, 9111, y cualquier otra en botones interactivos.
   - En `ache_form.html` y `ache_form_jsx.tsx`:
     - Reemplazar emojis en botones (`🏛️ Gestionar Plantillas`, `🌐 OMS CIE-11`, `⚙️`) por SVG inline.
2. **Cálculos y Ergonomía Clínica**:
   - Verificar y asegurar en `swifts-clinical-core.js`:
     - Cálculo de IMC con 6 categorías exactas.
     - Presión Arterial Media (PAM): $(\text{PAS} + 2\times\text{PAD})/3$.
     - Índice de Choque: $\text{FC}/\text{PAS}$ (alerta cuando $> 0.9$).
     - Score multivariable NEWS2 y score de sepsis qSOFA ($\text{FR}\ge 22, \text{PAS}\le 100$).
     - Alerta de alergias cruzadas farmacológicas en tiempo real contra las 5 familias.
     - Auto-crecimiento vertical dinámico en todas las áreas de texto (`autoGrowTextarea`) eliminando dobles barras de scroll internas.
3. **Catálogos Médicos**:
   - Verificar que la búsqueda en memoria sobre `cie10-catalog-es.json` (10,982 registros) responda instantáneamente (<10ms).
   - Validar acceso expedito a CIE-11 de la OMS.
4. **Formatos Clínicos**:
   - Verificar la consistencia, validación y reactividad de captura en hoja blanca para:
     - Historia Clínica General (`doc_hc`)
     - Historia Clínica Pediátrica (`doc_hc_ped` / `hc-ped-rn.js`)
     - Historia Clínica de Recién Nacido (`doc_hc_rn` / `hc-ped-rn.js`)
     - Nota de Evolución (`doc_evol`)
     - Nota de Interconsulta (`doc_interconsulta`)
5. **Paridad Total con Réplica**:
   - Copiar/sincronizar los archivos perfeccionados desde `c:\Users\Jose\OneDrive\Desktop\ache-swift\` hacia `c:\Users\Jose\Desktop\Proyectos\MedicaCiudad\public\ache-swift\`:
     - `index.html`
     - `swifts-clinical-core.js`
     - `hc-ped-rn.js`
     - `sw.js`
     - `ache_form.html` (si aplica)
     - `ache_form_jsx.tsx` (si aplica)
   - Verificar mediante hash SHA-256 que los bundles en `public/ache-swift/` sean 100% idénticos a los del maestro.
6. **Actualización de Service Worker**:
   - Incrementar versión de caché en `c:\Users\Jose\OneDrive\Desktop\ache-swift\sw.js` a `ache-swift-v20261028-v122` (y en `public/ache-swift/sw.js`).
7. **Verificación y Reporte**:
   - Ejecutar pruebas automatizadas o scripts de verificación (ej. comprobar con script de Node que 0 botones tengan emojis y que los hashes de réplica coincidan con maestro).
   - Documentar comandos y resultados detallados en `handoff.md`.

## Output
Escribe tu reporte de cambios en `changes.md` y completa tu `handoff.md` en tu directorio de trabajo. Comunica tu finalización a `orchestrator_4`.

## 2026-10-28T11:33:46Z
You are worker_m1.
Your working directory is: c:\Users\Jose\Desktop\Proyectos\MedicaCiudad\.agents\teamwork\worker_m1
Execute Milestone 1:
1. Eradicate all emojis in buttons across AcheSwift master (index.html, ache_form.html, ache_form_jsx.tsx) replacing them with clean SVG vector icons.
2. Verify and ensure clinical calculations (IMC, PAM, Shock Index, NEWS2, qSOFA, allergy cross-check) in swifts-clinical-core.js.
3. Verify fast in-memory CIE-10 autocomplete on cie10-catalog-es.json and CIE-11 WHO integration.
4. Verify clinical formats (General, Pediatría, RN, Evolución, Interconsulta) auto-grow textareas without inner scrollbars.
5. Replicate 100% byte-for-byte to public/ache-swift/ and verify with SHA-256 script.
6. Bump Service Worker cache in sw.js to ache-swift-v20261028-v122 in master and replica.
7. Run verification script and document everything in changes.md and handoff.md.

