# Registro de Cambios — worker_admin_1

## Resumen de Archivos Modificados (9 archivos asignados con propiedad exclusiva)

### 1. `src/components/analytics/ExecutiveAnalyticsDashboard.tsx`
- **Cambio**: Sustitución de clases hardcodeadas `text-slate-900 dark:text-white` en los 4 valores numéricos principales de las KPI cards por `${theme.text}`.
- **Razón**: Respeto al esquema de temas dinámicos de la aplicación y consistencia con las reglas globales de GEMINI.md.

### 2. `src/views/ReportsView.tsx`
- **Cambio**: 
  1. Soporte en el motor de filtrado para `statusFilter === 'urgencias'`, evaluando `areaId`, `folioPrefijo`, `esUrgencia`, `horaRecepcion`, y estados activos de consulta/espera/triage, evitando que el censo se vacíe.
  2. Inclusión de la opción "Urgencias (Atención activa)" en el desplegable de estados.
  3. Extensión de `handleQuickFilter` para manejar llamadas de filtros rápidos con clave `'service'` (derivando a farmacia o urgencias) y `'stock'` (derivando a la pestaña de farmacia).
  4. Adición del botón institucional "Exportar PDF" en la barra de exportación, invocando el nuevo método `AnalyticsExportTools.exportReportPdf`.
  5. Integración con `useAppConfig` para inyectar datos del hospital (nombre, logo, dirección, teléfono) al informe ejecutivo.

### 3. `src/components/analytics/AnalyticsExportTools.ts`
- **Cambio**:
  - Implementación de la función `exportReportPdf(patients, metrics, periodLabel, hospitalConfig)`.
  - Genera una vista de impresión oficial formateada (media query `@page { size: letter portrait }` y botones de control) con:
    * Encabezado institucional con logotipo, lema, dirección y fecha.
    * 4 tarjetas KPI clave (Pacientes analizados, Ingresos totales, Margen neto operativo, Calidad NOM-004).
    * Tabla resumen de distribución operativa y triage (Rojo, Amarillo, Verde, aseguradoras y egresos).
    * Tabla detallada del censo de pacientes (Folio, Nombre, Ingreso, Triage, Estado, Aseguradora, Diagnóstico, Total cargos).
    * Bloque formal de firmas (Dirección Médica / Auditoría y Gestión Financiera).

### 4. `src/components/FinanzasTab.tsx`
- **Cambio**:
  1. Botón "Corte de Caja / Turno" integrado en la barra de pestañas financieras (`activeSubTab`).
  2. Modal interactivo de "Corte de Caja y Arqueo de Turno" con:
     * Selección de turno (Matutino, Vespertino, Nocturno, Acumulado).
     * Indicación del cajero/usuario en turno extraído dinámicamente de `useAuth()`.
     * Desglose automático por forma de pago: Efectivo, Tarjetas Déb/Créd, Transferencias SPEI, Aseguradora/Convenio (`paymentsByMethod`).
     * Módulo de arqueo con fondo fijo inicial, cálculo de efectivo teórico esperado, captura de efectivo físico contado y cálculo automático de diferencia (cuadrada, sobrante o faltante).
     * Generación e impresión de ticket térmico estándar de 80mm con desglose, balance y firmas de entrega de turno y supervisión.
  3. Selector estructurado de métodos de pago en el formulario de abonos (`newPayment.metodo`: efectivo, tarjeta, transferencia, aseguradora) con asignación automática del cajero activo.
  4. Badges visuales identificando el método de pago de cada abono en la lista.
  5. Fallback dinámico del logotipo institucional en el recibo membretado oficial: `(config as any)?.logoBase64 || config?.hospitalLogoUrl || logoUrl`.

### 5. `src/components/insurance/HospitalReceiptPanel.tsx`
- **Cambio**:
  - Actualización de la línea 110 para priorizar el logotipo configurado en la clínica mediante: `(config as any)?.logoBase64 || config?.hospitalLogoUrl || HOSPITAL_LOGO_BASE64`.

### 6. `src/views/GeneralSettingsView.tsx`
- **Cambio**:
  - Reubicación de `<RoleAccessMatrix theme={theme} />` desde la Pestaña 4 ("Auditoría e Historial") a la Pestaña 3 ("Módulos y Catálogos").
  - Envoltura dentro de una tarjeta institucional descriptiva (`<section>`) con título "Matriz de Permisos y Control de Acceso (RBAC)" y descripción explicativa de capacidades por rol institucional.

### 7. `src/views/AseguradorasAdminView.tsx`
- **Cambio**:
  1. Consolidación de la administración de plantillas mediante sub-pestañas unificadas:
     * "Editor de Plantillas y Mapeos Dinámicos" (`<InsuranceTemplateAdminView />`).
     * "Bóveda de Archivos Oficiales (PDF / Word)" (`<HisPanel>` de plantillas y mapeos legacy).
  2. Corrección del estilo de hover en modo oscuro para el botón de eliminar formato: agregada clase `dark:hover:bg-red-950/40 transition`.

### 8. `src/components/insurance/InsurerDocumentsVault.tsx`
- **Cambio**:
  1. Reemplazo del stub `alert()` por un modal interactivo para adjuntar documentos reales.
  2. Selector de categoría institucional: Carta de Garantía Inicial, Ampliación de Cobertura / Días, Aviso de Accidente / Declaración, Credencial / Carátula de Póliza.
  3. Subida real con `input[type="file"]` (`fileInputRef`) vinculada al estado de documentos (`docs`), calculando fecha actual, tamaño legible (KB/MB) y URL de descarga / visualización (`URL.createObjectURL`).
  4. Eliminación de documentos del estado con confirmación y badge dinámico por categoría.
  5. Feedback visual inmediato con banner de confirmación.

### 9. `src/components/InformeAseguradoraTab.tsx`
- **Cambio**:
  - Actualización de la línea 198: el botón "Ir a expediente / HC hospitalaria" ahora invoca `onOpenClinical?.('nom004')` en lugar de `'nota'`, abriendo directamente la Historia Clínica hospitalaria bajo norma NOM-004.
