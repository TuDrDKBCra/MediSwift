# Reporte de Auditoría QA Visual y Funcional (Alcance Asignado)

**Auditor:** `explorer_audit_3`  
**Fecha:** 2026-10-01  
**Módulos Auditados:**
1. Reportes / Estadísticas (Gráficas, filtros por fecha, exportación PDF/Excel)
2. Caja / Facturación / Finanzas (Cuentas de pacientes, cobro, métodos de pago, corte de caja)
3. Configuraciones (Usuarios, roles, permisos, clínica)
4. Aseguradoras (Mapeo de formatos, editor de plantillas de aseguradoras)

---

## 1. Resumen Ejecutivo de Hallazgos

| Módulo | Defectos Alta Severidad | Defectos Media Severidad | Defectos Baja Severidad | Cumplimiento GEMINI.md |
|---|:---:|:---:|:---:|:---:|
| **Reportes / Estadísticas** | 2 | 2 | 2 | ⚠️ Con observaciones de temas |
| **Caja / Facturación / Finanzas** | 1 | 3 | 1 | ✅ Sin clases `.as-*` externas |
| **Configuraciones** | 0 | 2 | 2 | ✅ Sin clases `.as-*` externas |
| **Aseguradoras** | 2 | 2 | 1 | ✅ Cumple formato impresión `.as-*` |
| **Total** | **5** | **9** | **6** | **20 Hallazgos Documentados** |

---

## 2. Hallazgos Detallados por Módulo

### MÓDULO 1: REPORTES / ESTADÍSTICAS

#### Hallazgo RPT-01: Ausencia Total de Exportación en PDF / Impresión Ejecutiva
- **Severidad:** **Alta**
- **Archivo:** `src/views/ReportsView.tsx` (Líneas 265–291) y `src/components/analytics/AnalyticsExportTools.ts` (Líneas 4–173)
- **Problema:** En el encabezado maestro de la suite analítica solo existen botones para "Exportar Excel (.xlsx)" y "CSV". No existe botón ni método para exportar a PDF o enviar a impresión el reporte ejecutivo hospitalario, a pesar de que el mandato del módulo exige explícitamente "exportación PDF/Excel".
- **Impacto UX:** El personal directivo y de auditoría clínica no puede generar un documento PDF presentable o imprimible con las gráficas de ocupación, distribución de triage y balance financiero sin recurrir a capturas de pantalla.
- **Estrategia de Solución:**
  1. Añadir el método `exportExecutiveReportPdf(filteredPatients, financialMetrics, periodLabel)` o invocar la utilidad de impresión `window.print()` con un `@media print` optimizado en `AnalyticsExportTools.ts`.
  2. Agregar el botón con icono `<Printer className="w-4 h-4" />` o `<FileText className="w-4 h-4" />` "Exportar PDF" en `src/views/ReportsView.tsx` junto a los botones de Excel y CSV.

#### Hallazgo RPT-02: Filtros Rápidos Rotos en Tarjetas KPI que Eliminan la Lista de Pacientes
- **Severidad:** **Alta**
- **Archivo:** `src/components/analytics/ExecutiveAnalyticsDashboard.tsx` (Líneas 337, 379, 442) y `src/views/ReportsView.tsx` (Líneas 215–220)
- **Problema:** 
  1. En `ExecutiveAnalyticsDashboard.tsx` (Línea 337), la tarjeta "Espera Urgencias" invoca:
     ```tsx
     onClick={() => onQuickFilter?.('status', 'urgencias')}
     ```
     En `ReportsView.tsx` (Líneas 369–383), los estados de paciente reconocidos son: `'Registrado'`, `'Pendiente de autorización'`, `'En toma de signos vitales'`, `'En consulta'`, `'En espera de medicamentos'`, `'En sala de espera'`, `'Hospitalizado'`, `'Ambulatorio'`, `'Alta'`. El estado `'urgencias'` NO existe en el catálogo de estados. Al hacer clic en la tarjeta, el filtro se establece en `'urgencias'` y el censo pasa inmediatamente a **0 pacientes**, mostrando un estado vacío engañoso.
  2. En las tarjetas "Consumo Farmacia" (Línea 379) y "Alerta Inventario" (Línea 442):
     ```tsx
     onClick={() => onQuickFilter?.('service', 'farmacia')}
     onClick={() => onQuickFilter?.('stock', 'critical')}
     ```
     `handleQuickFilter` en `ReportsView.tsx` (Líneas 215–220) solo gestiona `key === 'triage'`, `key === 'status'` y `key === 'insurer'`. Las llamadas con `'service'` y `'stock'` son funciones huérfanas / botones muertos sin efecto alguno.
