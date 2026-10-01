import { useMemo } from 'react';
import type { Patient, Theme, Finanzas } from '../../types';
import {
  HOSPITAL_NAME,
  HOSPITAL_TAGLINE,
  HOSPITAL_ADDRESS,
  HOSPITAL_PHONE,
  HOSPITAL_LOGO_BASE64,
  HOSPITAL_LEGAL_NOTE,
} from '../../constants/hospitalBranding';
import { printHospitalReceipt } from '../../utils/print';
import { Printer, RefreshCw, CheckCircle2, AlertTriangle } from '../../constants/icons';
import { calculateFinanzasTotals } from '../../services/billingEngine';
import { useAppConfig } from '../../hooks/useAppConfig';

export interface HospitalReceiptPanelProps {
  patient: Patient;
  theme: Theme;
  finanzas?: Finanzas;
  onSyncCharges?: () => void;
  readOnly?: boolean;
}

const CATEGORY_TAGS: Record<string, { label: string; bg: string; text: string }> = {
  consulta: { label: 'Consulta', bg: 'bg-blue-50 dark:bg-blue-950/50', text: 'text-blue-700 dark:text-blue-300' },
  interconsulta: { label: 'Interconsulta', bg: 'bg-teal-50 dark:bg-teal-950/50', text: 'text-teal-700 dark:text-teal-300' },
  laboratorio: { label: 'Laboratorio', bg: 'bg-purple-50 dark:bg-purple-950/50', text: 'text-purple-700 dark:text-purple-300' },
  imagen: { label: 'Rayos X / Imagen', bg: 'bg-sky-50 dark:bg-sky-950/50', text: 'text-sky-700 dark:text-sky-300' },
  procedimiento: { label: 'Procedimiento', bg: 'bg-amber-50 dark:bg-amber-950/50', text: 'text-amber-700 dark:text-amber-300' },
  quirofano: { label: 'Quirófano', bg: 'bg-rose-50 dark:bg-rose-950/50', text: 'text-rose-700 dark:text-rose-300' },
  insumo: { label: 'Insumos/RPBI', bg: 'bg-indigo-50 dark:bg-indigo-950/50', text: 'text-indigo-700 dark:text-indigo-300' },
  hospitalizacion: { label: 'Habitación', bg: 'bg-emerald-50 dark:bg-emerald-950/50', text: 'text-emerald-700 dark:text-emerald-300' },
  farmacia: { label: 'Farmacia', bg: 'bg-teal-50 dark:bg-teal-950/50', text: 'text-teal-700 dark:text-teal-300' },
  otro: { label: 'General', bg: 'bg-slate-100 dark:bg-slate-800', text: 'text-slate-700 dark:text-slate-300' },
};

