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
  consulta: { label: 'Consulta', bg: 'bg-blue-50', text: 'text-blue-700' },
  interconsulta: { label: 'Interconsulta', bg: 'bg-teal-50', text: 'text-teal-700' },
  laboratorio: { label: 'Laboratorio', bg: 'bg-purple-50', text: 'text-purple-700' },
  imagen: { label: 'Rayos X / Imagen', bg: 'bg-sky-50', text: 'text-sky-700' },
  procedimiento: { label: 'Procedimiento', bg: 'bg-amber-50', text: 'text-amber-700' },
  quirofano: { label: 'Quirófano', bg: 'bg-rose-50', text: 'text-rose-700' },
  insumo: { label: 'Insumos/RPBI', bg: 'bg-indigo-50', text: 'text-indigo-700' },
  hospitalizacion: { label: 'Habitación', bg: 'bg-emerald-50', text: 'text-emerald-700' },
  farmacia: { label: 'Farmacia', bg: 'bg-teal-50', text: 'text-teal-700' },
  otro: { label: 'General', bg: 'bg-slate-100', text: 'text-slate-700' },
};

export function HospitalReceiptPanel({
  patient,
  finanzas: finanzasProp,
  onSyncCharges,
  readOnly,
}: HospitalReceiptPanelProps) {
  const { config } = useAppConfig();
  const hospitalName = config.hospitalDisplayName || HOSPITAL_NAME;
  const hospitalTagline = config.hospitalTagline || HOSPITAL_TAGLINE;
  const hospitalAddress = config.hospitalAddress || HOSPITAL_ADDRESS;
  const hospitalPhone = config.hospitalPhone || HOSPITAL_PHONE;
  const finanzas = useMemo<Finanzas>(
    () =>
      finanzasProp ||
      patient.finanzas || {
        montoInicial: 0,
        numeroAutorizacion: '',
        estadoTramite: 'En revisión',
        cargos: [],
        abonos: [],
      },
    [finanzasProp, patient.finanzas],
  );

  const totals = useMemo(() => {
    return calculateFinanzasTotals(finanzas);
  }, [finanzas]);

  const handlePrint = () => {
    printHospitalReceipt(patient, finanzas);
  };

  const isLiquidated = totals.saldoRestante === 0;
  const isCovered = totals.montoAutorizado >= totals.totalCargos;

  return (
    <div
      style={{
        borderColor: 'var(--ms-border)',
        backgroundColor: 'var(--ms-surface)',
      }}
      className="rounded-2xl border shadow-sm flex flex-col overflow-hidden"
    >
      {/* Barra de Acciones Superior */}
      <div
        style={{
          backgroundColor: 'var(--ms-surface-alt)',
          borderColor: 'var(--ms-border)',
        }}
        className="p-3 border-b flex flex-wrap items-center justify-between gap-2"
      >
        <div className="flex items-center gap-2">
          <span
            className="text-xs font-semibold uppercase tracking-wider"
            style={{ color: 'var(--ms-text)' }}
          >
            Vista Previa de Recibo
          </span>
          <span className="text-[11px] px-2 py-0.5 rounded-full font-medium bg-sky-500/15 text-sky-700 dark:text-sky-300 border border-sky-500/30">
            En vivo
          </span>
        </div>
        <div className="flex items-center gap-2">
          {onSyncCharges && !readOnly && (
            <button
              type="button"
              onClick={onSyncCharges}
              className="his-btn-secondary px-3 py-1.5 min-h-[40px] text-xs font-medium flex items-center gap-1.5 cursor-pointer"
              title="Sincronizar cargos con órdenes clínicas"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Sincronizar</span>
            </button>
          )}
          <button
            type="button"
            onClick={handlePrint}
            className="his-btn-primary px-3 py-1.5 min-h-[40px] text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            title="Imprimir formato oficial en nueva ventana"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Imprimir Recibo</span>
          </button>
        </div>
      </div>

      {/* Santuario de Hoja Blanca: Papel #FFFFFF fijo incluso en Modo Oscuro Obsidian */}
      <div className="p-4 sm:p-5 space-y-4 text-xs font-sans select-text bg-white text-[#0F172A]">
        {/* Encabezado Institucional con Logotipo Transparente */}
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b-2 border-[#0B1F3A]">
          <div className="flex items-center gap-3">
            <img
              src={(config as unknown as { logoBase64?: string })?.logoBase64 || config?.hospitalLogoUrl || HOSPITAL_LOGO_BASE64}
              alt={hospitalName}
              className="h-10 w-auto object-contain shrink-0"
            />
            <div>
              <h3 className="text-xs font-semibold uppercase text-[#0B1F3A] leading-tight">
                {hospitalName}
              </h3>
              <p className="text-[11px] text-slate-600 font-normal">
                {hospitalTagline} · {hospitalAddress} · {hospitalPhone}
              </p>
            </div>
          </div>
          <div className="text-right">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-900 block">
              Recibo Oficial de Cobro
            </span>
            <span className="text-[11px] font-mono tabular-nums text-slate-600">
              Folio: REC-{patient.id}
            </span>
          </div>
        </div>

        {/* Ficha de Identificación del Paciente */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs">
          <div>
            <div className="text-slate-600 font-medium">Paciente:</div>
            <div className="font-semibold text-slate-900 text-sm">
              {patient.nombre}
            </div>
            <div className="text-slate-600 text-[11px] mt-0.5 tabular-nums">
              {patient.edad || '—'} años · Sexo: {patient.sexo || '—'} · Folio: {patient.id}
            </div>
          </div>
          <div>
            <div className="text-slate-600 font-medium">Convenio / Aseguradora:</div>
            <div className="font-semibold text-teal-800">
              {patient.aseguradora || 'Particular'}
            </div>
            <div className="text-slate-600 text-[11px] mt-0.5 break-words tabular-nums">
              Póliza: {patient.poliza || '—'} · Siniestro: {patient.siniestro || '—'} · Aut: {finanzas.numeroAutorizacion || '—'}
            </div>
          </div>
        </div>

        {/* Tabla de Cargos y Servicios */}
        <div className="space-y-1">
          <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-slate-600 px-1">
            <span>Conceptos y Servicios ({finanzas.cargos.length})</span>
            <span>Importe</span>
          </div>
          <div className="border border-slate-200 rounded-xl overflow-hidden divide-y divide-slate-100 max-h-56 overflow-y-auto bg-white">
            {finanzas.cargos.length === 0 ? (
              <p className="p-4 text-center text-slate-500 text-xs">
                Sin cargos registrados para este paciente
              </p>
            ) : (
              finanzas.cargos.map((cargo, idx) => {
                const cat = cargo.categoria || cargo.sourceType || 'otro';
                const tag = CATEGORY_TAGS[cat] || CATEGORY_TAGS.otro;

                return (
                  <div
                    key={cargo.id || idx}
                    className="p-2.5 flex items-center justify-between gap-2 hover:bg-slate-50 transition-colors"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className={`text-[10px] font-medium px-1.5 py-0.5 rounded shrink-0 ${tag.bg} ${tag.text}`}>
                        {tag.label}
                      </span>
                      <span className="font-medium text-slate-900 truncate">
                        {cargo.concepto}
                      </span>
                      {cargo.autoGenerated && (
                        <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 shrink-0">
                          Auto
                        </span>
                      )}
                    </div>
                    <span className="font-mono font-semibold tabular-nums text-slate-900 shrink-0">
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
            <div className="text-[11px] font-semibold uppercase tracking-wider text-emerald-700 px-1">
              Abonos / Pagos Recibidos ({finanzas.abonos.length})
            </div>
            <div className="border border-emerald-200 rounded-xl overflow-hidden divide-y divide-emerald-100 bg-emerald-50/40 max-h-32 overflow-y-auto">
              {finanzas.abonos.map((abono, idx) => (
                <div key={idx} className="p-2 flex items-center justify-between text-xs">
                  <span className="text-slate-700 truncate">
                    {abono.fecha || 'Pago en caja'}
                  </span>
                  <span className="font-mono font-semibold tabular-nums text-emerald-700">
                    -${Number(abono.monto || 0).toFixed(2)} MXN
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Cuadro de Liquidación y Totales */}
        <div className="p-3.5 rounded-xl border border-slate-300 bg-slate-50 space-y-1.5">
          {totals.montoAutorizado > 0 && (
            <div className="flex justify-between text-xs text-slate-700">
              <span>Monto Autorizado (Aseguradora):</span>
              <span className="font-mono font-medium tabular-nums">${totals.montoAutorizado.toFixed(2)} MXN</span>
            </div>
          )}
          <div className="flex justify-between text-xs text-slate-700">
            <span>Total Cargos Hospitalarios:</span>
            <span className="font-mono font-medium tabular-nums">${totals.totalCargos.toFixed(2)} MXN</span>
          </div>
          {totals.totalAbonos > 0 && (
            <div className="flex justify-between text-xs text-emerald-700 font-medium">
              <span>Total Abonos Recibidos:</span>
              <span className="font-mono tabular-nums">-${totals.totalAbonos.toFixed(2)} MXN</span>
            </div>
          )}
          <div className="pt-2 border-t border-slate-300 flex items-center justify-between">
            <div>
              <span className="text-xs font-semibold text-[#0B1F3A] block">
                Saldo Restante / Por Liquidar:
              </span>
              <span className="text-[11px] text-slate-600">
                {isLiquidated ? 'Cuenta liquidada' : isCovered ? 'Cubierto por carta' : 'Saldo pendiente de pago'}
              </span>
            </div>
            <div className="text-right">
              <span className={`text-base font-semibold font-mono tabular-nums ${totals.saldoRestante === 0 ? 'text-emerald-700' : 'text-[#0B1F3A]'}`}>
                ${totals.saldoRestante.toFixed(2)} MXN
              </span>
              <div className="flex items-center gap-1 justify-end mt-0.5">
                {isLiquidated ? (
                  <span className="text-[10px] font-medium text-emerald-700 flex items-center gap-0.5">
                    <CheckCircle2 className="w-3 h-3" /> Liquidado
                  </span>
                ) : (
                  <span className="text-[10px] font-medium text-amber-700 flex items-center gap-0.5">
                    <AlertTriangle className="w-3 h-3" /> Pendiente
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Líneas de Firma Institucional */}
        <div className="pt-2 grid grid-cols-2 gap-4 text-center text-[11px] text-slate-600 border-t border-slate-200">
          <div>
            <div className="border-t border-slate-400 w-32 mx-auto mb-1" />
            <span className="font-semibold block text-slate-900">Caja / Cobranza</span>
            <span className="text-[10px] text-slate-600">{hospitalName}</span>
          </div>
          <div>
            <div className="border-t border-slate-400 w-32 mx-auto mb-1" />
            <span className="font-semibold block text-slate-900">Conformidad Paciente</span>
            <span className="text-[10px] text-slate-600 truncate block max-w-[140px] mx-auto">{patient.nombre}</span>
          </div>
        </div>

        {/* Pie Legal */}
        <div className="text-[10px] text-center text-slate-500 pt-1 border-t border-slate-200">
          {HOSPITAL_LEGAL_NOTE}
        </div>
      </div>
    </div>
  );
}
