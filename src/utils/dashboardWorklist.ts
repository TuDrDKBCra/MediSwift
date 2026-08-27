import type { Patient, Med } from '../types';
import type { PharmacyRequest } from '../types/pharmacy';
import type { AppSection } from '../constants/navigation';
import { isAnulado } from './auditLog';
import { financeSnapshot } from './patientSearch';
import { isPrivateConsultation } from './patientFolio';

export type WorkUrgency = 'high' | 'medium' | 'low';

export interface DashboardWorkItem {
  id: string;
  label: string;
  count: number;
  amount?: number;
  hint: string;
  section: AppSection;
  urgency: WorkUrgency;
}

const HONORARIO_RE = /honorario|m[eé]dico|cirujano|anestesi|doctora?|especialista/i;

function activePatients(patients: Patient[]): Patient[] {
  return patients.filter((p) => !isAnulado(p) && p.estado !== 'Alta');
}

export function formatMxn(n: number): string {
  return new Intl.NumberFormat('es-MX', {
    style: 'currency',
    currency: 'MXN',
    maximumFractionDigits: 0,
  }).format(n || 0);
}

export function buildDashboardWorklist(opts: {
  patients: Patient[];
  pharmacyRequests?: PharmacyRequest[];
  medStock?: Med[];
}): DashboardWorkItem[] {
  const live = activePatients(opts.patients);
  const items: DashboardWorkItem[] = [];

  let insurerCount = 0;
  let insurerAmount = 0;
  let privateCount = 0;
  let privateAmount = 0;
  let honorarioCount = 0;
  let honorarioAmount = 0;
  let missingHc = 0;
  let pendingAuth = 0;

  for (const p of live) {
    const snap = financeSnapshot(p);
    if (snap.pending) {
      if (isPrivateConsultation(p.aseguradora)) {
        privateCount += 1;
        privateAmount += snap.saldoPorPagar;
      } else {
        insurerCount += 1;
        insurerAmount += snap.saldoPorPagar;
      }
    }
    const honorarios = (p.finanzas?.cargos || []).filter((c) => HONORARIO_RE.test(c.concepto || ''));
    if (honorarios.length && snap.pending) {
      honorarioCount += 1;
      honorarioAmount += honorarios.reduce((s, c) => s + Number(c.monto || 0), 0);
    }
    if (!p.historiaClinicaCompleta) missingHc += 1;
    if (p.estado === 'Pendiente de autorización' || p.estado === 'Espera Aseguradora') pendingAuth += 1;
  }

  const pharm = (opts.pharmacyRequests || []).filter(
    (r) => r.status === 'pendiente' || r.status === 'aceptada',
  );
  const consumibleItems = pharm.reduce((s, r) => s + (r.items || []).reduce((n, i) => n + (i.cantidad || 1), 0), 0);

  const lowStock = (opts.medStock || []).filter((m) => {
    const min = Number(m.stockMinimo || 0);
    return min > 0 && Number(m.stock || 0) <= min;
  }).length;

  const push = (item: DashboardWorkItem) => {
    if (item.count > 0) items.push(item);
  };

  push({
    id: 'cobro-aseguradora',
    label: 'Cobros a aseguradoras',
    count: insurerCount,
    amount: insurerAmount,
    hint: 'Cuentas con saldo por tramitar o cobrar',
    section: 'aseguradoras',
    urgency: insurerAmount > 0 ? 'high' : 'medium',
  });
  push({
    id: 'cobro-particular',
    label: 'Pagos de particulares',
    count: privateCount,
    amount: privateAmount,
    hint: 'Saldos pendientes de consulta privada',
    section: 'pacientes',
    urgency: 'high',
  });
  push({
    id: 'honorarios',
    label: 'Honorarios médicos pendientes',
    count: honorarioCount,
    amount: honorarioAmount,
    hint: 'Cargos de médicos / cirujanos sin liquidar',
    section: 'pacientes',
    urgency: 'medium',
  });
  push({
    id: 'consumibles',
    label: 'Consumibles / farmacia',
    count: pharm.length,
    amount: consumibleItems,
    hint: consumibleItems ? `${consumibleItems} pieza(s) por surtir` : 'Solicitudes por despachar',
    section: 'farmacia',
    urgency: 'high',
  });
  push({
    id: 'stock',
    label: 'Inventario bajo mínimo',
    count: lowStock,
    hint: 'Reponer existencias',
    section: 'farmacia',
    urgency: 'medium',
  });
  push({
    id: 'autorizacion',
    label: 'Autorizaciones pendientes',
    count: pendingAuth,
    hint: 'Pases médicos o convenios por autorizar',
    section: 'urgencias',
    urgency: 'high',
  });
  push({
    id: 'hc',
    label: 'Historias clínicas incompletas',
    count: missingHc,
    hint: 'Falta nota médica inicial NOM-004',
    section: 'urgencias',
    urgency: 'medium',
  });

  const rank = { high: 0, medium: 1, low: 2 };
  items.sort((a, b) => rank[a.urgency] - rank[b.urgency] || b.count - a.count);
  return items;
}
