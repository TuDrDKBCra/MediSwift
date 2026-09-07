# Análisis Exhaustivo de R3 (Eliminación Global de Menciones NOM 004/024) y R4 (Persistencia y Estabilidad de Datos)

**Fecha:** 2026-09-04  
**Investigador:** Survey Explorer 3 (`explorer_survey5_3`)  
**Proyecto:** MediSwift HIS (`c:\Users\Jose\Desktop\Proyectos\MedicaCiudad`)  
**Documento Base:** `ORIGINAL_REQUEST.md` (Requerimientos R3 y R4)

---

## 1. Resumen Ejecutivo

Este documento detalla los hallazgos de la investigación técnica sobre los dos requerimientos centrales de la orden de trabajo:
1. **R3 — Eliminación Global de Siglas y Menciones "NOM 004, 024":**
   - Se realizó una auditoría completa con grep/regex en todo el directorio `src/`.
   - Se identificaron **371 apariciones en 70 archivos**.
   - Se clasificaron rigurosamente en **textos visibles para el usuario** (etiquetas de UI, botones, modales, footers, títulos de ventana y membretes de documentos impresos) frente a **identificadores internos de código y esquemas de base de datos** (`historiaClinicaNom004`, `NotaMedicaNom004`, roles/permisos, adaptadores de sincronización).
   - **Conclusión crítica de compatibilidad:** Modificar las claves de Firestore (como `historiaClinicaNom004`) o los identificadores de permisos (`nom004: 'write'`) destruiría la persistencia con registros existentes y rompería la sincronización con AcheSwift. Por tanto, la estrategia debe ser **100% de eliminación visual en UI y documentos impresos**, preservando las claves internas o implementando alias retrocompatibles.

2. **R4 — Calidad, Estabilidad y Persistencia de Datos:**
   - Se trazó la cadena completa de guardado desde `HistoriaClinicaSuite.tsx` hasta Firestore (`patients/{id}` y `hc_pacientes_global/{id}`).
   - Se auditaron los mecanismos de autoguardado (debounce de 1500 ms) y guardado manual.
   - Se identificaron oportunidades clave de robustecimiento:
     - Falta de retroalimentación visual para el estado de error (`autosaveStatus === 'error'`) en la barra de autoguardado.
     - En el botón de guardado manual (`handleSave`), la llamada a `onSave` no se espera con `await`, no activa un spinner `isSaving`, no muestra toast de notificación médica y bloquea la interfaz incluso si Firestore rechaza la escritura.
     - La extracción o encapsulación de la lógica en un hook especializado `useHistoriaClinica` proporcionará un control aislado y robusto de persistencia, sincronización y borrador local (`localStorage`).
     - Los motores de impresión (`clinicalPdfEngine.ts`, `print.ts`, `clinicalPrintViewer.ts`) funcionan de manera estable pero inyectan leyendas legales con "NOM-004-SSA3-2012 / NOM-024-SSA3-2012" que deben ser reemplazadas por terminología institucional ("Expediente Clínico Oficial").

---

## 2. R3: Auditoría Exhaustiva de NOM 004 y NOM 024

### 2.1 Estadísticas Generales
- **Total de ocurrencias detectadas:** 371
- **Total de archivos afectados:** 70
- **Ocurrencias en código interno / comentarios / tipos:** 245
- **Ocurrencias visibles para el usuario (UI y documentos impresos):** 126

---

### 2.2 Mapeo Completo de Textos Visibles al Usuario (UI) y Plan de Reemplazo

A continuación se detalla cada componente con texto visible, indicando archivo, línea exacta, texto actual y texto sustituto recomendado:

#### A. Pantalla de Inicio de Sesión (Login)
| Archivo | Línea | Texto Actual | Texto Recomendado (Limpio) |
|---|---|---|---|
| `src/components/LoginScreen.tsx` | 280 | `Sistema seguro para Urgencias y Hospitalización · NOM-004 / NOM-024` | `Sistema seguro para Urgencias y Hospitalización · Expediente Clínico Electrónico` |