export function HospitalReceiptPanel({
  patient,
  theme,
  finanzas: finanzasProp,
  onSyncCharges,
  readOnly,
}: HospitalReceiptPanelProps) {
  const { config } = useAppConfig();
  const hospitalName = config.hospitalDisplayName || HOSPITAL_NAME;
  const hospitalTagline = config.hospitalTagline || HOSPITAL_TAGLINE;
  const hospitalAddress = config.hospitalAddress || HOSPITAL_ADDRESS;
  const hospitalPhone = config.hospitalPhone || HOSPITAL_PHONE;
  const finanzas = finanzasProp || patient.finanzas || {
    montoInicial: 0,
    numeroAutorizacion: '',
    estadoTramite: 'En revisión',
    cargos: [],
    abonos: [],
  };

  const totals = useMemo(() => {
    return calculateFinanzasTotals(finanzas);
  }, [finanzas]);

  const handlePrint = () => {
    printHospitalReceipt(patient, finanzas);
  };

  const isLiquidated = totals.saldoRestante === 0;
  const isCovered = totals.montoAutorizado >= totals.totalCargos;

  return (
    <div className={`rounded-2xl border shadow-md flex flex-col overflow-hidden bg-white dark:bg-slate-900 ${theme.border}`}>
      {/* Barra de Acciones Superior */}
      <div className="p-3 bg-slate-100 dark:bg-slate-800/90 border-b border-slate-200 dark:border-slate-700 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <span className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-200">
            Vista Previa de Recibo Membretado
          </span>
          <span className="text-[10px] px-2 py-0.5 rounded-full font-bold bg-blue-500/15 text-blue-700 dark:text-blue-300 border border-blue-500/30">
            En Vivo
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          {onSyncCharges && !readOnly && (
            <button
              type="button"
              onClick={onSyncCharges}
              className="px-2.5 py-1 text-xs font-bold rounded-lg bg-white dark:bg-slate-700 border border-slate-300 dark:border-slate-600 hover:bg-slate-50 dark:hover:bg-slate-600 text-slate-700 dark:text-slate-200 flex items-center gap-1 transition"
              title="Sincronizar cargos con órdenes clínicas"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Sincronizar</span>
            </button>
          )}
          <button
            type="button"
            onClick={handlePrint}
            className="px-3 py-1 text-xs font-bold rounded-lg bg-mdc-blue hover:bg-blue-700 text-white flex items-center gap-1.5 shadow-sm transition"
            title="Imprimir formato oficial en nueva ventana"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Imprimir Recibo</span>
          </button>
        </div>
      </div>

      {/* Contenedor del Documento Membretado */}
      <div className="p-4 sm:p-5 space-y-4 text-xs font-sans select-text">
        {/* Encabezado Institucional con Logotipo */}
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b-2 border-mdc-blue">
          <div className="flex items-center gap-3">
            <img
              src={(config as any)?.logoBase64 || config?.hospitalLogoUrl || HOSPITAL_LOGO_BASE64}
              alt={hospitalName}
              className="h-10 w-auto object-contain shrink-0"
            />
            <div>
              <h3 className="text-xs font-black uppercase text-mdc-blue dark:text-blue-400 leading-tight">
                {hospitalName}
              </h3>
              <p className="text-[10px] text-slate-500 dark:text-slate-400 font-medium">
                {hospitalTagline} · {hospitalAddress} · {hospitalPhone}
              </p>
            </div>
          </div>
          <div className="text-right">
            <span className="text-[10px] font-black uppercase tracking-wider text-slate-900 dark:text-white block">
              Recibo Oficial de Cobro
            </span>
            <span className="text-[10px] font-mono text-slate-500">
              Folio: REC-{patient.id}
            </span>
          </div>
        </div>

        {/* Ficha de Identificación del Paciente */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-[11px]">
          <div>
            <div className="text-slate-500 dark:text-slate-400 font-semibold">Paciente:</div>
            <div className="font-bold text-slate-900 dark:text-slate-100 text-xs">
              {patient.nombre}
            </div>
            <div className="text-slate-500 text-[10px] mt-0.5">
              {patient.edad || '—'} años · Sexo: {patient.sexo || '—'} · Folio: {patient.id}
            </div>
          </div>
          <div>
            <div className="text-slate-500 dark:text-slate-400 font-semibold">Convenio / Aseguradora:</div>
            <div className="font-bold text-mdc-teal dark:text-teal-300">
              {patient.aseguradora || 'Particular'}
            </div>
            <div className="text-slate-500 text-[10px] mt-0.5 truncate">
              Póliza: {patient.poliza || '—'} · Siniestro: {patient.siniestro || '—'} · Aut: {finanzas.numeroAutorizacion || '—'}
            </div>
          </div>
        </div>

        {/* Tabla de Cargos y Servicios */}
        <div className="space-y-1">
          <div className="flex items-center justify-between text-[10px] font-black uppercase tracking-wider text-slate-500 dark:text-slate-400 px-1">
            <span>Conceptos y Servicios ({finanzas.cargos.length})</span>
            <span>Importe</span>
          </div>
          <div className="border border-slate-200 dark:border-slate-700 rounded-xl overflow-hidden divide-y divide-slate-100 dark:divide-slate-800 max-h-56 overflow-y-auto">
            {finanzas.cargos.length === 0 ? (
              <p className="p-4 text-center text-slate-400 text-xs italic">
                Sin cargos registrados para este paciente
              </p>
            ) : (
              finanzas.cargos.map((cargo, idx) => {
                const cat = cargo.categoria || cargo.sourceType || 'otro';
                const tag = CATEGORY_TAGS[cat] || CATEGORY_TAGS.otro;

                return (
                  <div
                    key={cargo.id || idx}
                    className="p-2 flex items-center justify-between gap-2 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded shrink-0 ${tag.bg} ${tag.text}`}>
                        {tag.label}
                      </span>
                      <span className="font-medium text-slate-800 dark:text-slate-200 truncate">
                        {cargo.concepto}
                      </span>
                      {cargo.autoGenerated && (
                        <span className="text-[8px] font-bold px-1 rounded bg-blue-50 text-blue-600 dark:bg-blue-950 dark:text-blue-400 shrink-0">
                          Auto
                        </span>
                      )}
                    </div>
                    <span className="font-mono font-bold text-slate-900 dark:text-slate-100 shrink-0">
                      ${Number(cargo.monto || 0).toFixed(2)}
                    </span>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Abonos y Pagos */}
        {finanzas.abonos && finanzas.abonos.length > 0 && (
          <div className="space-y-1">
            <div className="text-[10px] font-black uppercase tracking-wider text-emerald-600 px-1">
              Abonos / Pagos Recibidos ({finanzas.abonos.length})
            </div>
            <div className="border border-emerald-200 dark:border-emerald-900/50 rounded-xl overflow-hidden divide-y divide-emerald-100 dark:divide-emerald-950/50 bg-emerald-50/30 dark:bg-emerald-950/20 max-h-32 overflow-y-auto">
              {finanzas.abonos.map((abono, idx) => (
                <div key={idx} className="p-2 flex items-center justify-between text-xs">
                  <span className="text-slate-600 dark:text-slate-400 text-[11px] truncate">
                    {abono.fecha || 'Pago en caja'}
                  </span>
                  <span className="font-mono font-bold text-emerald-700 dark:text-emerald-400">
                    -${Number(abono.monto || 0).toFixed(2)} MXN
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Cuadro de Liquidación y Totales */}
        <div className="p-3.5 rounded-xl border-2 border-mdc-blue bg-slate-50 dark:bg-slate-800/80 space-y-1.5">
          {totals.montoAutorizado > 0 && (
            <div className="flex justify-between text-[11px] text-slate-600 dark:text-slate-400">
              <span>Monto Autorizado (Aseguradora):</span>
              <span className="font-mono font-semibold">${totals.montoAutorizado.toFixed(2)} MXN</span>
            </div>
          )}
          <div className="flex justify-between text-[11px] text-slate-600 dark:text-slate-400">
            <span>Total Cargos Hospitalarios:</span>
            <span className="font-mono font-semibold">${totals.totalCargos.toFixed(2)} MXN</span>
          </div>
          {totals.totalAbonos > 0 && (
            <div className="flex justify-between text-[11px] text-emerald-600 dark:text-emerald-400 font-semibold">
              <span>Total Abonos Recibidos:</span>
              <span className="font-mono">-${totals.totalAbonos.toFixed(2)} MXN</span>
            </div>
          )}
          <div className="pt-2 border-t border-slate-300 dark:border-slate-700 flex items-center justify-between">
            <div>
              <span className="text-xs font-extrabold text-mdc-blue dark:text-teal-400 block">
                Saldo Restante / Por Liquidar:
              </span>
              <span className="text-[10px] text-slate-500">
                {isLiquidated ? 'Cuenta liquidada' : isCovered ? 'Cubierto por carta' : 'Saldo pendiente de pago'}
              </span>
            </div>
            <div className="text-right">
              <span className={`text-base font-black font-mono ${totals.saldoRestante === 0 ? 'text-emerald-600' : 'text-mdc-blue dark:text-teal-300'}`}>
                ${totals.saldoRestante.toFixed(2)} MXN
              </span>
              <div className="flex items-center gap-1 justify-end mt-0.5">
                {isLiquidated ? (
                  <span className="text-[9px] font-bold text-emerald-600 flex items-center gap-0.5">
                    <CheckCircle2 className="w-3 h-3" /> Liquidado
                  </span>
                ) : (
                  <span className="text-[9px] font-bold text-amber-600 flex items-center gap-0.5">
                    <AlertTriangle className="w-3 h-3" /> Pendiente
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Líneas de Firma Institucional */}
        <div className="pt-2 grid grid-cols-2 gap-4 text-center text-[10px] text-slate-500 border-t border-slate-200 dark:border-slate-800">
          <div>
            <div className="border-t border-slate-400 dark:border-slate-600 w-32 mx-auto mb-1"></div>
            <span className="font-bold block text-slate-800 dark:text-slate-200">Caja / Cobranza</span>
            <span className="text-[9px]">Hospital Médica de la Ciudad</span>
          </div>
          <div>
            <div className="border-t border-slate-400 dark:border-slate-600 w-32 mx-auto mb-1"></div>
            <span className="font-bold block text-slate-800 dark:text-slate-200">Conformidad Paciente</span>
            <span className="text-[9px] truncate block max-w-[130px] mx-auto">{patient.nombre}</span>
          </div>
        </div>

        {/* Pie Legal */}
        <div className="text-[9px] text-center text-slate-400 pt-1 border-t border-slate-100 dark:border-slate-800">
          {HOSPITAL_LEGAL_NOTE}
        </div>
      </div>
    </div>
  );
}