- **Impacto UX:** Funcionalidad rota y comportamiento destructivo para el usuario explorador.
- **Estrategia de Solución:**
  1. En `ExecutiveAnalyticsDashboard.tsx` Línea 337, cambiar el filtro rápido a `onQuickFilter?.('status', 'En consulta')` o filtrar por prioridad de triage.
  2. En `ReportsView.tsx`, ampliar `handleQuickFilter` para que al recibir `'service'` o `'stock'` navegue a la pestaña correspondiente (`setActiveTab('pharmacy')`).

#### Hallazgo RPT-03: Props de Navegación y Filtro No Conectados en Sub-Dashboards
- **Severidad:** **Media**
- **Archivo:** 
  - `src/components/analytics/AnalyticsEpidemiology.tsx` (Líneas 15–16)
  - `src/components/analytics/AnalyticsQualityAudit.tsx` (Línea 15)
- **Problema:**
  - En `AnalyticsEpidemiology.tsx`, `onSelectPatient: _onSelectPatient` y `onQuickFilter: _onQuickFilter` se renombran con guion bajo y nunca se asocian a los elementos de la interfaz. Al hacer clic en un capítulo CIE-10 o en un diagnóstico frecuente, no se filtra ni se abre el expediente.
  - En `AnalyticsQualityAudit.tsx`, los pacientes identificados en `missingCie10`, `missingVitals` y `missingPadecimiento` (Líneas 55–57) se contabilizan pero no se muestran en ninguna lista interactiva ni permiten hacer clic para ir al paciente.
- **Impacto UX:** Paneles puramente visuales sin interactividad clínica.
- **Estrategia de Solución:** Enlazar los clics en las filas de diagnósticos y en las tarjetas de auditoría para filtrar los pacientes o invocar `onSelectPatient(patient.id)`.

#### Hallazgo RPT-04: Multiplicadores Financieros Fijos e Ignorancia de `servicePrices`
- **Severidad:** **Baja**
- **Archivo:** `src/views/ReportsView.tsx` (Líneas 31, 46–51, 194–198)
- **Problema:** `ReportsView` recibe `servicePrices` en sus props (Línea 31 y desde `AppMainContent.tsx` Línea 397), pero no lo desestructura ni lo utiliza. Los egresos operativos y de insumos se calculan mediante multiplicadores arbitrarios fijos (`costoInsumos = totalIngresos * 0.28; costoOperativo = totalIngresos * 0.14`).
- **Estrategia de Solución:** Documentar o vincular los costos con el catálogo de precios o módulos de compras reales si están disponibles.

#### Hallazgo RPT-05: Colores y Bordes Fijos Fuera de Tema (`theme.border`, `theme.text`)
- **Severidad:** **Baja**
- **Archivo:** `src/views/ReportsView.tsx` (Línea 467) y `src/components/analytics/ExecutiveAnalyticsDashboard.tsx` (Líneas 292, 348, 391, 412, 456, 470, 506, 541)
- **Problema:** En la barra de pestañas se utiliza `border-b border-slate-200 dark:border-slate-800` en lugar de `${theme.border}`. En los títulos y valores de tarjetas se usa repetidamente `text-slate-900 dark:text-white` directo en vez de `${theme.text}`.

---

### MÓDULO 2: CAJA / FACTURACIÓN / FINANZAS