#### B. Pie de Página Global (Footer)
| Archivo | Línea | Texto Actual | Texto Recomendado (Limpio) |
|---|---|---|---|
| `src/constants/brandMeta.ts` | 10 | `export const BRAND_FOOTER = `${BRAND_NAME} · ${BRAND_LOCATION} · NOM-004 / NOM-024`;` | `export const BRAND_FOOTER = `${BRAND_NAME} · ${BRAND_LOCATION} · Expediente Clínico Electrónico`;` |
*(Nota: `App.tsx:412` renderiza `{BRAND_FOOTER}`, por lo que al corregir `brandMeta.ts`, el footer de toda la app queda automáticamente limpio).*

#### C. Suite de Historia Clínica (`HistoriaClinicaSuite.tsx`)
| Archivo | Línea | Elemento / Texto Actual | Texto Recomendado |
|---|---|---|---|
| `src/components/clinical/HistoriaClinicaSuite.tsx` | 688 | `{/* Botones de Acción Rápida (Autorellenar NEG + NOM-024 + Herramientas) */}` | Comentario interno limpio |
| `src/components/clinical/HistoriaClinicaSuite.tsx` | 768 | `<span>Auditoría de Calidad del Expediente Clínico (NOM-004)</span>` | `<span>Auditoría de Calidad del Expediente Clínico</span>` |
| `src/components/clinical/HistoriaClinicaSuite.tsx` | 828 | `title="Historia clínica NOM-004"` | `title="Historia clínica"` |
| `src/components/clinical/HistoriaClinicaSuite.tsx` | 857 | `title="Generar y previsualizar expediente clínico oficial NOM-004 en PDF"` | `title="Generar y previsualizar expediente clínico oficial en PDF"` |
| `src/components/clinical/HistoriaClinicaSuite.tsx` | 1871 | `<div className="text-right font-mono text-[11px] text-slate-400">NOM-004-SSA3-2012 / NOM-024-SSA3-2012</div>` | `<div className="text-right font-mono text-[11px] text-slate-400">Expediente Clínico Electrónico Oficial</div>` |

#### D. Pestaña de Resumen y Expediente (`Nom004Tab.tsx`)
| Archivo | Línea | Elemento / Texto Actual | Texto Recomendado |
|---|---|---|---|
| `src/components/Nom004Tab.tsx` | 133 | `documentTitle: 'HISTORIA CLÍNICA HOSPITALARIA COMPLETA (NOM-004)'` | `documentTitle: 'HISTORIA CLÍNICA HOSPITALARIA COMPLETA'` |
| `src/components/Nom004Tab.tsx` | 134 | `documentSubtitle: 'Norma Oficial Mexicana NOM-004-SSA3-2012 / NOM-024-SSA3-2012'` | `documentSubtitle: 'Expediente Clínico Electrónico Hospitalario'` |
| `src/components/Nom004Tab.tsx` | 147 | `subtitle="NOM-004 · Documentos clínicos del hospital..."` | `subtitle="Documentos clínicos del hospital..."` |
| `src/components/Nom004Tab.tsx` | 154 | `title="Abrir catálogo oficial de los 8 formatos clínicos NOM-024..."` | `title="Abrir catálogo oficial de los 8 formatos clínicos oficiales..."` |
| `src/components/Nom004Tab.tsx` | 157 | `<span>Formatos NOM-024 (8 Docs)</span>` | `<span>Formatos Clínicos Oficiales (8 Docs)</span>` |
| `src/components/Nom004Tab.tsx` | 257 | `<Section title="HISTORIA CLÍNICA (NOM-004)" theme={theme}>` | `<Section title="HISTORIA CLÍNICA HOSPITALARIA" theme={theme}>` |

