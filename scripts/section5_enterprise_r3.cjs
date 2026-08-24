module.exports = `
---

## 6. Sección 4: Propuestas de Expansión de Módulos Enterprise (R3)

Para transformar MedicaCiudad de una herramienta clínica departamental a una plataforma hospitalaria integral de grado empresarial, se formularon las especificaciones arquitectónicas y funcionales de tres nuevos módulos clave:

---

### 6.1 Facturación Electrónica Hospitalaria (CFDI 4.0 & PAC Integration)

Actualmente, el sistema gestiona un libro de cargos y abonos en \`FinanzasTab.tsx\` pero carece de conexión fiscal para la emisión de comprobantes digitales válidos ante el SAT.

\`\`\`
┌───────────────────┐     ┌────────────────────────────┐     ┌───────────────────────┐     ┌────────────────┐
│ UI: Estado Cuenta │ ──► │ Cloud Function: Generador  │ ──► │ API PAC Autorizado    │ ──► │ SAT Timbrado   │
│ Cargos y Paciente │     │ CFDI 4.0 + Sellado CSD     │     │ (Facturapi / Finkok)  │     │ UUID + QR Code │
└───────────────────┘     └────────────────────────────┘     └───────────────────────┘     └────────────────┘
                                                                         │
                                                                         ▼
                                                             ┌───────────────────────┐
                                                             │ Cloud Storage         │
                                                             │ XML + PDF Descargable │
                                                             └───────────────────────┘
\`\`\`

#### Especificaciones Técnicas y Catálogos SAT:
1. **Emisión de CFDI 4.0 Multirégimen**:
   - **Pacientes Particulares**: Facturación directa con desglose de honorarios médicos exentos de IVA (Art. 15 Fracc. XIV Ley del IVA).
   - **Aseguradoras Nacionales**: Facturación corporativa a Quálitas, Chubb, GNP, AXA, MetLife y Zurich con inclusión de Número de Siniestro y Póliza en la addenda fiscal.
   - **Catálogos del SAT Implementados**:
     - *ClaveProdServ*: \`85121600\` (Servicios médicos de urgencias y hospitalización), \`51101500\` (Medicamentos y fármacos hospitalarios), \`42142900\` (Insumos quirúrgicos y material de curación).
     - *ClaveUnidad*: \`E48\` (Unidad de servicio), \`H87\` (Pieza / Medicamento).
     - *UsoCFDI*: \`D07\` (Honorarios médicos, dentales y gastos hospitalarios), \`G03\` (Gastos en general), \`CP01\` (Pagos).
     - *ObjetoImpuesto*: \`01\` (No objeto de impuesto) y \`02\` (Sí objeto de impuesto - IVA tasa 0% / 16%).
2. **Complemento de Recepción de Pagos 2.0 (REP)**:
   - Emisión automatizada del recibo de pago fiscal cuando una aseguradora liquida una cuenta previamente facturada a crédito (\`PPD\` — Pago en parcialidades o diferido).
3. **Flujo de Cancelación Fiscal Automatizado**:
   - Cancelación controlada con motivos oficiales del SAT:
     - \`01\`: Comprobante emitido con errores con relación.
     - \`02\`: Comprobante emitido con errores sin relación.
     - \`03\`: No se llevó a cabo la operación.
     - \`04\`: Operación nominativa relacionada en una factura global.
4. **Seguridad CSD**:
   - Los Certificados de Sello Digital (\`.cer\` y \`.key\`) de la persona moral hospitalaria se custodian cifrados en **Google Cloud Secret Manager**, invocados exclusivamente por Cloud Functions protegidas, garantizando que las llaves privadas fiscales nunca toquen el navegador web.

---

### 6.2 Farmacia y Control de Inventarios Avanzado (Kardex, Lotes, FEFO y COFEPRIS)

El módulo actual de farmacia (\`PharmacyView.tsx\`) maneja un contador de existencias básico. Se propone una arquitectura de logística farmacéutica hospitalaria completa:

\`\`\`
┌──────────────────────┐     ┌────────────────────────────┐     ┌───────────────────────┐
│ Entradas Proveedores │ ──► │ Kardex Multi-Almacén       │ ──► │ Despacho FEFO         │
│ (Lote, Vencimiento)  │     │ Central / Urgencias / Qx   │     │ (Primero en Expirar)  │
└──────────────────────┘     └─────────────┬──────────────┘     └───────────┬───────────┘
                                           │                                │
                                           ▼                                ▼
                             ┌────────────────────────────┐     ┌───────────────────────┐
                             │ Alertas de Reorden         │     │ Libro COFEPRIS        │
                             │ (Lead Time + CPM)          │     │ Controlados G-I/II/III│
                             └────────────────────────────┘     └───────────────────────┘
\`\`\`

#### Especificaciones Funcionales:
1. **Kardex Multi-Almacén e Inmutabilidad**:
   - Partición física y lógica de stock: *Almacén Central (Farmacia General)*, *Sub-almacén Urgencias*, *Sub-almacén Quirófano* y *Carro Rojo de Reanimación*.
   - Registro de transacciones inmutables: $\\text{Saldo Actual} = \\text{Saldo Anterior} + \\text{Entradas} - \\text{Salidas} - \\text{Mermas/Ajustes}$.
2. **Despacho Inteligente FEFO (First-Expired, First-Out)**:
   - Trazabilidad por Lote y Fecha de Caducidad. Al solicitar un medicamento, el sistema asigna y descuenta automáticamente las unidades del lote más próximo a vencer, erradicando mermas por caducidad (ahorro estimado: \$15,000 - \$30,000 USD anuales).
3. **Libro Digital de Medicamentos Controlados (COFEPRIS)**:
   - Módulo normativo conforme al Artículo 226 de la **Ley General de Salud** para estupefacientes y psicotrópicos (Grupos I, II y III).
   - Verificación de doble factor mediante lector de código de barras bidimensional (DataMatrix/GS1) al momento del despacho en ventanilla.
   - Registro obligatorio del médico prescriptor (Cédula Profesional, Cédula de Especialidad, Folio de Recetario Especial con código de barras de la SSA).
4. **Punto de Reorden y Abastecimiento Predictivo**:
   - Cálculo automático del Consumo Promedio Mensual (CPM) y cálculo del Stock de Seguridad:
     $$\\text{Punto de Reorden} = (\\text{CPM} / 30) \\times \\text{Lead Time (días)} + \\text{Stock de Seguridad}$$

---

### 6.3 Analítica Hospitalaria, RCM y Vigilancia Epidemiológica SSA

\`\`\`
┌─────────────────────────┐     ┌────────────────────────────┐     ┌────────────────────────┐
│ Transacciones Clínicas  │ ──► │ Motor de Agregación BI     │ ──► │ Tableros Ejecutivos    │
│ y Financieras Firestore │     │ (BigQuery / MapReduce)     │     │ Censo / DSO / SUIVE-1  │
└─────────────────────────┘     └────────────────────────────┘     └────────────────────────┘
\`\`\`

#### Especificaciones Funcionales:
1. **Censo Hospitalario y Gestión Gráfica de Camas en Tiempo Real**:
   - Mapa interactivo de distribución hospitalaria dividido por áreas: *Urgencias (Camas 1-10)*, *Hospitalización (Habitaciones 101-120)*, *Terapia Intensiva (Camas UCI 1-4)* y *Recuperación Quirúrgica*.
   - Código de colores de ocupación: \`Ocupada\` (Azul/Rojo según gravedad), \`Disponible\` (Verde), \`En Limpieza / Desinfección\` (Amarillo), \`Mantenimiento\` (Gris).
   - Indicadores de Ocupación: Tasa de Ocupación de Camas ($(\\text{Días Cama Ocupados} / \\text{Días Cama Disponibles}) \\times 100$) y Promedio de Días de Estancia (PDE).
   - Tiempos de Flujo de Urgencias: *Door-to-Triage*, *Door-to-Doctor*, *Door-to-Disposition* (alta o internamiento).
2. **Tablero de Revenue Cycle Management (RCM) de Aseguradoras**:
   - Monitoreo de Días de Venta Pendientes de Cobro (**DSO** — *Days Sales Outstanding*).
   - Trazabilidad de montos autorizados vs montos ejercidos en insumos y farmacia.
   - Tasa de rechazos y glosas por aseguradora (Quálitas, Chubb, GNP, MetLife).
3. **Generador Oficial de Notificación Epidemiológica SUIVE-1 (SSA)**:
   - Extracción automatizada semanal de diagnósticos CIE-10 para la generación del formato oficial de notificación de casos nuevos de enfermedades sujetas a vigilancia epidemiológica (**NOM-017-SSA2-2012**).
   - Clasificación demográfica automática por grupos de edad (<1 año, 1-4 años, 5-9 años, 10-14 años, 15-19 años, 20-24 años, 25-44 años, 45-49 años, 50-59 años, 60-64 años, 65+ años) y desglose por sexo.
   - Exportación directa en 1 clic a formatos XLS y PDF listos para remitir a la Jurisdicción Sanitaria correspondiente.
`;
