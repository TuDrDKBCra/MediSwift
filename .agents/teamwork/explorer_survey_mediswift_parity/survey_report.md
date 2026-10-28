# Reporte de Auditoría y Paridad Clínica: MediSwift ↔ AcheSwift
**Fecha de Emisión**: 2026-10-28  
**Agente Auditor**: `explorer_survey_mediswift_parity`  
**Directorio de Trabajo**: `c:\Users\Jose\Desktop\Proyectos\MedicaCiudad\.agents\teamwork\explorer_survey_mediswift_parity`  
**Proyectos Analizados**:
1. **MediSwift Clinical Platform** (`c:\Users\Jose\Desktop\Proyectos\MedicaCiudad`)
2. **AcheSwift Standalone / Core Maestro** (`c:\Users\Jose\OneDrive\Desktop\ache-swift`)
3. **AcheSwift Réplica Interna** (`c:\Users\Jose\Desktop\Proyectos\MedicaCiudad\public\ache-swift`)

---

## 1. Resumen Ejecutivo

Este informe consolida la investigación exhaustiva sobre la arquitectura clínica, la paridad funcional 1:1 entre MediSwift y AcheSwift, los modelos de datos y sincronización en la nube (Firestore), el cumplimiento de la política **Zero-Emoji en botones**, y la salud de las cadenas de compilación y despliegue dual.

### Puntos Críticos Encontrados:
1. **Fallo Bloqueante de Compilación TypeScript (`tsc -b`)**:
   Actualmente `npx tsc -b` falla con código 1 en `src/components/layout/AppBanners.tsx:49` por discrepancia de tipos en el estado de suscripción del tenant (`"cancelada"` no existe en el union type `'activa' | 'periodo_gracia' | 'suspendida'`).
2. **Brecha de Renderizado Clínico en Formatos Alternativos**:
   Mientras que `AcheSwiftHistoriaClinicaSheet.tsx` reproduce fielmente la Historia Clínica General de AcheSwift en hoja blanca modular (`LetterSheetCanvas`), al cambiar a otros formatos clínicos (`nota_hc_ped`, `nota_hc_rn`, etc.) en `HistoriaClinicaSuite.tsx`, el sistema recurre a `ClinicalFormatFormView` (formulario vertical genérico) en lugar de renderizar los lienzos clínicos completos con rejillas tabulares de AcheSwift.
3. **Violaciones a la Política Zero-Emoji en Botones**:
   Se identificaron emojis Unicode dentro de botones en:
   - `Section01Identificacion.tsx:162` (`⚙️ Gestionar`)
   - `LaboratorioCaptureModal.tsx:815` (`⚠️ Fuera Rango`)
   - `VisualInspectorTool.tsx:360` (`Dejar Pin 📍`)
   - `HospitalBedMap.tsx:446, 454` (`🔧 Mantenimiento`, `📌 Reservadas`)
   - `print.ts:246, 289, 323` (`🔒 Bloqueado`, `✏️ Desbloquear y Editar`, `💾 Guardar y Finalizar`)
   - Múltiples botones con caracteres Unicode `✓` y `✕` en lugar de iconos vectoriales SVG (`lucide-react`).
4. **Buscador CIE-10 / CIE-11**:
   En `Section11Diagnosticos.tsx`, la pestaña `CIE-11` cambia el estado visual pero no ejecuta búsquedas en ningún catálogo de CIE-11 ni en el catálogo maestro `cie10-catalog-es.json` (741 KB), limitándose a 15 registros de `CIE10_URGENCIAS`.
5. **Cadena de Despliegue y Versión de Caché**:
   - `public/sw.js` se encuentra en la versión de caché `mediswift-shell-v124`.
   - `ache-swift/sw.js` se encuentra en `ache-swift-v20261024-v121`.
   - El despliegue dual requiere publicar en `mediswift-hospital` (dist) y en `ache-swift` (raíz independiente).

---

## 2. Arquitectura Clínica de MediSwift