#### E. Pestaña de Nota Médica (`NotaMedicaTab.tsx`)
| Archivo | Línea | Elemento / Texto Actual | Texto Recomendado |
|---|---|---|---|
| `src/components/NotaMedicaTab.tsx` | 54 | `{ id: 'hc', label: 'Historia clínica (NOM-004)' }` | `{ id: 'hc', label: 'Historia clínica' }` |
| `src/components/NotaMedicaTab.tsx` | 226 | `detalle: `Addendum a nota cerrada (${docTipo}) — NOM-004 5.10`` | `detalle: `Addendum a nota cerrada (${docTipo})`` |
| `src/components/NotaMedicaTab.tsx` | 361 | `detalle: 'Cerró y firmó la nota clínica (NOM-004 5.10–5.11)'` | `detalle: 'Cerró y firmó la nota clínica'` |
| `src/components/NotaMedicaTab.tsx` | 433 | `: 'HISTORIA CLÍNICA GENERAL (NOM-004)'` | `: 'HISTORIA CLÍNICA GENERAL'` |
| `src/components/NotaMedicaTab.tsx` | 434 | `documentSubtitle: 'Norma Oficial Mexicana NOM-004-SSA3-2012 / NOM-024-SSA3-2012'` | `documentSubtitle: 'Expediente Clínico Electrónico Hospitalario'` |
| `src/components/NotaMedicaTab.tsx` | 485 | `title="Cierra la nota vigente. Lo que sigue es addendum, no tachadura (NOM-004 5.10)"` | `title="Cierra y firma la nota vigente. Se registrará de forma inmutable con addenda para correcciones."` |
| `src/components/NotaMedicaTab.tsx` | 588 | Botón: `Bitácora NOM-024` | `Bitácora de Auditoría` |
| `src/components/NotaMedicaTab.tsx` | 607 | `...Guardar ahora crea addendum (5.10).` | `...Guardar ahora crea addenda aclaratoria.` |
| `src/components/NotaMedicaTab.tsx` | 614 | `Borrador abierto — pulse «Cerrar y firmar» para inmutabilidad NOM-004 5.10–5.11.` | `Borrador abierto — pulse «Cerrar y firmar» para asentar y proteger la nota.` |
| `src/components/NotaMedicaTab.tsx` | 683 | `<p className={`font-bold mb-1.5 ${theme.text}`}>Bitácora NOM-024</p>` | `<p className={`font-bold mb-1.5 ${theme.text}`}>Bitácora de Auditoría Clínica</p>` |

#### F. Consentimiento Informado (`ConsentimientoTab.tsx`)
| Archivo | Línea | Elemento / Texto Actual | Texto Recomendado |
|---|---|---|---|
| `src/components/ConsentimientoTab.tsx` | 171 | `'CONSENTIMIENTO INFORMADO (NOM-004-SSA3-2012 NUMERAL 10.1)'` | `'CONSENTIMIENTO INFORMADO'` |
| `src/components/ConsentimientoTab.tsx` | 204 | `badge: 'NOM-004 NUMERAL 10.1'` | `badge: 'DOCUMENTO MÉDICO'` |
| `src/components/ConsentimientoTab.tsx` | 230 | `subtitle="NOM-004-SSA3-2012 numeral 10.1 — Seleccione una plantilla predefinida..."` | `subtitle="Seleccione una plantilla predefinida o capture un consentimiento personalizado."` |
| `src/components/ConsentimientoTab.tsx` | 417 | `<span>Autoriza atención de contingencias / urgencias derivadas del acto (NOM-004 10.1.1.7)</span>` | `<span>Autoriza atención de contingencias / urgencias derivadas del acto</span>` |
| `src/components/ConsentimientoTab.tsx` | 456 | Botón: `Cerrar y firmar (10.1)` | `Cerrar y firmar consentimiento` |
| `src/components/ConsentimientoTab.tsx` | 471 | `subtitle="Cerrados = inmutables (NOM-004)..."` | `subtitle="Documentos asentados y protegidos. Visualice o imprima cualquier consentimiento emitido."` |

