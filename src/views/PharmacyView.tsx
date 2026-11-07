import { useRef, useState, useMemo, useCallback, useEffect } from 'react';
import type { Med, Theme } from '../types';
import { HisPanel } from '../components/ui/HisPanel';
import { getStockLevel } from '../utils/stockLevel';
import { parsePharmacyExcelWithReport, type PharmacyImportReport } from '../utils/pharmacyImport';
import { Upload, Search, AlertTriangle, Package, Printer, X } from '../constants/icons';
import { ShoppingCart } from 'lucide-react';
import { PharmacyRequestsPanel } from '../components/pharmacy/PharmacyRequestsPanel';
import type { PharmacyRequest } from '../types/pharmacy';
import { evaluateLotStatus, getExpiringLotsAlert } from '../services/pharmacy/inventoryAlertEngine.ts';
import { INVENTORY_DOC_ID } from '../constants/brandMeta';
import {
  HOSPITAL_NAME,
  HOSPITAL_TAGLINE,
  HOSPITAL_ADDRESS,
  HOSPITAL_PHONE,
  HOSPITAL_LOGO_BASE64,
  HOSPITAL_LEGAL_NOTE,
} from '../constants/hospitalBranding';
import { openUrlPreview } from '../utils/filePreview';
import { escapeHtml, buildPrintToolbar } from '../utils/clinicalPrint';
import { logClinicalEvent } from '../services/clinicalAuditService';
import { tenantService } from '../services/tenantService';
import { idbGetSetting, idbSetSetting, persistMultiLayerSetting, fetchSettingFromCloudOrIdb } from '../services/persistentSettingsService';
import {
  resolveActivePrintBranding,
  buildConfigurableWatermarkHtml,
  buildConfigurableTopMarginHtml,
  buildConfigurableFooterHtml,
} from '../types/printConfig';

interface Props {
  theme: Theme;
  medStock: Med[];
  loading: boolean;
  onUpdateMed: (med: Med) => Promise<void>;
  onImportMeds: (meds: Omit<Med, 'id'>[]) => Promise<void>;
  readOnly?: boolean;
  pharmacyRequests?: PharmacyRequest[];
  requestsLoading?: boolean;
  onAcceptRequest?: (request: PharmacyRequest, notes?: string) => Promise<void>;
  onRejectRequest?: (request: PharmacyRequest, notes?: string) => Promise<void>;
  onCancelRequest?: (request: PharmacyRequest, notes?: string) => Promise<void>;
  onDispatchRequest?: (request: PharmacyRequest, options?: { adminOverride?: boolean }) => Promise<void>;
  onNotify?: (text: string, type?: 'success' | 'error' | 'warning') => void;
  userRole?: string;
  onNavigateToPurchases?: () => void;
}

/** Código internacional / ATC (usa codigo del inventario). */
function medInternationalCode(med: Med): string {
  const atc = (med as { codigoAtc?: string }).codigoAtc;
  return (atc || med.codigo || '—').toString();
}

function parseExpirationDays(fecha?: string): number | null {
  if (!fecha) return null;
  const status = evaluateLotStatus(fecha);
  return status.daysRemaining;
}

function getExpirationBadge(fecha?: string) {
  if (!fecha) return null;
  const status = evaluateLotStatus(fecha);
  if (status.isExpired) {
    return {
      label: `Vencido (${Math.abs(status.daysRemaining)}d)`,
      badge: 'bg-red-700 text-white font-bold animate-pulse',
      level: 'vencido',
      status,
    };
  }
  if (status.isNearExpiration) {
    return {
      label: `Próximo a caducar (${status.daysRemaining}d)`,
      badge: 'bg-red-600 text-white font-bold',
      level: 'critico',
      status,
    };
  }
  if (status.isExpiringSoon) {
    return {
      label: `Por caducar (${status.daysRemaining}d)`,
      badge: 'bg-amber-500 text-slate-950 font-bold',
      level: 'proximo',
      status,
    };
  }
  return {
    label: `Vigente (${status.daysRemaining}d)`,
    badge: 'bg-emerald-600/20 text-emerald-400 border border-emerald-500/30',
    level: 'vigente',
    status,
  };
}