### 2.1 Jerarquía y Responsabilidad de Componentes

| Componente | Ruta de Archivo | Rol y Estado Actual |
|---|---|---|
| `HistoriaClinicaSuite.tsx` | `src/components/clinical/` | Orquestador principal del expediente clínico (2,784 líneas). Gestiona el estado de la nota, pestañas de formatos, cálculo somatométrico, autoguardado, split-screen de aseguradoras y toolbar de edición contextual. |
| `AcheSwiftHistoriaClinicaSheet.tsx` | `src/components/clinical/` | Envoltorio maestro de la HC oficial (14 secciones modulares). Envuelve el contenido en `LetterSheetCanvas` y delega la gestión de estado a `useHistoriaClinicaState`. |
| `LetterSheetCanvas.tsx` | `src/components/clinical/` | Simula una hoja física de papel bond blanco tamaño carta (8.5" x 11" / 816px x 1056px a 96 DPI). Controla márgenes (`compacto`, `normal`, `amplio`) persistidos en `IndexedDB`. |
| `historia-clinica/` | `src/components/clinical/historia-clinica/` | Carpeta modular con `Section01Identificacion.tsx` a `Section14Firma.tsx`, `AcheField.tsx` y `useHistoriaClinicaState.ts`. |
| `AcheSwiftDocumentSheet.tsx` | `src/components/clinical/` | Hoja multipropósito para formatos secundarios (`LabImagenSheet`, `RecetaSheet`, `ResumenSheet`, `InterconsultaSheet`, `nota_evolucion`, `nota_ingreso`, `nota_egreso`, `nota_triage`). **Hallazgo**: Está huérfana en la suite principal (no se renderiza en `HistoriaClinicaSuite.tsx`; solo se invoca en `FormatoEditorModal.tsx`). |
| `ClinicalFormatFormView.tsx` | `src/components/clinical/` | Vista de formulario que se muestra cuando `activeDocumentId !== 'hc'`. Es un formulario oscuro/claro estándar de Tailwind, no una hoja membretada de papel blanco. |
| `HistoriaClinicaAcheSwift.tsx` | `src/components/clinical/` | Componente monolítico legado (76 KB). No está referenciado ni importado en ningún punto del proyecto actual. |

### 2.2 Flujo de Datos y Estado Clínico

```
[Patient de Firestore (patients/{id})]
          │
          ▼
[parseNotaHydratedFromPatient() / mergePatientSignos()]
          │
          ▼
[useHistoriaClinicaState hook]
          │ ◄─── (CLINICAL_SMART_PHRASES / autorellenarNegadosAcheSwift)
          ├─────────────────────────┬─────────────────────────┐
          ▼                         ▼                         ▼
 [Section 01 a 14]       [Firestore (patients/{id})]   [Firestore (hc_pacientes_global/{id})]
 (Lienzo LetterSheet)     (Guarda notaNom004 y HIS)   (AcheSwiftBridge & BroadcastChannel)
```

---

## 3. Comparativa de Paridad MediSwift vs. AcheSwift Independiente

### 3.1 Formatos Clínicos