#### G. Modal de Formatos de Impresión (`Nom024PrintModal.tsx`)
| Archivo | Líneas | Elemento / Texto Actual | Texto Recomendado |
|---|---|---|---|
| `src/components/clinical/Nom024PrintModal.tsx` | 68 | `nomCode: 'NOM-024 · Cláusula 6.8'` | `nomCode: 'Formato · Hospitalización'` |
| `src/components/clinical/Nom024PrintModal.tsx` | 115 | `nomCode: 'NOM-024 · Cláusula 6.2'` | `nomCode: 'Formato · Seguimiento'` |
| `src/components/clinical/Nom024PrintModal.tsx` | 141 | `nomCode: 'NOM-024 · Cláusula 6.3'` | `nomCode: 'Formato · Especialidad'` |
| `src/components/clinical/Nom024PrintModal.tsx` | 170 | `nomCode: 'NOM-024 · Cláusula 6.1'` | `nomCode: 'Formato · Egreso'` |
| `src/components/clinical/Nom024PrintModal.tsx` | 184 | `nomCode: 'NOM-024 · Cláusula 6.7'` | `nomCode: 'Formato · Consentimiento'` |
| `src/components/clinical/Nom024PrintModal.tsx` | 212 | `nomCode: 'NOM-024 · Cláusula 10.1'` | `nomCode: 'Formato · Quirófano'` |
| `src/components/clinical/Nom024PrintModal.tsx` | 238 | `nomCode: 'NOM-024 · Cláusula 6.9'` | `nomCode: 'Formato · Enfermería'` |
| `src/components/clinical/Nom024PrintModal.tsx` | 262 | `nomCode: 'NOM-024 · Cláusula 6.5'` | `nomCode: 'Formato · Servicios Auxiliares'` |
| `src/components/clinical/Nom024PrintModal.tsx` | 313 | `Documentos Clínicos NOM-024-SSA3-2012` | `Documentos Clínicos y Formatos Médicos Oficiales` |

#### H. Menús, Catálogos, Flujos y Lanzadores
| Archivo | Línea | Elemento / Texto Actual | Texto Recomendado |
|---|---|---|---|
| `src/constants/catalogs.ts` | 158 | `hint: 'Signos vitales, historia clínica, solicitudes (con consentimiento), receta y resumen NOM-004'` | `hint: 'Signos vitales, historia clínica, solicitudes (con consentimiento), receta y resumen clínico'` |
| `src/constants/catalogs.ts` | 167 | `label: 'Resumen NOM-004'` (manteniendo `id: 'nom004'`) | `label: 'Resumen Clínico'` |
| `src/constants/clinicalWorkflow.ts` | 97 | `label: 'Historia clínica (NOM-004)'` | `label: 'Historia clínica'` |
| `src/constants/clinicalWorkflow.ts` | 104 | `description: 'NOM-004 numeral 10.1 — dentro de Solicitudes'` | `description: 'Consentimiento informado — dentro de Solicitudes'` |
| `src/components/clinical/AcheSwiftLauncher.tsx` | 16 | `label: 'Historia Clínica Adulto (NOM-004)'` | `label: 'Historia Clínica Adulto'` |
| `src/components/RecetaTab.tsx` | 268 | `documentSubtitle: 'Dispensación Intrahospitalaria y Ambulatoria · NOM-004-SSA3-2012'` | `documentSubtitle: 'Dispensación Intrahospitalaria y Ambulatoria'` |
| `src/utils/dashboardWorklist.ts` | 141 | `hint: 'Falta nota médica inicial NOM-004'` | `hint: 'Falta nota médica inicial'` |

