import { saveAs } from 'file-saver';
import type { Patient, Med } from '../../types';

export class AnalyticsExportTools {
  /**
   * Exporta un libro de Excel completo con hojas interconectadas de analítica hospitalaria
   */
  static async exportFullHospitalReport(
    patients: Patient[],
    medStock: Med[] = [],
    metrics: {
      totalIngresos: number;
      totalEgresos: number;
      balanceNeto: number;
      margenPorcentaje: string;
      nom004ScorePromedio: number;
      pacientesAptosFirma: number;
    },
    filterLabel: string = 'Periodo Actual',
    hospitalNameOverride?: string,
  ): Promise<void> {
    const XLSX = await import('xlsx');
    const wb = XLSX.utils.book_new();
    const institutionLabel = (hospitalNameOverride || 'MediSwift Clinical Platform').toUpperCase();

    // 1. Hoja: Resumen Ejecutivo
    const resumenData = [
      [`${institutionLabel} — INFORME EJECUTIVO Y OPERATIVO`],
      ['Fecha de Emisión:', new Date().toLocaleString('es-MX')],
      ['Filtro / Periodo:', filterLabel],
      [],
      ['INDICADOR CLAVE', 'VALOR', 'UNIDAD / DESCRIPCIÓN'],
      ['Total de Pacientes Analizados', patients.length, 'Pacientes'],
      ['Ingresos Totales Facturados', `$${metrics.totalIngresos.toLocaleString('es-MX', { minimumFractionDigits: 2 })}`, 'MXN'],
      ['Egresos Operativos Estimados', `$${metrics.totalEgresos.toLocaleString('es-MX', { minimumFractionDigits: 2 })}`, 'MXN'],
      ['Margen Operativo Neto', `$${metrics.balanceNeto.toLocaleString('es-MX', { minimumFractionDigits: 2 })}`, 'MXN'],
      ['Rentabilidad Estimada', `${metrics.margenPorcentaje}%`, '% sobre ingreso'],
      ['Cumplimiento Clínico Promedio', `${metrics.nom004ScorePromedio}%`, '% completitud'],
      ['Expedientes Aptos para Firma Legal', metrics.pacientesAptosFirma, `${((metrics.pacientesAptosFirma / (patients.length || 1)) * 100).toFixed(1)}%`],
      ['Total de Insumos en Inventario', medStock.reduce((acc, m) => acc + (m.stock || 0), 0), 'Unidades'],
    ];
    const wsResumen = XLSX.utils.aoa_to_sheet(resumenData);
    XLSX.utils.book_append_sheet(wb, wsResumen, 'Resumen_Ejecutivo');

    // 2. Hoja: Pacientes y Triage
    const pacientesRows = patients.map((p) => ({
      Folio: p.id,
      Nombre: p.nombre,
      Edad: p.edad ?? 'N/E',
      Sexo: p.sexo || 'N/E',
      'Fecha Ingreso': p.fechaIngreso,
      'Hora Recepción': p.horaRecepcion || '',
      Prioridad: p.prioridad,
      Estado: p.estado,
      Aseguradora: p.aseguradora || 'Particular',
      Póliza: p.poliza || '',
      Siniestro: p.siniestro || '',
      'Diagnóstico / Motivo': typeof p.diagnostico === 'string' ? p.diagnostico : typeof p.notaMedica === 'string' ? p.notaMedica : '',
      'CIE-10': p.historiaClinicaNom004?.codigoCie10 || '',
      'PA (mmHg)': p.signosVitales?.ta || '',
      'FC (lpm)': p.signosVitales?.fc || '',
      'FR (rpm)': p.signosVitales?.fr || '',
      'Temp (°C)': p.signosVitales?.temp || '',
      'SpO2 (%)': p.signosVitales?.satO2 || '',
      'Glucosa (mg/dL)': p.signosVitales?.glucosa || '',
      'Total Cargos ($)': (p.finanzas?.cargos || []).reduce((acc, c) => acc + (Number(c.monto) || 0), 0),
      'Total Abonos ($)': (p.finanzas?.abonos || []).reduce((acc, a) => acc + (Number(a.monto) || 0), 0),
      'Estado Trámite Cobro': p.finanzas?.estadoTramite || 'N/A',
    }));
    const wsPacientes = XLSX.utils.json_to_sheet(pacientesRows);
    XLSX.utils.book_append_sheet(wb, wsPacientes, 'Censo_Pacientes');

    // 3. Hoja: Finanzas por Aseguradora
    const asegMap: Record<string, { count: number; totalCargos: number; totalAbonos: number; autorizados: number; revision: number }> = {};
    patients.forEach((p) => {
      const aseg = p.aseguradora || 'Particular';
      if (!asegMap[aseg]) {
        asegMap[aseg] = { count: 0, totalCargos: 0, totalAbonos: 0, autorizados: 0, revision: 0 };
      }
      asegMap[aseg].count += 1;
      const cargos = (p.finanzas?.cargos || []).reduce((acc, c) => acc + (Number(c.monto) || 0), 0);
      const abonos = (p.finanzas?.abonos || []).reduce((acc, a) => acc + (Number(a.monto) || 0), 0);
      asegMap[aseg].totalCargos += cargos;
      asegMap[aseg].totalAbonos += abonos;
      if (p.finanzas?.estadoTramite === 'Autorizado') asegMap[aseg].autorizados += 1;
      if (p.finanzas?.estadoTramite === 'En revisión') asegMap[aseg].revision += 1;
    });

    const asegRows = Object.entries(asegMap).map(([aseg, d]) => ({
      Aseguradora: aseg,
      'Pacientes Atendidos': d.count,
      'Participación (%)': `${((d.count / (patients.length || 1)) * 100).toFixed(1)}%`,
      'Total Facturado ($)': d.totalCargos,
      'Total Cobrado / Abonos ($)': d.totalAbonos,
      'Saldo Pendiente ($)': d.totalCargos - d.totalAbonos,
      'Ticket Promedio ($)': Math.round(d.totalCargos / (d.count || 1)),
      'Trámites Autorizados': d.autorizados,
      'Trámites En Revisión': d.revision,
    }));
    const wsAseg = XLSX.utils.json_to_sheet(asegRows);
    XLSX.utils.book_append_sheet(wb, wsAseg, 'Finanzas_Aseguradoras');

    // 4. Hoja: Farmacia e Insumos
    if (medStock.length > 0) {
      const farmaciaRows = medStock.map((m) => ({
        Código: m.codigo,
        'Código ATC': m.codigoAtc || '',
        Nombre: m.nombre,
        Presentación: m.presentacion,
        Categoría: m.categoria,
        'Stock Actual': m.stock,
        'Stock Mínimo': m.stockMinimo || 0,
        Unidad: m.unidad,
        Lote: m.lote || '',
        Caducidad: m.fechaCaducidad || '',
        'Días Restantes': m.diasRestantes ?? 'N/E',
        Estado: m.estadoSemaforo || (m.stock <= (m.stockMinimo || 5) ? 'Crítico' : 'Normal'),
        Controlado: m.esControlado ? 'SÍ' : 'NO',
        Ubicación: m.ubicacion || '',
      }));
      const wsFarmacia = XLSX.utils.json_to_sheet(farmaciaRows);
      XLSX.utils.book_append_sheet(wb, wsFarmacia, 'Farmacia_Stock');
    }

    // Generar archivo y descargar
    const wbout = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
    const blob = new Blob([wbout], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
    const safeSlug = (hospitalNameOverride || 'MediSwift').replace(/[^a-zA-Z0-9_-]+/g, '_').replace(/^_+|_+$/g, '') || 'MediSwift';
    const filename = `Reporte_Estadistico_${safeSlug}_${new Date().toISOString().slice(0, 10)}.xlsx`;
    saveAs(blob, filename);
  }

  /**
   * Exporta los datos de pacientes a CSV
   */
  static exportPatientsCsv(patients: Patient[]): void {
    const headers = [
      'Folio',
      'Nombre',
      'Edad',
      'Sexo',
      'Fecha Ingreso',
      'Prioridad',
      'Estado',
      'Aseguradora',
      'Poliza',
      'Diagnostico',
      'CIE10',
      'Total Cargos',
    ];

    const rows = patients.map((p) => {
      const dxStr = typeof p.diagnostico === 'string' ? p.diagnostico : typeof p.notaMedica === 'string' ? p.notaMedica : '';
      return [
        p.id,
        `"${p.nombre.replace(/"/g, '""')}"`,
        p.edad ?? '',
        p.sexo || '',
        p.fechaIngreso || '',
        p.prioridad || '',
        p.estado || '',
        `"${(p.aseguradora || 'Particular').replace(/"/g, '""')}"`,
        `"${(p.poliza || '').replace(/"/g, '""')}"`,
        `"${dxStr.replace(/"/g, '""')}"`,
        p.historiaClinicaNom004?.codigoCie10 || '',
        (p.finanzas?.cargos || []).reduce((acc, c) => acc + (Number(c.monto) || 0), 0),
      ];
    });

    const csvContent = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' });
    const filename = `Pacientes_MediSwift_${new Date().toISOString().slice(0, 10)}.csv`;
    saveAs(blob, filename);
  }

  /**
   * Exporta e imprime el reporte ejecutivo hospitalario en formato PDF oficial membretado
   */
  static exportReportPdf(
    patients: Patient[],
    metrics: {
      totalIngresos: number;
      totalAbonos?: number;
      totalCargosAseguradora?: number;
      totalEgresos: number;
      balanceNeto: number;
      margenPorcentaje: string;
      nom004ScorePromedio: number;
      pacientesAptosFirma: number;
    },
    periodLabel: string = 'Periodo Actual',
    hospitalInfo?: {
      name?: string;
      tagline?: string;
      address?: string;
      phone?: string;
      logoBase64?: string;
    },
  ): void {
    const printWindow = window.open('', '_blank', 'width=1024,height=800');
    if (!printWindow) {
      alert('Por favor permita ventanas emergentes para generar el reporte PDF.');
      return;
    }

    const hospitalName = hospitalInfo?.name || 'MediSwift Clinical Platform';
    const hospitalTagline = hospitalInfo?.tagline || 'Expediente Clínico y Operación Hospitalaria';
    const hospitalAddress = hospitalInfo?.address || '';
    const hospitalPhone = hospitalInfo?.phone || '';
    const logoSrc = hospitalInfo?.logoBase64 || '';

    const triageCounts = {
      rojo: patients.filter((p) => p.prioridad === 'Rojo').length,
      amarillo: patients.filter((p) => p.prioridad === 'Amarillo').length,
      verde: patients.filter((p) => p.prioridad === 'Verde').length,
    };

    const rowsHtml = patients.slice(0, 120).map((p) => {
      const dx = typeof p.diagnostico === 'string' ? p.diagnostico : typeof p.notaMedica === 'string' ? p.notaMedica : 'Sin diagnóstico';
      const cargos = (p.finanzas?.cargos || []).reduce((acc, c) => acc + (Number(c.monto) || 0), 0);
      const triageBg = p.prioridad === 'Rojo' ? '#fee2e2; color: #991b1b;' : p.prioridad === 'Amarillo' ? '#fef3c7; color: #92400e;' : '#d1fae5; color: #065f46;';
      return `
        <tr>
          <td style="padding: 6px 8px; border-bottom: 1px solid #e2e8f0; font-family: monospace; font-size: 11px;">${p.id}</td>
          <td style="padding: 6px 8px; border-bottom: 1px solid #e2e8f0; font-weight: 600;">${p.nombre}</td>
          <td style="padding: 6px 8px; border-bottom: 1px solid #e2e8f0;">${p.fechaIngreso || 'N/E'}</td>
          <td style="padding: 6px 8px; border-bottom: 1px solid #e2e8f0;">
            <span style="display: inline-block; padding: 2px 6px; border-radius: 4px; font-size: 10px; font-weight: 700; background: ${triageBg}">
              ${p.prioridad || 'Verde'}
            </span>
          </td>
          <td style="padding: 6px 8px; border-bottom: 1px solid #e2e8f0; font-size: 11px;">${p.estado || 'Ambulatorio'}</td>
          <td style="padding: 6px 8px; border-bottom: 1px solid #e2e8f0; font-size: 11px;">${p.aseguradora || 'Particular'}</td>
          <td style="padding: 6px 8px; border-bottom: 1px solid #e2e8f0; font-size: 11px; max-width: 220px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${dx}</td>
          <td style="padding: 6px 8px; border-bottom: 1px solid #e2e8f0; text-align: right; font-family: monospace; font-weight: 600;">$${cargos.toFixed(2)}</td>
        </tr>
      `;
    }).join('');

    const html = `
<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="utf-8">
  <title>Informe Ejecutivo Hospitalario - ${hospitalName}</title>
  <style>
    @page { size: letter portrait; margin: 12mm; }
    * { box-sizing: border-box; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif; color: #0f172a; margin: 0; padding: 18px; font-size: 12px; }
    .no-print { margin-bottom: 18px; padding: 10px 16px; background: #f1f5f9; border: 1px solid #cbd5e1; border-radius: 8px; display: flex; justify-content: space-between; align-items: center; }
    .btn { padding: 8px 16px; font-weight: 700; font-size: 12px; border-radius: 6px; cursor: pointer; border: none; }
    .btn-primary { background: #0284c7; color: white; }
    .btn-secondary { background: #64748b; color: white; }
    @media print { .no-print { display: none !important; } body { padding: 0 !important; } }
    .header { display: flex; justify-content: space-between; align-items: center; padding-bottom: 12px; border-bottom: 2px solid #0369a1; margin-bottom: 14px; }
    .header-logo { height: 44px; max-width: 140px; object-fit: contain; margin-right: 12px; }
    .header-info h1 { margin: 0; font-size: 17px; font-weight: 900; color: #0369a1; text-transform: uppercase; }
    .header-info p { margin: 2px 0 0 0; font-size: 10px; color: #475569; }
    .badge { display: inline-block; padding: 3px 8px; background: #0369a1; color: white; border-radius: 4px; font-size: 10px; font-weight: 800; text-transform: uppercase; }
    .kpi-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; margin-bottom: 16px; }
    .kpi-card { padding: 10px; border: 1px solid #e2e8f0; border-radius: 8px; background: #f8fafc; }
    .kpi-title { font-size: 9px; font-weight: 700; text-transform: uppercase; color: #64748b; margin-bottom: 3px; }
    .kpi-value { font-size: 17px; font-weight: 900; color: #0f172a; }
    .kpi-sub { font-size: 10px; color: #059669; font-weight: 600; margin-top: 2px; }
    .section-title { font-size: 11px; font-weight: 800; text-transform: uppercase; color: #0369a1; border-bottom: 1px solid #cbd5e1; padding-bottom: 3px; margin: 14px 0 6px 0; }
    table { width: 100%; border-collapse: collapse; font-size: 10px; }
    th { background: #f1f5f9; text-align: left; padding: 5px 8px; font-weight: 700; color: #334155; border-bottom: 2px solid #cbd5e1; text-transform: uppercase; }
    .signatures { display: grid; grid-template-columns: 1fr 1fr; gap: 40px; margin-top: 36px; padding-top: 16px; }
    .sig-line { border-top: 1px solid #0f172a; text-align: center; padding-top: 5px; font-size: 10px; font-weight: 600; }
  </style>
</head>
<body>
  <div class="no-print">
    <div><strong>Informe Ejecutivo y Operativo Hospitalario</strong> · Listo para guardar como PDF o imprimir</div>
    <div style="display: flex; gap: 8px;">
      <button class="btn btn-secondary" onclick="window.close()">Cerrar</button>
      <button class="btn btn-primary" onclick="window.print()">Imprimir / Guardar PDF</button>
    </div>
  </div>

  <div class="header">
    <div style="display: flex; align-items: center;">
      ${logoSrc ? `<img src="${logoSrc}" class="header-logo" alt="Logo">` : ''}
      <div class="header-info">
        <h1>${hospitalName}</h1>
        <p>${hospitalTagline}</p>
        ${[hospitalAddress, hospitalPhone].filter(Boolean).length ? `<p>${[hospitalAddress, hospitalPhone].filter(Boolean).join(' · ')}</p>` : ''}
      </div>
    </div>
    <div style="text-align: right;">
      <span class="badge">Informe Ejecutivo</span>
      <p style="margin: 4px 0 0 0; font-size: 10px; color: #475569;">${new Date().toLocaleDateString('es-MX')} ${new Date().toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' })}</p>
      <p style="margin: 2px 0 0 0; font-size: 10px; font-weight: 600; color: #0369a1;">Filtro: ${periodLabel}</p>
    </div>
  </div>

  <div class="kpi-grid">
    <div class="kpi-card" style="border-left: 4px solid #0284c7;">
      <div class="kpi-title">Pacientes Analizados</div>
      <div class="kpi-value">${patients.length}</div>
      <div class="kpi-sub" style="color: #64748b;">Censo consolidado</div>
    </div>
    <div class="kpi-card" style="border-left: 4px solid #059669;">
      <div class="kpi-title">Ingresos Totales</div>
      <div class="kpi-value">$${metrics.totalIngresos.toLocaleString('es-MX', { minimumFractionDigits: 2 })}</div>
      <div class="kpi-sub">Abonos: $${(metrics.totalAbonos || 0).toLocaleString('es-MX', { minimumFractionDigits: 2 })}</div>
    </div>
    <div class="kpi-card" style="border-left: 4px solid #d97706;">
      <div class="kpi-title">Margen Neto Operativo</div>
      <div class="kpi-value">$${metrics.balanceNeto.toLocaleString('es-MX', { minimumFractionDigits: 2 })}</div>
      <div class="kpi-sub">Margen: ${metrics.margenPorcentaje}%</div>
    </div>
    <div class="kpi-card" style="border-left: 4px solid #7c3aed;">
      <div class="kpi-title">Calidad Clínica</div>
      <div class="kpi-value">${metrics.nom004ScorePromedio}%</div>
      <div class="kpi-sub">${metrics.pacientesAptosFirma} expedientes aptos</div>
    </div>
  </div>

  <div class="section-title">Distribución Operativa y Triage</div>
  <table style="margin-bottom: 14px;">
    <thead>
      <tr>
        <th>Triage Rojo (Reanimación)</th>
        <th>Triage Amarillo (Urgente)</th>
        <th>Triage Verde (No Urgente)</th>
        <th>Cargos Aseguradoras</th>
        <th>Egresos Operativos Estimados</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td style="padding: 6px; font-weight: 700; color: #dc2626;">${triageCounts.rojo} pacientes</td>
        <td style="padding: 6px; font-weight: 700; color: #d97706;">${triageCounts.amarillo} pacientes</td>
        <td style="padding: 6px; font-weight: 700; color: #059669;">${triageCounts.verde} pacientes</td>
        <td style="padding: 6px; font-weight: 700;">$${(metrics.totalCargosAseguradora || 0).toLocaleString('es-MX', { minimumFractionDigits: 2 })}</td>
        <td style="padding: 6px; font-weight: 700; color: #dc2626;">$${metrics.totalEgresos.toLocaleString('es-MX', { minimumFractionDigits: 2 })}</td>
      </tr>
    </tbody>
  </table>

  <div class="section-title">Censo y Detalle de Pacientes (${patients.length} registros)</div>
  <table>
    <thead>
      <tr>
        <th>Folio</th>
        <th>Paciente</th>
        <th>Ingreso</th>
        <th>Triage</th>
        <th>Estado</th>
        <th>Aseguradora</th>
        <th>Diagnóstico Principal</th>
        <th style="text-align: right;">Total Cargos</th>
      </tr>
    </thead>
    <tbody>
      ${rowsHtml || '<tr><td colspan="8" style="text-align:center; padding: 10px; color: #64748b;">No hay pacientes para este filtro</td></tr>'}
    </tbody>
  </table>

  <div class="signatures">
    <div>
      <div class="sig-line">
        Dirección Médica / Responsable Sanitario<br>
        <span style="font-size: 8px; color: #64748b;">${hospitalName}</span>
      </div>
    </div>
    <div>
      <div class="sig-line">
        Auditoría y Gestión Financiera<br>
        <span style="font-size: 8px; color: #64748b;">Control de Ingresos y Egresos</span>
      </div>
    </div>
  </div>

  <script>
    window.onload = function() {
      setTimeout(function() { window.print(); }, 350);
    };
  </script>
</body>
</html>
    `;

    printWindow.document.open();
    printWindow.document.write(html);
    printWindow.document.close();
  }
}
