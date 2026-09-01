# Reporte de Exploración e Investigación — Explorer Survey 3

**Fecha**: 2026-08-31T22:25:00Z  
**Proyecto**: Rediseño Integral de la Historia Clínica y Paridad AcheSwift / MediSwift  
**Autor**: Explorer Survey 3  
**Áreas Clave**:
1. Prefill y Valores por Defecto (Eliminación de prellenado arbitrario + Retención de 'Autorellenar NEG')
2. Herramientas Avanzadas de Edición y Utilidades Clínicas (Somatometría, Fórmulas, Atajos, Firmas, PDF)
3. Puente de Sincronización en Tiempo Real (BroadcastChannel, WebSockets, LocalStorage, postMessage, Firestore)

---

## 1. OBSERVATION

### A. Prefill & Default Values (Prellenados y Valores por Defecto)
1. **Definición de Nota Médica Vacía en MediSwift**:
   - Archivo: `c:\Users\Jose\Desktop\Proyectos\MedicaCiudad\src\types\nom004.ts`, Líneas 59–79:
     ```ts
     export function emptyNotaNom004(): NotaMedicaNom004 {
       return {
         codigoCie10: '',
         motivoConsulta: '',
         padecimientoActual: '',
         antecedentesHeredofamiliares: '',
         antecedentesPersonalesNoPatologicos: '',
         antecedentesPersonalesPatologicos: '',
         alergias: '',
         antecedentesGinecoObstetricos: '',
         interrogatorioAparatosSistemas: '',
         exploracionFisica: '',
         somatometria: {},
         estudiosAuxiliares: '',
         diagnostico: '',
         pronostico: '',
         tratamientoPlan: '',
         tipoModalidad: 'adulto',
         pediatrico: {},
       };
     }
     ```
   - La estructura base es limpia; sin embargo, se detectaron fallbacks que inyectaban texto por defecto al compilar resúmenes cuando el campo estaba vacío:
     - `src/services/clinicalEngine/summaryEngine.ts` (Línea 36):
       `const ahf = nota.antecedentesHeredofamiliares?.trim() || 'Interrogados y negados.';`
     - `src/utils/resumenEngine.ts` (Línea 142):
       `return 'Interrogados y negados antecedentes heredo-familiares y patológicos personales de importancia (sin antecedentes de diabetes mellitus, hipertensión arterial, alergias medicamentosas, eventos quirúrgicos o traumatismos previos).';`

2. **Botones Existentes de 'Negados' en MediSwift (`HistoriaClinicaSuite.tsx`)**:
   - `src/components/clinical/HistoriaClinicaSuite.tsx`:
     - Líneas 841–847: Botón `[Todos Negados]` en AHF (`onClick={() => setFieldDirect('antecedentesHeredofamiliares', 'Negados')}`).
     - Líneas 886–892: Botón `[Todos Negados]` en APNP (`onClick={() => setFieldDirect('antecedentesPersonalesNoPatologicos', 'Negados')}`).
     - Líneas 931–937: Botón `[Sin patología]` en APP (`onClick={() => setFieldDirect('antecedentesPersonalesPatologicos', 'Sin antecedentes patológicos crónicos ni quirúrgicos')}`).
     - Líneas 977–984: Botón `[Alergias Negadas]` (`onClick={() => updateField('alergias', 'Negadas')}`).
   - *Hallazgo*: Los botones están dispersos individualmente en cada tarjeta, con textos dispares (`'Negados'`, `'Sin patología...'`), y carecen de un botón maestro unificado de 1-click para toda la historia clínica.