#### I. Modales de Administración, Seguridad y Estado
| Archivo | Línea | Elemento / Texto Actual | Texto Recomendado |
|---|---|---|---|
| `src/components/modals/StaffAdminModals.tsx` | 120 | `Configure los accesos, credenciales oficiales NOM-004...` | `Configure los accesos, credenciales oficiales...` |
| `src/components/modals/StaffAdminModals.tsx` | 190 | `Requerido NOM-004` | `Requerido para expediente clínico` |
| `src/components/modals/AccountSettingsModal.tsx` | 242 | `Gestione sus credenciales de firma NOM-004, subcuentas clínicas y roles` | `Gestione sus credenciales de firma digital, subcuentas clínicas y roles` |
| `src/components/modals/IdentitySelectModal.tsx` | 73 | `Seleccione el/la operador/a para registrar firmas NOM-004 y notas clínicas` | `Seleccione el/la operador/a para registrar firmas digitales y notas clínicas` |
| `src/components/RestrictedAccessModal.tsx` | 30 | `<strong>NOM-024-SSA3-2012:</strong> El acceso a la información...` | `<strong>Seguridad y Privacidad:</strong> El acceso a la información...` |
| `src/components/layout/ExecutivePresentationModal.tsx` | 28 | `? 'Presentación Técnica & NOM-004 — Ache-Swift EMR v2.5'` | `? 'Presentación Técnica — Ache-Swift EMR v2.5'` |
| `src/components/layout/PlatformStatusModal.tsx` | 66 | `<strong>Clinical Core API & NOM-004:</strong>...` | `<strong>Clinical Core API:</strong>...` |
| `src/components/layout/PlatformStatusModal.tsx` | 136 | `...expediente NOM-004, farmacia...` | `...expediente clínico, farmacia...` |
| `src/constants/consentTemplates.ts` | 95 | `...en estricto cumplimiento de la LFPDPPP, NOM-004-SSA3-2012 y NOM-024-SSA3-2012.` | `...en estricto cumplimiento de la normativa de salud y protección de datos.` |

#### J. Analítica, Reportes y Vistas de Pacientes
| Archivo | Línea | Elemento / Texto Actual | Texto Recomendado |
|---|---|---|---|
| `src/components/analytics/AnalyticsExecutiveCockpit.tsx` | 141 | `Auditoría NOM-004` | `Auditoría Clínica` |
| `src/components/analytics/AnalyticsExportTools.ts` | 36 | `['Cumplimiento NOM-004 Promedio', `${metrics.nom004ScorePromedio}%`, '% completitud']` | `['Cumplimiento Clínico Promedio', `${metrics.nom004ScorePromedio}%`, '% completitud']` |
| `src/components/analytics/AnalyticsQualityAudit.tsx` | 83 | `Cumplimiento NOM-004 Global` | `Cumplimiento de Expediente Clínico` |
| `src/components/analytics/AnalyticsQualityAudit.tsx` | 89 | `Estándar NOM-004-SSA3-2012` | `Estándar de Calidad Clínica` |
| `src/views/PatientsView.tsx` | 591 | `...y el resto de la bitácora NOM-024.` | `...y el resto de la bitácora de auditoría.` |
| `src/views/PatientsView.tsx` | 652 | `Van a papelera con rastro NOM-024.` | `Van a papelera con rastro de auditoría.` |
| `src/views/ReportsView.tsx` | 249 | `...y calidad NOM-004` | `...y calidad clínica` |
| `src/views/ReportsView.tsx` | 463 | `{ id: 'quality', label: 'Calidad NOM-004', icon: ShieldCheck }` | `{ id: 'quality', label: 'Calidad Clínica', icon: ShieldCheck }` |
| `src/services/clinicalEngine/nom004Audit.ts` | 203 | `sugerencias.push('Incluya el pronóstico (NOM-004 numeral 6.1 / 8.2).');` | `sugerencias.push('Incluya el pronóstico de la nota clínica.');` |

---

### 2.3 Mapeo en Documentos Impresos y Generación PDF