| Formato Clínico | AcheSwift Independiente (`ache-swift`) | MediSwift (`src/components/clinical/`) | Nivel de Paridad | Observaciones / Gaps |
|---|---|---|:---:|---|
| **Historia Clínica General** | `#doc_hc` con cabecera membretada, 14 secciones completas, somatometría dinámica y campos de aseguradora. | `AcheSwiftHistoriaClinicaSheet.tsx` + `Section01-14`. | **100%** | Paridad completa en campos, maquetación y validaciones. |
| **Historia Clínica Pediátrica** | `#doc_hc_ped` (`hc-ped-rn.js`): tutor legal, antecedentes perinatales (gestas, CPN, tipo parto, peso nacer, APGAR 1/5 min, complicaciones UCIN), alimentación y desarrollo psicomotor, esquema de vacunas completo, somatometría pediátrica (PC, percentiles OMS). | `printAcheSwiftHcPed.ts` existe para impresión. En UI: se usa `ClinicalFormatFormView` genérico. | **65%** | Falta renderizar el lienzo visual de la HC Pediátrica con las tablas de vacunas y perinatales en la interfaz de usuario. |
| **Historia Clínica Recién Nacido** | `#doc_hc_rn` (`hc-ped-rn.js`): datos maternos, parto y nacimiento (líquido amniótico, EG sem+días, peso/longitud/PC, clasificación AEG/PEG/GEG), valoración inmediata (APGAR 1/5/10 min, Silverman-Andersen 0-10, reanimación, Capurro/Ballard), tamiz y profilaxis. | `printAcheSwiftHcRn.ts` existe para impresión. En UI: se usa `ClinicalFormatFormView` genérico. | **65%** | Falta adaptar la interfaz interactiva de la HC de Recién Nacido en el canvas del expediente. |
| **Nota de Evolución (SOAP)** | `#doc_ne`: bloque de signos vitales, evolución y actualización, estudios auxiliares, diagnóstico, plan y pronóstico. | `AcheSwiftDocumentSheet.tsx` maneja `nota_evolucion` y `printAcheSwiftEvol.ts`. | **90%** | Implementado en print y modal; debe estar integrado directamente en la suite principal. |
| **Nota de Interconsulta** | `doc_interconsulta`: servicio consultado, diagnóstico presuntivo, motivo, prioridad (programada/urgente), médico solicitante y programación. | `printAcheSwiftInterconsulta.ts` y `AcheSwiftDocumentSheet.tsx` (`InterconsultaSheet`). | **90%** | Completamente estructurado; requiere unificación con el selector de formatos de la suite. |
| **Solicitudes de Lab e Imagen** | Formatos con selector de prioridad, estudios frecuentes y tiempos de entrega. | `LabImagenSheet` en `AcheSwiftDocumentSheet.tsx`, `LaboratorioTab.tsx`, `ImagenologiaTab.tsx`, y `print.ts`. | **95%** | Funcionalidad completa y atajos de 1-click. |

### 3.2 Catálogos Médicos (CIE-10, CIE-11 y Fármacos)

| Catálogo | AcheSwift | MediSwift | Diagnóstico / Gap |
|---|---|---|---|
| **CIE-10 en Español** | Archivo `cie10-catalog-es.json` (741 KB, miles de códigos). Carga asíncrona local. | Archivo presente en `public/ache-swift/cie10-catalog-es.json`. En `Section11Diagnosticos.tsx`, se utiliza únicamente `CIE10_URGENCIAS` (fallback en memoria con 15 diagnósticos). | **Brecha**: No se está cargando el catálogo completo de 741 KB en el autocompletador de `Section11Diagnosticos.tsx`. |
| **CIE-11 (OMS)** | Botón para abrir directorio OMS y códigos CIE-11. | Pestaña "CIE-11" presente en `Section11Diagnosticos.tsx`, pero su selector no conmuta el catálogo subyacente. | **Brecha**: La selección de CIE-11 no filtra ni carga códigos de CIE-11. |
| **Vademécum / Fármacos** | `farmacia-rx-engine.js` (62 KB) con catálogo de medicamentos y posología. | `VademecumViewerModal.tsx` y tabla de inventario en farmacia. | **95%** de paridad. |

---

## 4. Auditoría de Sincronización Bidireccional y Firestore

### 4.1 Mecanismo de Comunicación en Tiempo Real

1. **BroadcastChannel (Tres Canales Paralelos)**:
   - `ache_swift_mediswift_bridge` (canal principal inter-aplicaciones)
   - `hc_medica_ciudad_lan` (canal para sincronización LAN en consultorios locales)
   - `ache_swift_channel` (canal legado de compatibilidad)
