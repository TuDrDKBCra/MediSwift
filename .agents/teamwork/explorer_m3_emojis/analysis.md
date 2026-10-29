# Auditoría Exhaustiva: Erradicación de Emojis y Caracteres No Vectoriales en Controles Clínicos de React

**Fecha**: 2026-10-28  
**Auditor**: `explorer_m3_emojis`  
**Objetivo**: Feature 14 (Milestone M3) — Auditar todos los componentes React en `src/components/clinical/` para detectar cualquier emoji residual o símbolo Unicode en botones, insignias clickeables (badges), controles de acción o selectores de pestañas (tabs), identificando archivo exacto, número de línea, código actual y recomendación precisa de reemplazo con vectores de **Lucide React**.

---

## 1. Resumen Ejecutivo de la Auditoría

Se escanearon **52 archivos** (`.tsx` y `.ts`) dentro del árbol `src/components/clinical/`, incluyendo el subdirectorio `historia-clinica/`.
- **Archivos auditados**: 52
- **Archivos 100% limpios**: 41
- **Archivos con incidencias identificadas**: 11
- **Incidencias en Botones y Controles Interactivos Directos (`<button>` / `onClick`)**: 17 instancias
- **Incidencias en Badges, Cabeceras de Acción, Píldoras y Guías Visuales**: 10 instancias
- **Incidencias Totales**: 27 instancias

Todas las instancias detectadas infringen la política estricta **Zero-Emoji in Buttons / Zero-Emoji in Controls**, la cual exige que la suite médica profesional de MediSwift utilice exclusivamente iconos vectoriales SVG de **Lucide React** y tipografía limpia en español.

---

## 2. Inventario de Incidencias en Botones y Controles Interactivos (`<button>` / `onClick`)