| Archivo | Línea | Elemento / Texto Actual | Texto Recomendado |
|---|---|---|---|
| `src/constants/hospitalBranding.ts` | 13 | `export const HOSPITAL_LEGAL_NOTE = 'Documento Clínico Confidencial · Cumplimiento NOM-004-SSA3-2012 / NOM-024-SSA3-2012';` | `export const HOSPITAL_LEGAL_NOTE = 'Documento Clínico Confidencial · Expediente Clínico Hospitalario';` |
| `src/utils/clinicalPdfEngine.ts` | 97 | `page.drawText('HISTORIA CLÍNICA Y NOTA MÉDICA · NOM-004-SSA3-2012 / NOM-024-SSA3-2010', ...)` | `page.drawText('HISTORIA CLÍNICA Y NOTA MÉDICA · EXPEDIENTE CLÍNICO OFICIAL', ...)` |
| `src/utils/clinicalPdfEngine.ts` | 317 | `page.drawText('Documento médico confidencial expedido bajo cumplimiento de las normas NOM-004-SSA3-2012 y NOM-024-SSA3-2010.', ...)` | `page.drawText('Documento médico confidencial expedido para el expediente clínico hospitalario.', ...)` |
| `src/utils/clinicalPdfEngine.ts` | 340 | `filename: `${patient.nombre} - Expediente_Clinico_NOM004.pdf`` | `filename: `${patient.nombre} - Expediente_Clinico.pdf`` |
| `src/utils/clinicalPrintViewer.ts` | 82 | `documentSubtitle = 'Expediente Clínico Electrónico · NOM-004-SSA3-2012 / NOM-024-SSA3-2012'` | `documentSubtitle = 'Expediente Clínico Electrónico Especializado'` |
| `src/utils/clinicalPrintViewer.ts` | 171 | `<h3>ADDENDAS Y NOTAS ACLARATORIAS (NOM-004-SSA3-2012 NUMERAL 5.10)</h3>` | `<h3>ADDENDAS Y NOTAS ACLARATORIAS</h3>` |
| `src/utils/clinicalPrintViewer.ts` | 196 | `<div class="consent-declaration-title">DECLARACIÓN Y OTORGAMIENTO DEL CONSENTIMIENTO (NOM-004-SSA3-2012 NUMERAL 10.1)</div>` | `<div class="consent-declaration-title">DECLARACIÓN Y OTORGAMIENTO DEL CONSENTIMIENTO</div>` |
| `src/utils/clinicalPrintViewer.ts` | 205 | `✓ AUTORIZO EXPRESAMENTE LA ATENCIÓN DE CONTINGENCIAS Y URGENCIAS DERIVADAS DEL ACTO AUTORIZADO (NUMERAL 10.1.1.7).` | `✓ AUTORIZO EXPRESAMENTE LA ATENCIÓN DE CONTINGENCIAS Y URGENCIAS DERIVADAS DEL ACTO AUTORIZADO.` |
| `src/utils/clinicalPrintViewer.ts` | 282 | `<div>CONFORME A NOM-004-SSA3-2012 Y NOM-024-SSA3-2012</div>` | `<div>REGISTRO CLÍNICO INSTITUCIONAL</div>` |
| `src/utils/clinicalPrintViewer.ts` | 864 | `<span class="doc-badge">NOM-004-SSA3-2012</span>` | `<span class="doc-badge">DOCUMENTO OFICIAL</span>` |
| `src/utils/printDocumentPopup.ts` | 139 | `<span class="hosp-badge">NOM-004-SSA3-2012</span>` | `<span class="hosp-badge">DOCUMENTO OFICIAL</span>` |

---

### 2.4 Identificadores Internos que DEBEN Permanecer Intactos (🔒 NO TOCAR)

Para garantizar estabilidad total y 0 regresiones en base de datos:
1. **Clave de esquema Firestore en `Patient` (`src/types.ts`):** `historiaClinicaNom004?: NotaMedicaNom004;`.  
   *Razón:* Los documentos existentes en Firestore (`patients/{id}`) almacenan este campo. Si se renombra la clave a nivel de base de datos, todos los expedientes existentes perderían su historia clínica cargada.
2. **Nombre de interfaz TypeScript:** `NotaMedicaNom004` (`src/types/nom004.ts`).  
   *Razón:* Es un identificador de tipo puramente estático que se compila a nada en JavaScript pero está referenciado en más de 25 archivos.