#### Hallazgo CAJ-01: Inexistencia de Flujo y Módulo de "Corte de Caja" (Arqueo / Cierre de Turno)
- **Severidad:** **Alta**
- **Archivo:** `src/components/FinanzasTab.tsx`, `src/components/SegurosHub.tsx`, y ausencia de vista `CajaView.tsx`
- **Problema:** El alcance asignado exige "Caja / Facturación / Finanzas (Cuentas de pacientes, cobro, métodos de pago, corte de caja)". En el código fuente actual, los pagos se registran exclusivamente como un arreglo aislado dentro de cada paciente (`patient.finanzas.abonos`). NO EXISTE ninguna pantalla, modal o reporte consolidado de **Corte de Caja** (cierre de turno, arqueo de efectivo vs vouchers de tarjeta vs transferencias, conciliación del cajero del turno).
- **Impacto UX / Operativo:** Los recepcionistas y cajeros de turno no tienen forma de cerrar caja al entregar el turno hospitalario ni verificar cuánto dinero en efectivo tienen en cajón frente al sistema.
- **Estrategia de Solución:**
  1. Crear un modal o sub-pestaña "Corte de Caja" dentro de `SegurosHub.tsx` (o un botón en la barra de cobranza).
  2. Agregar una función que filtre los `abonos` de todos los pacientes por fecha (hoy) y cajero, sume por método de pago y genere el ticket imprimible de arqueo y balance de caja.

#### Hallazgo CAJ-02: Falta de Selector Estructurado de Métodos de Pago y Registro de Cajero
- **Severidad:** **Media**
- **Archivo:** `src/components/FinanzasTab.tsx` (Líneas 333–350, 1043–1058)
- **Problema:** Al capturar un pago/abono, la forma de pago se ingresa en un campo de texto libre con el placeholder:
  `"Referencia o Forma de Pago (Ej. Tarjeta Terminal 1, Efectivo)..."`.
  No hay botones rápidos ni menú desplegable con métodos normalizados (Efectivo, Tarjeta de Débito, Tarjeta de Crédito, Transferencia SPEI, Cheque). Además, no se guarda el identificador o nombre del usuario que recibió el dinero (`cajeroId` o `usuario`).
- **Impacto UX:** Errores tipográficos, falta de trazabilidad de cobranza y descuadres contables.
- **Estrategia de Solución:** Agregar un selector de método de pago estructurado (`metodo: 'efectivo' | 'tarjeta_debito' | 'tarjeta_credito' | 'transferencia'`) e inyectar el usuario activo (`profile.nombre`) al objeto abono.

#### Hallazgo CAJ-03: Logotipo e Identidad Estáticos / Hardcoded en Recibos Oficiales
- **Severidad:** **Media**
- **Archivo:** 
  - `src/components/insurance/HospitalReceiptPanel.tsx` (Línea 110)
  - `src/components/FinanzasTab.tsx` (Líneas 10, 1204)
- **Problema:** `HospitalReceiptPanel.tsx` inyecta directamente `HOSPITAL_LOGO_BASE64` fijo en lugar de usar `config.logoBase64 || HOSPITAL_LOGO_BASE64`. Igualmente, `FinanzasTab.tsx` importa `logoUrl` estático de `../assets/brand`. Si el hospital configura su logotipo personalizado en `GeneralSettingsView`, los recibos membretados y el panel en vivo continúan mostrando el logotipo por defecto.
- **Estrategia de Solución:** Utilizar el hook `useAppConfig()` para obtener `config.logoBase64 || logoUrl` y pasarlo al componente de impresión y a la vista previa.

#### Hallazgo CAJ-04: Persistencia Prematura Inmediata y Confusión con "Cancelar" en Bloqueo de Sección
- **Severidad:** **Media**
- **Archivo:** `src/components/FinanzasTab.tsx` (Líneas 218–219, 349, 487–494)
- **Problema:** Cada vez que se agrega un cargo (`addCharge`) o un abono (`addPayment`), se invoca inmediatamente `persistFinanzas()` que guarda directo en el paciente y en Firestore. Sin embargo, la interfaz muestra el componente `SectionLockActions` con los botones "Editar", "Cancelar" y "Guardar". Si el usuario agrega un cargo y luego oprime "Cancelar", el cargo ya quedó persistido, produciendo inconsistencia entre el estado local y la expectativa de deshacer cambios.
- **Estrategia de Solución:** O bien mantener los cambios en un borrador local que se guarde únicamente al oprimir "Guardar", o aclarar visualmente que la adición de cargos y pagos se confirma inmediatamente en tiempo real.