2. **Prevención de Bucles Infinitos (Ping-Pong)**:
   - Implementado mediante `AcheSwiftSyncService.lastSeenRevByPatient` (`Map<string, number>`).
   - Cada payload enviado lleva un número de revisión monótono creciente (`rev: Date.now()`). Si el mensaje entrante tiene un `rev` menor o igual al registrado, se descarta silenciosamente.
3. **Persistencia Dual en Firestore**:
   - MediSwift escribe en `patients/{patientId}` del proyecto `mediswift-hospital`.
   - Simultáneamente, mediante `getAcheSwiftBridge()` (`src/lib/acheSwiftFirebase.ts`), se conecta a la instancia secundaria de Firebase (`ache-swift`), autenticándose de manera anónima para escribir en `hc_pacientes_global/{patientId}` con `{ merge: true }`.
4. **Protección de Fuga de Ficha (Identity Leak Guard)**:
   - `applyAcheSwiftIdentityGuards` en `src/utils/hydrateAcheSwiftSheet.ts`: evita que partículas del nombre o apellidos del paciente (ej. segundo nombre) se filtren accidentalmente en el campo de `motivoConsulta` o campos clínicos durante la fusión de datos.

### 4.2 Modelo de Notas y Auditoría (NOM-004 / NOM-024)

- **Subcolección**: `patients/{patientId}/clinicalNotes` gestionada por `clinicalNotesService.ts`.
- **Estados**:
  - `borrador`: Nota abierta editable.
  - `cerrada`: Nota sellada criptográficamente con `generateClinicalSeal` y hash SHA-256 (`computeSha256`).
  - `adenda`: Modificación posterior a la ventana de gracia reglamentaria (15 o 30 minutos). Conserva el texto original y agrega la adenda con autor y sello de tiempo del servidor (`serverTimestamp()`).
- **Borrado Lógico (Soft Delete)**:
  - Las notas nunca se eliminan físicamente (`deleteDoc`); se marca `deleted: true`, `deletedAt`, y `deletedBy` para trazabilidad legal.

---

## 5. Auditoría Zero-Emoji en Botones y Controles Clínicos

De acuerdo con la directriz obligatoria del proyecto:
> *"Prohibición de emojis en botones (Zero-Emoji in Buttons Policy): Queda estrictamente prohibido incluir emojis en botones y controles interactivos. Usar únicamente iconos vectoriales (Lucide/SVG) como guías visuales profesionales, a menos de que José lo solicite explícitamente en el prompt."*

### 5.1 Violaciones Detectadas en MediSwift