3. **Identificador de Tab / Permiso:** `'nom004'` en `src/constants/permissions.ts`, `src/types/auth.ts` y enrutamiento interno (`activeTab === 'nom004'`).  
   *Razón:* Los roles de usuario guardados en Firebase Authentication y Firestore tienen asignados permisos como `{ nom004: 'write' }`. Cambiar el id rompería el control de accesos RBAC de los médicos.
4. **Funciones de utilidad y adaptadores:** `emptyNotaNom004()`, `parseNotaFromPatient()`, `mergeNom004()`, `acheSwiftToNom004()`, `Nom004AuditEngine`.

---

## 3. R4: Persistencia de Datos, Estabilidad y Sincronización

### 3.1 Arquitectura del Flujo de Datos

```
[Usuario / Interfaz Historia Clínica]
                 │
                 ├── 1. Modificación de campo (local State)
                 │
                 ├── 2. Respaldo Inmediato Local (localStorage `mediswift_draft_hc_{id}`)
                 │
                 ├── 3. Autoguardado Debounce (1500 ms) ó Botón Manual "Guardar"
                 │                 │
                 │                 ▼
                 │       onSavePatient(payload)
                 │                 │
                 │                 ▼
                 │       usePatientWorkflows.handleSavePatient
                 │                 │ (valida estado de alta, médico tratante,
                 │                 │  genera ClinicalEvent 'historia_clinica')
                 │                 │
                 │                 ▼
                 │       usePatients.savePatient
                 │                 │ (stripUndefined, rev, serverTimestamp)
                 │                 ├────────► Firestore: `patients/{id}` (merge: true)
                 │                 ├────────► Firestore: `hc_pacientes_global/{id}`
                 │                 ├────────► BroadcastChannel Ache-Swift (tiempo real)
                 │                 └────────► localStorage `hc_historial` (reserva local)
                 │
                 └── 4. Actualización Optimista en `patients` State (Ref + SetState)
```

### 3.2 Diagnóstico de Puntos Críticos de Persistencia y Soluciones

#### 1. Manejo de valores `undefined` en Firestore
- **Hallazgo:** Firestore rechaza cualquier documento que contenga claves con valor `undefined`.
- **Estado actual:** `usePatients.ts:262` utiliza `stripUndefined(...)`.
- **Recomendación:** Mantener y asegurar que cualquier subobjeto (`pediatrico`, `somatometria`) no contenga `undefined`. Al generar el payload de la historia clínica, utilizar valores por defecto vacíos `''` en lugar de `undefined`.

#### 2. Barra de Estado y Retroalimentación de Autoguardado
- **Hallazgo:** En `HistoriaClinicaSuite.tsx:884-900`, existen estados para `'saving'`, `'saved'` e `'idle'`, pero **NO existe bloque para `'error'`**. Si la conexión falla, el usuario no recibe feedback visual de fallo de guardado.
- **Solución:** Agregar el renderizado de error con botón de reintento:
  ```tsx
  {autosaveStatus === 'error' && (
    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full font-bold bg-rose-500/10 border border-rose-500/30 text-rose-600 dark:text-rose-400">
      <AlertCircle className="w-3.5 h-3.5" />
      Error al sincronizar con la nube
    </span>
  )}
  ```

#### 3. Botón Manual de Guardado y Bloqueo Prematuro
- **Hallazgo:** En `HistoriaClinicaSuite.tsx:464`:
  ```ts
  const handleSave = () => {
    ...
    onSave({
      id: patient.id,
      historiaClinicaNom004: payload,
      notaMedica: compiled,
      historiaClinicaCompleta: complete,
    });
    lock.lock();
  };
  ```
  `onSave` retorna una promesa (`Promise<void>`), pero no se hace `await`, no se captura error con `try/catch`, no se muestra spinner de guardado en el botón, y se ejecuta `lock.lock()` incluso si Firestore falló.
