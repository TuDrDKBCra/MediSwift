# Reporte Exhaustivo de Auditoría QA: Urgencias, Agenda y Farmacia / Inventario

**Fecha de Auditoría**: 2026-10-01  
**Auditor**: `explorer_audit_1`  
**Objetivo**: Identificar defectos visuales, funcionales, de responsividad y de cumplimiento normativo (GEMINI.md / NOM-004 / NOM-024) en los módulos asignados: **Urgencias**, **Agenda** y **Farmacia / Inventario**.

---

## Resumen Ejecutivo de Hallazgos

| Módulo | Total Hallazgos | Alta Severidad | Media Severidad | Baja Severidad |
|---|:---:|:---:|:---:|:---:|
| **Urgencias (Triage, Camas, Censo)** | 7 | 2 | 3 | 2 |
| **Agenda (Citas, Calendario, Cirugías)** | 4 | 1 | 2 | 1 |
| **Farmacia / Inventario (Stock, Recetas, Solicitudes)** | 5 | 2 | 2 | 1 |
| **Total General** | **16** | **5** | **7** | **4** |

---

## 1. Módulo: Urgencias (Triage, Camas de Choque/Observación, Censo)

### Hallazgo U-01 [ALTA] — Botón "CÓDIGO ROJO" no navega al paciente creado (Verificación de tipo fallida)
- **Archivo**: `src/components/layout/UrgenciasWorkspace.tsx`
- **Líneas**: 394–406
- **Evidencia observada**:
  ```tsx
  onCodeRed={async () => {
    try {
      const newId = generatePatientId();
      const p = { id: newId,
        nombre: "Paciente Desconocido (Código Rojo)",
        estado: "Espera Triage" as const,
        prioridad: "Rojo" as const
      };
      const res = await onSavePatient(p);
      if (typeof res === 'string') onSelectPatient(res);
    } catch (e) {
      console.error('Error Code Red', e);
    }
  }}
  ```
- **Descripción del Defecto**: `onSavePatient` retorna `Promise<void>` (declarada en la interfaz `UrgenciasWorkspaceProps` línea 62: `onSavePatient: (updatedPatient: Partial<Patient> & { id: string }) => Promise<void>;`). Por lo tanto, `res` es `undefined`. La condición `typeof res === 'string'` es **siempre falsa**. Cuando el personal médico o de enfermería presiona el botón de pánico de Código Rojo en una emergencia vital, el paciente se almacena en el estado, pero la vista **nunca se abre** ni se selecciona el nuevo paciente, dejando al usuario desorientado en la pantalla de admisión general.
- **Estrategia de Solución recomendada**: Invocar directamente `onSelectPatient(newId)` inmediatamente tras completar `await onSavePatient(p)`.

---

### Hallazgo U-02 [ALTA] — Cálculo de horas de estancia genera `NaN` en `HospitalBedMap` por parsing de fecha ISO
- **Archivo**: `src/components/census/HospitalBedMap.tsx`
- **Líneas**: 47–63 y línea 531
- **Evidencia observada**:
  ```tsx
  if (!fechaIngreso) return 0;
  let entryDate = new Date();
  const parts = fechaIngreso.includes('/') ? fechaIngreso.split('/') : fechaIngreso.split('-');
  if (parts.length === 3) {
    if (fechaIngreso.includes('/')) {
      entryDate = new Date(Number(parts[2]), Number(parts[1]) - 1, Number(parts[0]));
    } else {
      entryDate = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
    }
  }
  ```
- **Descripción del Defecto**: Cuando `fechaIngreso` proviene en formato ISO estándar de Firestore/JS (ejemplo: `2026-10-01T15:30:00.000Z`), `fechaIngreso.split('-')` produce `['2026', '10', '01T15:30:00.000Z']`. Al ejecutar `Number(parts[2])`, la conversión de `'01T15:30:00.000Z'` devuelve `NaN`. Esto hace que `entryDate.getTime()` sea `NaN`, `diffMs` sea `NaN`, y el badge de estancia de la cama muestre: `"NaNh estancia"` en rojo parpadeante sobre las tarjetas de camas ocupadas.
- **Estrategia de Solución recomendada**: Reemplazar el desarmado manual de cadenas con `parseFlexibleDate(fechaIngreso)` de `src/utils/datetime.ts` o inicializar `new Date(fechaIngreso)` y validar `!isNaN(entryDate.getTime())`.