| # | Archivo | Línea | Elemento | Emoji / Símbolo Actual | Snippet Exacto de Código | Reemplazo Recomendado Lucide React |
|---|---|---|---|---|---|---|
| **B1** | `src/components/clinical/historia-clinica/Section01Identificacion.tsx` | 162 | Botón de acción administrativa | `⚙️` (`U+2699 U+FE0F`) | `<button ... title="Ir al módulo administrativo...">⚙️ Gestionar</button>` | `<button ...><Settings className="w-3 h-3 inline-block mr-1 text-slate-600" /><span>Gestionar</span></button>` |
| **B2** | `src/components/clinical/historia-clinica/Section01Identificacion.tsx` | 196 | Botón de cierre modal | `✕` (`U+2715`) | `<button ... className="text-slate-400 hover:text-slate-600 text-lg font-bold">✕</button>` | `<button ... className="p-1 rounded-md text-slate-400 hover:text-slate-600 transition"><X className="w-4 h-4" /></button>` |
| **B3** | `src/components/clinical/historia-clinica/Section01Identificacion.tsx` | 227 | Botón enlace de navegación | `→` (`U+2192`) | `<button ... className="text-xs text-sky-600 hover:text-sky-800 underline">Ir al panel de plantillas y formatos →</button>` | `<button ... className="inline-flex items-center gap-1 text-xs text-sky-600 hover:text-sky-800 underline"><span>Ir al panel de plantillas y formatos</span><ArrowRight className="w-3 h-3" /></button>` |
| **B4** | `src/components/clinical/historia-clinica/Section11Diagnosticos.tsx` | 101 | Botón de inserción CIE-10 | `＋` (`U+FF0B`) | `<button ... onClick={handleAddSelected}>＋ Agregar seleccionado</button>` | `<button ... onClick={handleAddSelected}><Plus className="w-3.5 h-3.5 inline-block mr-1" /><span>Agregar seleccionado</span></button>` |
| **B5** | `src/components/clinical/LaboratorioCaptureModal.tsx` | 815 | Botón conmutador / toggle de alerta | `⚠️` (`U+26A0 U+FE0F`) | `<button ...>{item.esFueraDeRango ? '⚠️ Fuera Rango' : 'Normal'}</button>` | `<button ...>{item.esFueraDeRango ? (<><AlertTriangle className="w-3 h-3 inline-block mr-1" /><span>Fuera Rango</span></>) : (<span>Normal</span>)}</button>` |
| **B6** | `src/components/clinical/SplitInsuranceLiveViewer.tsx` | 418 | Botón de firma táctil | `✓` (`U+2713`) | `<span className="hidden sm:inline">{capturedSignature ? 'Firmado ✓' : 'Firmar'}</span>` | `<span className="hidden sm:inline">{capturedSignature ? (<span className="inline-flex items-center gap-1"><Check className="w-3.5 h-3.5" /><span>Firmado</span></span>) : 'Firmar'}</span>` |
| **B7** | `src/components/clinical/SplitInsuranceLiveViewer.tsx` | 490 | Botón zoom out | `－` (`U+FF0D`) | `<button ... title="Reducir zoom">－</button>` | `<button ... title="Reducir zoom"><Minus className="w-3.5 h-3.5" /></button>` |
| **B8** | `src/components/clinical/SplitInsuranceLiveViewer.tsx` | 501 | Botón zoom in | `＋` (`U+FF0B`) | `<button ... title="Aumentar zoom">＋</button>` | `<button ... title="Aumentar zoom"><Plus className="w-3.5 h-3.5" /></button>` |
| **B9** | `src/components/clinical/HistoriaClinicaSuite.tsx` | 2354 | Selector de pestaña/sección móvil | `✓` (`U+2713`) | `<button ...>{sec.isComplete && <span className="text-emerald-400 text-[10px]">✓</span>}</button>` | `<button ...>{sec.isComplete && <Check className="w-3 h-3 text-emerald-400 shrink-0" />}</button>` |
| **B10** | `src/components/clinical/FirmaAvanzadaModal.tsx` | 195 | Botón wizard siguiente | `→` (`U+2192`) | `<button ...>Continuar al paso 2 →</button>` | `<button ... className="... inline-flex items-center gap-1.5"><span>Continuar al paso 2</span><ArrowRight className="w-3.5 h-3.5" /></button>` |
| **B11** | `src/components/clinical/FirmaAvanzadaModal.tsx` | 224 | Botón wizard regresar | `←` (`U+2190`) | `<button ...>← Volver</button>` | `<button ... className="... inline-flex items-center gap-1"><ArrowLeft className="w-3.5 h-3.5" /><span>Volver</span></button>` |
| **B12** | `src/components/clinical/FirmaAvanzadaModal.tsx` | 231 | Botón wizard siguiente | `→` (`U+2192`) | `<button ...>Verificar y Continuar →</button>` | `<button ... className="... inline-flex items-center gap-1.5"><span>Verificar y Continuar</span><ArrowRight className="w-3.5 h-3.5" /></button>` |
| **B13** | `src/components/clinical/FirmaAvanzadaModal.tsx` | 266 | Botón wizard regresar | `←` (`U+2190`) | `<button ...>← Volver</button>` | `<button ... className="... inline-flex items-center gap-1"><ArrowLeft className="w-3.5 h-3.5" /><span>Volver</span></button>` |
| **B14** | `src/components/clinical/ClinicalInstitutionBar.tsx` | 777 | Botón acción enlace | `→` (`U+2192`) | `<span className="text-[10px] font-bold text-sky-600">Abrir →</span>` | `<span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-sky-600"><span>Abrir</span><ArrowRight className="w-3 h-3 group-hover:translate-x-0.5 transition-transform" /></span>` |
| **B15** | `src/components/clinical/ClinicalInstitutionBar.tsx` | 801 | Botón acción enlace | `→` (`U+2192`) | `<span className="text-[10px] font-bold text-sky-600">Configurar →</span>` | `<span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-sky-600"><span>Configurar</span><ArrowRight className="w-3 h-3 group-hover:translate-x-0.5 transition-transform" /></span>` |
| **B16** | `src/components/clinical/ClinicalInstitutionBar.tsx` | 825 | Botón acción enlace | `→` (`U+2192`) | `<span className="text-[10px] font-bold text-sky-600">Personalizar →</span>` | `<span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-sky-600"><span>Personalizar</span><ArrowRight className="w-3 h-3 group-hover:translate-x-0.5 transition-transform" /></span>` |
| **B17** | `src/components/clinical/ClinicalInstitutionBar.tsx` | 849 | Botón acción enlace | `→` (`U+2192`) | `<span className="text-[10px] font-bold text-sky-600">Revisar →</span>` | `<span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-sky-600"><span>Revisar</span><ArrowRight className="w-3 h-3 group-hover:translate-x-0.5 transition-transform" /></span>` |

---

## 3. Inventario de Incidencias en Badges, Cabeceras de Acción, Píldoras y Guías

