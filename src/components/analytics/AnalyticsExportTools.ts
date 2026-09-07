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
  ): Promise<void> {
    const XLSX = await import('xlsx');
    const wb = XLSX.utils.book_new();

    // 1. Hoja: Resumen Ejecutivo
    const resumenData = [
      ['HOSPITAL MÉDICA DE LA CIUDAD — INFORME EJECUTIVO Y OPERATIVO'],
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
    const filename = `Reporte_Estadistico_MedicaCiudad_${new Date().toISOString().slice(0, 10)}.xlsx`;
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
    const filename = `Pacientes_MedicaCiudad_${new Date().toISOString().slice(0, 10)}.csv`;
    saveAs(blob, filename);
  }
}