---

### Hallazgo U-03 [MEDIA] — Doble Scrollbar vertical anidado en Triage
- **Archivo**: `src/components/layout/UrgenciasWorkspace.tsx` (Línea 364) y `src/components/layout/TriageDashboard.tsx` (Línea 58)
- **Evidencia observada**:
  - `UrgenciasWorkspace.tsx:364`:
    ```tsx
    <main className={`flex-1 min-h-0 overflow-y-auto overscroll-contain p-3 sm:p-5 pb-24 md:pb-6 ${theme.content}`}>
    ```
  - `TriageDashboard.tsx:58`:
    ```tsx
    <div className="flex-1 flex flex-col min-h-0 bg-slate-100 dark:bg-slate-900 p-4 lg:p-6 overflow-y-auto">
    ```
- **Descripción del Defecto**: Tanto el contenedor padre `<main>` en `UrgenciasWorkspace` como el componente hijo `TriageDashboard` tienen `overflow-y-auto` y `flex-1 min-h-0`. En pantallas medianas y de escritorio se renderizan dos barras de desplazamiento verticales simultáneas, lo cual rompe la fluidez de interacción y viola los criterios de aceptación R2 del proyecto.
- **Estrategia de Solución recomendada**: Quitar `overflow-y-auto` y `min-h-0` del `div` raíz de `TriageDashboard.tsx`, permitiendo que el `<main>` de `UrgenciasWorkspace` controle el desplazamiento unificado del tablero.

---

### Hallazgo U-04 [MEDIA] — Clases dinámicas de Tailwind no detectables por JIT en Triage
- **Archivo**: `src/components/layout/TriageDashboard.tsx`
- **Línea**: 86
- **Evidencia observada**:
  ```tsx
  className={`rounded-2xl p-4 border shadow-sm flex flex-col items-center text-center ${config.bg} border-${config.color.split('-')[1]}-200`}
  ```
- **Descripción del Defecto**: La expresión `border-${config.color.split('-')[1]}-200` ensambla dinámicamente nombres de clases CSS en tiempo de ejecución (`border-red-200`, `border-orange-200`, `border-emerald-200`, etc.). Tailwind CSS purga y no compila clases construidas por concatenación de strings a menos que estén explícitamente safelisted o escritas completas en el código fuente. Esto provoca que las tarjetas de clasificación NOM-027 se queden sin los bordes de color distintivos.
- **Estrategia de Solución recomendada**: Incluir la propiedad completa `border: 'border-red-200 dark:border-red-800'` directamente en la constante `TRIAGE_LEVELS` (líneas 21–27) e interpolar `{config.border}`.

---

### Hallazgo U-05 [MEDIA] — Infracción de variables de tema (GEMINI.md Mandamiento 1) en Triage
- **Archivo**: `src/components/layout/TriageDashboard.tsx`
- **Líneas**: 58, 64, 68, 99, 100, 113, 135
- **Evidencia observada**:
  - `bg-slate-100 dark:bg-slate-900` (línea 58)
  - `text-slate-800 dark:text-white` (línea 64, 100, 135)
  - `text-slate-500 dark:text-slate-400` (línea 68)
  - `bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700` (línea 99)
- **Descripción del Defecto**: `TriageDashboard` recibe la prop `theme: Theme` en `Props` (línea 15 y 29), pero no utiliza las variables `theme.panel`, `theme.text`, `theme.muted`, ni `theme.border`. GEMINI.md establece: *"Para menús, barras laterales, paneles administrativos y modales, utiliza Tailwind CSS apoyándote estrictamente en las variables del tema de la aplicación (ej. `theme.panel`, `theme.text`, `theme.muted`, `theme.border`)."*
- **Estrategia de Solución recomendada**: Reemplazar las clases hardcodeadas de `slate-*` por las propiedades correspondientes de `theme`.

---

### Hallazgo U-06 [BAJA / CUMPLIMIENTO] — Violación de texto inverso obligatorio NOM en Admisión
- **Archivo**: `src/components/ReceptionModal.tsx`
- **Línea**: 829
- **Evidencia observada**:
  ```tsx
  <span className={`block text-sm font-semibold ${theme.text}`}>Paciente hospitalizado</span>
  ```
