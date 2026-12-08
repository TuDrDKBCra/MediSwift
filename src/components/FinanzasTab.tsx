import { useState, useEffect, useMemo, useRef } from 'react';
import type { Patient, Theme, Finanzas, CargoItem } from '../types';
import type { ServicePrice, ServiceCategory } from '../types/settings';
import { SERVICE_CATEGORY_LABELS } from '../types/settings';
import { SectionLockActions } from './SectionLockActions';
import { useSectionLock } from '../hooks/useSectionLock';
import { hasFinanzasData } from '../utils/sectionData';
import { HisPanel } from './ui/HisPanel';
import { printAccountStatement, printHospitalReceipt, escapeHtml } from '../utils/clinicalPrint';
import { asFooter, asHeader, asPatientId, openAsDocWin } from '../utils/printOfficialClinical';
import { resolvePatientInsurerForFileName } from '../utils/clinicalFileName';
import { resolveActivePrintBranding } from '../types/printConfig';
import { logoUrl } from '../assets/brand';
import { useAppConfig } from '../hooks/useAppConfig';
import { useAuth } from '../hooks/useAuth';
import {
  Printer,
  Trash2,
  DollarSign,
  Wallet,
  Shield,
  Plus,
  Search,
  Check,
  CheckCheck,
  Zap,
  Edit3,
  Percent,
  Receipt,
  Calculator,
  SlidersHorizontal,
  X,
} from '../constants/icons';
import { CreditCard, Landmark } from 'lucide-react';
import { InsuranceSiniestrosPanel } from './insurance/InsuranceSiniestrosPanel';
import { resolveServicePrice } from '../utils/insurerPriceResolver';
import { DEFAULT_SERVICE_PRICES } from '../constants/services';
import { formatDateOrDash } from '../utils/datetime';
import {
  generateAutoCharges,
  mergeFinanzasAutoCharges,
  calculateFinanzasTotals,
} from '../services/billingEngine';

interface Props {
  patient: Patient;
  onSave: (updatedPatient: Partial<Patient> & { id: string }) => void;
  theme: Theme;
  readOnly?: boolean;
  servicePrices?: ServicePrice[];
}

const BLANK_FINANZAS: Finanzas = {
  montoInicial: 0,
  numeroAutorizacion: '',
  estadoTramite: 'En revisión',
  cargos: [],
  abonos: [],
  descuentoPorcentaje: 0,
  descuentoMonto: 0,
  aplicaIva: false,
  ivaPorcentaje: 16,
  deducible: 0,
  coaseguroPorcentaje: 0,
  topeCoaseguro: 0,
  deletedAutoSourceKeys: [],
};

const CATEGORY_COLORS: Record<string, { bg: string; text: string; border: string }> = {
  consulta: { bg: 'bg-blue-500/10', text: 'text-blue-700 dark:text-blue-300', border: 'border-blue-500/30' },
  laboratorio: { bg: 'bg-purple-500/10', text: 'text-purple-700 dark:text-purple-300', border: 'border-purple-500/30' },
  imagen: { bg: 'bg-sky-500/10', text: 'text-sky-700 dark:text-sky-300', border: 'border-sky-500/30' },
  procedimiento: { bg: 'bg-amber-500/10', text: 'text-amber-700 dark:text-amber-300', border: 'border-amber-500/30' },
  quirofano: { bg: 'bg-rose-500/10', text: 'text-rose-700 dark:text-rose-300', border: 'border-rose-500/30' },
  hospitalizacion: { bg: 'bg-emerald-500/10', text: 'text-emerald-700 dark:text-emerald-300', border: 'border-emerald-500/30' },
  insumo: { bg: 'bg-indigo-500/10', text: 'text-indigo-700 dark:text-indigo-300', border: 'border-indigo-500/30' },
  farmacia: { bg: 'bg-teal-500/10', text: 'text-teal-700 dark:text-teal-300', border: 'border-teal-500/30' },
  honorarios: { bg: 'bg-violet-500/10', text: 'text-violet-700 dark:text-violet-300', border: 'border-violet-500/30' },
  otro: { bg: 'bg-slate-500/10', text: 'text-slate-700 dark:text-slate-300', border: 'border-slate-500/30' },
};