- **Solución:** Transformar `handleSave` en función `async`:
  ```ts
  const handleSave = async () => {
    try {
      setIsManualSaving(true);
      await onSave({
        id: patient.id,
        historiaClinicaNom004: payload,
        notaMedica: compiled,
        historiaClinicaCompleta: complete,
      });
      setAutosaveStatus('saved');
      setLastSavedAt(new Date());
      triggerNotification('Historia clínica guardada exitosamente.', 'success');
      lock.lock();
    } catch (err) {
      console.error('Error guardando historia clínica:', err);
      setAutosaveStatus('error');
      triggerNotification(firestoreErrorMessage(err), 'error');
    } finally {
      setIsManualSaving(false);
    }
  };
  ```

#### 4. Sincronización de Eventos Clínicos (`eventosClinicos`)
- **Hallazgo:** `usePatientWorkflows.ts:112-124` verifica:
  ```ts
  if (current && payload.historiaClinicaCompleta && !hasHistoriaClinicaInicial(current)) {
    const ev = makeClinicalEvent({
      type: 'historia_clinica',
      createdBy: senderName,
      body: 'Historia clínica / nota médica inicial capturada',
    });
    payload.eventosClinicos = appendClinicalEvent(
      { ...current, ...payload } as Patient,
      ev,
    );
  }
  ```
  Esto garantiza que al completar la historia clínica inicial, el expediente registra un evento inmutable con timestamp y autor en la cronología del paciente.

#### 5. Oportunidad de Arquitectura: Hook `useHistoriaClinica`
- **Recomendación:** Encapsular en un hook reutilizable `useHistoriaClinica(patient, onSave, readOnly, profile)`:
  - Estado local de la nota (`nota`).
  - Modalidad clínica (`modalidad`).
  - Manejadores de campo (`updateField`, `clearSection`, `setFieldDirect`).
  - Autorellenar negativo (`handleAutorellenarNeg`).
  - Autoguardado debounced (1500 ms) + respaldo local en `localStorage`.
  - Guardado manual asíncrono con visual feedback (`saving`, `saved`, `error`, `isManualSaving`).
  - Sincronización bidireccional con eventos de AcheSwift (`AcheSwiftSyncService.subscribe`).

---

## 4. Plan de Ejecución para los Workers Implementadores

1. **Paso 1: Limpieza Global de UI (R3)**
   - Editar `brandMeta.ts` para limpiar el footer institucional.
   - Editar `LoginScreen.tsx` para eliminar la mención normativa en el pie de login.
   - Editar `HistoriaClinicaSuite.tsx` (títulos, subtítulos, badges, tooltips y firma).
   - Editar `Nom004Tab.tsx`, `NotaMedicaTab.tsx`, `ConsentimientoTab.tsx`, `RecetaTab.tsx`.
   - Editar `Nom024PrintModal.tsx` (códigos de cláusula y encabezado modal).
   - Editar modales administrativos y componentes de analítica/reportes.
   - Modificar membretes y notas al pie en `hospitalBranding.ts`, `clinicalPdfEngine.ts`, `clinicalPrintViewer.ts`, `printDocumentPopup.ts`.

2. **Paso 2: Robustecimiento de Persistencia y Feedback (R4)**
   - Actualizar `HistoriaClinicaSuite.tsx` (o crear hook `useHistoriaClinica.ts`):
     - Soporte completo para estados `saving`, `saved`, `error`.
     - `handleSave` asíncrono con captura de excepciones `firestoreErrorMessage`.
     - Notificación toast visual al guardar exitosamente.
     - Indicador visual claro de última sincronización.

3. **Paso 3: Verificación Técnica y Validación**
   - Ejecución de `npm run build` (`tsc -b && vite build`) garantizando 0 errores y 0 warnings bloqueantes.
   - Verificación grep de 0 apariciones visibles de "NOM 004", "NOM 024", "NOM-004", "NOM-024" en componentes de usuario.
   - Prueba de integridad de datos: carga, edición, autoguardado, recarga de página y persistencia en Firestore.
