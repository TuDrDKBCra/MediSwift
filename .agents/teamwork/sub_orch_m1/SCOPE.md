# Scope: Milestone 1 — Perfeccionamiento a Profundidad de AcheSwift Master y Réplica (AcheSwift-First)

## Objective
Perfeccionar y optimizar a profundidad la suite clínica AcheSwift en el repositorio maestro (`c:\Users\Jose\OneDrive\Desktop\ache-swift\`) y propagar con paridad 1:1 absoluta a la réplica (`c:\Users\Jose\Desktop\Proyectos\MedicaCiudad\public\ache-swift\`).

## Authoritative Inputs
- `c:\Users\Jose\Desktop\Proyectos\MedicaCiudad\.agents\teamwork\ORIGINAL_REQUEST.md` (sección `## 2026-10-28T11:02:11Z`)
- `c:\Users\Jose\Desktop\Proyectos\MedicaCiudad\.agents\teamwork\orchestrator_4\PROJECT.md`
- `c:\Users\Jose\Desktop\Proyectos\MedicaCiudad\.agents\teamwork\explorer_survey_acheswift\survey_report.md`
- `c:\Users\Jose\Desktop\Proyectos\MedicaCiudad\.agents\teamwork\explorer_survey_print_nom004\survey_report.md`

## Specific Deliverables & Tasks
1. **Erradicación Total de Emojis en Botones (Zero-Emoji in Buttons Policy)**:
   - En `c:\Users\Jose\OneDrive\Desktop\ache-swift\index.html`:
     - Reemplazar los 22+ botones con caracteres Unicode/emojis (`✓`, `✕`, `🏛️`, `🌐`, `⚡`, `📋`, `📌`, `☰`) por iconos vectoriales SVG limpios (estilo Lucide/Heroicons SVG inline) y texto claro en español.
   - En `ache_form.html` y `ache_form_jsx.tsx`:
     - Reemplazar emojis en botones (`🏛️`, `🌐`, `⚙️`, etc.) por SVG inline.
2. **Motores de Cálculo Clínico**:
   - Verificar y asegurar exactitud en `swifts-clinical-core.js`:
     - IMC: 6 categorías según NOM-008.
     - PAM: $(\text{PAS} + 2\times\text{PAD})/3$.
     - Shock Index: $\text{FC}/\text{PAS}$ (alerta $>0.9$).
     - NEWS2: cálculo multivariable de deterioro clínico.
     - qSOFA: alerta de sepsis ($\text{FR}\ge 22$, $\text{PAS}\le 100$).
     - Cruce de alergias farmacológicas contra las 5 familias principales.
3. **Catálogos Médicos**:
   - Comprobar que la búsqueda en memoria de CIE-10 sobre `cie10-catalog-es.json` (10,982 diagnósticos) responde instantáneamente (<10ms).
   - Validar acceso ágil a CIE-11 OMS en español.
4. **Formatos Clínicos**:
   - Validar maquetación en hoja blanca, auto-crecimiento de textareas sin scroll interno, y guardado reactivo sin bloqueo para:
     - Historia Clínica General (`doc_hc`)
     - Historia Clínica Pediátrica (`doc_hc_ped` / `hc-ped-rn.js`)
     - Historia Clínica Recién Nacido (`doc_hc_rn` / `hc-ped-rn.js`)
     - Notas de Evolución (`doc_evol`)
     - Notas de Interconsulta (`doc_interconsulta`)
5. **Paridad Total con Réplica**:
   - Sincronizar todos los archivos modificados desde `c:\Users\Jose\OneDrive\Desktop\ache-swift\` hacia `c:\Users\Jose\Desktop\Proyectos\MedicaCiudad\public\ache-swift\` asegurando paridad byte por byte.
6. **Actualización de Service Worker**:
   - Incrementar versión de caché en `c:\Users\Jose\OneDrive\Desktop\ache-swift\sw.js` a `ache-swift-v20261028-v122` (y en réplica).

## Completion Criteria
- Cero emojis en botones interactivos en AcheSwift master y réplica.
- Cálculos clínicos verificados.
- Paridad 1:1 comprobada entre master y réplica.
- Service Worker actualizado.