- **Descripción del Defecto**: GEMINI.md Mandamiento 2 estipula de forma explícita:
  > *"Por defecto, todos los pacientes y expedientes heredados son de tipo Ambulatorio (esAmbulatorio: true, estado: 'Ambulatorio'). La interfaz NUNCA debe preguntar si es ambulatorio, sino usar la opción inversa: **'Se quedará hospitalizado'**."*
  En la vista modal de admisión el checkbox dice `"Paciente hospitalizado"`, lo cual no cumple la formulación canónica especificada en el archivo inquebrantable de reglas.
- **Estrategia de Solución recomendada**: Cambiar el texto de la etiqueta a: `"Se quedará hospitalizado"`.

---

### Hallazgo U-07 [BAJA] — Manejador de eventos vacío en checkbox de cama
- **Archivo**: `src/components/census/HospitalBedMap.tsx`
- **Líneas**: 563–571
- **Evidencia observada**:
  ```tsx
  <div onClick={(e) => handleToggleBed(bed.id, e)} className="pt-0.5 cursor-pointer">
    <input
      type="checkbox"
      checked={isSelected}
      onChange={() => {}}
      className="w-4 h-4 rounded text-teal-600 focus:ring-teal-500 cursor-pointer"
    />
  </div>
  ```
- **Descripción del Defecto**: Se usa un stub vacío `onChange={() => {}}` en el `<input type="checkbox">` delegando el click a un contenedor `div`. Esto genera advertencias en consola de React sobre inputs controlados sin handler y puede provocar fallas de accesibilidad para lectores de pantalla o navegación por teclado.
- **Estrategia de Solución recomendada**: Mover `onChange={(e) => handleToggleBed(bed.id, e)}` directamente al `input` y remover el listener redundante del `div`.

---

## 2. Módulo: Agenda (Citas, Calendario, Modales de Agendamiento)

### Hallazgo A-01 [ALTA / RESPONSIVIDAD] — Desbordamiento y superposición de la barra de herramientas de FullCalendar en móviles
- **Archivo**: `src/components/agenda/AgendaCalendar.tsx`
- **Líneas**: 342–346
- **Evidencia observada**:
  ```tsx
  headerToolbar={{
    left: 'prev,next today',
    center: 'title',
    right: 'dayGridMonth,timeGridWeek,timeGridDay,listWeek',
  }}
  ```
- **Descripción del Defecto**: En pantallas móviles de ancho menor a 640px (smartphones y terminales táctiles hospitalarias), FullCalendar posiciona los 7 botones de navegación y cambio de vista junto con el título en una sola fila sin flex-wrap adaptativo. Los botones de vista (`dayGridMonth,timeGridWeek,timeGridDay,listWeek`) se enciman sobre el título del mes y desbordan horizontalmente la pantalla hacia la derecha, haciendo inaccesible el botón "Lista" y rompiendo el ancho del viewport.
- **Estrategia de Solución recomendada**: Ajustar dinámicamente `headerToolbar` o usar CSS media queries para mostrar en móviles:
  `headerToolbar={{ left: 'prev,next', center: 'title', right: 'today,dayGridMonth,timeGridDay' }}` o colapsar vistas en un selector compacto.

---