3. **Mecanismo de Prefill en AcheSwift (`ache-swift/index.html`)**:
   - En AcheSwift, los campos clínicos (`ahf_dm`, `apnp_higiene`, `app_cirugias`, `motivo`, `padecimiento`, etc.) se abren en blanco por defecto.
   - El sistema «📌 Modo Prefill» en AcheSwift (`ache-swift/index.html`, Líneas 2765–2810, 4123–4127, 8189) está diseñado para guardar la firma y datos fijos del médico (`med_nombre`, `med_cedula`, `med_estab`, `med_dom`, `med_sello`), **no** texto clínico de pacientes.
   - Sistema de macros en AcheSwift (`ache-swift/his-system.js`, Líneas 431–439):
     `{ id: 'neg', label: 'Negado', text: 'Negado' }`, `{ id: 's_p', label: 'Sin particularidades', text: 'Sin particularidades.' }`.

---

### B. Herramientas Avanzadas de Edición y Utilidades Clínicas

1. **Motores de Somatometría y Signos Vitales**:
   - Archivo: `src/services/clinicalEngine/somatometry.ts`:
     - `SomatometryEngine.calculateImc(peso, talla)`: Cálculo con conversión automática cm $\to$ m, redondeo a 1 decimal y clasificación OMS: *Bajo peso* (<18.5), *Peso normal* (18.5–24.9), *Sobrepeso* (25–29.9), *Obesidad I* (30–34.9), *Obesidad II* (35–39.9), *Obesidad III* ($\ge$40).
     - `SomatometryEngine.calculatePam(pa)`: Presión Arterial Media $PAM = PAD + \frac{PAS - PAD}{3}$. Rangos: *Hipotensión* (<65 mmHg), *Normal* (65–100 mmHg), *Elevada* (101–115 mmHg), *Crisis hipertensiva* (>115 mmHg).
     - `SomatometryEngine.evaluateVitals(signosVitales)`: Detección de bradicardia (<50 lpm), taquicardia (>110 lpm), fiebre ($\ge$38.0°C), hipotermia (<35.5°C), desaturación severa (<90%) y patrones respiratorios alterados (<10 o >24 rpm).
     - `SomatometryEngine.calculateApgar(input)` y `calculateSilverman(input)`: Puntuación neonatal estándar para modalidades Pediátrica y Recién Nacido (RN).

2. **Calculadoras Médicas Especializadas de Urgencias**:
   - Archivo: `src/utils/medicalCalculators.ts`:
     - **CKD-EPI 2021**: TFG estimada sin sesgo racial para estratificación de daño renal (G1 a G5).
     - **Cockcroft-Gault**: Depuración de creatinina para ajuste posológico de fármacos.
     - **Déficit de Agua Libre**: Cálculo en litros para manejo seguro de hipernatremia.
     - **Superficie Corporal**: Fórmulas de Mosteller y DuBois.
     - **Score de Alvarado**: Estratificación de riesgo de Apendicitis Aguda (0–10 pts).
     - **CURB-65**: Evaluación de severidad y mortalidad en Neumonía Adquirida en Comunidad.
   - Archivo: `src/components/clinical/ClinicalCalculatorsModal.tsx`:
     - Modal interactivo con copiado e inserción directa en 1-click al plan de la Nota Médica.

3. **Barra de Telemetría y Centro de Comando Clínico**:
   - `src/components/clinical/TelemetryGlanceBar.tsx`: Barra superior HUD en vivo con signos vitales, alertas y chip de IMC.
   - `src/components/clinical/ClinicalCommandCenter.tsx`: Barra con 6 Macros SOAP preconfiguradas, 4 Bundles de Urgencias y 5 Esquemas terapéuticos de alta frecuencia.

4. **Historial de Notas Clínicas, Auditoría y Versionado NOM-004**:
   - Archivo: `src/services/clinicalNotesService.ts`:
     - Colección: `patients/{patientId}/clinicalNotes`.
     - Cumplimiento NOM-004 cláusula 5.10: Las notas cerradas no se sobreescriben ni borran; se crean `addenda` inmutables firmadas por el médico con timestamp del servidor.
   - Archivo: `src/utils/auditLog.ts`:
     - Registra acciones (`consulta`, `nota`, `receta`, `solicitud`, `modificacion`) con actor UID, nombre, rol y fecha.