export const FinanzasTab = ({
  patient,
  onSave,
  theme,
  readOnly,
  servicePrices = [],
}: Props) => {
  const [finanzas, setFinanzas] = useState<Finanzas>(() => patient.finanzas || BLANK_FINANZAS);
  const [activeSubTab, setActiveSubTab] = useState<'cuentas' | 'seguros' | 'recibo'>('cuentas');

  // Selección múltiple para eliminación con palomitas
  const [selectedChargeIndices, setSelectedChargeIndices] = useState<Set<number>>(new Set());

  // Formulario de inserción rápida
  const [newCharge, setNewCharge] = useState({
    concepto: '',
    monto: '',
    cantidad: '1',
    precioUnitario: '',
    categoria: 'otro' as ServiceCategory,
  });

  // Modal de edición rápida de cargo
  const [editingChargeIndex, setEditingChargeIndex] = useState<number | null>(null);
  const [editChargeForm, setEditChargeForm] = useState<CargoItem | null>(null);

  // Tabulador de servicios
  const [selectedServiceId, setSelectedServiceId] = useState('');
  const [tabuladorSearch, setTabuladorSearch] = useState('');
  const [selectedCategoryFilter, setSelectedCategoryFilter] = useState<string>('todos');

  const [appliedTariffInfo, setAppliedTariffInfo] = useState<{
    precio: number;
    isCustom: boolean;
    insurerLabel: string;
    basePrice: number;
  } | null>(null);

  const { config } = useAppConfig();
  const { profile } = useAuth();
  const currentCashier = profile?.nombre || profile?.email || 'Cajero en Turno';

  // Modal de Corte de Caja (arqueo y balance de turno)
  const [showCorteModal, setShowCorteModal] = useState(false);
  const [corteTurno, setCorteTurno] = useState<'Matutino' | 'Vespertino' | 'Nocturno' | 'Acumulado'>('Matutino');
  const [fondoFijo, setFondoFijo] = useState('1000');
  const [efectivoContado, setEfectivoContado] = useState('');

  // Abonos estructurados
  type PaymentMethod = 'efectivo' | 'tarjeta' | 'transferencia' | 'aseguradora';
  const [newPayment, setNewPayment] = useState<{
    monto: string;
    concepto: string;
    metodo: PaymentMethod;
    cajero: string;
  }>({
    monto: '',
    concepto: '',
    metodo: 'efectivo',
    cajero: '',
  });

  // Controles de personalización financiera
  const [showDiscountControls, setShowDiscountControls] = useState(
    Boolean(finanzas.descuentoPorcentaje || finanzas.descuentoMonto),
  );

  const hasData = useMemo(() => hasFinanzasData(patient.finanzas), [patient.finanzas]);
  const lock = useSectionLock(hasData, readOnly, patient.id, { preferUnlocked: true });
  const fieldsLocked = lock.isLocked;

  // Pool de servicios consolidado
  const availableServices = useMemo(() => {
    return servicePrices.length > 0 ? servicePrices : DEFAULT_SERVICE_PRICES;
  }, [servicePrices]);

  // Sincronización automática en segundo plano (Auto-sync silencioso y persistente)
  const isInitialMount = useRef(true);
  const latestPatientRef = useRef(patient);
  const latestOnSaveRef = useRef(onSave);
  useEffect(() => {
    latestPatientRef.current = patient;
    latestOnSaveRef.current = onSave;
  });

  const [prevPatientSyncKey, setPrevPatientSyncKey] = useState(`${patient.id}|${Boolean(patient.finanzas)}`);
  const [prevPropFinanzas, setPrevPropFinanzas] = useState(patient.finanzas);
  if (prevPropFinanzas !== patient.finanzas || prevPatientSyncKey !== `${patient.id}|${Boolean(patient.finanzas)}`) {
    setPrevPropFinanzas(patient.finanzas);
    setPrevPatientSyncKey(`${patient.id}|${Boolean(patient.finanzas)}`);
    if (patient.finanzas) {
      setFinanzas(patient.finanzas);
    }
  }

  useEffect(() => {
    let active = true;
    const p = latestPatientRef.current;
    const autoCharges = generateAutoCharges(p, availableServices);
    const currentFin = p.finanzas || BLANK_FINANZAS;
    const merged = mergeFinanzasAutoCharges(currentFin, autoCharges);

    const currentChargesCount = (currentFin.cargos || []).length;
    const mergedChargesCount = (merged.cargos || []).length;

    if (currentChargesCount !== mergedChargesCount || isInitialMount.current) {
      isInitialMount.current = false;
      void Promise.resolve().then(() => {
        if (!active) return;
        setFinanzas(merged);
        if (currentChargesCount !== mergedChargesCount) {
          latestOnSaveRef.current({ id: p.id, finanzas: merged });
        }
      });
    }
    return () => {
      active = false;
    };
  }, [patient.solicitudes?.lab, patient.solicitudes?.imaging, patient.solicitudes?.especialidad, patient.id, availableServices]);

  // Guardado persistente definitivo inmediato
  const persistFinanzas = (updated: Finanzas) => {
    setFinanzas(updated);
    onSave({ id: patient.id, finanzas: updated });
  };

  // Filtrado de servicios para el selector
  const filteredServices = useMemo(() => {
    return availableServices.filter((s) => {
      if (!s.activo) return false;
      const matchesCategory = selectedCategoryFilter === 'todos' || s.categoria === selectedCategoryFilter;
      const matchesSearch =
        !tabuladorSearch.trim() ||
        s.nombre.toLowerCase().includes(tabuladorSearch.toLowerCase()) ||
        s.categoria.toLowerCase().includes(tabuladorSearch.toLowerCase());
      return matchesCategory && matchesSearch;
    });
  }, [availableServices, selectedCategoryFilter, tabuladorSearch]);

  const applyServicePrice = (serviceId: string) => {
    setSelectedServiceId(serviceId);
    const svc = availableServices.find((p) => p.id === serviceId);
    if (svc) {
      const resolved = resolveServicePrice(svc, patient.aseguradora);
      setNewCharge({
        concepto: svc.nombre,
        monto: String(resolved.precio),
        cantidad: '1',
        precioUnitario: String(resolved.precio),
        categoria: svc.categoria,
      });
      setAppliedTariffInfo(resolved);
    } else {
      setAppliedTariffInfo(null);
    }
  };

  // Agregar cargo individual (persistencia inmediata definitiva)
  const addCharge = () => {
    if (fieldsLocked || !newCharge.concepto.trim()) return;
    const cleanUnit = String(newCharge.precioUnitario || newCharge.monto).replace(/,/g, '').trim();
    const unitVal = parseFloat(cleanUnit);
    if (isNaN(unitVal) || unitVal <= 0) return;

    const qty = Math.max(1, parseInt(newCharge.cantidad, 10) || 1);
    const totalVal = unitVal * qty;

    const cargoItem: CargoItem = {
      id: `manual-${Date.now()}`,
      concepto: newCharge.concepto.trim(),
      monto: totalVal,
      categoria: newCharge.categoria,
      cantidad: qty,
      precioUnitario: unitVal,
      autoGenerated: false,
      sourceType: 'manual',
      fecha: new Date().toISOString(),
    };

    const updatedFinanzas: Finanzas = {
      ...finanzas,
      cargos: [...(finanzas.cargos || []), cargoItem],
    };
    persistFinanzas(updatedFinanzas);

    setNewCharge({ concepto: '', monto: '', cantidad: '1', precioUnitario: '', categoria: 'otro' });
    setSelectedServiceId('');
    setAppliedTariffInfo(null);
  };

  // Eliminar un cargo individual (persistencia definitiva que evita resurrección)
  const removeCharge = (idx: number) => {
    if (fieldsLocked) return;
    const target = finanzas.cargos[idx];
    const nextCargos = finanzas.cargos.filter((_, i) => i !== idx);

    const deletedKeys = new Set(finanzas.deletedAutoSourceKeys || []);
    if (target?.sourceKey) {
      deletedKeys.add(target.sourceKey);
    }

    const updatedFinanzas: Finanzas = {
      ...finanzas,
      cargos: nextCargos,
      deletedAutoSourceKeys: Array.from(deletedKeys),
    };

    const nextSelected = new Set(selectedChargeIndices);
    nextSelected.delete(idx);
    setSelectedChargeIndices(nextSelected);

    persistFinanzas(updatedFinanzas);
  };

  // Eliminar selección múltiple (palomeados)
  const handleBulkDeleteSelected = () => {
    if (fieldsLocked || selectedChargeIndices.size === 0) return;

    const deletedKeys = new Set(finanzas.deletedAutoSourceKeys || []);
    const remainingCargos: CargoItem[] = [];

    (finanzas.cargos || []).forEach((c, i) => {
      if (selectedChargeIndices.has(i)) {
        if (c.sourceKey) {
          deletedKeys.add(c.sourceKey);
        }
      } else {
        remainingCargos.push(c);
      }
    });

    const updatedFinanzas: Finanzas = {
      ...finanzas,
      cargos: remainingCargos,
      deletedAutoSourceKeys: Array.from(deletedKeys),
    };

    setSelectedChargeIndices(new Set());
    persistFinanzas(updatedFinanzas);
  };

  // Alternar selección de un cargo
  const toggleSelectCharge = (index: number) => {
    const next = new Set(selectedChargeIndices);
    if (next.has(index)) {
      next.delete(index);
    } else {
      next.add(index);
    }
    setSelectedChargeIndices(next);
  };

  // Seleccionar / Deseleccionar todos
  const toggleSelectAll = () => {
    if (selectedChargeIndices.size === (finanzas.cargos || []).length) {
      setSelectedChargeIndices(new Set());
    } else {
      const all = new Set<number>();
      (finanzas.cargos || []).forEach((_, i) => all.add(i));
      setSelectedChargeIndices(all);
    }
  };

  // Iniciar edición de cargo
  const handleStartEditCharge = (idx: number) => {
    if (fieldsLocked) return;
    const c = finanzas.cargos[idx];
    setEditingChargeIndex(idx);
    setEditChargeForm({ ...c });
  };

  // Guardar edición de cargo
  const handleSaveEditCharge = () => {
    if (editingChargeIndex === null || !editChargeForm) return;
    const updatedCargos = [...(finanzas.cargos || [])];
    const qty = Math.max(1, Number(editChargeForm.cantidad || 1));
    const unit = Number(editChargeForm.precioUnitario || editChargeForm.monto || 0);
    const desc = Number(editChargeForm.descuento || 0);
    const finalMonto = Math.max(0, qty * unit - desc);

    updatedCargos[editingChargeIndex] = {
      ...editChargeForm,
      cantidad: qty,
      precioUnitario: unit,
      monto: finalMonto,
    };

    const updatedFinanzas: Finanzas = {
      ...finanzas,
      cargos: updatedCargos,
    };

    persistFinanzas(updatedFinanzas);
    setEditingChargeIndex(null);
    setEditChargeForm(null);
  };

  // Desglose de cobros por método de pago para arqueo y corte de caja
  const paymentsByMethod = useMemo(() => {
    let efectivo = 0;
    let tarjeta = 0;
    let transferencia = 0;
    let aseguradora = 0;

    (finanzas.abonos || []).forEach((a) => {
      const monto = Number(a.monto) || 0;
      const anyAbono = a as { monto: number; fecha?: string; concepto?: string; metodo?: string; cajero?: string };
      const rawText = `${anyAbono.metodo || ''} ${anyAbono.concepto || ''} ${anyAbono.fecha || ''}`.toLowerCase();

      if (
        anyAbono.metodo === 'tarjeta' ||
        rawText.includes('tarjeta') ||
        rawText.includes('terminal') ||
        rawText.includes('voucher') ||
        rawText.includes('debito') ||
        rawText.includes('débito') ||
        rawText.includes('credito') ||
        rawText.includes('crédito')
      ) {
        tarjeta += monto;
      } else if (
        anyAbono.metodo === 'transferencia' ||
        rawText.includes('transferencia') ||
        rawText.includes('spei') ||
        rawText.includes('banco') ||
        rawText.includes('deposito')
      ) {
        transferencia += monto;
      } else if (
        anyAbono.metodo === 'aseguradora' ||
        rawText.includes('aseguradora') ||
        rawText.includes('convenio') ||
        rawText.includes('siniestro') ||
        rawText.includes('poliza')
      ) {
        aseguradora += monto;
      } else {
        efectivo += monto;
      }
    });

    const totalAbonado = efectivo + tarjeta + transferencia + aseguradora;
    return {
      efectivo,
      tarjeta,
      transferencia,
      aseguradora,
      totalAbonado,
    };
  }, [finanzas.abonos]);

  // Agregar abono estructurado (persistencia inmediata)
  const addPayment = () => {
    if (fieldsLocked || !newPayment.monto) return;
    const cleanStr = String(newPayment.monto).replace(/,/g, '').trim();
    const val = parseFloat(cleanStr);
    if (isNaN(val) || val <= 0) return;

    const cashier = (newPayment.cajero || currentCashier).trim();
    const methodLabels: Record<PaymentMethod, string> = {
      efectivo: 'Efectivo',
      tarjeta: 'Tarjeta Déb/Créd',
      transferencia: 'Transferencia SPEI',
      aseguradora: 'Aseguradora/Convenio',
    };
    const methodLabel = methodLabels[newPayment.metodo] || 'Efectivo';
    const ref = newPayment.concepto.trim();
    const now = new Date();
    const dateFormatted = `${now.toLocaleDateString('es-MX')} ${now.toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' })}`;

    const newAbonoItem = {
      monto: val,
      fecha: dateFormatted,
      concepto: `[${methodLabel}] ${ref ? ref + ' · ' : ''}Cajero: ${cashier}`,
      metodo: newPayment.metodo,
      cajero: cashier,
    };

    const updatedFinanzas: Finanzas = {
      ...finanzas,
      abonos: [
        ...(finanzas.abonos || []),
        newAbonoItem as unknown as { monto: number; fecha: string; concepto?: string },
      ],
    };
    persistFinanzas(updatedFinanzas);
    setNewPayment({ monto: '', concepto: '', metodo: 'efectivo', cajero: '' });
  };

  // Impresión del Ticket Oficial de Corte de Caja / Arqueo de Turno
  const handlePrintCorte = () => {
    const fechaCorte = new Date().toLocaleDateString('es-MX', { dateStyle: 'long' });
    const horaCorte = new Date().toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' });
    const fondo = Number(fondoFijo) || 0;
    const efectivoEsperado = fondo + paymentsByMethod.efectivo;
    const contado = efectivoContado ? Number(efectivoContado) : null;
    const diferencia = contado !== null ? contado - efectivoEsperado : null;
    const diferenciaTexto = diferencia === null
      ? '—'
      : diferencia === 0
        ? '$0.00 (CUADRADA)'
        : diferencia > 0
          ? `+$${diferencia.toFixed(2)} (SOBRANTE)`
          : `-$${Math.abs(diferencia).toFixed(2)} (FALTANTE)`;

    const body = `
      <div class="as-sec" data-block="datos_corte">DATOS DEL CORTE DE CAJA</div>
      <div class="as-grid as-g3" data-block="datos_corte">
        <div class="as-field"><label>Fecha de corte</label><div class="val">${escapeHtml(fechaCorte)}</div></div>
        <div class="as-field"><label>Hora de corte</label><div class="val">${escapeHtml(horaCorte)}</div></div>
        <div class="as-field row-end"><label>Turno</label><div class="val">${escapeHtml(corteTurno)}</div></div>
        <div class="as-field row-last as-span-2"><label>Cajero(a) responsable</label><div class="val">${escapeHtml(currentCashier)}</div></div>
        <div class="as-field row-last row-end"><label>Total cobrado</label><div class="val" style="font-weight:800;">$${paymentsByMethod.totalAbonado.toFixed(2)}</div></div>
      </div>
      <div class="as-sec" data-block="desglose_pagos">DESGLOSE POR FORMA DE PAGO</div>
      <table class="as-table" data-block="desglose_pagos">
        <thead><tr><th>Forma de Pago</th><th style="text-align:right;">Monto (MXN)</th></tr></thead>
        <tbody>
          <tr><td>(+) Efectivo en Caja</td><td style="text-align:right;font-weight:700;">$${paymentsByMethod.efectivo.toFixed(2)}</td></tr>
          <tr><td>(+) Tarjetas Débito / Crédito</td><td style="text-align:right;font-weight:700;">$${paymentsByMethod.tarjeta.toFixed(2)}</td></tr>
          <tr><td>(+) Transferencias</td><td style="text-align:right;font-weight:700;">$${paymentsByMethod.transferencia.toFixed(2)}</td></tr>
          <tr><td>(+) Aseguradora</td><td style="text-align:right;font-weight:700;">$${paymentsByMethod.aseguradora.toFixed(2)}</td></tr>
          <tr><td><strong>TOTAL COBRADO</strong></td><td style="text-align:right;font-weight:800;">$${paymentsByMethod.totalAbonado.toFixed(2)}</td></tr>
        </tbody>
      </table>
      <div class="as-sec" data-block="arqueo_cajon">BALANCE Y ARQUEO DE CAJÓN</div>
      <div class="as-grid as-g3" data-block="arqueo_cajon">
        <div class="as-field"><label>Fondo fijo inicial</label><div class="val">$${fondo.toFixed(2)}</div></div>
        <div class="as-field"><label>Cobros en efectivo</label><div class="val">$${paymentsByMethod.efectivo.toFixed(2)}</div></div>
        <div class="as-field row-end"><label>Efectivo esperado</label><div class="val" style="font-weight:800;">$${efectivoEsperado.toFixed(2)}</div></div>
        ${contado !== null ? `
        <div class="as-field row-last as-span-2"><label>Efectivo contado</label><div class="val">$${contado.toFixed(2)}</div></div>
        <div class="as-field row-last row-end"><label>Diferencia</label><div class="val" style="font-weight:800;">${escapeHtml(diferenciaTexto)}</div></div>` : ''}
      </div>
      <div class="as-firma-container" data-block="firmas_corte">
        <div class="as-firma-box">
          <div class="as-firma-name">${escapeHtml(currentCashier)}</div>
          <div class="as-firma-meta">Cajero(a)</div>
        </div>
        <div class="as-firma-box">
          <div class="as-firma-name">Supervisor / Entrega de Turno</div>
          <div class="as-firma-meta">Visto Bueno</div>
        </div>
      </div>
    `;

    openAsDocWin(
      `Corte de Caja y Arqueo de Turno — ${patient.nombre}`,
      `${asHeader('CORTE DE CAJA Y ARQUEO DE TURNO')}${asPatientId(patient)}${body}${asFooter()}`,
      {
        patientId: patient.id,
        patientNombre: patient.nombre,
        patient,
        aseguradora: resolvePatientInsurerForFileName(patient),
        fecha: patient.fechaAtencion || patient.fechaIngreso || patient.fecha,
        docType: 'corte_caja',
        enableInlineEdit: false,
        width: 880,
        height: 1100,
      },
    );
  };

  // Eliminar abono
  const removePayment = (idx: number) => {
    if (fieldsLocked) return;
    const nextAbonos = (finanzas.abonos || []).filter((_, i) => i !== idx);
    const updatedFinanzas = { ...finanzas, abonos: nextAbonos };
    persistFinanzas(updatedFinanzas);
  };

  // Actualizar parámetros de descuento / IVA / coaseguro
  const handleUpdateParameter = (patch: Partial<Finanzas>) => {
    const updated = { ...finanzas, ...patch };
    persistFinanzas(updated);
  };

  // Totales calculados dinámicamente en tiempo real
  const totals = useMemo(() => {
    return calculateFinanzasTotals(finanzas, patient.aseguradora);
  }, [finanzas, patient.aseguradora]);

  const autoChargesCount = useMemo(() => {
    return (finanzas.cargos || []).filter((c) => c.autoGenerated || c.sourceType !== 'manual').length;
  }, [finanzas.cargos]);

  // Suma de los cargos seleccionados
  const selectedCargosTotal = useMemo(() => {
    let sum = 0;
    (finanzas.cargos || []).forEach((c, idx) => {
      if (selectedChargeIndices.has(idx)) {
        sum += Number(c.monto || 0);
      }
    });
    return sum;
  }, [finanzas.cargos, selectedChargeIndices]);

  return (
    <div className="space-y-4 max-w-6xl mx-auto w-full">
      {/* Banner de Sincronización Automática */}
      <div
        style={{
          backgroundColor: 'var(--ms-surface)',
          borderColor: 'var(--ms-border)',
        }}
        className="rounded-2xl border px-4 py-3.5"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="p-2 rounded-xl bg-teal-500/15 text-teal-600 dark:text-teal-400 shrink-0">
              <Zap className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <p className={`text-sm font-semibold ${theme.text} flex flex-wrap items-center gap-2`}>
                <span>Finanzas y Seguros · Sincronización en Tiempo Real</span>
                <span className="px-2 py-0.5 rounded-full text-[11px] font-medium bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30">
                  En línea
                </span>
              </p>
              <p className={`text-xs ${theme.muted} mt-0.5`}>
                Los cargos por laboratorios, rayos X, procedimientos y quirófano se calculan y guardan automáticamente.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => printHospitalReceipt(patient, finanzas, logoUrl)}
              className="his-btn-primary px-3.5 py-2 min-h-[44px] text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
              title="Imprimir Recibo Oficial Membretado"
            >
              <Receipt className="w-4 h-4 shrink-0" />
              <span>Recibo Membretado</span>
            </button>
            <button
              type="button"
              onClick={() => printAccountStatement(patient, logoUrl)}
              className="his-btn-secondary px-3.5 py-2 min-h-[44px] text-xs font-medium flex items-center gap-1.5 cursor-pointer"
              title="Imprimir Estado de Cuenta"
            >
              <Printer className="w-4 h-4 shrink-0" />
              <span>Estado de Cuenta</span>
            </button>
          </div>
        </div>
      </div>

      {/* Pestañas de Navegación del Módulo */}
      <div
        style={{
          backgroundColor: 'var(--ms-surface)',
          borderColor: 'var(--ms-border)',
        }}
        className="flex flex-wrap items-center gap-2 border rounded-2xl p-1.5"
      >
        <button
          type="button"
          onClick={() => setActiveSubTab('cuentas')}
          className={`flex items-center gap-1.5 px-3.5 py-2 min-h-[44px] text-sm font-medium rounded-xl transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 ${
            activeSubTab === 'cuentas'
              ? 'his-btn-primary font-semibold'
              : 'hover:bg-slate-100 dark:hover:bg-white/10'
          }`}
          style={activeSubTab === 'cuentas' ? undefined : { color: 'var(--ms-text)' }}
        >
          <DollarSign className="w-4 h-4 shrink-0" />
          <span className="tabular-nums">Cuentas y Cargos ({finanzas.cargos?.length || 0})</span>
        </button>

        {patient.aseguradora && patient.aseguradora !== 'Particular' && (
          <button
            type="button"
            onClick={() => setActiveSubTab('seguros')}
            className={`flex items-center gap-1.5 px-3.5 py-2 min-h-[44px] text-sm font-medium rounded-xl transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 ${
              activeSubTab === 'seguros'
                ? 'his-btn-primary font-semibold'
                : 'hover:bg-slate-100 dark:hover:bg-white/10'
            }`}
            style={activeSubTab === 'seguros' ? undefined : { color: 'var(--ms-text)' }}
          >
            <Shield className="w-4 h-4 shrink-0" />
            <span>Convenio & Siniestros ({patient.aseguradora})</span>
          </button>
        )}

        <button
          type="button"
          onClick={() => setActiveSubTab('recibo')}
          className={`flex items-center gap-1.5 px-3.5 py-2 min-h-[44px] text-sm font-medium rounded-xl transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 ${
            activeSubTab === 'recibo'
              ? 'his-btn-primary font-semibold'
              : 'hover:bg-slate-100 dark:hover:bg-white/10'
          }`}
          style={activeSubTab === 'recibo' ? undefined : { color: 'var(--ms-text)' }}
        >
          <Receipt className="w-4 h-4 shrink-0" />
          <span>Vista Recibo Hospitalario</span>
        </button>

        <button
          type="button"
          onClick={() => setShowCorteModal(true)}
          className="flex items-center gap-1.5 px-3.5 py-2 min-h-[44px] text-xs font-semibold rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white transition ml-auto cursor-pointer focus-visible:outline-none focus-visible:ring-2"
          title="Abrir arqueo de caja y balance de turno por método de pago"
        >
          <Calculator className="w-4 h-4 shrink-0" />
          <span>Corte de Caja / Turno</span>
        </button>
      </div>

      {/* VISTA 1: CUENTAS Y DESGLOSE */}
      {activeSubTab === 'cuentas' && (
        <HisPanel
          title="Control de Cuentas, Cargos y Personalización Financiera"
          subtitle={`Paciente: ${patient.nombre} · Folio: ${patient.id} · Convenio: ${patient.aseguradora || 'Particular'}`}
          actions={
            <SectionLockActions
              isLocked={lock.isLocked}
              canEdit={lock.canEdit}
              editing={lock.editing}
              onEdit={lock.startEdit}
              onCancel={() => {
                setFinanzas(patient.finanzas || BLANK_FINANZAS);
                lock.cancelEdit();
              }}
              onSave={() => {
                persistFinanzas(finanzas);
                lock.lock();
              }}
            />
          }
        >
          {/* Cuadrícula Ejecutiva de 4 KPIs (Sin Truncamiento) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3 mb-4">
            <div
              style={{
                backgroundColor: 'var(--ms-surface)',
                borderColor: 'var(--ms-border)',
              }}
              className="p-3.5 rounded-xl border min-w-0 space-y-1"
            >
              <span className="text-xs font-medium block" style={{ color: 'var(--ms-muted)' }}>
                Total Cuenta
              </span>
              <span
                className="font-mono font-semibold text-lg tabular-nums block"
                style={{ color: 'var(--ms-text)' }}
              >
                ${totals.totalNeto.toFixed(2)}
              </span>
              <span className="text-[11px] tabular-nums block" style={{ color: 'var(--ms-muted)' }}>
                Subtotal ${totals.subtotalBruto.toFixed(2)}
                {totals.descuentoMonto > 0 ? ` · Desc -$${totals.descuentoMonto.toFixed(2)}` : ''}
                {finanzas.aplicaIva ? ` · IVA $${totals.ivaMonto.toFixed(2)}` : ''}
              </span>
            </div>

            <div
              style={{
                backgroundColor: 'var(--ms-surface)',
                borderColor: 'var(--ms-border)',
              }}
              className="p-3.5 rounded-xl border min-w-0 space-y-1"
            >
              <span className="text-xs font-medium text-teal-700 dark:text-teal-400 block">
                Cubre Aseguradora
              </span>
              <span className="font-mono font-semibold text-lg tabular-nums text-teal-700 dark:text-teal-300 block">
                ${totals.cargoAseguradora.toFixed(2)}
              </span>
              <span className="text-[11px] tabular-nums block" style={{ color: 'var(--ms-muted)' }}>
                Cargo paciente: ${totals.cargoPaciente.toFixed(2)}
              </span>
            </div>

            <div
              style={{
                backgroundColor: 'var(--ms-surface)',
                borderColor: 'var(--ms-border)',
              }}
              className="p-3.5 rounded-xl border min-w-0 space-y-1"
            >
              <span className="text-xs font-medium text-emerald-700 dark:text-emerald-400 block">
                Abonado
              </span>
              <span className="font-mono font-semibold text-lg tabular-nums text-emerald-700 dark:text-emerald-300 block">
                -${totals.totalAbonos.toFixed(2)}
              </span>
              <span className="text-[11px] tabular-nums block" style={{ color: 'var(--ms-muted)' }}>
                {finanzas.abonos?.length || 0} pago(s) registrado(s)
              </span>
            </div>

            <div
              style={{
                backgroundColor: 'var(--ms-surface)',
                borderColor:
                  totals.saldoPendientePaciente <= 0
                    ? 'rgba(16, 185, 129, 0.45)'
                    : 'rgba(244, 63, 94, 0.45)',
              }}
              className="p-3.5 rounded-xl border-2 min-w-0 space-y-1"
            >
              <span className="text-xs font-semibold block" style={{ color: 'var(--ms-text)' }}>
                Por Liquidar
              </span>
              <span
                className={`font-mono font-semibold text-lg tabular-nums block ${
                  totals.saldoPendientePaciente <= 0
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : 'text-rose-700 dark:text-rose-400'
                }`}
              >
                ${totals.saldoPendientePaciente.toFixed(2)}
              </span>
              <span className="text-[11px] block" style={{ color: 'var(--ms-muted)' }}>
                {totals.saldoPendientePaciente <= 0 ? 'Cuenta liquidada' : 'Saldo pendiente del paciente'}
              </span>
            </div>
          </div>

          {/* Bloque Unificado: Autorización Económica + Personalización IVA/Descuento */}
          <div
            style={{
              backgroundColor: 'var(--ms-surface-alt)',
              borderColor: 'var(--ms-border)',
            }}
            className="p-4 rounded-xl border mb-4 space-y-4"
          >
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
              <div>
                <label className={`block text-xs font-semibold mb-1 ${theme.muted}`}>
                  Monto Autorizado Inicial (Convenio)
                </label>
                <input
                  type="number"
                  value={String(finanzas.montoInicial || '')}
                  onChange={(e) =>
                    handleUpdateParameter({
                      montoInicial: parseFloat(e.target.value) || 0,
                    })
                  }
                  placeholder="0.00"
                  disabled={fieldsLocked}
                  className={`w-full px-3 py-2 min-h-[44px] rounded-xl border text-sm font-medium tabular-nums ${theme.input}`}
                />
              </div>

              <div>
                <label className={`block text-xs font-semibold mb-1 ${theme.muted}`}>
                  Número de Autorización / Pase
                </label>
                <input
                  type="text"
                  value={finanzas.numeroAutorizacion || ''}
                  onChange={(e) =>
                    handleUpdateParameter({
                      numeroAutorizacion: e.target.value,
                    })
                  }
                  placeholder="Ej. AUT-000123"
                  disabled={fieldsLocked}
                  className={`w-full px-3 py-2 min-h-[44px] rounded-xl border text-sm font-medium ${theme.input}`}
                />
              </div>

              <div>
                <label className={`block text-xs font-semibold mb-1 ${theme.muted}`}>
                  Estado del Trámite
                </label>
                <select
                  value={finanzas.estadoTramite}
                  onChange={(e) =>
                    handleUpdateParameter({
                      estadoTramite: e.target.value as Finanzas['estadoTramite'],
                    })
                  }
                  disabled={fieldsLocked}
                  className={`w-full px-3 py-2 min-h-[44px] rounded-xl border text-sm font-medium ${theme.input}`}
                >
                  <option value="En revisión">En revisión</option>
                  <option value="Autorizado">Autorizado</option>
                  <option value="Rechazado">Rechazado</option>
                  <option value="Finiquitado">Finiquitado</option>
                </select>
              </div>
            </div>

            <div
              style={{ borderColor: 'var(--ms-border)' }}
              className="pt-3 border-t flex flex-wrap items-center justify-between gap-2"
            >
              <span className="text-xs font-semibold flex items-center gap-1.5" style={{ color: 'var(--ms-text)' }}>
                <SlidersHorizontal className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />
                <span>Personalización de Impuestos y Descuentos</span>
              </span>
              <div className="flex flex-wrap items-center gap-3">
                <label className="flex items-center gap-2 text-xs font-semibold min-h-[40px] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={finanzas.aplicaIva || false}
                    onChange={(e) => handleUpdateParameter({ aplicaIva: e.target.checked })}
                    disabled={fieldsLocked}
                    className="w-4 h-4 rounded text-sky-600 focus:ring-sky-500"
                  />
                  <span>Aplicar IVA (16%)</span>
                </label>
                <button
                  type="button"
                  onClick={() => setShowDiscountControls((v) => !v)}
                  className="text-xs font-semibold text-amber-700 dark:text-amber-400 hover:underline flex items-center gap-1 min-h-[40px] px-2 rounded-lg cursor-pointer focus-visible:outline-none focus-visible:ring-2"
                >
                  <Percent className="w-3.5 h-3.5" />
                  <span>{showDiscountControls ? 'Ocultar Descuento' : 'Agregar Descuento'}</span>
                </button>
              </div>
            </div>

            {showDiscountControls && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 items-center">
                <div>
                  <label className="block text-xs font-semibold text-amber-900 dark:text-amber-200 mb-1">
                    Descuento Porcentual (%)
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    value={finanzas.descuentoPorcentaje || ''}
                    onChange={(e) =>
                      handleUpdateParameter({
                        descuentoPorcentaje: parseFloat(e.target.value) || 0,
                        descuentoMonto: 0,
                      })
                    }
                    placeholder="0"
                    disabled={fieldsLocked}
                    className={`w-full px-3 py-2 min-h-[44px] rounded-xl border text-sm font-medium tabular-nums ${theme.input}`}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-amber-900 dark:text-amber-200 mb-1">
                    O Descuento Fijo ($ MXN)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={finanzas.descuentoMonto || ''}
                    onChange={(e) =>
                      handleUpdateParameter({
                        descuentoMonto: parseFloat(e.target.value) || 0,
                        descuentoPorcentaje: 0,
                      })
                    }
                    placeholder="0.00"
                    disabled={fieldsLocked}
                    className={`w-full px-3 py-2 min-h-[44px] rounded-xl border text-sm font-medium tabular-nums ${theme.input}`}
                  />
                </div>
                <div className="text-xs text-amber-900 dark:text-amber-200 font-medium pt-2 sm:pt-4">
                  Descuento actual:{' '}
                  <strong className="text-sm font-mono font-semibold tabular-nums">
                    ${totals.descuentoMonto.toFixed(2)} MXN
                  </strong>
                </div>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-start">
            {/* COLUMNA PRINCIPAL DE CARGOS Y SELECCIÓN MÚLTIPLE */}
            <div className={`p-4 rounded-xl border md:col-span-12 xl:col-span-7 space-y-3 min-w-0 ${theme.panelAlt} ${theme.border}`}>
              {/* Header de Cargos */}
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-200 dark:border-slate-700">
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={
                      (finanzas.cargos || []).length > 0 &&
                      selectedChargeIndices.size === (finanzas.cargos || []).length
                    }
                    onChange={toggleSelectAll}
                    disabled={fieldsLocked || (finanzas.cargos || []).length === 0}
                    className="w-4 h-4 rounded text-mdc-blue focus:ring-mdc-teal cursor-pointer"
                    title="Seleccionar todos los cargos"
                    aria-label="Seleccionar todos los cargos"
                  />
                  <h4 className={`font-bold text-sm ${theme.text} flex items-center gap-1.5`}>
                    <DollarSign className="w-4 h-4 text-mdc-blue" />
                    <span>Lista de Cargos ({finanzas.cargos?.length || 0})</span>
                  </h4>
                  {autoChargesCount > 0 && (
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-500/15 text-blue-700 dark:text-blue-300 border border-blue-500/30">
                      {autoChargesCount} órdenes médicas
                    </span>
                  )}
                </div>

                <span className="font-mono font-black text-sm text-mdc-blue">
                  Subtotal: ${totals.subtotalBruto.toFixed(2)}
                </span>
              </div>

              {/* BARRA DE ACCIÓN FLOTANTE CUANDO HAY ITEMS PALOMEADOS / SELECCIONADOS */}
              {selectedChargeIndices.size > 0 && (
                <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-xl bg-rose-500/15 border-2 border-rose-500/40 animate-fadeIn">
                  <div className="flex items-center gap-2 text-xs font-bold text-rose-800 dark:text-rose-200">
                    <CheckCheck className="w-4 h-4 text-rose-600" />
                    <span>
                      {selectedChargeIndices.size} seleccionados (${selectedCargosTotal.toFixed(2)} MXN)
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setSelectedChargeIndices(new Set())}
                      className="px-2.5 py-1 text-xs font-bold text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg transition"
                    >
                      Desmarcar
                    </button>
                    {!fieldsLocked && (
                      <button
                        type="button"
                        onClick={handleBulkDeleteSelected}
                        className="px-3 py-1 text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white rounded-lg flex items-center gap-1.5 shadow-sm transition"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Eliminar ({selectedChargeIndices.size})</span>
                      </button>
                    )}
                  </div>
                </div>
              )}

              {/* Formulario de Carga y Tabulador */}
              {!fieldsLocked && (
                <div className="space-y-2.5 p-3 rounded-xl bg-slate-100 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700">
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 flex items-center gap-1">
                      <Plus className="w-3.5 h-3.5 text-mdc-blue shrink-0" />
                      <span>Agregar Cargo al Desglose</span>
                    </span>
                    <div className="flex flex-wrap gap-1">
                      {[
                        { id: 'todos', label: 'Todos' },
                        { id: 'consulta', label: 'Consultas' },
                        { id: 'laboratorio', label: 'Lab' },
                        { id: 'imagen', label: 'Rayos X' },
                        { id: 'procedimiento', label: 'Procedimientos' },
                        { id: 'quirofano', label: 'Quirófano' },
                        { id: 'insumo', label: 'Insumos' },
                        { id: 'honorarios', label: 'Honorarios' },
                      ].map((cat) => (
                        <button
                          key={cat.id}
                          type="button"
                          onClick={() => setSelectedCategoryFilter(cat.id)}
                          className={`px-2 py-0.5 rounded text-[10px] font-bold whitespace-nowrap transition-colors ${
                            selectedCategoryFilter === cat.id
                              ? 'bg-mdc-blue text-white'
                              : 'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-300'
                          }`}
                        >
                          {cat.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <div className="relative min-w-0">
                      <Search className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-slate-400" />
                      <input
                        type="text"
                        placeholder=""
                        value={tabuladorSearch}
                        onChange={(e) => setTabuladorSearch(e.target.value)}
                        className={`w-full pl-8 p-1.5 rounded-lg border text-xs font-medium ${theme.input}`}
                      />
                    </div>
                    <div className="min-w-0">
                      <select
                        value={selectedServiceId}
                        onChange={(e) => applyServicePrice(e.target.value)}
                        className={`w-full p-1.5 rounded-lg border text-xs font-medium ${theme.input}`}
                      >
                        <option value="">— Cargar desde Catálogo ({filteredServices.length}) —</option>
                        {filteredServices.map((s) => {
                          const res = resolveServicePrice(s, patient.aseguradora);
                          return (
                            <option key={s.id} value={s.id}>
                              [{SERVICE_CATEGORY_LABELS[s.categoria] || s.categoria}] {s.nombre} — ${res.precio.toFixed(2)}
                            </option>
                          );
                        })}
                      </select>
                    </div>
                  </div>

                  {appliedTariffInfo && (
                    <div className="flex flex-wrap items-center justify-between gap-1 px-2.5 py-1 rounded-lg bg-teal-500/10 border border-teal-500/30 text-[11px]">
                      <div className="flex items-center gap-1.5">
                        <Shield className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
                        <span className="font-bold text-teal-800 dark:text-teal-200">
                          {appliedTariffInfo.isCustom
                            ? `Tarifa Convenio ${appliedTariffInfo.insurerLabel}`
                            : `Tarifa Estándar Hospitalaria`}
                        </span>
                      </div>
                      <span className="font-mono font-black text-teal-700 dark:text-teal-300">
                        ${appliedTariffInfo.precio.toFixed(2)} MXN
                      </span>
                    </div>
                  )}

                  {/* Formulario de Inserción */}
                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center pt-1">
                    <div className="sm:col-span-5 min-w-0">
                      <input
                        type="text"
                        placeholder=""
                        value={newCharge.concepto}
                        onChange={(e) => setNewCharge({ ...newCharge, concepto: e.target.value })}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            addCharge();
                          }
                        }}
                        className={`w-full p-2 rounded-lg border text-xs ${theme.input}`}
                      />
                    </div>
                    <div className="sm:col-span-2 min-w-0">
                      <input
                        type="number"
                        min="1"
                        placeholder=""
                        value={newCharge.cantidad}
                        onChange={(e) => setNewCharge({ ...newCharge, cantidad: e.target.value })}
                        className={`w-full p-2 rounded-lg border text-xs text-center ${theme.input}`}
                      />
                    </div>
                    <div className="sm:col-span-3 min-w-0">
                      <input
                        type="number"
                        step="any"
                        placeholder=""
                        value={newCharge.precioUnitario || newCharge.monto}
                        onChange={(e) =>
                          setNewCharge({
                            ...newCharge,
                            precioUnitario: e.target.value,
                            monto: e.target.value,
                          })
                        }
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            addCharge();
                          }
                        }}
                        className={`w-full p-2 rounded-lg border text-xs ${theme.input}`}
                      />
                    </div>
                    <div className="sm:col-span-2 min-w-0">
                      <button
                        type="button"
                        onClick={addCharge}
                        disabled={!newCharge.concepto.trim() || !(newCharge.precioUnitario || newCharge.monto)}
                        className="his-btn-primary w-full py-2 px-2.5 text-xs font-bold flex items-center justify-center gap-1 shadow-xs disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Agregar</span>
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* LISTA INTERACTIVA DE CARGOS CON CHECKBOXES */}
              <div className="space-y-1.5 text-xs max-h-96 overflow-y-auto pr-1">
                {(finanzas.cargos || []).length === 0 ? (
                  <p className={`p-4 text-center ${theme.muted}`}>Sin cargos registrados a la cuenta</p>
                ) : (
                  (finanzas.cargos || []).map((cargo, i) => {
                    const cat = cargo.categoria || (cargo.sourceType as string) || 'otro';
                    const badge = CATEGORY_COLORS[cat] || CATEGORY_COLORS.otro;
                    const isChecked = selectedChargeIndices.has(i);
                    const qty = cargo.cantidad || 1;
                    const unitPrice = cargo.precioUnitario || (cargo.monto / qty);

                    return (
                      <div
                        key={cargo.id || i}
                        className={`flex items-center justify-between p-2.5 rounded-lg border transition-all ${
                          isChecked
                            ? 'border-rose-400 bg-rose-50/50 dark:bg-rose-950/20 shadow-xs'
                            : `${theme.surface} ${theme.border} hover:border-slate-400`
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0 pr-2">
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={() => toggleSelectCharge(i)}
                            disabled={fieldsLocked}
                            className="w-4 h-4 rounded text-rose-600 focus:ring-rose-500 cursor-pointer shrink-0"
                            aria-label={`Seleccionar ${cargo.concepto}`}
                          />
                          <span className={`px-2 py-0.5 rounded text-[10px] font-bold shrink-0 border ${badge.bg} ${badge.text} ${badge.border}`}>
                            {SERVICE_CATEGORY_LABELS[cat as ServiceCategory] || cat.toUpperCase()}
                          </span>
                          <div className="min-w-0">
                            <p className="font-semibold truncate text-slate-900 dark:text-slate-100">
                              {cargo.concepto}
                            </p>
                            <p className="text-[10px] text-slate-500 dark:text-slate-400">
                              {qty > 1 && `${qty} x $${unitPrice.toFixed(2)} · `}
                              {cargo.autoGenerated && (
                                <span className="text-blue-600 dark:text-blue-400 font-semibold">
                                  Orden Médica ·{' '}
                                </span>
                              )}
                              {cargo.fecha ? formatDateOrDash(cargo.fecha) : ''}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <span className="font-mono font-bold text-slate-900 dark:text-slate-100 text-sm">
                            ${Number(cargo.monto || 0).toFixed(2)}
                          </span>
                          {!fieldsLocked && (
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => handleStartEditCharge(i)}
                                className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 transition"
                                title="Editar concepto o cantidad"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => removeCharge(i)}
                                className="p-1 rounded text-red-500 hover:text-red-700 hover:bg-red-500/10 transition"
                                title="Eliminar cargo definitivamente"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            {/* COLUMNA DERECHA: BALANCE, ABONOS Y COBRANZA */}
            <div className="md:col-span-12 xl:col-span-5 space-y-4 min-w-0">
              {/* Tarjeta de Liquidación y Desglose */}
              <div className={`p-4 rounded-xl border ${theme.panelAlt} ${theme.border} space-y-3`}>
                <div className="flex items-center justify-between">
                  <h4 className={`font-bold text-xs uppercase tracking-wider ${theme.muted}`}>
                    Liquidación de la Cuenta
                  </h4>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300">
                    {patient.aseguradora || 'Particular'}
                  </span>
                </div>

                <div className="space-y-1.5 text-xs pt-1">
                  <div className="flex justify-between text-slate-600 dark:text-slate-400">
                    <span>Subtotal de Cargos:</span>
                    <span className="font-mono font-bold">${totals.subtotalBruto.toFixed(2)}</span>
                  </div>

                  {totals.descuentoMonto > 0 && (
                    <div className="flex justify-between text-amber-600 dark:text-amber-400 font-semibold">
                      <span>Descuento aplicado:</span>
                      <span className="font-mono font-bold">-${totals.descuentoMonto.toFixed(2)}</span>
                    </div>
                  )}

                  {finanzas.aplicaIva && (
                    <div className="flex justify-between text-slate-600 dark:text-slate-400">
                      <span>IVA (16%):</span>
                      <span className="font-mono font-bold">${totals.ivaMonto.toFixed(2)}</span>
                    </div>
                  )}

                  <div className="flex justify-between font-bold text-sm pt-2 border-t border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100">
                    <span>Total de la Cuenta:</span>
                    <span className="font-mono font-black text-mdc-blue dark:text-blue-300">
                      ${totals.totalNeto.toFixed(2)} MXN
                    </span>
                  </div>

                  {patient.aseguradora && patient.aseguradora !== 'Particular' && (
                    <>
                      <div className="flex justify-between text-teal-700 dark:text-teal-300 text-[11px] pt-1">
                        <span>Cobertura Estimada Aseguradora:</span>
                        <span className="font-mono font-bold">-${totals.cargoAseguradora.toFixed(2)}</span>
                      </div>
                      <div className="flex justify-between text-purple-700 dark:text-purple-300 text-[11px]">
                        <span>Deducible + Coaseguro Paciente:</span>
                        <span className="font-mono font-bold">${(totals.deducible + totals.coaseguro).toFixed(2)}</span>
                      </div>
                    </>
                  )}

                  <div className="flex justify-between text-emerald-600 dark:text-emerald-400 font-bold text-xs pt-1">
                    <span>Abonos / Pagos Recibidos:</span>
                    <span className="font-mono font-black">-${totals.totalAbonos.toFixed(2)}</span>
                  </div>

                  <div className="pt-3 border-t-2 border-slate-300 dark:border-slate-600 flex justify-between items-center">
                    <span className="text-xs font-black uppercase tracking-wider text-slate-800 dark:text-slate-200">
                      Saldo Pendiente Paciente:
                    </span>
                    <span className={`text-xl font-mono font-black ${totals.saldoPendientePaciente <= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                      ${totals.saldoPendientePaciente.toFixed(2)}
                    </span>
                  </div>
                </div>
              </div>

              {/* Módulo de Abonos y Pagos */}
              <div className={`p-4 rounded-xl border space-y-3 ${theme.panelAlt} ${theme.border}`}>
                <h4 className={`font-bold text-xs sm:text-sm ${theme.text} flex items-center gap-1.5`}>
                  <Wallet className="w-4 h-4 text-emerald-500" />
                  <span>Historial de Pagos / Abonos ({finanzas.abonos?.length || 0})</span>
                </h4>

                {!fieldsLocked && (
                  <div className="space-y-2.5 p-3 rounded-xl bg-slate-100 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700">
                    <div>
                      <span className="text-[10px] font-black uppercase text-slate-500 dark:text-slate-400 block mb-1">
                        Forma de Pago
                      </span>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                        {(
                          [
                            { id: 'efectivo', label: 'Efectivo', Icon: DollarSign },
                            { id: 'tarjeta', label: 'Tarjeta', Icon: CreditCard },
                            { id: 'transferencia', label: 'Transferencia', Icon: Landmark },
                            { id: 'aseguradora', label: 'Aseguradora', Icon: Shield },
                          ] as const
                        ).map(({ id, label, Icon }) => (
                          <button
                            key={id}
                            type="button"
                            onClick={() => setNewPayment({ ...newPayment, metodo: id })}
                            className={`py-1.5 px-2 rounded-lg text-xs font-bold border transition inline-flex items-center justify-center gap-1.5 ${
                              newPayment.metodo === id
                                ? 'bg-mdc-blue text-white border-transparent shadow-xs'
                                : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-50'
                            }`}
                          >
                            <Icon className="w-3.5 h-3.5 shrink-0" />
                            <span>{label}</span>
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <input
                        type="text"
                        placeholder=""
                        value={newPayment.concepto}
                        onChange={(e) => setNewPayment({ ...newPayment, concepto: e.target.value })}
                        className={`w-full p-2 rounded-lg border text-xs ${theme.input}`}
                      />
                      <input
                        type="text"
                        placeholder=""
                        value={newPayment.cajero || currentCashier}
                        onChange={(e) => setNewPayment({ ...newPayment, cajero: e.target.value })}
                        className={`w-full p-2 rounded-lg border text-xs ${theme.input}`}
                        title="Nombre del cajero responsable de recibir el pago"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                      <div className="sm:col-span-7 min-w-0">
                        <input
                          type="number"
                          step="any"
                          placeholder=""
                          value={newPayment.monto}
                          onChange={(e) => setNewPayment({ ...newPayment, monto: e.target.value })}
                          className={`w-full p-2 rounded-lg border text-xs font-bold ${theme.input}`}
                        />
                      </div>
                      <div className="sm:col-span-5 min-w-0">
                        <button
                          type="button"
                          onClick={addPayment}
                          disabled={!newPayment.monto}
                          className="w-full py-2 px-2.5 text-xs font-bold flex items-center justify-center gap-1 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg shadow-xs disabled:opacity-50 transition"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Registrar Abono</span>
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                <div className="space-y-1.5 text-xs max-h-48 overflow-y-auto pr-1">
                  {(finanzas.abonos || []).length === 0 ? (
                    <p className={`p-3 text-center ${theme.muted}`}>Sin abonos registrados</p>
                  ) : (
                    (finanzas.abonos || []).map((abono, i) => {
                      const anyAbono = abono as { monto: number; fecha: string; concepto?: string; metodo?: string; cajero?: string };
                      const raw = `${anyAbono.metodo || ''} ${anyAbono.concepto || ''} ${anyAbono.fecha || ''}`.toLowerCase();
                      const isTarjeta = anyAbono.metodo === 'tarjeta' || raw.includes('tarjeta') || raw.includes('terminal');
                      const isTransf = anyAbono.metodo === 'transferencia' || raw.includes('transferencia') || raw.includes('spei');
                      const isAseg = anyAbono.metodo === 'aseguradora' || raw.includes('aseguradora') || raw.includes('convenio');

                      const methodBadge = isTarjeta
                        ? { label: 'Tarjeta', bg: 'bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20' }
                        : isTransf
                        ? { label: 'Transferencia', bg: 'bg-purple-500/10 text-purple-600 dark:text-purple-400 border-purple-500/20' }
                        : isAseg
                        ? { label: 'Aseguradora', bg: 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20' }
                        : { label: 'Efectivo', bg: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20' };

                      return (
                        <div
                          key={i}
                          className={`flex items-center justify-between p-2 rounded-lg border ${theme.surface} ${theme.border}`}
                        >
                          <div className="min-w-0 pr-2 flex-1">
                            <div className="flex items-center gap-2">
                              <span className="font-bold text-emerald-600 dark:text-emerald-400 font-mono text-xs">
                                -${abono.monto.toFixed(2)}
                              </span>
                              <span className={`text-[9px] font-extrabold uppercase px-1.5 py-0.5 rounded border ${methodBadge.bg}`}>
                                {methodBadge.label}
                              </span>
                            </div>
                            <div className={`text-[10px] truncate ${theme.muted} mt-0.5`}>
                              {anyAbono.concepto || abono.fecha}
                            </div>
                          </div>
                          {!fieldsLocked && (
                            <button
                              type="button"
                              onClick={() => removePayment(i)}
                              className="text-red-500 hover:text-red-700 p-1 rounded hover:bg-red-500/10 transition shrink-0"
                              title="Eliminar abono"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            </div>
          </div>
        </HisPanel>
      )}

      {/* VISTA 2: CONVENIO Y SINIESTROS */}
      {activeSubTab === 'seguros' && (
        <div className="space-y-4">
          <InsuranceSiniestrosPanel patient={patient} theme={theme} />

          {/* Calculadora de Deducible y Coaseguro */}
          <div className={`p-4 rounded-xl border ${theme.panelAlt} ${theme.border} space-y-4`}>
            <h4 className={`font-bold text-sm ${theme.text} flex items-center gap-2`}>
              <Calculator className="w-4 h-4 text-cyan-500" />
              <span>Calculadora de Cobertura de Póliza ({patient.aseguradora})</span>
            </h4>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className={`block text-xs font-bold uppercase mb-1 ${theme.muted}`}>
                  Deducible de la Póliza ($ MXN)
                </label>
                <input
                  type="number"
                  min="0"
                  value={finanzas.deducible || ''}
                  onChange={(e) => handleUpdateParameter({ deducible: parseFloat(e.target.value) || 0 })}
                  placeholder=""
                  disabled={fieldsLocked}
                  className={`w-full p-2.5 rounded-lg border text-sm font-bold ${theme.input}`}
                />
              </div>

              <div>
                <label className={`block text-xs font-bold uppercase mb-1 ${theme.muted}`}>
                  Coaseguro (%)
                </label>
                <input
                  type="number"
                  min="0"
                  max="100"
                  value={finanzas.coaseguroPorcentaje || ''}
                  onChange={(e) =>
                    handleUpdateParameter({ coaseguroPorcentaje: parseFloat(e.target.value) || 0 })
                  }
                  placeholder=""
                  disabled={fieldsLocked}
                  className={`w-full p-2.5 rounded-lg border text-sm font-bold ${theme.input}`}
                />
              </div>

              <div>
                <label className={`block text-xs font-bold uppercase mb-1 ${theme.muted}`}>
                  Tope Máximo de Coaseguro ($ MXN)
                </label>
                <input
                  type="number"
                  min="0"
                  value={finanzas.topeCoaseguro || ''}
                  onChange={(e) =>
                    handleUpdateParameter({ topeCoaseguro: parseFloat(e.target.value) || 0 })
                  }
                  placeholder=""
                  disabled={fieldsLocked}
                  className={`w-full p-2.5 rounded-lg border text-sm font-bold ${theme.input}`}
                />
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-cyan-500/10 border border-cyan-500/30 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs font-bold text-cyan-950 dark:text-cyan-200">
              <div>
                <span className="block text-[10px] uppercase text-cyan-800 dark:text-cyan-300">
                  Cargo Cubierto Aseguradora:
                </span>
                <span className="font-mono text-base font-black">${totals.cargoAseguradora.toFixed(2)}</span>
              </div>
              <div>
                <span className="block text-[10px] uppercase text-cyan-800 dark:text-cyan-300">
                  Total Coaseguro Paciente:
                </span>
                <span className="font-mono text-base font-black">${totals.coaseguro.toFixed(2)}</span>
              </div>
              <div>
                <span className="block text-[10px] uppercase text-cyan-800 dark:text-cyan-300">
                  Responsabilidad Neta Paciente:
                </span>
                <span className="font-mono text-base font-black">${totals.cargoPaciente.toFixed(2)}</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* VISTA 3: RECIBO OFICIAL MEMBRETADO (Santuario de Hoja Blanca #FFFFFF fijo) */}
      {activeSubTab === 'recibo' && (
        <div className="p-6 rounded-2xl border border-slate-200 bg-white shadow-lg space-y-6 text-[#0F172A] max-w-4xl mx-auto">
          {/* Header del Recibo Membretado */}
          <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b-2 border-[#0B1F3A]">
            <div className="flex items-center gap-3">
              {(() => {
                const ab = resolveActivePrintBranding();
                const receiptLogo =
                  ab.logoUrl ||
                  (config as unknown as { logoBase64?: string })?.logoBase64 ||
                  config?.hospitalLogoUrl ||
                  '';
                const receiptName = ab.name || config?.hospitalDisplayName || '';
                return (
                  <>
                    {receiptLogo ? (
                      <img src={receiptLogo} alt={receiptName || 'Institución'} className="h-12 w-auto object-contain shrink-0" />
                    ) : null}
                    <div>
                      <h3 className="text-base font-semibold uppercase text-[#0B1F3A] leading-tight">
                        {receiptName || 'Recibo Institucional'}
                      </h3>
                      <p className="text-xs text-slate-600 font-medium">
                        {ab.subtitle || config?.hospitalTagline || 'Atención Médica Integral · Estado de Cuenta Oficial'}
                      </p>
                    </div>
                  </>
                );
              })()}
            </div>
            <div className="text-right">
              <span className="inline-block px-3 py-1 rounded-full text-xs font-semibold bg-[#0B1F3A] text-white tabular-nums">
                RECIBO #{patient.id}
              </span>
              <p className="text-xs text-slate-600 mt-1">
                {new Date().toLocaleDateString('es-MX', { dateStyle: 'long' })}
              </p>
            </div>
          </div>

          {/* Datos del Paciente */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs">
            <div>
              <span className="text-[11px] font-semibold uppercase text-slate-500 block">Paciente</span>
              <span className="font-semibold text-sm text-slate-900">{patient.nombre}</span>
            </div>
            <div>
              <span className="text-[11px] font-semibold uppercase text-slate-500 block">Folio</span>
              <span className="font-mono font-semibold tabular-nums text-slate-900">{patient.id}</span>
            </div>
            <div>
              <span className="text-[11px] font-semibold uppercase text-slate-500 block">Convenio / Póliza</span>
              <span className="font-semibold text-slate-900">{patient.aseguradora || 'Particular'}</span>
            </div>
            <div>
              <span className="text-[11px] font-semibold uppercase text-slate-500 block">Ingreso</span>
              <span className="font-medium text-slate-800">{patient.fechaIngreso || '—'}</span>
            </div>
          </div>

          {/* Tabla de Conceptos */}
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left border-collapse text-slate-900">
              <thead>
                <tr className="border-b-2 border-slate-300 bg-slate-100 text-slate-700 uppercase font-semibold text-[11px]">
                  <th className="py-2.5 px-3">#</th>
                  <th className="py-2.5 px-3">Concepto / Procedimiento / Insumo</th>
                  <th className="py-2.5 px-3 text-center">Cant.</th>
                  <th className="py-2.5 px-3 text-right">Unitario</th>
                  <th className="py-2.5 px-3 text-right">Importe</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {(finanzas.cargos || []).map((c, idx) => {
                  const qty = c.cantidad || 1;
                  const unit = c.precioUnitario || c.monto / qty;
                  return (
                    <tr key={idx} className="hover:bg-slate-50">
                      <td className="py-2 px-3 text-slate-600 font-mono tabular-nums">{idx + 1}</td>
                      <td className="py-2 px-3 font-medium text-slate-900">{c.concepto}</td>
                      <td className="py-2 px-3 text-center font-mono tabular-nums">{qty}</td>
                      <td className="py-2 px-3 text-right font-mono tabular-nums">${unit.toFixed(2)}</td>
                      <td className="py-2 px-3 text-right font-mono font-semibold tabular-nums">${Number(c.monto).toFixed(2)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Resumen del Recibo */}
          <div className="flex justify-end">
            <div className="w-72 space-y-1.5 text-xs p-3.5 rounded-xl bg-slate-50 border border-slate-300 text-slate-900">
              <div className="flex justify-between">
                <span className="text-slate-600">Subtotal:</span>
                <span className="font-mono font-semibold tabular-nums">${totals.subtotalBruto.toFixed(2)}</span>
              </div>
              {totals.descuentoMonto > 0 && (
                <div className="flex justify-between text-amber-700 font-medium">
                  <span>Descuento:</span>
                  <span className="font-mono font-semibold tabular-nums">-${totals.descuentoMonto.toFixed(2)}</span>
                </div>
              )}
              {finanzas.aplicaIva && (
                <div className="flex justify-between">
                  <span className="text-slate-600">IVA (16%):</span>
                  <span className="font-mono font-semibold tabular-nums">${totals.ivaMonto.toFixed(2)}</span>
                </div>
              )}
              <div className="flex justify-between font-semibold text-sm pt-1.5 border-t border-slate-300 text-[#0B1F3A]">
                <span>Total:</span>
                <span className="font-mono font-semibold tabular-nums">${totals.totalNeto.toFixed(2)} MXN</span>
              </div>
              <div className="flex justify-between text-emerald-700 font-medium">
                <span>Abonado:</span>
                <span className="font-mono font-semibold tabular-nums">-${totals.totalAbonos.toFixed(2)}</span>
              </div>
              <div className="flex justify-between font-semibold text-sm pt-1.5 border-t border-slate-300 text-rose-700">
                <span>Saldo Pendiente:</span>
                <span className="font-mono tabular-nums">${totals.saldoPendientePaciente.toFixed(2)} MXN</span>
              </div>
            </div>
          </div>

          {/* Acciones de Impresión */}
          <div className="flex justify-end gap-3 pt-4 border-t border-slate-200">
            <button
              type="button"
              onClick={() => printHospitalReceipt(patient, finanzas, logoUrl)}
              className="his-btn-primary px-4 py-2.5 min-h-[44px] font-semibold text-sm flex items-center gap-2 cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              <span>Imprimir Recibo Oficial</span>
            </button>
          </div>
        </div>
      )}

      {/* MODAL DE EDICIÓN RÁPIDA DE CARGO */}
      {editingChargeIndex !== null && editChargeForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fadeIn">
          <div
            style={{
              backgroundColor: 'var(--ms-surface)',
              borderColor: 'var(--ms-border)',
              color: 'var(--ms-text)',
            }}
            className="w-full max-w-md rounded-2xl border shadow-2xl p-5 space-y-4"
          >
            <div
              style={{ borderColor: 'var(--ms-border)' }}
              className="flex items-center justify-between pb-3 border-b"
            >
              <h3 className={`font-semibold text-sm ${theme.text} flex items-center gap-2`}>
                <Edit3 className="w-4 h-4 text-sky-600 dark:text-sky-400" />
                <span>Editar Concepto de la Cuenta</span>
              </h3>
              <button
                type="button"
                onClick={() => {
                  setEditingChargeIndex(null);
                  setEditChargeForm(null);
                }}
                aria-label="Cerrar edición de cargo"
                className="p-2 min-h-[40px] min-w-[40px] rounded-xl hover:bg-slate-200/70 dark:hover:bg-white/10 flex items-center justify-center cursor-pointer"
                style={{ color: 'var(--ms-muted)' }}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className={`block text-xs font-semibold mb-1 ${theme.muted}`}>
                  Descripción / Concepto
                </label>
                <input
                  type="text"
                  value={editChargeForm.concepto}
                  onChange={(e) => setEditChargeForm({ ...editChargeForm, concepto: e.target.value })}
                  className={`w-full px-3 py-2 min-h-[44px] rounded-xl border text-sm font-medium ${theme.input}`}
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className={`block text-xs font-semibold mb-1 ${theme.muted}`}>
                    Cantidad
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={editChargeForm.cantidad || 1}
                    onChange={(e) =>
                      setEditChargeForm({
                        ...editChargeForm,
                        cantidad: parseInt(e.target.value, 10) || 1,
                      })
                    }
                    className={`w-full px-3 py-2 min-h-[44px] rounded-xl border text-sm text-center font-semibold tabular-nums ${theme.input}`}
                  />
                </div>

                <div>
                  <label className={`block text-xs font-semibold mb-1 ${theme.muted}`}>
                    Precio Unitario ($)
                  </label>
                  <input
                    type="number"
                    step="any"
                    value={editChargeForm.precioUnitario || editChargeForm.monto}
                    onChange={(e) =>
                      setEditChargeForm({
                        ...editChargeForm,
                        precioUnitario: parseFloat(e.target.value) || 0,
                      })
                    }
                    className={`w-full px-3 py-2 min-h-[44px] rounded-xl border text-sm font-semibold tabular-nums ${theme.input}`}
                  />
                </div>
              </div>

              <div>
                <label className={`block text-xs font-semibold mb-1 ${theme.muted}`}>
                  Descuento en este Concepto ($)
                </label>
                <input
                  type="number"
                  step="any"
                  min="0"
                  value={editChargeForm.descuento || ''}
                  onChange={(e) =>
                    setEditChargeForm({
                      ...editChargeForm,
                      descuento: parseFloat(e.target.value) || 0,
                    })
                  }
                  placeholder="0.00"
                  className={`w-full px-3 py-2 min-h-[44px] rounded-xl border text-sm font-semibold tabular-nums ${theme.input}`}
                />
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setEditingChargeIndex(null);
                    setEditChargeForm(null);
                  }}
                  className="his-btn-secondary px-4 py-2 min-h-[44px] text-sm cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={handleSaveEditCharge}
                  className="his-btn-primary px-4 py-2 min-h-[44px] text-sm flex items-center gap-1.5 cursor-pointer"
                >
                  <Check className="w-4 h-4" />
                  <span>Guardar Cambios</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: CORTE DE CAJA Y ARQUEO DE TURNO */}
      {showCorteModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in">
          <div
            style={{
              backgroundColor: 'var(--ms-surface)',
              borderColor: 'var(--ms-border)',
              color: 'var(--ms-text)',
            }}
            className="w-full max-w-2xl rounded-2xl border shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
          >
            {/* Header Modal */}
            <div
              style={{
                backgroundColor: 'var(--ms-surface-alt)',
                borderColor: 'var(--ms-border)',
              }}
              className="p-4 sm:p-5 border-b flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30">
                  <Calculator className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-semibold tracking-tight" style={{ color: 'var(--ms-text)' }}>
                    Corte de Caja & Arqueo de Turno
                  </h3>
                  <p className="text-xs" style={{ color: 'var(--ms-muted)' }}>
                    Conciliación de cobros, arqueo de cajón y balance por método de pago
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowCorteModal(false)}
                aria-label="Cerrar corte de caja"
                className="p-2 min-h-[40px] min-w-[40px] rounded-xl hover:bg-slate-200/70 dark:hover:bg-white/10 flex items-center justify-center cursor-pointer"
                style={{ color: 'var(--ms-muted)' }}
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Body */}
            <div className="p-5 overflow-y-auto space-y-5 text-xs">
              {/* Metadatos del Turno y Cajero */}
              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <span className="text-[10px] font-bold uppercase text-slate-500 block">Cajero(a) Activo</span>
                  <span className="font-extrabold text-slate-900 dark:text-white text-xs truncate block">
                    {currentCashier}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] font-bold uppercase text-slate-500 block">Fecha y Hora</span>
                  <span className="font-semibold text-slate-700 dark:text-slate-300">
                    {new Date().toLocaleDateString('es-MX')} {new Date().toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' })}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] font-bold uppercase text-slate-500 block">Turno Operativo</span>
                  <select
                    value={corteTurno}
                    onChange={(e) =>
                      setCorteTurno(e.target.value as 'Matutino' | 'Vespertino' | 'Nocturno' | 'Acumulado')
                    }
                    className={`mt-0.5 p-1 rounded border text-xs font-bold ${theme.input}`}
                  >
                    <option value="Matutino">Matutino (07:00 - 15:00)</option>
                    <option value="Vespertino">Vespertino (15:00 - 23:00)</option>
                    <option value="Nocturno">Nocturno (23:00 - 07:00)</option>
                    <option value="Acumulado">Jornada Acumulada</option>
                  </select>
                </div>
                <div>
                  <span className="text-[10px] font-bold uppercase text-slate-500 block">Paciente / Folio</span>
                  <span className="font-bold text-slate-900 dark:text-white truncate block">
                    {patient.nombre} (#{patient.id})
                  </span>
                </div>
              </div>

              {/* Tarjetas de Desglose por Método de Pago */}
              <div>
                <h4 className={`text-xs font-black uppercase tracking-wider mb-2.5 ${theme.text}`}>
                  Desglose de Cobranza por Método de Pago
                </h4>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="p-3 rounded-xl border border-emerald-500/30 bg-emerald-500/5">
                    <span className="text-[10px] font-extrabold uppercase text-emerald-600 dark:text-emerald-400 block">
                      Efectivo en Caja
                    </span>
                    <span className="text-lg font-mono font-black text-emerald-700 dark:text-emerald-300">
                      ${paymentsByMethod.efectivo.toFixed(2)}
                    </span>
                    <span className="text-[10px] text-slate-500 block mt-0.5">En cajón físico</span>
                  </div>

                  <div className="p-3 rounded-xl border border-blue-500/30 bg-blue-500/5">
                    <span className="text-[10px] font-extrabold uppercase text-blue-600 dark:text-blue-400 block">
                      Tarjetas Déb/Créd
                    </span>
                    <span className="text-lg font-mono font-black text-blue-700 dark:text-blue-300">
                      ${paymentsByMethod.tarjeta.toFixed(2)}
                    </span>
                    <span className="text-[10px] text-slate-500 block mt-0.5">Vouchers terminal</span>
                  </div>

                  <div className="p-3 rounded-xl border border-purple-500/30 bg-purple-500/5">
                    <span className="text-[10px] font-extrabold uppercase text-purple-600 dark:text-purple-400 block">
                      Transferencias SPEI
                    </span>
                    <span className="text-lg font-mono font-black text-purple-700 dark:text-purple-300">
                      ${paymentsByMethod.transferencia.toFixed(2)}
                    </span>
                    <span className="text-[10px] text-slate-500 block mt-0.5">Bancos confirmados</span>
                  </div>

                  <div className="p-3 rounded-xl border border-amber-500/30 bg-amber-500/5">
                    <span className="text-[10px] font-extrabold uppercase text-amber-600 dark:text-amber-400 block">
                      Aseguradora
                    </span>
                    <span className="text-lg font-mono font-black text-amber-700 dark:text-amber-300">
                      ${paymentsByMethod.aseguradora.toFixed(2)}
                    </span>
                    <span className="text-[10px] text-slate-500 block mt-0.5">Crédito/Convenio</span>
                  </div>
                </div>
              </div>

              {/* Total Cobrado Banner */}
              <div className="p-3.5 rounded-xl bg-slate-900 text-white flex flex-wrap items-center justify-between gap-3">
                <div>
                  <span className="text-[10px] uppercase tracking-wider text-slate-400 block font-bold">
                    Total Recaudado en el Turno
                  </span>
                  <span className="text-xl font-mono font-black text-emerald-400">
                    ${paymentsByMethod.totalAbonado.toFixed(2)}
                  </span>
                </div>
                <div className="text-right text-xs text-slate-300">
                  <span>Cargos totales: <strong>${totals.totalNeto.toFixed(2)}</strong></span>
                  <span className="mx-2">·</span>
                  <span>Saldo pendiente: <strong className="text-amber-400">${totals.saldoRestante.toFixed(2)}</strong></span>
                </div>
              </div>

              {/* Sección de Arqueo Físico de Efectivo */}
              <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-850 space-y-3">
                <div className="flex items-center gap-2">
                  <Wallet className="w-4 h-4 text-emerald-500" />
                  <h4 className={`text-xs font-black uppercase tracking-wider ${theme.text}`}>
                    Arqueo de Cajón Físico (Efectivo)
                  </h4>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="text-[10px] font-bold text-slate-500 block mb-1">
                      Fondo Fijo Inicial en Caja ($)
                    </label>
                    <input
                      type="number"
                      step="any"
                      value={fondoFijo}
                      onChange={(e) => setFondoFijo(e.target.value)}
                      className={`w-full p-2 rounded-lg border text-xs font-mono font-bold ${theme.input}`}
                    />
                  </div>

                  <div>
                    <label className="text-[10px] font-bold text-slate-500 block mb-1">
                      Efectivo Teórico Esperado ($)
                    </label>
                    <div className={`p-2 rounded-lg border text-xs font-mono font-black ${theme.panelAlt} text-slate-900 dark:text-white`}>
                      ${(Number(fondoFijo || 0) + paymentsByMethod.efectivo).toFixed(2)}
                    </div>
                  </div>

                  <div>
                    <label className="text-[10px] font-bold text-slate-500 block mb-1">
                      Efectivo Físico Contado ($)
                    </label>
                    <input
                      type="number"
                      step="any"
                      placeholder=""
                      value={efectivoContado}
                      onChange={(e) => setEfectivoContado(e.target.value)}
                      className={`w-full p-2 rounded-lg border text-xs font-mono font-black ${theme.input} focus:ring-2 focus:ring-emerald-500`}
                    />
                  </div>
                </div>

                {/* Resultado de la Conciliación */}
                {efectivoContado !== '' && (
                  <div className="pt-2 border-t border-slate-200 dark:border-slate-700 flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-600 dark:text-slate-300">
                      Balance de Arqueo:
                    </span>
                    {(() => {
                      const esperado = Number(fondoFijo || 0) + paymentsByMethod.efectivo;
                      const contado = Number(efectivoContado) || 0;
                      const diff = contado - esperado;
                      if (Math.abs(diff) < 0.01) {
                        return (
                          <span className="px-3 py-1 rounded-full text-xs font-black bg-emerald-500/15 text-emerald-600 border border-emerald-500/30">
                            CAJA CUADRADA ($0.00)
                          </span>
                        );
                      }
                      if (diff > 0) {
                        return (
                          <span className="px-3 py-1 rounded-full text-xs font-black bg-blue-500/15 text-blue-600 border border-blue-500/30">
                            SOBRANTE: +${diff.toFixed(2)}
                          </span>
                        );
                      }
                      return (
                        <span className="px-3 py-1 rounded-full text-xs font-black bg-rose-500/15 text-rose-600 border border-rose-500/30">
                          FALTANTE: -${Math.abs(diff).toFixed(2)}
                        </span>
                      );
                    })()}
                  </div>
                )}
              </div>
            </div>

            {/* Footer Modal */}
            <div className="p-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 flex flex-wrap items-center justify-between gap-3">
              <span className="text-[11px] text-slate-500">
                Auditoría en tiempo real vinculada a la sesión institucional.
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowCorteModal(false)}
                  className="px-3 py-2 rounded-lg text-xs font-bold text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-800 transition"
                >
                  Cerrar
                </button>
                <button
                  type="button"
                  onClick={handlePrintCorte}
                  className="px-4 py-2 rounded-lg text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white shadow-sm flex items-center gap-1.5 transition"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Imprimir Ticket de Corte</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