| Archivo | Línea | Código Actual (No Conforme) | Corrección Requerida (Icono SVG Lucide) |
|---|---|---|---|
| `src/components/clinical/historia-clinica/Section01Identificacion.tsx` | 162 | `<button ...>⚙️ Gestionar</button>` | Reemplazar `⚙️` por `<Settings className="w-3 h-3" />` y texto `"Gestionar"`. |
| `src/components/clinical/historia-clinica/Section01Identificacion.tsx` | 196 | `<button ...>✕</button>` | Reemplazar carácter Unicode `✕` por `<X className="w-4 h-4" />`. |
| `src/components/clinical/HistoriaClinicaSuite.tsx` | 2354 | `<button ...>{sec.isComplete && <span ...>✓</span>}</button>` | Reemplazar carácter Unicode `✓` por `<Check className="w-3 h-3 text-emerald-400" />`. |
| `src/components/clinical/LaboratorioCaptureModal.tsx` | 815 | `<button ...>{item.esFueraDeRango ? '⚠️ Fuera Rango' : 'Normal'}</button>` | Reemplazar `⚠️` por `<AlertTriangle className="w-3.5 h-3.5 inline mr-1" />` o indicador con badge de color sin emoji. |
| `src/components/clinical/SplitInsuranceLiveViewer.tsx` | 418 | `<button ...>{capturedSignature ? 'Firmado ✓' : 'Firmar'}</button>` | Reemplazar `'Firmado ✓'` por `<Check className="w-3 h-3 mr-1" /> Firmado`. |
| `src/utils/print.ts` | 246 | `editBtn.innerHTML = '🔒 Bloqueado (>15m)';` | Reemplazar `🔒` por SVG inline o texto estricto `"Bloqueado (>15 min)"`. |
| `src/utils/print.ts` | 289 | `editBtn.innerHTML = '✏️ Desbloquear y Editar';` | Reemplazar `✏️` por SVG de lápiz inline o texto `"Desbloquear y Editar"`. |
| `src/utils/print.ts` | 323 | `editBtn.innerHTML = '💾 Guardar y Finalizar';` | Reemplazar `💾` por SVG de disco inline o texto `"Guardar y Finalizar"`. |
| `src/utils/print.ts` | 345, 3035, 3043 | `<button ... class="btn-del-study" ...>✕</button>` | Reemplazar carácter `✕` por icono SVG o `&times;`. |
| `src/components/census/HospitalBedMap.tsx` | 446 | `<button ...>🔧 Mantenimiento</button>` | Reemplazar `🔧` por `<Wrench className="w-3.5 h-3.5" /> Mantenimiento`. |
| `src/components/census/HospitalBedMap.tsx` | 454 | `<button ...>📌 Reservadas</button>` | Reemplazar `📌` por `<Bookmark className="w-3.5 h-3.5" /> Reservadas`. |
| `src/components/census/HospitalBedMap.tsx` | 480 | `<button ...>✕</button>` | Reemplazar `✕` por `<X className="w-3.5 h-3.5" />`. |
| `src/components/ui/VisualInspectorTool.tsx` | 360 | `<button ...><span>Dejar Pin 📍</span></button>` | Eliminar emoji `📍` (ya cuenta con `<MapPin className="w-3.5 h-3.5 text-rose-400" />`). |
| `src/components/layout/PatientQuickToolsRail.tsx` | 360 | `<button ...>{isSelected ? '✓ Asignada' : 'Seleccionar'}</button>` | Reemplazar `✓` por `<Check className="w-3 h-3 inline" /> Asignada`. |
| `src/views/AseguradorasAdminView.tsx` | 115, 130, 145 | `<button ...><span ...>✓</span></button>` | Reemplazar `✓` por `<Check className="w-3.5 h-3.5" />`. |
| `src/components/insurance/engine/CanonicalPicker.tsx` | 71, 79 | `<button ...>{!value ? '✓ ' : ''}...</button>` | Reemplazar `✓` por `<Check className="w-3 h-3 inline mr-1" />`. |

### 5.2 Violaciones Detectadas en AcheSwift Independiente (`ache-swift/index.html`)

- `ache_form.html:32`: `⚙️` en botón de gestión de aseguradoras.
- `ache_form.html:444`: `📖` en botón de catálogo CIE-10.
- `ache_form.html:445`: `🌐` en botón de CIE-11 OMS.
- `index.html:4488, 4489`: `✓ Guardar` y `✕ Cancelar` en botones de prefill banner.
- `index.html:4616, 4686, 4740, 4759, 4960`: `✕` en botones de cierre modal.
- `index.html:5003, 5016`: `✓ Guardar Aseguradora` y `✓ Finalizar y Cerrar`.
- `index.html:6148-6157`: Botones de prellenado de exploración física (`prellenarEF`).
- `index.html:11937-11951`: Botones de acciones de aseguradora con emojis `📎`, `👁️`, `⬇️`, `🗑️`.

---

## 6. Auditoría de Compilación, Build y Despliegue

### 6.1 Estado de TypeScript (`tsconfig.json`)

Al ejecutar `npx tsc -b`, se detiene con el siguiente error:
```
src/components/layout/AppBanners.tsx(49,40): error TS2367: This comparison appears to be unintentional because the types '"activa" | "periodo_gracia" | undefined' and '"cancelada"' have no overlap.
```