5. **Visor de Firmas, Impresión con Membrete y Exportación PDF**:
   - Archivo: `src/utils/clinicalPdfEngine.ts`:
     - Generación directa con `pdf-lib` de historia clínica oficial con membrete del Hospital Médica de la Ciudad (Mexicali B.C.), paleta azul marino institucional (`#003366` / `#1F4E79`), recuadro de firma electrónica con cédula profesional, fecha/hora y leyenda NOM-004.
   - Archivo: `src/utils/clinicalPrintViewer.ts`:
     - Ventana emergente optimizada para impresión nativa (`@media print`) con CSS limpio y sin elementos flotantes.

---

### C. Puente de Sincronización en Tiempo Real (MediSwift $\longleftrightarrow$ AcheSwift)

1. **Discrepancia Crítica de Canales de BroadcastChannel**:
   - **MediSwift** (`src/services/acheSwiftSyncService.ts`, Línea 15):
     ```ts
     export const ACHE_SWIFT_CHANNEL_NAME = 'ache_swift_mediswift_bridge';
     this.channel = new BroadcastChannel(ACHE_SWIFT_CHANNEL_NAME);
     ```
     Espera mensajes del tipo: `type: 'ACHE_SWIFT_DATA_SAVED'`.
   - **AcheSwift** (`ache-swift/index.html`, Líneas 6599–6601, 11489–11491):
     ```js
     lanChannel = new BroadcastChannel('hc_medica_ciudad_lan');
     ...
     broadcastLanEvent('SYNC_PATIENT_ENTRY', entry);
     ```
     Emite por el canal `'hc_medica_ciudad_lan'` con el tipo `'SYNC_PATIENT_ENTRY'`.
   - *Consecuencia observada*: La sincronización por BroadcastChannel entre ventanas independientes estaba desconectada debido a la discrepancia en el nombre del canal (`'ache_swift_mediswift_bridge'` vs `'hc_medica_ciudad_lan'`) y en el formato del mensaje.

2. **Comunicación por Iframe y PostMessage**:
   - `src/components/NotaMedicaTab.tsx` (Línea 152): MediSwift envía `postMessage({ type: 'MEDISWIFT_PATIENT_UPDATED', ... }, '*')` al iframe de AcheSwift.
   - `ache-swift/index.html`: No poseía un listener `window.addEventListener('message', ...)` para recibir eventos entrantes de su contenedor padre.

3. **Sincronización mediante Almacenamiento Local (`localStorage`) y Firestore**:
   - Claves compartidas en `localStorage`:
     - `ache_swift_patient_payload`: MediSwift guarda los datos del paciente para que AcheSwift los tome al iniciar.
     - `hc_historial`: AcheSwift guarda el array de expedientes locales.
     - `mediswift_auth_event`: Eventos de autenticación compartidos (`LOGIN`, `LOGOUT`).
     - `hc_pacientes_global`: Colección de Firestore donde AcheSwift persiste pacientes (`syncPatientToCloud`).
     - `patients`: Colección principal de Firestore de MediSwift.
     - MediSwift cuenta con el método `AcheSwiftSyncService.reconcileAllAcheSwiftPatients(db, patients)` para consolidar e importar bidireccionalmente todos los registros de `hc_pacientes_global` hacia `patients`.

---

## 2. LOGIC CHAIN