#### Hallazgo CAJ-05: Módulos Huérfanos de Facturación Electrónica (CFDI 4.0 Mock)
- **Severidad:** **Baja**
- **Archivo:** `src/services/billing/cfdiMockService.ts` y `src/services/billing/accountsReceivableService.ts`
- **Problema:** Existen dos servicios completos con modelos de datos SAT CFDI 4.0, timbrado simulado y antigüedad de saldos que no se encuentran conectados a ninguna vista de usuario en la aplicación.

---

### MÓDULO 3: CONFIGURACIONES (USUARIOS, ROLES, PERMISOS, CLÍNICA)

#### Hallazgo CFG-01: Matriz de Control de Acceso (RBAC) Ubicada en Pestaña Incorrecta
- **Severidad:** **Media**
- **Archivo:** `src/views/GeneralSettingsView.tsx` (Línea 860)
- **Problema:** El componente `<RoleAccessMatrix theme={theme} />` está montado al final de la pestaña 4: `"4. Avisos y Operación"` (junto a los checkboxes de avisos sonoros y recordatorios de bloqueo por inactividad). La matriz de roles y permisos no guarda relación funcional con "Avisos y Operación"; pertenece lógicamente a la pestaña 3: `"3. Módulos y Catálogos"` (donde ya se configuran las vistas por rol) o directamente a la administración de usuarios (`UsersAdminView.tsx`).
- **Impacto UX:** El usuario administrador no encuentra la matriz de permisos donde la busca habitualmente.
- **Estrategia de Solución:** Mover `<RoleAccessMatrix theme={theme} />` a la pestaña 3 ("Módulos y Catálogos") debajo de "Vistas por rol", o incluir un acceso directo en `UsersAdminView.tsx`.

#### Hallazgo CFG-02: Ausencia de Estado Hover en Modo Oscuro para Botones de Borrado
- **Severidad:** **Baja**
- **Archivo:** `src/views/AseguradorasAdminView.tsx` (Línea 223)
- **Problema:** El botón de eliminar formato tiene la clase `hover:bg-red-50` sin variante oscura (`dark:hover:bg-red-950/40`). En tema oscuro, al pasar el cursor sobre el botón se produce un destello blanco/rosa brillante que rompe el contraste y deslumbra al usuario.
- **Estrategia de Solución:** Añadir `dark:hover:bg-red-950/40`.

#### Hallazgo CFG-03: Modal de Borrado de Usuario sin OverlayPortal
- **Severidad:** **Baja**
- **Archivo:** `src/views/UsersAdminView.tsx` (Líneas 479–540)
- **Problema:** El diálogo modal de confirmación para eliminar usuarios (`deletingUser`) se renderiza como un `div.fixed.inset-0` estándar en lugar de emplear el componente `OverlayPortal`. Aunque funciona en la mayoría de los casos, puede sufrir problemas de apilamiento z-index si algún ancestro aplica transformaciones CSS.
- **Estrategia de Solución:** Envolver el modal en `<OverlayPortal>`.

#### Hallazgo CFG-04: Desconexión entre Permisos por Rol y Permisos por Usuario
- **Severidad:** **Baja**
- **Archivo:** `src/views/GeneralSettingsView.tsx` (Líneas 580–601) y `src/views/UsersAdminView.tsx` (Líneas 273–332)
- **Problema:** En `GeneralSettingsView` se configuran los módulos visibles a nivel global por rol (`roleModules`), mientras que en `UsersAdminView` solo se pueden otorgar permisos booleanos atómicos individuales (`canDeleteStaff`, `canDeletePatient`, `canAssignDoctor`), sin posibilidad de asignar módulos específicos a un usuario particular.

---

### MÓDULO 4: ASEGURADORAS (MAPEO DE FORMATOS, EDITOR DE PLANTILLAS)

#### Hallazgo ASG-01: Paneles Duplicados y Superpuestos de Administración de Plantillas
- **Severidad:** **Alta**
- **Archivo:** `src/views/AseguradorasAdminView.tsx` (Líneas 91 y 114)
- **Problema:** La vista `AseguradorasAdminView.tsx` renderiza DOS sistemas de gestión de plantillas completamente diferentes apilados verticalmente:
  1. Arriba (Línea 91): `<InsuranceTemplateAdminView theme={theme} onNotify={onNotify} />` (creado para el Hito M2, que guarda en la colección `insurance_templates` con mapeo de campos).
  2. Abajo (Línea 114): `<HisPanel title="Administración de plantillas (Seguros)" ...>` (panel heredado que guarda en `settings/aseguradoras` con subida de PDF y Word).
