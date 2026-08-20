import { useMemo } from 'react';
import type { Patient, Theme } from '../../types';
import { Shield } from '../../constants/icons';

interface Props {
  patients: Patient[];
  theme: Theme;
  onQuickFilter: (key: string, value: string) => void;
}

export function AnalyticsRevenueCycle({
  patients,
  theme,
  onQuickFilter,
}: Props) {
  // Matriz de cobranza y estado de aseguradoras
  const revenueData = useMemo(() => {
    const asegMap: Record<
      string,
      {
        count: number;
        totalCargos: number;
        totalAbonos: number;
        autorizados: number;
        enRevision: number;
        rechazados: number;
        finiquitados: number;
      }
    > = {};

    let grandTotalCargos = 0;
    let grandTotalAbonos = 0;
    let totalAutorizado = 0;
    let totalEnRevision = 0;

    patients.forEach((p) => {
      const aseg = p.aseguradora || 'Particular';
      if (!asegMap[aseg]) {
        asegMap[aseg] = {
          count: 0,
          totalCargos: 0,
          totalAbonos: 0,
          autorizados: 0,
          enRevision: 0,
          rechazados: 0,
          finiquitados: 0,
        };
      }

      asegMap[aseg].count++;

      const cargos = (p.finanzas?.cargos || []).reduce((acc, c) => acc + (Number(c.monto) || 0), 0);
      const abonos = (p.finanzas?.abonos || []).reduce((acc, a) => acc + (Number(a.monto) || 0), 0);

      asegMap[aseg].totalCargos += cargos;
      asegMap[aseg].totalAbonos += abonos;

      grandTotalCargos += cargos;
      grandTotalAbonos += abonos;

      const estado = p.finanzas?.estadoTramite || 'En revisión';
      if (estado === 'Autorizado') {
        asegMap[aseg].autorizados++;
        totalAutorizado += cargos;
      } else if (estado === 'En revisión') {
        asegMap[aseg].enRevision++;
        totalEnRevision += cargos;
      } else if (estado === 'Rechazado') {
        asegMap[aseg].rechazados++;
      } else if (estado === 'Finiquitado') {
        asegMap[aseg].finiquitados++;
      }
    });

    const saldoPendiente = grandTotalCargos - grandTotalAbonos;
    const tasaRecuperacion = grandTotalCargos > 0 ? ((grandTotalAbonos / grandTotalCargos) * 100).toFixed(1) : '0';

    const list = Object.entries(asegMap)
      .map(([name, d]) => ({
        name,
        ...d,
        saldo: d.totalCargos - d.totalAbonos,
        ticketPromedio: Math.round(d.totalCargos / (d.count || 1)),
        participacion: ((d.count / (patients.length || 1)) * 100).toFixed(1),
      }))
      .sort((a, b) => b.totalCargos - a.totalCargos);

    return {
      list,
      grandTotalCargos,
      grandTotalAbonos,
      saldoPendiente,
      tasaRecuperacion,
      totalAutorizado,
      totalEnRevision,
    };
  }, [patients]);

  return (
    <div className="space-y-6">
      {/* 1. Tarjetas de Resumen Financiero */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className={`p-4 rounded-2xl border ${theme.panel} ${theme.border} border-l-4 border-l-emerald-500`}>
          <span className={`text-[10px] uppercase tracking-wider font-extrabold ${theme.muted} block`}>
            Total Facturado Hospital
          </span>
          <div className="text-2xl font-black mt-1 text-emerald-600 dark:text-emerald-400">
            ${revenueData.grandTotalCargos.toLocaleString('es-MX', { minimumFractionDigits: 2 })}
          </div>
          <span className={`text-[11px] font-semibold ${theme.muted} mt-1 block`}>
            {patients.length} cuentas hospitalarias
          </span>
        </div>

        <div className={`p-4 rounded-2xl border ${theme.panel} ${theme.border} border-l-4 border-l-blue-500`}>
          <span className={`text-[10px] uppercase tracking-wider font-extrabold ${theme.muted} block`}>
            Cobranza / Abonos Efectivos
          </span>
          <div className="text-2xl font-black mt-1 text-blue-600 dark:text-blue-400">
            ${revenueData.grandTotalAbonos.toLocaleString('es-MX', { minimumFractionDigits: 2 })}
          </div>
          <span className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400 mt-1 block">
            {revenueData.tasaRecuperacion}% de recuperación
          </span>
        </div>

        <div className={`p-4 rounded-2xl border ${theme.panel} ${theme.border} border-l-4 border-l-amber-500`}>
          <span className={`text-[10px] uppercase tracking-wider font-extrabold ${theme.muted} block`}>
            Cuentas por Cobrar (Saldos)
          </span>
          <div className="text-2xl font-black mt-1 text-amber-500">
            ${revenueData.saldoPendiente.toLocaleString('es-MX', { minimumFractionDigits: 2 })}
          </div>
          <span className={`text-[11px] font-semibold ${theme.muted} mt-1 block`}>
            En proceso de liquidación
          </span>
        </div>

        <div className={`p-4 rounded-2xl border ${theme.panel} ${theme.border} border-l-4 border-l-purple-500`}>
          <span className={`text-[10px] uppercase tracking-wider font-extrabold ${theme.muted} block`}>
            Trámites en Aseguradora
          </span>
          <div className="text-2xl font-black mt-1 text-purple-600 dark:text-purple-400">
            ${revenueData.totalEnRevision.toLocaleString('es-MX', { minimumFractionDigits: 2 })}
          </div>
          <span className={`text-[11px] font-semibold ${theme.muted} mt-1 block`}>
            Pendientes de autorización
          </span>
        </div>
      </div>

      {/* 2. Tabla Comparativa de Aseguradoras & Cartera */}
      <div className={`p-6 rounded-2xl border ${theme.panel} ${theme.border} shadow-sm space-y-4`}>
        <div className="flex justify-between items-center">
          <div>
            <h3 className="text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
              <Shield className="w-4 h-4 text-purple-500" />
              Matriz Financiera por Compañía Aseguradora y Convenios
            </h3>
            <p className={`text-xs ${theme.muted}`}>
              Control de facturación, recaudación de abonos, saldos y estado de autorización
            </p>
          </div>
        </div>

        <div className="overflow-x-auto pt-2">
          <table className="w-full text-xs text-left">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-700 text-[10px] uppercase font-extrabold text-slate-500">
                <th className="pb-3 pr-4">Compañía / Aseguradora</th>
                <th className="pb-3 pr-4 text-center">Pacientes</th>
                <th className="pb-3 pr-4 text-right">Facturado ($)</th>
                <th className="pb-3 pr-4 text-right">Abonos / Cobrado ($)</th>
                <th className="pb-3 pr-4 text-right">Saldo Pendiente ($)</th>
                <th className="pb-3 pr-4 text-right">Ticket Promedio</th>
                <th className="pb-3 text-center">Estado Trámites</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {revenueData.list.map((aseg) => (
                <tr
                  key={aseg.name}
                  onClick={() => onQuickFilter('insurer', aseg.name)}
                  className="hover:bg-slate-50 dark:hover:bg-slate-800/60 cursor-pointer transition"
                >
                  <td className="py-3 pr-4 font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-purple-500" />
                    {aseg.name}
                    <span className="text-[10px] font-normal text-slate-400">({aseg.participacion}%)</span>
                  </td>
                  <td className="py-3 pr-4 text-center font-bold text-slate-700 dark:text-slate-300">
                    {aseg.count}
                  </td>
                  <td className="py-3 pr-4 text-right font-black text-emerald-600 dark:text-emerald-400">
                    ${aseg.totalCargos.toLocaleString('es-MX', { minimumFractionDigits: 2 })}
                  </td>
                  <td className="py-3 pr-4 text-right font-bold text-blue-600 dark:text-blue-400">
                    ${aseg.totalAbonos.toLocaleString('es-MX', { minimumFractionDigits: 2 })}
                  </td>
                  <td className="py-3 pr-4 text-right font-bold text-amber-500">
                    ${aseg.saldo.toLocaleString('es-MX', { minimumFractionDigits: 2 })}
                  </td>
                  <td className="py-3 pr-4 text-right font-semibold text-slate-600 dark:text-slate-400">
                    ${aseg.ticketPromedio.toLocaleString('es-MX')}
                  </td>
                  <td className="py-3 text-center">
                    <div className="flex items-center justify-center gap-1.5">
                      {aseg.autorizados > 0 && (
                        <span className="px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 text-[10px] font-bold">
                          {aseg.autorizados} aut.
                        </span>
                      )}
                      {aseg.enRevision > 0 && (
                        <span className="px-1.5 py-0.5 rounded bg-amber-500/10 text-amber-600 dark:text-amber-400 text-[10px] font-bold">
                          {aseg.enRevision} rev.
                        </span>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