1. **Premisa 1 (Prellenados)**: Una Historia Clínica legal (NOM-004-SSA3-2012) debe iniciar estrictamente vacía para cada nuevo paciente para evitar falsedad de declaraciones o suposiciones clínicas no evaluadas.
2. **Premisa 2 (Agilidad)**: Los médicos en urgencias y consulta requieren documentar rápidamente que los antecedentes negativos fueron interrogados. Por tanto, un botón maestro de 1-click «Autorellenar NEG» que llene únicamente antecedentes negativos estándar ahorra tiempo sin comprometer la veracidad del expediente nuevo.
3. **Premisa 3 (Colores e Identidad)**: El uso de clases `teal` y `emerald` en `HistoriaClinicaSuite.tsx` y variables CSS verdosas en `src/index.css` genera disonancia con la identidad institucional (azul marino `#1F4E79` / `#003366` de AcheSwift y Médica de la Ciudad). Deben alinearse a los tonos azul médico institucional.
4. **Premisa 4 (Navegación Lateral)**: La barra superior de navegación por pestañas en `HistoriaClinicaSuite.tsx` restringe el área de trabajo vertical; transformarla en un menú lateral estructurado (idéntico al sidebar de secciones clínicas) mejora la ergonomía médica.
5. **Premisa 5 (Sincronización)**: Al unificar los canales de `BroadcastChannel` (escuchando tanto `'hc_medica_ciudad_lan'` como `'ache_swift_mediswift_bridge'`) y añadir el listener `window.addEventListener('message')` en AcheSwift, la sincronización entre instancias pasa de depender de polling o recargas manuales a ser inmediata (<10 ms).

---

## 3. CAVEATS

1. **Persistencia Offline vs Online**: En equipos sin acceso a internet, la sincronización entre MediSwift y AcheSwift depende enteramente de `BroadcastChannel` y `localStorage` en el mismo navegador/origen.
2. **Nombres de Colecciones en Firestore**: AcheSwift utiliza `hc_pacientes_global`, mientras que MediSwift utiliza `patients`. La reconciliación atómica implementada en `AcheSwiftSyncService` asegura la bidireccionalidad sin pérdida de datos.
3. **Mapeo de Campos de Nombres**: Se debe vigilar que `nombres`, `apellido_paterno` y `apellido_materno` se mantengan desglosados en el adaptador (`acheSwiftAdapter.ts`) tanto en la ida como en la vuelta.

---

## 4. CONCLUSION

1. **Prefill y Valores por Defecto**:
   - Toda nueva historia clínica en MediSwift se abrirá con campos clínicos vacíos (`''`).
   - Se debe integrar un botón de acción rápida destacado en la barra de herramientas: **«Autorellenar NEG (Interrogados y Negados)»** que rellene en 1-click AHF, APNP, APP, Alergias e Interrogatorio por Sistemas con terminología médica formal.
2. **Herramientas de Edición y Utilidades**:
   - `SomatometryEngine` y `MedicalCalculators` ya cuentan con algoritmos robustos para IMC, PAM, APGAR, Silverman, CKD-EPI, Cockcroft-Gault, Alvarado y CURB-65.
   - Se recomienda integrar en el nuevo diseño lateral accesos directos de edición: «Limpiar sección», «Insertar cálculo», «Visor de notas anteriores» y «Exportar / Imprimir PDF Oficial».
3. **Sincronización en Tiempo Real**:
   - Configurar `AcheSwiftSyncService` para suscribirse activamente al canal `'hc_medica_ciudad_lan'` con soporte para los payloads `{ type: 'SYNC_PATIENT_ENTRY', payload }` emitidos por AcheSwift, garantizando paridad y sincronización bidireccional en tiempo real.

---

## 5. VERIFICATION METHOD

1. **Verificación de Compilación y Tipos**:
   - Ejecutar en terminal: `npm run build` y `npx tsc -b` en `c:\Users\Jose\Desktop\Proyectos\MedicaCiudad` para certificar 0 errores de TypeScript y empaquetado Vite.
2. **Verificación de Campos Vacíos**:
   - Abrir un paciente nuevo sin antecedentes y validar en la UI que todos los textareas de antecedentes e interrogatorio se inicialicen vacíos.
   - Pulsar «Autorellenar NEG» y verificar que se llenen los 5 bloques con frases estándar.
3. **Verificación del Puente de Sincronización**:
   - Abrir una pestaña de MediSwift y otra de AcheSwift. Realizar un cambio en AcheSwift y constatar que se refleje inmediatamente en MediSwift a través de `BroadcastChannel` (`'hc_medica_ciudad_lan'`) sin necesidad de refrescar la página.