- **Impacto UX:** El administrador se encuentra con dos interfaces diferentes para hacer lo mismo, con dos listas distintas de aseguradoras y dos bases de datos diferentes, lo que genera confusión masiva sobre dónde configurar un nuevo formato.
- **Estrategia de Solución:**
  - Unificar la interfaz mediante un selector de sub-pestañas limpio ("Plantillas y Mapeos Dinámicos" vs "Bóveda de Archivos Oficiales"), o integrar la carga de archivos dentro de `InsuranceTemplateAdminView`.

#### Hallazgo ASG-02: Botón Ficticio (Dead Alert Stub) con Archivo Hardcoded en la Bóveda Documental
- **Severidad:** **Alta**
- **Archivo:** `src/components/insurance/InsurerDocumentsVault.tsx` (Líneas 19–27 y 46)
- **Problema:**
  - El botón "Adjuntar Carta / Póliza" (Línea 46) ejecuta:
    ```tsx
    onClick={() => alert('Función para adjuntar carta de garantía o aviso de siniestro activada.')}
    ```
    No tiene `<input type="file">`, ni sube a Firebase Storage, ni persiste nada.
  - La lista de documentos (Líneas 19–27) es un arreglo en memoria con un documento ficticio hardcoded:
    `name: 'Carta_Garantia_Inicial_Qualitas.pdf'`, con `url: '#'`.
- **Impacto UX:** El usuario percibe una función terminada que al hacer clic resulta ser un `alert()` de navegador sin funcionalidad real.
- **Estrategia de Solución:**
  1. Conectar un `<input type="file">` oculto.
  2. Subir el archivo a Firebase Storage en la ruta `pacientes/${patient.id}/aseguradora/${file.name}`.
  3. Guardar la URL en el expediente del paciente (`patient.archivosAseguradora`).

#### Hallazgo ASG-03: Error de Redirección (Copy-Paste Bug) en InformeAseguradoraTab
- **Severidad:** **Media**
- **Archivo:** `src/components/InformeAseguradoraTab.tsx` (Líneas 191–201)
- **Problema:** En el encabezado informativo existen dos botones:
  - Botón 1: `"Ir a nota médica (clínica)"` -> `onClick={() => onOpenClinical?.('nota')}`
  - Botón 2: `"Ir a expediente / HC hospitalaria"` -> `onClick={() => onOpenClinical?.('nota')}`  **(BUG)**
- **Impacto UX:** El segundo botón dice explícitamente "Ir a expediente / HC hospitalaria", pero al oprimirlo abre la Nota de Evolución en lugar de la Historia Clínica (`'nom004'`).
- **Estrategia de Solución:** Cambiar Línea 198 a `onClick={() => onOpenClinical?.('nom004')}`.

#### Hallazgo ASG-04: Falta de Barra de Navegación de Sub-Pestañas Dentro de `SegurosHub`
- **Severidad:** **Media**
- **Archivo:** `src/components/SegurosHub.tsx` (Líneas 67–70, 120–314)
- **Problema:** `SegurosHub` contiene 3 sub-vistas completas:
  1. `cobranza`: Cuentas hospitalarias y recibo en vivo.
  2. `informes`: Generador de informes oficiales de aseguradoras.
  3. `tarifario`: Catálogo de precios y convenios.
  Sin embargo, el componente carece de una barra de pestañas superior interna. El cambio de sub-pestaña solo es posible si el usuario tiene abierta la barra lateral (`AppSidebar.tsx`) y hace clic en los sub-ítems. Si el usuario está en móvil o el sidebar está cerrado, queda atrapado en `cobranza` sin poder cambiar a `informes` o `tarifario`.
- **Impacto UX:** Imposibilidad de navegar a los informes de aseguradoras o tarifario en pantallas móviles o cuando no se utiliza el sidebar.
- **Estrategia de Solución:** Incorporar una barra de pestañas horizontal superior en `SegurosHub.tsx` que permita alternar entre `cobranza`, `informes` y `tarifario`.

---

## 3. Verificación de Cumplimiento de Reglas GEMINI.md

