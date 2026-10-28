# Handoff Report — Explorer Survey AcheSwift

**Agent:** `explorer_survey_acheswift`  
**Working Directory:** `c:\Users\Jose\Desktop\Proyectos\MedicaCiudad\.agents\teamwork\explorer_survey_acheswift`  
**Milestone:** `survey_acheswift_investigation`  
**Recipient / Parent:** `orchestrator_4` (`73746b7e-366f-427b-964a-d0bf4ac2c304`)  
**Date:** 2026-10-28  

---

## 1. Observation

1. **Paridad de Archivos Maestro vs Réplica**:
   - Se ejecutó script de hash criptográfico SHA-256 comparando `c:\Users\Jose\OneDrive\Desktop\ache-swift\` contra `c:\Users\Jose\Desktop\Proyectos\MedicaCiudad\public\ache-swift\`.
   - Los archivos esenciales de la aplicación son idénticos byte por byte:
     - `index.html`: 837,452 bytes en ambos.
     - `swifts-clinical-core.js`: 33,813 bytes en ambos.
     - `hc-ped-rn.js`: 29,355 bytes en ambos.
     - `clinical-print-suite.js`: 46,267 bytes en ambos.
     - `expediente-hub.js`: 48,355 bytes en ambos.
     - `farmacia-rx-engine.js`: 62,976 bytes en ambos.
     - `instituciones-manager.js`: 98,432 bytes en ambos.
     - `cie10-catalog-es.json`: 741,327 bytes en ambos (10,982 códigos).
     - `data/pharmacy-inventory.json`: 13,414 bytes en ambos.
   - Archivos presentes en Maestro pero ausentes en Réplica: `ache_form_jsx.tsx` (75,221 B), `ache_form.html` (54,943 B), `ache_style.css` (24,585 B), `ai-preview.html`, `aplicar-icono.ps1`, `recovered-hc-backup.json`, scripts en `scripts/*.mjs` y pruebas en `tests/*.spec.js`.
   - Archivos en estado "modificado" entre Maestro y Réplica (`.firebaserc`, `package.json`, `firestore.rules`, `README.md`): la discrepancia radica estrictamente en terminaciones de línea CRLF (Windows) vs LF.
2. **Formatos Clínicos Mapeados**:
   - `doc_hc` (Historia Clínica General): `index.html:5722-6268` y `ache_form_jsx.tsx`.
   - `doc_hc_ped` (Historia Clínica Pediátrica): `hc-ped-rn.js:116-200` (`buildPedHtml()`).
   - `doc_hc_rn` (Historia Clínica de Recién Nacido): `hc-ped-rn.js:201-287` (`buildRnHtml()`).
   - `doc_evol` (Nota de Evolución): `index.html:6269-6397`.
   - `doc_interconsulta` (Interconsulta Médica): `index.html:6398-6550`.
   - `doc_receta`, `doc_lab`, `doc_imagen`: `index.html:6551-6813`.
3. **Cálculos y Ergonomía Clínica**:
   - `swifts-clinical-core.js:183-285` (`evaluateVitalsScores`): cálculo de IMC con 6 categorías, PAM con fórmula $(\text{PAS} + 2\times\text{PAD})/3$, Índice de Choque ($\text{FC}/\text{PAS}$ con umbral $>0.9$), NEWS2 (parámetros FR, SatO2, PAS, FC, Temp) y qSOFA ($\text{FR}\ge 22, \text{PAS}\le 100$).
   - `swifts-clinical-core.js:287-325`: comprobación en vivo de interacciones y alergias cruzadas contra 5 familias farmacológicas.
   - Textareas auto-expandibles: `autoGrowTextarea()` en AcheSwift y `SmartTextarea.tsx` en MediSwift.
4. **Catálogos Médicos**:
   - CIE-10: `cie10-catalog-es.json` (10,982 registros en español); `index.html:9551` (`preindexarCieCatalogo()`) para búsquedas sub-10ms en memoria.
   - CIE-11: `index.html:9507` (`abrirCIE11OMS()`) enlace oficial con la OMS en español (`https://icd.who.int/browse/2024-01/mms/es#/search/`).
   - Vademécum: `data/pharmacy-inventory.json` e integración con `farmacia-rx-engine.js` (posologías automáticas por forma farmacéutica y deducción de stock).
5. **Incumplimiento de Política Zero-Emoji en Maestro**:
   - Se detectaron 22 botones en `index.html` con caracteres Unicode/emojis (ej. `✓`, `✕` en líneas 4488, 4489, 4616, 4686, 5003, 5016).
   - En `ache_form_jsx.tsx`: línea 32 (`🏛️ Gestionar Plantillas`) y línea 445 (`🌐 OMS CIE-11`).
   - En MediSwift (`src/components/clinical/`): 0 botones con emojis (100% de cumplimiento).
6. **Impresión Oficial y Paginación**:
   - `printAcheSwiftHc.ts`, `printAcheSwiftEvol.ts`, `printAcheSwiftHcPed.ts`, `printAcheSwiftHcRn.ts`, `printAcheSwiftInterconsulta.ts` carecen de directivas CSS explícitas de `@media print { page-break-inside: avoid; break-inside: avoid; }`.
   - `printAcheSwiftHc.ts` omite el identificador institucional CLUES y el sello temporal de auditoría de 15 minutos (NOM-004 / NOM-024).

---

## 2. Logic Chain

1. **Premisa 1 (Identidad y Fuente de Verdad):** La regla maestra del proyecto establece la prioridad *AcheSwift-First* y paridad 1:1 entre `c:\Users\Jose\OneDrive\Desktop\ache-swift\` y MediSwift. Dado que el núcleo de scripts y el `index.html` de Maestro y Réplica tienen hashes idénticos (Obs. 1), el código funcional en Maestro es sólido y representa fielmente el comportamiento de producción.
2. **Premisa 2 (Completitud de Formatos):** La suite en `index.html` y `hc-ped-rn.js` contempla íntegramente los 5 formatos clínicos requeridos (Obs. 2). Sin embargo, en MediSwift (`AcheSwiftDocumentSheet.tsx`), mientras que `nota_hc`, `nota_evolucion` e `interconsulta` cuentan con UI completa, las variantes pediátrica (`hc_ped`) y neonatal (`hc_rn`) solo están completamente plasmadas en los generadores de impresión (`printAcheSwiftHcPed.ts` y `printAcheSwiftHcRn.ts`), dejando un hueco de captura interactiva que debe sincronizarse.
3. **Premisa 3 (Calidad Estética y Reglas del Proyecto):** Las reglas en `GEMINI.md` y `AGENTS.md` ordenan explícitamente la política *Zero-Emoji en botones* y la *Zero-Box Policy* en logotipos. Dado que en Maestro existen botones con emojis (Obs. 5), se requiere una refactorización cosmética quirúrgica en Maestro para sustituirlos por iconos SVG limpios, manteniendo idéntico comportamiento funcional.
4. **Premisa 4 (Robustez de Impresión Oficial):** La NOM-004 y NOM-024 exigen trazabilidad, inmutabilidad tras ventana de gracia de 15 minutos y presentación documental pulcra. La ausencia de directivas anti-corte de página en los archivos `src/utils/printAcheSwift*.ts` (Obs. 6) genera riesgo de saltos de página antiestéticos o tablas truncadas en impresiones físicas o PDFs.

---

## 3. Caveats

- **Ambiente de lectura:** La investigación fue estrictamente de solo lectura (read-only); no se modificó ningún archivo de código fuente, de pruebas ni de configuración en ninguno de los tres directorios.
- **Entorno de compilación:** No se ejecutaron modificaciones en `node_modules` ni despliegues a Firebase durante esta fase exploratoria.
- **Dependencia de sesión de Firebase:** Los datos remotos en Firestore (`hc_pacientes_global` y `cola_recepcion`) dependen de la autenticación del usuario en sesión clínica.

---

## 4. Conclusion

1. **Estado General:** La suite clínica AcheSwift cuenta con una arquitectura muy completa, robusta y con cálculos médicos avanzados (IMC, PAM, NEWS2, qSOFA, alerta de alergias y tiempos de gracia NOM-004).
2. **Brechas de Paridad Identificadas:**
   - Emojis en botones de AcheSwift Maestro que deben ser reemplazados por SVG.
   - Integración nativa completa de las hojas interactivas de Pediatría y Recién Nacido en MediSwift para lograr paridad 1:1 con `hc-ped-rn.js`.
   - Adición de directivas de paginación CSS (`page-break-inside: avoid`), código CLUES y sello de auditoría NOM-004/NOM-024 en los generadores de impresión `src/utils/printAcheSwift*.ts`.
3. **Informe Detallado Disponible:** Toda la evidencia, rutas de archivos, estructuras de secciones y tablas comparativas se encuentran consolidadas en `c:\Users\Jose\Desktop\Proyectos\MedicaCiudad\.agents\teamwork\explorer_survey_acheswift\survey_report.md`.

---

## 5. Verification Method

Para verificar independientemente las observaciones y conclusiones reportadas:

1. **Verificación de Hash Maestro vs Réplica:**
   ```bash
   node -e "const fs=require('fs'), crypto=require('crypto'); const h1=crypto.createHash('sha256').update(fs.readFileSync('C:\\Users\\Jose\\OneDrive\\Desktop\\ache-swift\\index.html')).digest('hex'); const h2=crypto.createHash('sha256').update(fs.readFileSync('C:\\Users\\Jose\\Desktop\\Proyectos\\MedicaCiudad\\public\\ache-swift\\index.html')).digest('hex'); console.log('Match index.html:', h1 === h2);"
   ```
2. **Inspección de Emojis en Botones de Maestro:**
   Ejecutar `inspect_emojis.cjs` ubicado en este directorio para constatar los 22 botones con emojis detectados en `index.html`.
3. **Revisión de Formatos Pediátrico y Neonatal:**
   Inspeccionar `c:\Users\Jose\OneDrive\Desktop\ache-swift\hc-ped-rn.js` (líneas 116 a 287) y contrastar con `c:\Users\Jose\Desktop\Proyectos\MedicaCiudad\src\components\clinical\AcheSwiftDocumentSheet.tsx`.
4. **Verificación de Compilación de Tipos en MediSwift:**
   ```bash
   npx tsc -b
   ```