**Causa Raíz**:
En `src/types/tenant.ts`, la interfaz `TenantProfile` define:
```typescript
subscription?: {
  plan: 'trial' | 'profesional' | 'hospital' | 'enterprise';
  vigenciaHasta?: string;
  maxMedicos?: number;
  maxCamas?: number;
  estado: 'activa' | 'periodo_gracia' | 'suspendida';
};
```
No incluye `'cancelada'`. Por ende, la comparación estricta en `AppBanners.tsx:49`:
`sub?.estado === 'suspendida' || sub?.estado === 'cancelada'` genera un error de tipado bloqueante.

**Solución Inmediata**:
Actualizar la definición en `src/types/tenant.ts`:
```typescript
estado: 'activa' | 'periodo_gracia' | 'suspendida' | 'cancelada';
```

### 6.2 Service Worker y Versionado de Caché

- **MediSwift (`public/sw.js`)**:
  - Versión actual: `const CACHE = 'mediswift-shell-v124';`
  - Al completar las modificaciones clínicas y visuales, la versión debe incrementarse a `mediswift-shell-v125` para forzar la recarga limpia de activos en los navegadores de los médicos.
- **AcheSwift (`c:\Users\Jose\OneDrive\Desktop\ache-swift\sw.js`)**:
  - Versión actual: `const CACHE = 'ache-swift-v20261024-v121';`
  - Debe actualizarse al sincronizar cambios hacia AcheSwift independiente.

### 6.3 Configuración de Despliegue Dual en Firebase

1. **MediSwift Hospital**:
   - Archivo: `firebase.json` y `.firebaserc` (`default: "mediswift-hospital"`).
   - Carpeta pública: `dist` generada mediante `npm run build`.
   - URL en producción: `https://mediswift-hospital.web.app`
   - Comando de despliegue: `npx firebase deploy --only hosting` en la raíz de `MedicaCiudad`.
2. **AcheSwift Independiente**:
   - Archivo: `firebase.json` y `.firebaserc` (`default: "ache-swift"`).
   - Carpeta pública: `.` (archivos estáticos nativos).
   - URL en producción: `https://ache-swift.web.app`
   - Comando de despliegue: `npx firebase deploy --only hosting` en `c:\Users\Jose\OneDrive\Desktop\ache-swift\`.

---

## 7. Plan de Acción Recomendado para Implementación

1. **Corrección de TypeScript Inmediata**:
   Añadir `'cancelada'` a `TenantProfile.subscription.estado` en `src/types/tenant.ts` para que `npx tsc -b` compile con 0 errores.
2. **Paridad de Formatos Pediátrico y Recién Nacido**:
   - Crear componentes especializados en MediSwift basados en `hc-ped-rn.js`:
     - `AcheSwiftHcPedSheet.tsx` (con vacunas, desarrollo y percentiles)
     - `AcheSwiftHcRnSheet.tsx` (con APGAR, Silverman, reanimación y tamiz)
   - Vincularlos dinámicamente en `HistoriaClinicaSuite.tsx` cuando se seleccione `nota_hc_ped` o `nota_hc_rn`.
3. **Carga Real del Catálogo CIE-10 y Soporte CIE-11**:
   - En `Section11Diagnosticos.tsx`, cargar dinámicamente `/ache-swift/cie10-catalog-es.json` para disponer de los miles de diagnósticos en español sin ralentizar el render inicial.
   - Conectar la pestaña CIE-11 a la API o catálogo offline correspondiente.
4. **Erradicación de Emojis en Controles**:
   - Reemplazar sistemáticamente todos los emojis y caracteres Unicode en botones por componentes vectoriales de `lucide-react` en los 16 puntos documentados.
5. **Incremento de Caché y Despliegue Dual**:
   - Subir la versión de caché en `public/sw.js` a `mediswift-shell-v125`.
   - Replicar cambios hacia `public/ache-swift/` y `c:\Users\Jose\OneDrive\Desktop\ache-swift\`.
   - Ejecutar compilación y despliegue dual verificado en Firebase Hosting.