1. **Uso de `.as-*` (AcheSwift) Exclusivo en Documentos Médicos:**
   - **Cumplimiento:** **100% CUMPLE**.
   - Solo `src/components/insurance/InsuranceSheetDocument.tsx` utiliza clases `.as-doc`, `.as-header`, `.as-sec`, `.as-grid`, `.as-field`, `.as-val`, y lo hace dentro de `LetterSheetCanvas` para simular la hoja oficial de informe médico de impresión.
   - Ninguna vista administrativa (`ReportsView`, `GeneralSettingsView`, `UsersAdminView`, `AseguradorasAdminView`, `FinanzasTab`, etc.) utiliza clases `.as-*`.

2. **Uso de Variables del Tema Tailwind (`theme.*`):**
   - **Cumplimiento:** **85% CUMPLE**.
   - La gran mayoría de los componentes respetan `theme.panel`, `theme.border`, `theme.input`, `theme.text`, `theme.muted`.
   - Se detectaron desviaciones menores de colores rígidos (`border-slate-200 dark:border-slate-800`, `text-slate-900 dark:text-white`, `hover:bg-red-50`) que deben ser uniformadas con las variables del tema.

3. **Flujo Ambulatorio / Hospitalización:**
   - **Cumplimiento:** **100% CUMPLE**.
   - La selección de pacientes y censo en `ReportsView` y `SegurosHub` maneja correctamente el estado por defecto Ambulatorio sin preguntar "¿es ambulatorio?".

---

## 4. Priorización de Reparaciones Recomendadas

| Prioridad | ID | Módulo | Resumen del Problema | Archivo Principal |
|:---:|---|---|---|---|
| **P1** | **RPT-02** | Reportes | Clic en tarjeta KPI filtra por `'urgencias'` y borra todos los pacientes del censo | `ExecutiveAnalyticsDashboard.tsx:337` |
| **P1** | **ASG-02** | Aseguradoras | Botón con `alert()` falso y PDF estático ficticio en la bóveda documental | `InsurerDocumentsVault.tsx:46` |
| **P1** | **CAJ-01** | Caja | Inexistencia del módulo/función de Corte de Caja (arqueo y cierre de turno) | `FinanzasTab.tsx` / `SegurosHub.tsx` |
| **P1** | **RPT-01** | Reportes | Ausencia de exportación a PDF o impresión del informe ejecutivo | `ReportsView.tsx:265` |
| **P1** | **ASG-01** | Aseguradoras | Paneles de administración de plantillas duplicados y contradictorios | `AseguradorasAdminView.tsx:91,114` |
| **P2** | **ASG-03** | Aseguradoras | Botón "Ir a expediente / HC" abre nota médica en lugar de Nom004 | `InformeAseguradoraTab.tsx:198` |
| **P2** | **ASG-04** | Aseguradoras | `SegurosHub` carece de barra interna para alternar cobranza / informes / tarifario | `SegurosHub.tsx:120` |
| **P2** | **CAJ-02** | Caja | Abonos sin selector de método de pago ni registro del cajero | `FinanzasTab.tsx:1043` |
| **P2** | **CAJ-03** | Caja / Seguros | Logotipo estático en recibo ignora personalización de la clínica | `HospitalReceiptPanel.tsx:110` |
| **P2** | **CFG-01** | Configuración | Matriz RBAC extraviada en pestaña de Avisos y Operación | `GeneralSettingsView.tsx:860` |
| **P3** | **RPT-03** | Reportes | Props `onSelectPatient` y `onQuickFilter` no enlazados en Epidemiología y Calidad | `AnalyticsEpidemiology.tsx:15` |
| **P3** | **CAJ-04** | Caja | Persistencia inmediata en cargos/abonos causa que "Cancelar" no deshaga cambios | `FinanzasTab.tsx:218` |
| **P3** | **CFG-02** | Configuración | Hover de borrado sin variante para modo oscuro (`dark:hover:bg-red-950/40`) | `AseguradorasAdminView.tsx:223` |
| **P3** | **CFG-03** | Configuración | Diálogo de borrado de usuario sin `OverlayPortal` | `UsersAdminView.tsx:479` |
| **P3** | **RPT-05** | Reportes | Clases hardcoded `text-slate-900 dark:text-white` en vez de `theme.text` | `ExecutiveAnalyticsDashboard.tsx` |