### Hallazgo A-02 [MEDIA] — Modo Pantalla Completa no bloquea el scroll del fondo
- **Archivo**: `src/components/agenda/AgendaCalendar.tsx`
- **Líneas**: 92, 203–216
- **Evidencia observada**:
  ```tsx
  const [isFullscreen, setIsFullscreen] = useState(false);
  ...
  {isFullscreen && (
    <div
      className="fixed inset-0 bg-slate-950/70 backdrop-blur-xs z-40 animate-in fade-in duration-150"
      onClick={() => setIsFullscreen(false)}
    />
  )}
  <section
    className={`rounded-2xl border overflow-hidden transition-all ${theme.panel} ${
      isFullscreen
        ? 'fixed inset-2 md:inset-4 z-50 shadow-2xl flex flex-col'
        : fill
  ```
- **Descripción del Defecto**: Al activar el botón "Pantalla Completa" en la Agenda, el contenedor se expande a posición fija con z-index 50, pero el elemento `document.body` sigue permitiendo scroll. En dispositivos móviles y táctiles, deslizar el calendario causa un scroll fantasma del fondo de la aplicación.
- **Estrategia de Solución recomendada**: Añadir un `useEffect` que asigne `document.body.style.overflow = isFullscreen ? 'hidden' : ''` y lo limpie al desmontar.

---

### Hallazgo A-03 [MEDIA] — Falta de validación de hora de fin vs hora de inicio en `AgendaEventModal`
- **Archivo**: `src/components/agenda/AgendaEventModal.tsx`
- **Líneas**: 63–86
- **Evidencia observada**:
  ```tsx
  const submit = async () => {
    const title = draft.title.trim() || AGENDA_KIND_LABEL[draft.kind];
    if (!draft.start) {
      setError('Indique fecha y hora de inicio.');
      return;
    }
  ```
- **Descripción del Defecto**: Se valida que exista `draft.start`, pero **nunca se valida** que `new Date(draft.end) > new Date(draft.start)`. Si el usuario ingresa por error una hora de término anterior a la de inicio (por ejemplo: Inicio 14:00, Fin 13:00), el evento se guarda en la base de datos con duración negativa. Esto causa que FullCalendar no lo renderice correctamente o lance excepciones de rango.
- **Estrategia de Solución recomendada**: Agregar validación:
  `if (draft.end && new Date(draft.end) <= new Date(draft.start)) { setError('La hora de fin debe ser posterior a la de inicio.'); return; }`.

---

### Hallazgo A-04 [BAJA] — Datalist nativo para especialidades con soporte inconsistente en móviles
- **Archivo**: `src/components/agenda/AgendaEventModal.tsx`
- **Líneas**: 146–158 y 186–198
- **Evidencia observada**:
  ```tsx
  <input
    list="cita-especialidades"
    className={`mt-1 w-full min-h-[44px] rounded-xl border px-3 ${theme.input}`}
    value={draft.clinicianSpecialty || ''}
    onChange={(e) => patch({ clinicianSpecialty: e.target.value })}
    placeholder="Medicina general o especialidad"
  />
  <datalist id="cita-especialidades">
    <option value="Medicina general" />
    {ESPECIALIDADES.map((s) => (
      <option key={s} value={s} />
    ))}
  </datalist>
  ```
- **Descripción del Defecto**: La etiqueta `<datalist>` nativa en navegadores móviles (particularmente Safari en iOS y algunos WebViews de Android) no despliega el popup predictivo correctamente dentro de modales con `overflow-y-auto`, provocando que el médico deba teclear la especialidad completa a mano.
- **Estrategia de Solución recomendada**: Proporcionar un combobox con dropdown accesible o un selector con opción de texto libre.

---

## 3. Módulo: Farmacia / Inventario (Catálogo, Stock, Dispensación, Recetas)

### Hallazgo F-01 [ALTA / UI] — Inserción anómala de barra sticky flotante dentro del header del panel en `RecetaTab`
- **Archivo**: `src/components/RecetaTab.tsx`
- **Líneas**: 296–372
- **Evidencia observada**:
  ```tsx
  <HisPanel
    title="Receta Médica y Prescripción"
    subtitle={`Expediente: ${patient.id} · Paciente: ${patient.nombre}`}
    actions={
      <SectionLockActions
        sticky
        isLocked={lock.isLocked}
        canEdit={lock.canEdit}
        editing={lock.editing}
        onEdit={lock.startEdit}
        ...
  ```
  Y en `src/components/SectionLockActions.tsx` líneas 59–67:
  ```tsx
  if (!sticky) return inner;

  return (
    <div className="sticky bottom-2 z-20 mt-4 -mx-1 px-1">
      <div className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md shadow-lg px-3 py-2.5 flex flex-wrap items-center justify-between gap-2">
  ```
- **Descripción del Defecto**: `HisPanel` ubica su prop `actions` en la cabecera superior de la tarjeta (`<div className="his-panel-header">...{actions}...</div>`). Al pasarle `sticky={true}` a `SectionLockActions`, se inyecta un bloque diseñado para anclarse en la parte inferior de la pantalla (`sticky bottom-2 z-20`) directamente en el encabezado del panel superior. Esto distorsiona la alineación vertical del encabezado, genera un espacio en blanco excesivo y rompe el orden visual en dispositivos móviles y de escritorio.
- **Estrategia de Solución recomendada**: No usar la prop `sticky` en `SectionLockActions` cuando se ubica dentro de `HisPanel.actions` (debe ser `sticky={false}` o por defecto), o renderizar la barra sticky fuera del panel en el contenedor principal de la vista.

---

### Hallazgo F-02 [ALTA / LÓGICA] — Posible envío duplicado de solicitudes a Farmacia desde `RecetaTab`
- **Archivo**: `src/components/RecetaTab.tsx`
- **Líneas**: 164–180 y 307–322
- **Evidencia observada**:
  ```tsx
  let itemsToSend: PharmacyRequestItem[] = [...pendingPharmacy];
  if (itemsToSend.length === 0 && structuredItems.length > 0) {
    itemsToSend = structuredItems.map((item) => { ... });
  }
  ```
- **Descripción del Defecto**: Cuando el médico pulsa "Enviar solicitud a Farmacia", si `pendingPharmacy` está vacío pero existen medicamentos en `structuredItems`, el sistema reempaqueta todos los fármacos de la receta y los vuelve a mandar. Si el médico hace click más de una vez o vuelve a abrir la pestaña después de un envío previo, la farmacia recibe solicitudes duplicadas para el mismo paciente, generando despachos redundantes y desbalance en inventario.
- **Estrategia de Solución recomendada**: Agregar un estado de rastreo (`isDispatched` o marcar los items ya enviados con un flag `solicitado: true`) y deshabilitar el botón cuando no haya medicamentos nuevos pendientes de enviar.

---

### Hallazgo F-03 [MEDIA / TERMINOLOGÍA] — Textos y etiquetas en inglés en alertas de caducidad de Farmacia
- **Archivo**: `src/views/PharmacyView.tsx` (Líneas 64, 71, 262, 270, 529, 540) y `src/services/pharmacy/inventoryAlertEngine.ts` (Líneas 18, 19, 116, 126)
- **Evidencia observada**:
  - `PharmacyView.tsx:64`: `label: Near Expiration (${status.daysRemaining}d)`
  - `PharmacyView.tsx:71`: `label: Expiring Soon (${status.daysRemaining}d)`
  - `PharmacyView.tsx:262`: `<div className="...">Near Expiration (≤15d)</div>`
  - `PharmacyView.tsx:270`: `<div className="...">Expiring Soon (≤90d)</div>`
  - `PharmacyView.tsx:529`: `🟠 Near Expiration (${stats.nearExpiration})`
  - `PharmacyView.tsx:540`: `🟡 Expiring Soon (${stats.expiringSoon})`
- **Descripción del Defecto**: En un hospital mexicano regulado por NOM-004 y COFEPRIS, los paneles estadísticos principales, badges de lote y filtros de búsqueda de la Farmacia presentan textos en idioma inglés ("Near Expiration", "Expiring Soon"), contrastando de manera incongruente con el resto de la interfaz en español médico ("Vencido", "Vigente", "Controlados", "Stock Bajo").
- **Estrategia de Solución recomendada**: Traducir y homologar la terminología clínica al español:
  - `"Near Expiration"` → `"Caducidad Crítica (≤15d)"` o `"Por vencer crítico"`
  - `"Expiring Soon"` → `"Caducidad Próxima (≤90d)"` o `"Por vencer"`

---

### Hallazgo F-04 [MEDIA / RESPONSIVIDAD] — Vista dividida comprimida e inaccesible en móviles en `VademecumViewerModal`
- **Archivo**: `src/components/pharmacy/VademecumViewerModal.tsx`
- **Líneas**: 42–45
- **Evidencia observada**:
  ```tsx
  <div className="flex-1 flex flex-col md:flex-row overflow-hidden min-h-0">
    <div className="w-full md:w-80 border-r flex flex-col bg-slate-50 dark:bg-slate-900/40 p-3 border-slate-200 dark:border-slate-800">
  ```
- **Descripción del Defecto**: En móviles (`< 768px`), la vista dividida se convierte en `flex-col` dentro de un modal con altura restringida fija (`h-[85vh]`). Tanto la lista de búsqueda de fármacos (`w-full flex-1 overflow-y-auto`) como la ficha técnica detallada (`flex-1 overflow-y-auto`) intentan ocupar el 50% de la altura de la pantalla al mismo tiempo. Esto resulta en dos cajas de scroll extremadamente estrechas de menos de 180px de altura cada una, imposibilitando la lectura de dosis, interacciones y contraindicaciones.
- **Estrategia de Solución recomendada**: En pantallas pequeñas (`< md`), implementar una navegación tipo pestañas o lista/detalle: mostrar la lista completa y, al seleccionar un fármaco, mostrar la ficha técnica con botón de regreso.

---

### Hallazgo F-05 [BAJA / CALIDAD DE CÓDIGO] — Directivas `@ts-ignore` innecesarias en `PharmacyRequestsPanel`
- **Archivo**: `src/components/pharmacy/PharmacyRequestsPanel.tsx`
- **Líneas**: 348–352
- **Evidencia observada**:
  ```tsx
  } else if (actionModal.type === 'cancel') {
    // @ts-ignore
    if (typeof onCancel === 'function') {
      // @ts-ignore
      await onCancel(actionModal.req, notesTrimmed);
    }
  }
  ```
- **Descripción del Defecto**: La interfaz `Props` define `onCancel?: (request: PharmacyRequest, notes?: string) => Promise<void>;` (línea 26). Las directivas `// @ts-ignore` son innecesarias y degradan la estricta verificación estática de TypeScript requerida por el proyecto (`tsc -b`).
- **Estrategia de Solución recomendada**: Eliminar las directivas `// @ts-ignore` y llamar de forma limpia a `if (onCancel) await onCancel(actionModal.req, notesTrimmed);`.

---

## 4. Matriz de Cumplimiento GEMINI.md

| Regla de GEMINI.md | Estado | Detalle |
|---|:---:|---|
| **1. UI y AcheSwift**: Clases `.as-*` restringidas a expedientes | **100% CUMPLE** | No existen clases `.as-*` en `UrgenciasWorkspace`, `HospitalBedMap`, `AgendaCalendar` ni `PharmacyView`. Solo se utilizan en el expediente clínico nativo. |
| **1. UI y AcheSwift**: Uso de variables Tailwind `theme.*` | **PARCIALMENTE CUMPLE** | `TriageDashboard.tsx` presenta estilos hardcodeados de `slate-*` en lugar de usar `theme.panel`, `theme.text` y `theme.muted`. |
| **2. Admisión**: Por defecto ambulatorio y pregunta inversa | **FALLA MENOR** | `ReceptionModal.tsx:829` usa `"Paciente hospitalizado"` en lugar de la frase obligatoria **"Se quedará hospitalizado"**. |
| **3. Normativa Legal**: Auditoría y Borrado Lógico | **100% CUMPLE** | Las camas y citas cuentan con tracking y las historias clínicas respetan el borrado lógico. |
| **4. Compilación**: Estabilidad TypeScript (`tsc -b`) | **100% CUMPLE** | Verificado con `npx tsc -b`, finalizado con exit code 0. |

---

## 5. Plan Recomendado de Corrección para el Implementador

1. **Prioridad 1 (Urgencias)**:
   - En `src/components/layout/UrgenciasWorkspace.tsx:403`, cambiar `if (typeof res === 'string') onSelectPatient(res);` por `onSelectPatient(newId);`.
   - En `src/components/census/HospitalBedMap.tsx:47`, proteger el cálculo de estancia contra fechas ISO para eliminar `NaNh estancia`.
   - En `src/components/layout/TriageDashboard.tsx`, remover `overflow-y-auto` y reemplazar `border-${config.color.split('-')[1]}-200` por clases fijas.
   - En `src/components/ReceptionModal.tsx:829`, cambiar texto a `"Se quedará hospitalizado"`.

2. **Prioridad 2 (Agenda)**:
   - En `src/components/agenda/AgendaCalendar.tsx:342`, adaptar la barra de herramientas `headerToolbar` para pantallas móviles (< 640px).
   - En `src/components/agenda/AgendaEventModal.tsx:67`, agregar validación para evitar que la hora de fin sea anterior a la de inicio.

3. **Prioridad 3 (Farmacia / Inventario)**:
   - En `src/components/RecetaTab.tsx:297`, remover `sticky` de `SectionLockActions` dentro de `HisPanel.actions`.
   - En `src/views/PharmacyView.tsx` y `src/services/pharmacy/inventoryAlertEngine.ts`, traducir los términos "Near Expiration" y "Expiring Soon" al español médico.
   - En `src/components/pharmacy/PharmacyRequestsPanel.tsx:348`, eliminar `// @ts-ignore`.