| # | Archivo | Línea | Elemento | Emoji / Símbolo Actual | Snippet Exacto de Código | Reemplazo Recomendado Lucide React |
|---|---|---|---|---|---|---|
| **I1** | `src/components/clinical/TelemetryGlanceBar.tsx` | 288 | Píldora de estado de Alergias | `⚠️` (`U+26A0`), `🛡️` (`U+1F6E1`) | `{telemetry.hasKnownAllergies ? '⚠️ ALERGIAS' : '🛡️ Sin Alergias'}` | `{telemetry.hasKnownAllergies ? 'ALERGIAS' : 'Sin Alergias'}` (el contenedor ya renderiza `<ShieldCheck />` vectorial en L281) o `<span className="inline-flex items-center gap-1">{telemetry.hasKnownAllergies ? (<><AlertTriangle className="w-3 h-3 text-red-600" /><span>ALERGIAS</span></>) : (<><ShieldCheck className="w-3 h-3 text-emerald-600" /><span>Sin Alergias</span></>)}</span>` |
| **I2** | `src/components/clinical/LaboratorioCaptureModal.tsx` | 656 | Encabezado de columna de tabla | `🔒` (`U+1F512`) | `Referencia {isReferenceLocked && '🔒'}` | `<span>Referencia</span>{isReferenceLocked && <Lock className="w-3 h-3 inline-block ml-1 text-slate-500" />}` |
| **I3** | `src/components/clinical/DiagnosticOrderConfigurator.tsx` | 576 | Encabezado modo configuración hospital | `⚙️` (`U+2699`) | `⚙️ Configurar Catálogo Disponible en este Hospital ({isLab ? 'Laboratorio' : 'Imagenología'})` | `<span className="inline-flex items-center gap-1.5"><Settings className="w-3.5 h-3.5 text-amber-700 dark:text-amber-400" /><span>Configurar Catálogo Disponible en este Hospital ({isLab ? 'Laboratorio' : 'Imagenología'})</span></span>` |
| **I4** | `src/components/clinical/DiagnosticOrderConfigurator.tsx` | 792 | Encabezado acordeón de paquetes lab | `📦` (`U+1F4E6`) | `<span>📦 Paquetes y Conjuntos de Laboratorio Disponibles</span>` | `<span className="inline-flex items-center gap-1.5"><Package className="w-3.5 h-3.5" /><span>Paquetes y Conjuntos de Laboratorio Disponibles</span></span>` |
| **I5** | `src/components/clinical/FormatoEditorModal.tsx` | 429 | Encabezado categoría de solicitudes | `🔬` (`U+1F52C`) | `<span>🔬 Solicitudes y Órdenes Diagnósticas</span>` (ya antecedido por `<FlaskConical />` en L428) | `<span>Solicitudes y Órdenes Diagnósticas</span>` (eliminar el emoji del texto del span) |
| **I6** | `src/components/clinical/FormatoEditorModal.tsx` | 466 | Encabezado categoría de notas | `📄` (`U+1F4C4`) | `<span>📄 Generación de Notas Clínicas</span>` (ya antecedido por `<Activity />` en L465) | `<span>Generación de Notas Clínicas</span>` (eliminar el emoji del texto del span) |
| **I7** | `src/components/clinical/HistoriaClinicaSuite.tsx` | 2212 | Indicador de cumplimiento de auditoría | `✓` (`U+2713`), `✗` (`U+2717`) | `{item.cumplido ? '✓' : '✗'}` | `{item.cumplido ? <Check className="w-3.5 h-3.5 text-emerald-600 inline-block" /> : <X className="w-3.5 h-3.5 text-rose-600 inline-block" />}` |
| **I8** | `src/components/clinical/AcheSwiftDocumentSheet.tsx` | 645 | Línea guía de corte de media carta (receta) | `✂` (`U+2702`) | `<span>✂ Recortar por aquí — media carta (2 por hoja)</span>` | `<span className="inline-flex items-center gap-1.5"><Scissors className="w-3 h-3 text-slate-400" /><span>Recortar por aquí — media carta (2 por hoja)</span></span>` |
| **I9** | `src/components/clinical/SmartTextarea.tsx` | 161 | Píldora de sugerencia flotante con Tab | `→` (`U+2192`) | `<span>→</span>` | `<ArrowRight className="w-2.5 h-2.5 text-slate-400" />` |
| **I10** | `src/components/clinical/ClinicalInstitutionBar.tsx` | 262 | Opción en `<select>` | `＋` (`U+FF0B`) | `{!readOnly && <option value="__new__">＋ Agregar otra institución u hospital…</option>}` | `{!readOnly && <option value="__new__">+ Agregar otra institución u hospital…</option>}` |

---

## 4. Archivos Verificados 100% Libres de Emojis