export function PharmacyView({
  theme,
  medStock,
  loading,
  onUpdateMed,
  onImportMeds,
  readOnly,
  pharmacyRequests = [],
  requestsLoading,
  onAcceptRequest,
  onRejectRequest,
  onCancelRequest,
  onDispatchRequest,
  onNotify,
  userRole,
  onNavigateToPurchases,
}: Props) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [importing, setImporting] = useState(false);
  const [importReport, setImportReport] = useState<PharmacyImportReport | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editStock, setEditStock] = useState('');
  const [savingStockId, setSavingStockId] = useState<string | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(search);
    }, 180);
    return () => window.clearTimeout(timer);
  }, [search]);

  // Umbral configurable por usuario de farmacia (aislado por clínica/tenant e imborrable)
  const [alertDaysThreshold, setAlertDaysThreshold] = useState<number>(() => {
    const tid = tenantService.getActiveTenant().id;
    const scoped = localStorage.getItem(`mediswift_pharmacy_alert_days:${tid}`);
    if (scoped) return Number(scoped) || 30;
    const saved = localStorage.getItem('mediswift_pharmacy_alert_days');
    return saved ? Number(saved) || 30 : 30;
  });

  // Rehidratación asíncrona desde IndexedDB o Firestore al montar o cambiar de sede
  useEffect(() => {
    let active = true;
    const tid = tenantService.getActiveTenant().id;
    void (async () => {
      const idbVal = await idbGetSetting<number>(`mediswift_pharmacy_alert_days:${tid}`);
      if (active && typeof idbVal === 'number' && idbVal > 0) {
        setAlertDaysThreshold(idbVal);
        localStorage.setItem(`mediswift_pharmacy_alert_days:${tid}`, String(idbVal));
        return;
      }
      const cloudVal = await fetchSettingFromCloudOrIdb<{ alertDaysThreshold?: number }>({
        localKey: `mediswift_pharmacy_alert_days:${tid}`,
        firestoreDocId: `pharmacy_config_${tid}`,
        extractFromFirestore: (d) => (typeof d.alertDaysThreshold === 'number' ? { alertDaysThreshold: d.alertDaysThreshold } : null),
      });
      if (active && cloudVal?.alertDaysThreshold) {
        setAlertDaysThreshold(cloudVal.alertDaysThreshold);
        localStorage.setItem(`mediswift_pharmacy_alert_days:${tid}`, String(cloudVal.alertDaysThreshold));
        void idbSetSetting(`mediswift_pharmacy_alert_days:${tid}`, cloudVal.alertDaysThreshold);
      }
    })();

    const handleTenantSwitch = () => {
      const newTid = tenantService.getActiveTenant().id;
      const scoped = localStorage.getItem(`mediswift_pharmacy_alert_days:${newTid}`);
      if (scoped) {
        setAlertDaysThreshold(Number(scoped) || 30);
      }
      void (async () => {
        const idbVal = await idbGetSetting<number>(`mediswift_pharmacy_alert_days:${newTid}`);
        if (typeof idbVal === 'number' && idbVal > 0) {
          setAlertDaysThreshold(idbVal);
        }
      })();
    };

    window.addEventListener('mediswift_tenant_changed', handleTenantSwitch);
    return () => {
      active = false;
      window.removeEventListener('mediswift_tenant_changed', handleTenantSwitch);
    };
  }, []);

  const handleThresholdChange = (days: number) => {
    const tid = tenantService.getActiveTenant().id;
    setAlertDaysThreshold(days);
    localStorage.setItem(`mediswift_pharmacy_alert_days:${tid}`, String(days));
    localStorage.setItem('mediswift_pharmacy_alert_days', String(days));
    void idbSetSetting(`mediswift_pharmacy_alert_days:${tid}`, days);
    void persistMultiLayerSetting({
      localKey: `mediswift_pharmacy_alert_days:${tid}`,
      firestoreDocId: `pharmacy_config_${tid}`,
      value: {
        alertDaysThreshold: days,
        tenantId: tid,
        updatedAt: new Date().toISOString(),
      },
    });
    onNotify?.(`Umbral de alerta de caducidad configurado a ${days} días`, 'success');
  };

  const [activeFilter, setActiveFilter] = useState<'all' | 'expired' | 'near' | 'soon' | 'low' | 'controlled'>('all');

  useEffect(() => {
    const handleSetFilter = (e: Event) => {
      const customEvent = e as CustomEvent<string>;
      if (customEvent.detail) {
        setActiveFilter(customEvent.detail as typeof activeFilter);
      }
    };
    window.addEventListener('mediswift:set-pharmacy-filter', handleSetFilter);
    return () => window.removeEventListener('mediswift:set-pharmacy-filter', handleSetFilter);
  }, []);

  const alerts = useMemo(() => getExpiringLotsAlert(medStock), [medStock]);

  const stats = useMemo(() => {
    let outCount = 0;
    let controlledCount = 0;

    for (const m of medStock) {
      if (m.stock <= 0) outCount++;
      if (m.esControlado) controlledCount++;
    }

    return {
      total: medStock.length,
      expired: alerts.expired.length,
      nearExpiration: alerts.nearExpiration.length,
      expiringSoon: alerts.expiringSoon.length,
      bajo: alerts.lowStock.length,
      agotado: outCount,
      controlados: controlledCount,
    };
  }, [medStock, alerts]);

  const filtered = useMemo(() => {
    let list = medStock;

    if (activeFilter === 'expired') {
      const ids = new Set(alerts.expired.map((m) => m.id));
      list = list.filter((m) => ids.has(m.id));
    } else if (activeFilter === 'near') {
      const ids = new Set(alerts.nearExpiration.map((m) => m.id));
      list = list.filter((m) => ids.has(m.id));
    } else if (activeFilter === 'soon') {
      const ids = new Set(alerts.expiringSoon.map((m) => m.id));
      list = list.filter((m) => ids.has(m.id));
    } else if (activeFilter === 'low') {
      const ids = new Set(alerts.lowStock.map((m) => m.id));
      list = list.filter((m) => ids.has(m.id) || m.stock <= 0);
    } else if (activeFilter === 'controlled') {
      list = list.filter((m) => m.esControlado);
    }

    const q = debouncedSearch.toLowerCase().trim();
    if (!q) return list;
    return list.filter((m) => {
      const code = medInternationalCode(m).toLowerCase();
      return (
        m.nombre.toLowerCase().includes(q) ||
        code.includes(q) ||
        m.codigo.toLowerCase().includes(q) ||
        (m.lote ?? '').toLowerCase().includes(q) ||
        (m.categoria ?? '').toLowerCase().includes(q) ||
        (m.presentacion ?? '').toLowerCase().includes(q)
      );
    });
  }, [medStock, debouncedSearch, activeFilter, alerts]);

  const handleImport = async (file: File) => {
    setImporting(true);
    setImportReport(null);
    try {
      const buffer = await file.arrayBuffer();
      const report = await parsePharmacyExcelWithReport(buffer);
      setImportReport(report);
      await onImportMeds(report.meds);
      void logClinicalEvent('pharmacy_stock_adjust', 'farmacia', 'excel_import', {
        fileName: file.name,
        totalImported: report.meds.length,
        warningsCount: report.warnings.length,
        detectedHeaders: report.detectedHeaders,
      });
      onNotify?.(
        `Importados ${report.meds.length} medicamentos (${report.detectedHeaders.length} columnas validadas). Sincronización en tiempo real activa.`,
        report.warnings.length > 0 ? 'warning' : 'success',
      );
    } catch (e) {
      onNotify?.(e instanceof Error ? e.message : 'Error al importar Excel', 'error');
    } finally {
      setImporting(false);
    }
  };

  const saveStock = useCallback(
    async (med: Med) => {
      const n = Number(editStock);
      if (!Number.isFinite(n) || n < 0 || !Number.isInteger(n)) {
        onNotify?.('Ingrese una cantidad válida (número entero ≥ 0)', 'error');
        return;
      }
      setSavingStockId(med.id);
      try {
        await onUpdateMed({ ...med, stock: n });
        void logClinicalEvent('pharmacy_stock_adjust', 'farmacia', med.id, {
          medicamento: med.nombre,
          codigo: med.codigo,
          stockAnterior: med.stock,
          stockNuevo: n,
        });
        setEditingId(null);
        onNotify?.(`Stock actualizado: ${med.nombre} → ${n} ${med.unidad}`);
      } catch (e) {
        console.error(e);
        onNotify?.(e instanceof Error ? e.message : 'No se pudo guardar el stock', 'error');
      } finally {
        setSavingStockId(null);
      }
    },
    [editStock, onUpdateMed, onNotify],
  );

  return (
    <div className="space-y-4 max-w-7xl mx-auto">
      {/* Stat cards con alertas de caducidad y stock en la cabecera */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        <div className="his-panel p-4 flex items-center gap-3">
          <Package className="w-8 h-8 text-mdc-blue" strokeWidth={1.5} />
          <div>
            <div className="text-2xl font-black text-mdc-blue">{stats.total}</div>
            <div className={`text-xs uppercase font-bold ${theme.muted}`}>Productos</div>
          </div>
        </div>

        <div className={`his-panel p-4 flex items-center gap-3 ${stats.expired > 0 ? 'ring-2 ring-red-500 bg-red-500/5' : ''}`}>
          <AlertTriangle className={`w-8 h-8 ${stats.expired > 0 ? 'text-red-600 animate-bounce' : 'text-slate-400'}`} strokeWidth={1.5} />
          <div>
            <div className={`text-2xl font-black ${stats.expired > 0 ? 'text-red-600' : 'text-slate-400'}`}>{stats.expired}</div>
            <div className={`text-xs uppercase font-bold ${stats.expired > 0 ? 'text-red-600' : theme.muted}`}>Lotes Vencidos</div>
          </div>
        </div>

        <div className={`his-panel p-4 flex items-center gap-3 ${stats.nearExpiration > 0 ? 'ring-2 ring-red-400 bg-red-400/5' : ''}`}>
          <AlertTriangle className={`w-8 h-8 ${stats.nearExpiration > 0 ? 'text-red-500 animate-pulse' : 'text-slate-400'}`} strokeWidth={1.5} />
          <div>
            <div className={`text-2xl font-black ${stats.nearExpiration > 0 ? 'text-red-500' : 'text-slate-400'}`}>{stats.nearExpiration}</div>
            <div className={`text-xs uppercase font-bold ${stats.nearExpiration > 0 ? 'text-red-500' : theme.muted}`}>Próximo a caducar (≤15d)</div>
          </div>
        </div>

        <div className={`his-panel p-4 flex items-center gap-3 ${stats.expiringSoon > 0 ? 'ring-1 ring-amber-500 bg-amber-500/5' : ''}`}>
          <AlertTriangle className={`w-8 h-8 ${stats.expiringSoon > 0 ? 'text-amber-500' : 'text-slate-400'}`} strokeWidth={1.5} />
          <div>
            <div className={`text-2xl font-black ${stats.expiringSoon > 0 ? 'text-amber-500' : 'text-slate-400'}`}>{stats.expiringSoon}</div>
            <div className={`text-xs uppercase font-bold ${stats.expiringSoon > 0 ? 'text-amber-500' : theme.muted}`}>Por caducar (≤90d)</div>
          </div>
        </div>

        <div className={`his-panel p-4 flex items-center gap-3 ${stats.bajo > 0 ? 'ring-1 ring-orange-400 bg-orange-400/5' : ''}`}>
          <Package className={`w-8 h-8 ${stats.bajo > 0 ? 'text-orange-500' : 'text-purple-600'}`} strokeWidth={1.5} />
          <div>
            <div className={`text-2xl font-black ${stats.bajo > 0 ? 'text-orange-500' : 'text-purple-600'}`}>{stats.bajo > 0 ? stats.bajo : stats.controlados}</div>
            <div className={`text-xs uppercase font-bold ${theme.muted}`}>{stats.bajo > 0 ? 'Stock Bajo' : 'Controlados'}</div>
          </div>
        </div>
      </div>

      <PharmacyRequestsPanel
        theme={theme}
        requests={pharmacyRequests}
        loading={requestsLoading}
        medStock={medStock}
        readOnly={readOnly || (!onAcceptRequest && !onDispatchRequest && !onRejectRequest && !onCancelRequest)}
        onAccept={onAcceptRequest ?? (async () => {})}
        onReject={onRejectRequest}
        onCancel={onCancelRequest}
        onDispatch={onDispatchRequest ?? (async () => {})}
        userRole={userRole}
      />

      <HisPanel
        title="Inventario farmacia hospitalaria"
        subtitle={`Lista con código internacional / ATC — ${INVENTORY_DOC_ID}`}
        actions={
          !readOnly && (
            <>
              <input
                ref={fileRef}
                type="file"
                accept=".xlsx,.xls"
                className="hidden"
                onChange={(e) => e.target.files?.[0] && handleImport(e.target.files[0])}
              />
              <button
                type="button"
                className="his-btn-secondary"
                onClick={() => {
                  openUrlPreview(
                    '/data/Plantilla_Inventario_Farmacia_MediSwift.xlsx',
                    'Plantilla_Inventario_Farmacia_MediSwift.xlsx',
                    'Plantilla inventario farmacia',
                  ).catch((e: unknown) => {
                    console.error(e);
                    onNotify?.('No se pudo abrir la vista previa de la plantilla.', 'error');
                  });
                }}
              >
                Vista previa plantilla
              </button>
              <button
                type="button"
                onClick={() => {
                  const win = window.open('', '_blank');
                  if (!win) return;
                  const expired = medStock.filter((m) => {
                    const d = parseExpirationDays(m.fechaCaducidad);
                    return d !== null && d <= alertDaysThreshold;
                  });
                  const branding = resolveActivePrintBranding();
                  win.document.write(`<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8" />
  <title>Reporte de Inventario de Farmacia — ${escapeHtml(branding.name)}</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; padding: ${branding.isCompact ? '12px' : branding.isPreprinted ? '0 16px 16px 16px' : '20px'}; color: #0f172a; position: relative; }
    .header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      border-bottom: 2.5px solid ${branding.accentColor || '#1F4E79'};
      padding-bottom: 10px;
      margin-bottom: 16px;
      gap: 14px;
    }
    .header-left {
      display: flex;
      align-items: center;
      gap: 12px;
    }
    .hosp-logo {
      height: 52px;
      width: auto;
      max-width: 190px;
      object-fit: contain;
      display: block;
    }
    .hosp-info h1 {
      font-size: 13pt;
      font-weight: 900;
      color: ${branding.accentColor || '#1F4E79'};
      margin: 0;
      text-transform: uppercase;
      line-height: 1.15;
    }
    .hosp-info p {
      font-size: 8pt;
      color: #475569;
      margin: 2px 0 0 0;
      font-weight: 600;
    }
    .header-right { text-align: right; }
    .title { font-size: 12pt; font-weight: 800; color: #0f172a; text-transform: uppercase; }
    .stats { display: flex; justify-content: space-around; background: #f8fafc; border: 1px solid #cbd5e1; border-radius: 8px; padding: 10px; margin-bottom: 16px; }
    .stat-item { text-align: center; }
    .stat-val { font-size: 13pt; font-weight: 800; color: ${branding.accentColor || '#1F4E79'}; }
    .stat-lbl { font-size: 7.5pt; color: #64748b; text-transform: uppercase; }
    table { width: 100%; border-collapse: collapse; font-size: 8pt; }
    th { text-align: left; background: #f1f5f9; padding: 5px 6px; border-bottom: 2px solid #cbd5e1; font-size: 7pt; text-transform: uppercase; }
    td { padding: 5px 6px; border-bottom: 1px solid #e2e8f0; }
    .badge-vencido { color: #dc2626; font-weight: bold; background: #fee2e2; }
    .badge-alerta { color: #d97706; font-weight: bold; background: #fef3c7; }
    @media print {
      body { padding: 0; }
      .no-print { display: none !important; }
    }
  </style>
</head>
<body>
  ${buildPrintToolbar('Inventario de Farmacia y Caducidades')}
  ${buildConfigurableTopMarginHtml(branding)}
  ${buildConfigurableWatermarkHtml(branding)}

  <div class="header">
    <div class="header-left">
      ${branding.showLogo && branding.logoUrl ? `<img src="${branding.logoUrl}" alt="${escapeHtml(branding.name)}" class="hosp-logo" />` : ''}
      <div class="hosp-info">
        <h1>${escapeHtml(branding.name)}</h1>
        <p>${escapeHtml(branding.subtitle || '')}</p>
      </div>
    </div>
    <div class="header-right">
      <div class="title" style="color:${branding.accentColor || '#1F4E79'};">Inventario de Farmacia y Caducidades</div>
      <div style="font-size:7.5pt;color:#64748b;margin-top:2px;">Emisión: ${new Date().toLocaleDateString('es-MX')} ${new Date().toLocaleTimeString('es-MX')} · Alerta: ≤${alertDaysThreshold} días · Sede: ${escapeHtml(branding.name)}</div>
    </div>
  </div>

  <div class="stats">
    <div class="stat-item"><div class="stat-val">${medStock.length}</div><div class="stat-lbl">Total Medicamentos</div></div>
    <div class="stat-item"><div class="stat-val" style="color:#dc2626;">${expired.length}</div><div class="stat-lbl">En Riesgo / Caducados</div></div>
    <div class="stat-item"><div class="stat-val">${medStock.reduce((s, m) => s + (m.stock || 0), 0)}</div><div class="stat-lbl">Unidades en Existencia</div></div>
  </div>

  <table>
    <thead>
      <tr>
        <th>Cód / ATC</th>
        <th>Medicamento</th>
        <th>Presentación</th>
        <th>Categoría</th>
        <th>Lote</th>
        <th>Caducidad</th>
        <th>Días</th>
        <th>Stock</th>
      </tr>
    </thead>
    <tbody>
      ${medStock.map((m) => {
        const d = parseExpirationDays(m.fechaCaducidad);
        const cls = d !== null && d <= 0 ? 'badge-vencido' : d !== null && d <= alertDaysThreshold ? 'badge-alerta' : '';
        return `
          <tr class="${cls}">
            <td style="font-family:monospace;">${escapeHtml(medInternationalCode(m))}</td>
            <td><strong>${escapeHtml(m.nombre)}</strong> ${m.esControlado ? '💊 [Controlado]' : ''}</td>
            <td>${escapeHtml(m.presentacion)}</td>
            <td>${escapeHtml(m.categoria)}</td>
            <td>${escapeHtml(m.lote || '—')}</td>
            <td>${escapeHtml(m.fechaCaducidad || '—')}</td>
            <td>${d !== null ? `${d}d` : '—'}</td>
            <td><strong>${m.stock}</strong> ${escapeHtml(m.unidad || 'uds')}</td>
          </tr>
        `;
      }).join('')}
    </tbody>
  </table>

  ${buildConfigurableFooterHtml({ branding })}
</body>
</html>`);
                  win.document.close();
                }}
                className="his-btn-secondary"
                title="Imprimir reporte oficial de existencias y caducidades"
              >
                <Printer className="w-4 h-4" strokeWidth={1.75} />
                <span>Imprimir Reporte</span>
              </button>
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                disabled={importing}
                className="his-btn-secondary"
              >
                <Upload className="w-4 h-4" strokeWidth={1.75} />
                {importing ? 'Importando…' : 'Importar Excel'}
              </button>
              {onNavigateToPurchases && (
                <button
                  type="button"
                  onClick={onNavigateToPurchases}
                  className="his-btn-secondary"
                  title="Ir a órdenes de compra y abastecimiento de insumos"
                >
                  <ShoppingCart className="w-4 h-4 text-emerald-600 dark:text-emerald-400" strokeWidth={1.75} />
                  <span>Compras / Proveedores</span>
                </button>
              )}
            </>
          )
        }
      >
        {/* Controles de umbral de caducidad y filtros rápidos */}
        <div className="mb-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-xl bg-slate-100 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-xs">
            <div className="flex items-center gap-2 font-bold text-slate-700 dark:text-slate-200">
              <span>🔔 Días de alerta de caducidad:</span>
              <div className="inline-flex rounded-lg border border-slate-300 dark:border-slate-600 p-0.5 bg-white dark:bg-slate-900">
                {[7, 15, 30, 60, 90].map((days) => (
                  <button
                    key={days}
                    type="button"
                    onClick={() => handleThresholdChange(days)}
                    className={`px-2.5 py-1 rounded-md text-xs font-bold transition ${
                      alertDaysThreshold === days
                        ? 'bg-mdc-teal text-slate-950 shadow-sm'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {days}d
                  </button>
                ))}
              </div>
            </div>

            {/* Chips de filtro */}
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setActiveFilter('all')}
                className={`px-2.5 py-1 rounded-lg font-bold text-xs transition ${
                  activeFilter === 'all'
                    ? 'bg-mdc-blue text-white shadow-sm'
                    : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
                }`}
              >
                Todos ({stats.total})
              </button>
              <button
                type="button"
                onClick={() => setActiveFilter('expired')}
                className={`px-2.5 py-1 rounded-lg font-bold text-xs transition flex items-center gap-1 ${
                  activeFilter === 'expired'
                    ? 'bg-red-600 text-white shadow-sm'
                    : 'bg-red-500/10 text-red-500 hover:bg-red-500/20'
                }`}
              >
                Vencidos ({stats.expired})
              </button>
              <button
                type="button"
                onClick={() => setActiveFilter('near')}
                className={`px-2.5 py-1 rounded-lg font-bold text-xs transition flex items-center gap-1 ${
                  activeFilter === 'near'
                    ? 'bg-red-500 text-white shadow-sm'
                    : 'bg-red-500/10 text-red-400 hover:bg-red-500/20'
                }`}
              >
                Próximo a caducar ({stats.nearExpiration})
              </button>
              <button
                type="button"
                onClick={() => setActiveFilter('soon')}
                className={`px-2.5 py-1 rounded-lg font-bold text-xs transition flex items-center gap-1 ${
                  activeFilter === 'soon'
                    ? 'bg-amber-500 text-slate-950 shadow-sm'
                    : 'bg-amber-500/10 text-amber-500 hover:bg-amber-500/20'
                }`}
              >
                Por caducar ({stats.expiringSoon})
              </button>
              <button
                type="button"
                onClick={() => setActiveFilter('low')}
                className={`px-2.5 py-1 rounded-lg font-bold text-xs transition ${
                  activeFilter === 'low'
                    ? 'bg-orange-500 text-white shadow-sm'
                    : 'bg-orange-500/10 text-orange-500 hover:bg-orange-500/20'
                }`}
              >
                Stock bajo ({stats.bajo + stats.agotado})
              </button>
              <button
                type="button"
                onClick={() => setActiveFilter('controlled')}
                className={`px-2.5 py-1 rounded-lg font-bold text-xs transition ${
                  activeFilter === 'controlled'
                    ? 'bg-purple-600 text-white shadow-sm'
                    : 'bg-purple-500/10 text-purple-500 hover:bg-purple-500/20'
                }`}
              >
                Controlados ({stats.controlados})
              </button>
            </div>
          </div>

          {importReport && (
            <div className={`p-3 rounded-xl border text-xs space-y-1.5 ${importReport.warnings.length > 0 ? 'border-amber-500/50 bg-amber-500/10 text-amber-800 dark:text-amber-200' : 'border-emerald-500/50 bg-emerald-500/10 text-emerald-800 dark:text-emerald-200'}`}>
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold">
                  ✓ Validación de Excel completada: {importReport.meds.length} medicamentos procesados · Encabezados detectados: [{importReport.detectedHeaders.join(', ')}]
                </span>
                <button
                  type="button"
                  onClick={() => setImportReport(null)}
                  className="p-1 rounded hover:bg-black/10"
                  title="Cerrar aviso"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              {importReport.warnings.length > 0 && (
                <ul className="list-disc pl-4 space-y-0.5 text-[11px]">
                  {importReport.warnings.slice(0, 5).map((w, idx) => (
                    <li key={idx}>{w}</li>
                  ))}
                  {importReport.warnings.length > 5 && (
                    <li>…y {importReport.warnings.length - 5} avisos adicionales.</li>
                  )}
                </ul>
              )}
            </div>
          )}

          <div className="relative">
            <Search className={`absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 ${theme.muted}`} />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && search.trim()) {
                  setDebouncedSearch(search);
                  const q = search.toLowerCase().trim();
                  const exact = medStock.find(
                    (m) =>
                      m.codigo.toLowerCase() === q ||
                      medInternationalCode(m).toLowerCase() === q ||
                      (m.lote ?? '').toLowerCase() === q,
                  );
                  if (exact && !readOnly) {
                    setEditingId(exact.id);
                    setEditStock(String(exact.stock));
                    onNotify?.(`Lector de barras: ${exact.nombre} (${exact.stock} ${exact.unidad})`, 'success');
                  }
                }
              }}
              placeholder="Buscar o escanear código de barras USB/cámara (ATC, lote, nombre, presentación)…"
              className={`w-full pl-10 pr-4 py-2.5 text-sm border rounded-lg ${theme.input}`}
            />
            <p className={`text-[11px] mt-1.5 ${theme.muted}`}>
              {filtered.length} de {medStock.length} medicamentos · Listo para lector de código de barras USB / cámara
              {debouncedSearch.trim() ? ` · filtro: “${debouncedSearch.trim()}”` : ''}
              {activeFilter !== 'all' ? ` · vista filtrada` : ''}
            </p>
          </div>
        </div>

        {loading ? (
          <p className={theme.muted}>Cargando inventario…</p>
        ) : (
          <>
            {/* Vista Móvil: Tarjetas Compactas sin scroll horizontal roto (< md) */}
            <div className="grid grid-cols-1 gap-2.5 md:hidden">
              {filtered.map((med) => {
                const stock = getStockLevel(med.stock);
                const code = medInternationalCode(med);
                const expBadge = getExpirationBadge(med.fechaCaducidad);
                return (
                  <div
                    key={med.id}
                    className={`p-3 rounded-xl border ${theme.border} ${theme.panelAlt} space-y-2 shadow-2xs`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="font-mono text-[11px] font-bold px-1.5 py-0.5 rounded bg-mdc-blue/10 text-mdc-blue">
                            {code}
                          </span>
                          {med.esControlado && (
                            <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-purple-500/15 text-purple-600">
                              💊 Controlado
                            </span>
                          )}
                        </div>
                        <div className="font-bold text-sm mt-1 leading-snug">{med.nombre}</div>
                        <div className={`text-xs ${theme.muted}`}>
                          {med.presentacion} · {med.categoria || 'General'}
                        </div>
                      </div>
                      <span
                        className={`shrink-0 inline-flex flex-col items-end px-2.5 py-1 rounded-lg border text-xs font-bold ${stock.badge}`}
                      >
                        <span>
                          {med.stock} {med.unidad}
                        </span>
                        <span className="text-[10px] font-normal">{stock.label}</span>
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-slate-200/60 dark:border-slate-800 text-xs">
                      <div className="space-x-2">
                        {med.lote && (
                          <span>
                            Lote: <strong className="font-mono">{med.lote}</strong>
                          </span>
                        )}
                        {med.ubicacion && <span className={theme.muted}>📍 {med.ubicacion}</span>}
                      </div>
                      {expBadge && (
                        <span className={`px-2 py-0.5 rounded text-[10px] ${expBadge.badge}`}>{expBadge.label}</span>
                      )}
                    </div>

                    {!readOnly && (
                      <div className="pt-1 flex items-center justify-end gap-2">
                        {editingId === med.id ? (
                          <div className="flex items-center gap-1.5 w-full">
                            <input
                              type="number"
                              inputMode="numeric"
                              value={editStock}
                              onChange={(e) => setEditStock(e.target.value)}
                              className={`flex-1 px-2.5 py-1.5 border rounded-lg text-sm ${theme.input}`}
                            />
                            <button
                              type="button"
                              onClick={() => saveStock(med)}
                              disabled={savingStockId === med.id}
                              className="his-btn-primary text-xs px-3 py-1.5 min-h-[40px]"
                            >
                              {savingStockId === med.id ? '…' : 'Guardar'}
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingId(null)}
                              className="his-btn-secondary text-xs px-2.5 py-1.5 min-h-[40px]"
                            >
                              ✕
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              setEditingId(med.id);
                              setEditStock(String(med.stock));
                            }}
                            className="his-btn-secondary text-xs px-3 py-1.5 min-h-[40px]"
                          >
                            Ajustar existencia
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
              {filtered.length === 0 && (
                <p className={`text-center py-6 text-sm ${theme.muted}`}>Sin coincidencias en el inventario.</p>
              )}
            </div>

            {/* Vista Tablet/Escritorio: Tabla Completa (≥ md) */}
            <div className="hidden md:block his-table-wrap">
              <table className="w-full text-sm min-w-[640px]">
                <thead>
                  <tr className={`text-left text-[10px] uppercase tracking-wide ${theme.muted} border-b ${theme.border}`}>
                    <th className="py-2 pr-3">Código ATC / int.</th>
                    <th className="py-2 pr-3">Medicamento</th>
                    <th className="py-2 pr-3">Presentación</th>
                    <th className="py-2 pr-3">Lote / Caducidad</th>
                    <th className="py-2 pr-3 text-center">Estado Caducidad</th>
                    <th className="py-2 pr-3 text-center">Existencia</th>
                    <th className="py-2 pr-3">Ubicación</th>
                    {!readOnly && <th className="py-2">Acción</th>}
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((med) => {
                    const stock = getStockLevel(med.stock);
                    const code = medInternationalCode(med);
                    const expBadge = getExpirationBadge(med.fechaCaducidad);

                    return (
                      <tr key={med.id} className={`border-b ${theme.border} hover:bg-slate-50/80 dark:hover:bg-slate-800/40`}>
                        <td className="py-2.5 pr-3">
                          <span className="font-mono text-xs font-bold text-mdc-blue">{code}</span>
                        </td>
                        <td className="py-2.5 pr-3">
                          <div className="font-semibold">{med.nombre}</div>
                          <div className={`text-[10px] ${theme.muted}`}>{med.categoria || '—'}</div>
                          {med.esControlado && (
                            <span className="text-[10px] font-bold text-purple-600">Controlado</span>
                          )}
                        </td>
                        <td className="py-2.5 pr-3 text-xs">{med.presentacion}</td>
                        <td className="py-2.5 pr-3 text-xs">
                          {med.lote && <div>Lote: <span className="font-mono font-bold">{med.lote}</span></div>}
                          {med.fechaCaducidad && <div>Cad: {med.fechaCaducidad}</div>}
                        </td>
                        <td className="py-2.5 pr-3 text-center">
                          {expBadge ? (
                            <span className={`inline-block px-2 py-0.5 rounded text-[11px] ${expBadge.badge}`}>
                              {expBadge.label}
                            </span>
                          ) : (
                            <span className={`text-[10px] ${theme.muted}`}>—</span>
                          )}
                        </td>
                        <td className="py-2.5 pr-3 text-center">
                          {editingId === med.id ? (
                            <input
                              type="number"
                              value={editStock}
                              onChange={(e) => setEditStock(e.target.value)}
                              className={`w-20 px-2 py-1 border rounded text-center ${theme.input}`}
                              autoFocus
                            />
                          ) : (
                            <span
                              className={`inline-flex flex-col items-center px-2 py-1 rounded border text-xs font-bold ${stock.badge}`}
                            >
                              {med.stock} {med.unidad}
                              <span className="text-[10px] font-normal">{stock.label}</span>
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 pr-3 text-xs">{med.ubicacion ?? '—'}</td>
                        {!readOnly && (
                          <td className="py-2.5">
                            {editingId === med.id ? (
                              <div className="flex gap-1">
                                <button
                                  type="button"
                                  onClick={() => saveStock(med)}
                                  disabled={savingStockId === med.id}
                                  className="his-btn-primary text-xs px-2 py-1 min-h-0 disabled:opacity-50"
                                >
                                  {savingStockId === med.id ? '…' : 'OK'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setEditingId(null)}
                                  className="his-btn-secondary text-xs px-2 py-1 min-h-0"
                                >
                                  ✕
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingId(med.id);
                                  setEditStock(String(med.stock));
                                }}
                                className="his-btn-secondary text-xs px-2 py-1 min-h-0"
                              >
                                Ajustar
                              </button>
                            )}
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              {filtered.length === 0 && (
                <p className={`text-center py-8 text-sm ${theme.muted}`}>Sin coincidencias en el inventario.</p>
              )}
            </div>
          </>
        )}
      </HisPanel>
    </div>
  );
}