Los siguientes 41 componentes clínicos fueron auditados minuciosamente y se comprobó que **cumplen al 100%** con la política Zero-Emoji en botones y controles interactivos:
1. `src/components/clinical/AcheSwiftHistoriaClinicaSheet.tsx`
2. `src/components/clinical/AcheSwiftLauncher.tsx`
3. `src/components/clinical/Cie9Selector.tsx`
4. `src/components/clinical/ClinicalActionDropdown.tsx`
5. `src/components/clinical/ClinicalCalculatorsModal.tsx`
6. `src/components/clinical/ClinicalCommandCenter.tsx`
7. `src/components/clinical/ClinicalDocRow.tsx`
8. `src/components/clinical/ClinicalEditorToolbar.tsx`
9. `src/components/clinical/ClinicalFormatFormView.tsx`
10. `src/components/clinical/ClinicalSectionNavRail.tsx`
11. `src/components/clinical/ExternalResultModal.tsx`
12. `src/components/clinical/HistorialEstudiosModal.tsx`
13. `src/components/clinical/ImagenologiaTab.tsx`
14. `src/components/clinical/InterconsultasTab.tsx`
15. `src/components/clinical/InterpretacionImagenModal.tsx`
16. `src/components/clinical/LaboratorioTab.tsx`
17. `src/components/clinical/LetterSheetCanvas.tsx`
18. `src/components/clinical/Nom004AuditBadge.tsx`
19. `src/components/clinical/Nom024PrintModal.tsx`
20. `src/components/clinical/PatientDocumentedRecordsPanel.tsx`
21. `src/components/clinical/ResultadosTab.tsx`
22. `src/components/clinical/historia-clinica/AcheField.tsx`
23. `src/components/clinical/historia-clinica/Section02Motivo.tsx`
24. `src/components/clinical/historia-clinica/Section03Padecimiento.tsx`
25. `src/components/clinical/historia-clinica/Section04Heredofamiliares.tsx`
26. `src/components/clinical/historia-clinica/Section05NoPatologicos.tsx`
27. `src/components/clinical/historia-clinica/Section06Patologicos.tsx`
28. `src/components/clinical/historia-clinica/Section07GinecoObstetricos.tsx`
29. `src/components/clinical/historia-clinica/Section08AparatosSistemas.tsx`
30. `src/components/clinical/historia-clinica/Section09ExploracionFisica.tsx`
31. `src/components/clinical/historia-clinica/Section10Estudios.tsx`
32. `src/components/clinical/historia-clinica/Section12Pronostico.tsx`
33. `src/components/clinical/historia-clinica/Section13Plan.tsx`
34. `src/components/clinical/historia-clinica/Section14Firma.tsx`
35. `src/components/clinical/historia-clinica/index.ts`
36. `src/components/clinical/historia-clinica/types.ts`
37. `src/components/clinical/historia-clinica/useHistoriaClinicaState.ts`
38. `src/components/clinical/HistoriaClinicaAcheSwift.css`
39. `src/components/clinical/tratamientoPlanReplacement.txt`
40. `src/components/clinical/tratamientoPlanTarget.txt`
41. `src/components/clinical/Cie10ContextModal.tsx` (solo contiene atajos de teclado informativos en texto estático: `↑ ↓ Enter`)

---

## 5. Paquete de Importaciones de Lucide React Requeridas

Para implementar los cambios propuestos en los archivos identificados, deben asegurarse las siguientes importaciones de Lucide React:

1. **`src/components/clinical/historia-clinica/Section01Identificacion.tsx`**:
   ```tsx
   import { Settings, X, ArrowRight } from 'lucide-react';
   ```
2. **`src/components/clinical/historia-clinica/Section11Diagnosticos.tsx`**:
   ```tsx
   import { Plus } from 'lucide-react';
   ```
3. **`src/components/clinical/LaboratorioCaptureModal.tsx`**:
   ```tsx
   import { AlertTriangle, Lock } from 'lucide-react';
   ```
4. **`src/components/clinical/SplitInsuranceLiveViewer.tsx`**:
   ```tsx
   import { Minus, Plus, Check } from 'lucide-react';
   ```
5. **`src/components/clinical/HistoriaClinicaSuite.tsx`**:
   ```tsx
   import { Check, X } from 'lucide-react'; // (Check ya está importado)
   ```
6. **`src/components/clinical/FirmaAvanzadaModal.tsx`**:
   ```tsx
   import { ArrowLeft, ArrowRight } from 'lucide-react';
   ```
7. **`src/components/clinical/ClinicalInstitutionBar.tsx`**:
   ```tsx
   import { ArrowRight } from 'lucide-react';
   ```
8. **`src/components/clinical/DiagnosticOrderConfigurator.tsx`**:
   ```tsx
   import { Settings, Package } from 'lucide-react';
   ```
9. **`src/components/clinical/AcheSwiftDocumentSheet.tsx`**:
   ```tsx
   import { Scissors } from 'lucide-react';
   ```
10. **`src/components/clinical/SmartTextarea.tsx`**:
    ```tsx
    import { ArrowRight } from 'lucide-react';
    ```

---

## 6. Conclusión y Recomendación para el Implementador

La refactorización es estrictamente superficial de UI/JSX, sin alteración de la lógica médica, el estado de Firestore o los cálculos clínicos. La aplicación de estos reemplazos vectoriales garantizará el cumplimiento estricto del criterio de aceptación:
> *"Cero emojis en todos los botones de la suite y ventanas de impresión; todos usan iconos vectoriales SVG."*
