import { useRef, useState, useMemo, useCallback, useEffect } from 'react';
import type { Med, Theme } from '../types';
import { HisPanel } from '../components/ui/HisPanel';
import { getStockLevel } from '../utils/stockLevel';
import { parsePharmacyExcelWithReport, type PharmacyImportReport } from '../utils/pharmacyImport';
import { Upload, Search, AlertTriangle, Package, Printer, X } from '../constants/icons';
import {
  ShoppingCart,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  Camera,
  ScanBarcode,
  RotateCcw,
  Filter,
  Bell,
  MapPin,
} from 'lucide-react';
import { PharmacyRequestsPanel } from '../components/pharmacy/PharmacyRequestsPanel';
import type { PharmacyRequest } from '../types/pharmacy';
import { evaluateLotStatus, getExpiringLotsAlert } from '../services/pharmacy/inventoryAlertEngine.ts';
import { openUrlPreview } from '../utils/filePreview';
import { escapeHtml } from '../utils/clinicalPrint';
import { asFooter, asHeader, openAsDocWin } from '../utils/printOfficialClinical';
import { logClinicalEvent } from '../services/clinicalAuditService';
import { tenantService } from '../services/tenantService';
import { idbGetSetting, idbSetSetting, persistMultiLayerSetting, fetchSettingFromCloudOrIdb } from '../services/persistentSettingsService';
import { resolveActivePrintBranding } from '../types/printConfig';
import { useDeviceProfile } from '../hooks/useDeviceProfile';

const MEDS_PAGE_SIZE = 60;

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
      badge: 'bg-red-700 text-white font-bold',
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
    badge: 'bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 border border-emerald-500/30',
    level: 'vigente',
    status,
  };
}

/** Tono sonoro de confirmación para lector de código de barras */
function playAudioChime(freq = 880, type: OscillatorType = 'sine', duration = 0.12) {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    gain.gain.setValueAtTime(0.12, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + duration);
  } catch {
    // Audio context no disponible o bloqueado por política
  }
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

  // Ordenamiento por columna
  type SortField = 'codigo' | 'nombre' | 'presentacion' | 'lote' | 'caducidad' | 'stock' | 'ubicacion';
  type SortDirection = 'asc' | 'desc';
  const [sortField, setSortField] = useState<SortField>('nombre');
  const [sortDirection, setSortDirection] = useState<SortDirection>('asc');

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDirection((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDirection('asc');
    }
  };

  // Filtros por columna adicionales
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [locationFilter, setLocationFilter] = useState<string>('all');
  const [stockStatusFilter, setStockStatusFilter] = useState<'all' | 'normal' | 'low' | 'out'>('all');

  // Resaltado de medicamento detectado por escáner
  const [highlightedMedId, setHighlightedMedId] = useState<string | null>(null);

  // Escáner de código de barras por cámara
  const [isCameraScannerOpen, setIsCameraScannerOpen] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);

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
  const device = useDeviceProfile();
  const isDesktopTable = device.viewportWidth >= 768;
  const [visibleCount, setVisibleCount] = useState(MEDS_PAGE_SIZE);

  // Categorías y ubicaciones únicas para los filtros de columna
  const uniqueCategories = useMemo(() => {
    const set = new Set<string>();
    medStock.forEach((m) => {
      if (m.categoria?.trim()) set.add(m.categoria.trim());
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'es'));
  }, [medStock]);

  const uniqueLocations = useMemo(() => {
    const set = new Set<string>();
    medStock.forEach((m) => {
      if (m.ubicacion?.trim()) set.add(m.ubicacion.trim());
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'es'));
  }, [medStock]);

  // Manejador centralizado de lectura de código de barras (USB y Cámara)
  const handleBarcodeScan = useCallback(
    (code: string) => {
      const q = code.toLowerCase().trim();
      if (!q) return;
      setSearch(code);
      setDebouncedSearch(code);

      const exact =
        medStock.find((m) => {
          const medCode = (m.codigo || '').toLowerCase().trim();
          const intCode = medInternationalCode(m).toLowerCase().trim();
          const lot = (m.lote || '').toLowerCase().trim();
          const id = (m.id || '').toLowerCase().trim();
          return (
            medCode === q ||
            intCode === q ||
            lot === q ||
            id === q ||
            medCode.replace(/^0+/, '') === q.replace(/^0+/, '')
          );
        }) || medStock.find((m) => m.nombre.toLowerCase().includes(q));

      if (exact) {
        playAudioChime(920, 'sine', 0.15);
        setHighlightedMedId(exact.id);
        onNotify?.(`Medicamento detectado: ${exact.nombre} (Existencia: ${exact.stock} ${exact.unidad})`, 'success');

        window.setTimeout(() => {
          const el = document.getElementById(`med-row-${exact.id}`) || document.getElementById(`med-card-${exact.id}`);
          if (el) {
            el.scrollIntoView({ behavior: 'smooth', block: 'center' });
          }
        }, 80);

        window.setTimeout(() => {
          setHighlightedMedId((prev) => (prev === exact.id ? null : prev));
        }, 3500);

        if (!readOnly) {
          setEditingId(exact.id);
          setEditStock(String(exact.stock));
        }
      } else {
        playAudioChime(320, 'sawtooth', 0.22);
        onNotify?.(`Código de barras "${code}" no encontrado en inventario.`, 'warning');
      }
    },
    [medStock, onNotify, readOnly],
  );

  // Escucha global de escáner USB (teclado rápido tipo wedge < 90ms por tecla)
  useEffect(() => {
    let keyBuffer = '';
    let lastKeyTime = Date.now();

    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      if (editingId) return;

      const now = Date.now();
      const interval = now - lastKeyTime;
      lastKeyTime = now;

      if (interval > 90 && keyBuffer.length > 0) {
        keyBuffer = '';
      }

      if (e.key === 'Enter') {
        if (keyBuffer.length >= 3) {
          const scanned = keyBuffer.trim();
          keyBuffer = '';
          const activeEl = document.activeElement as HTMLElement | null;
          const isSearch = activeEl?.getAttribute('data-pharmacy-search') === 'true';
          if (!isSearch) {
            e.preventDefault();
          }
          handleBarcodeScan(scanned);
        } else {
          keyBuffer = '';
        }
        return;
      }

      if (e.key.length === 1 && !e.ctrlKey && !e.altKey && !e.metaKey) {
        keyBuffer += e.key;
      }
    };

    window.addEventListener('keydown', handleGlobalKeyDown);
    return () => window.removeEventListener('keydown', handleGlobalKeyDown);
  }, [editingId, handleBarcodeScan]);

  // Ciclo de vida y detección de video para cámara
  useEffect(() => {
    if (!isCameraScannerOpen) return;
    let stream: MediaStream | null = null;
    let active = true;
    let timer: number | null = null;

    const startCamera = async () => {
      setCameraError(null);
      try {
        if (!navigator.mediaDevices?.getUserMedia) {
          setCameraError('Su navegador no soporta captura de video en vivo.');
          return;
        }
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' } },
          audio: false,
        });
        if (!active) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {});
        }

        const BarcodeDet = (window as unknown as {
          BarcodeDetector?: new (opts: { formats: string[] }) => {
            detect: (src: HTMLVideoElement) => Promise<Array<{ rawValue?: string }>>;
          };
        }).BarcodeDetector;

        if (BarcodeDet) {
          const detector = new BarcodeDet({
            formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e', 'code_128', 'code_39', 'qr_code', 'data_matrix'],
          });
          const scanFrame = async () => {
            if (!active || !videoRef.current) return;
            try {
              if (videoRef.current.readyState >= 2) {
                const barcodes = await detector.detect(videoRef.current);
                if (barcodes && barcodes.length > 0 && barcodes[0].rawValue) {
                  const val = barcodes[0].rawValue;
                  setIsCameraScannerOpen(false);
                  handleBarcodeScan(val);
                  return;
                }
              }
            } catch {
              // Frame dropped o no detectado
            }
            if (active) {
              timer = window.setTimeout(scanFrame, 180);
            }
          };
          timer = window.setTimeout(scanFrame, 300);
        }
      } catch (err) {
        console.warn('Camera stream error:', err);
        setCameraError('No fue posible acceder a la cámara. Verifique los permisos en el navegador.');
      }
    };

    void startCamera();

    return () => {
      active = false;
      if (timer) window.clearTimeout(timer);
      if (stream) {
        stream.getTracks().forEach((t) => t.stop());
      }
    };
  }, [isCameraScannerOpen, handleBarcodeScan]);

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

    if (categoryFilter !== 'all') {
      list = list.filter((m) => (m.categoria || '').trim() === categoryFilter);
    }

    if (locationFilter !== 'all') {
      list = list.filter((m) => (m.ubicacion || '').trim() === locationFilter);
    }

    if (stockStatusFilter === 'normal') {
      list = list.filter((m) => m.stock > 5);
    } else if (stockStatusFilter === 'low') {
      list = list.filter((m) => m.stock > 0 && m.stock <= 5);
    } else if (stockStatusFilter === 'out') {
      list = list.filter((m) => m.stock <= 0);
    }

    const q = debouncedSearch.toLowerCase().trim();
    if (q) {
      list = list.filter((m) => {
        const code = medInternationalCode(m).toLowerCase();
        return (
          m.nombre.toLowerCase().includes(q) ||
          code.includes(q) ||
          m.codigo.toLowerCase().includes(q) ||
          (m.lote ?? '').toLowerCase().includes(q) ||
          (m.categoria ?? '').toLowerCase().includes(q) ||
          (m.presentacion ?? '').toLowerCase().includes(q) ||
          (m.ubicacion ?? '').toLowerCase().includes(q)
        );
      });
    }

    return [...list].sort((a, b) => {
      let cmp: number;
      switch (sortField) {
        case 'codigo': {
          const codeA = medInternationalCode(a).toLowerCase();
          const codeB = medInternationalCode(b).toLowerCase();
          cmp = codeA.localeCompare(codeB, 'es', { numeric: true });
          break;
        }
        case 'nombre':
          cmp = a.nombre.localeCompare(b.nombre, 'es');
          break;
        case 'presentacion':
          cmp = (a.presentacion || '').localeCompare(b.presentacion || '', 'es');
          break;
        case 'lote':
          cmp = (a.lote || '').localeCompare(b.lote || '', 'es');
          break;
        case 'caducidad': {
          const daysA = parseExpirationDays(a.fechaCaducidad) ?? 99999;
          const daysB = parseExpirationDays(b.fechaCaducidad) ?? 99999;
          cmp = daysA - daysB;
          break;
        }
        case 'stock':
          cmp = (a.stock || 0) - (b.stock || 0);
          break;
        case 'ubicacion':
          cmp = (a.ubicacion || '').localeCompare(b.ubicacion || '', 'es');
          break;
        default:
          cmp = 0;
      }
      return sortDirection === 'asc' ? cmp : -cmp;
    });
  }, [
    medStock,
    debouncedSearch,
    activeFilter,
    alerts,
    categoryFilter,
    locationFilter,
    stockStatusFilter,
    sortField,
    sortDirection,
  ]);

  useEffect(() => {
    setVisibleCount(MEDS_PAGE_SIZE);
  }, [
    debouncedSearch,
    activeFilter,
    categoryFilter,
    locationFilter,
    stockStatusFilter,
    sortField,
    sortDirection,
  ]);

  useEffect(() => {
    if (!highlightedMedId) return;
    const idx = filtered.findIndex((m) => m.id === highlightedMedId);
    if (idx >= visibleCount) {
      setVisibleCount(idx + 10);
    }
  }, [highlightedMedId, filtered, visibleCount]);

  const visibleMeds = useMemo(() => filtered.slice(0, visibleCount), [filtered, visibleCount]);

  const isFilteredOrSorted =
    search.trim().length > 0 ||
    activeFilter !== 'all' ||
    categoryFilter !== 'all' ||
    locationFilter !== 'all' ||
    stockStatusFilter !== 'all' ||
    sortField !== 'nombre' ||
    sortDirection !== 'asc';

  const handleResetFilters = () => {
    setSearch('');
    setDebouncedSearch('');
    setActiveFilter('all');
    setCategoryFilter('all');
    setLocationFilter('all');
    setStockStatusFilter('all');
    setSortField('nombre');
    setSortDirection('asc');
  };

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
        onNotify?.(`Stock actualizado: ${med.nombre}: ${n} ${med.unidad}`);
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
            <div className="text-2xl font-bold text-mdc-blue">{stats.total}</div>
            <div className={`text-xs uppercase font-bold ${theme.muted}`}>Productos</div>
          </div>
        </div>

        <div className={`his-panel p-4 flex items-center gap-3 ${stats.expired > 0 ? 'ring-2 ring-red-500 bg-red-500/5' : ''}`}>
          <AlertTriangle className={`w-8 h-8 ${stats.expired > 0 ? 'text-red-600' : 'text-slate-400'}`} strokeWidth={1.5} />
          <div>
            <div className={`text-2xl font-bold tabular-nums ${stats.expired > 0 ? 'text-red-700 dark:text-red-300' : 'text-[var(--ms-muted)]'}`}>{stats.expired}</div>
            <div className={`text-xs uppercase font-bold ${stats.expired > 0 ? 'text-red-700 dark:text-red-300' : theme.muted}`}>Lotes Vencidos</div>
          </div>
        </div>

        <div className={`his-panel p-4 flex items-center gap-3 ${stats.nearExpiration > 0 ? 'ring-2 ring-red-400 bg-red-400/5' : ''}`}>
          <AlertTriangle className={`w-8 h-8 ${stats.nearExpiration > 0 ? 'text-red-500' : 'text-slate-400'}`} strokeWidth={1.5} />
          <div>
            <div className={`text-2xl font-bold tabular-nums ${stats.nearExpiration > 0 ? 'text-red-700 dark:text-red-300' : 'text-[var(--ms-muted)]'}`}>{stats.nearExpiration}</div>
            <div className={`text-xs uppercase font-bold ${stats.nearExpiration > 0 ? 'text-red-700 dark:text-red-300' : theme.muted}`}>Próximo a caducar (≤15d)</div>
          </div>
        </div>

        <div className={`his-panel p-4 flex items-center gap-3 ${stats.expiringSoon > 0 ? 'ring-1 ring-amber-500 bg-amber-500/5' : ''}`}>
          <AlertTriangle className={`w-8 h-8 ${stats.expiringSoon > 0 ? 'text-amber-500' : 'text-slate-400'}`} strokeWidth={1.5} />
          <div>
            <div className={`text-2xl font-bold tabular-nums ${stats.expiringSoon > 0 ? 'text-amber-800 dark:text-amber-300' : 'text-[var(--ms-muted)]'}`}>{stats.expiringSoon}</div>
            <div className={`text-xs uppercase font-bold ${stats.expiringSoon > 0 ? 'text-amber-800 dark:text-amber-300' : theme.muted}`}>Por caducar (≤90d)</div>
          </div>
        </div>

        <div className={`his-panel p-4 flex items-center gap-3 ${stats.bajo > 0 ? 'ring-1 ring-orange-400 bg-orange-400/5' : ''}`}>
          <Package className={`w-8 h-8 ${stats.bajo > 0 ? 'text-orange-500' : 'text-purple-600'}`} strokeWidth={1.5} />
          <div>
            <div className={`text-2xl font-bold tabular-nums ${stats.bajo > 0 ? 'text-orange-800 dark:text-orange-300' : 'text-purple-800 dark:text-purple-300'}`}>{stats.bajo > 0 ? stats.bajo : stats.controlados}</div>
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
        collapsible={true}
        defaultCollapsed={true}
      />

      <HisPanel
        title="Inventario farmacia hospitalaria"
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
                  const expired = medStock.filter((m) => {
                    const d = parseExpirationDays(m.fechaCaducidad);
                    return d !== null && d <= alertDaysThreshold;
                  });
                  const branding = resolveActivePrintBranding();
                  const totalUnits = medStock.reduce((s, m) => s + (m.stock || 0), 0);
                  const emissionText = `${new Date().toLocaleDateString('es-MX')} ${new Date().toLocaleTimeString('es-MX')}`;
                  const rowsHtml = medStock.length === 0
                    ? '<tr><td colspan="8" style="text-align:center;color:#94a3b8;padding:16px;">Sin medicamentos registrados en inventario</td></tr>'
                    : medStock.map((m) => {
                        const d = parseExpirationDays(m.fechaCaducidad);
                        const rowStyle = d !== null && d <= 0
                          ? 'background:#fee2e2;color:#b91c1c;font-weight:700;'
                          : d !== null && d <= alertDaysThreshold
                            ? 'background:#fef3c7;color:#b45309;font-weight:700;'
                            : '';
                        return `<tr style="${rowStyle}">
                          <td style="font-family:monospace;">${escapeHtml(medInternationalCode(m))}</td>
                          <td><strong>${escapeHtml(m.nombre)}</strong>${m.esControlado ? ' [Controlado]' : ''}</td>
                          <td>${escapeHtml(m.presentacion)}</td>
                          <td>${escapeHtml(m.categoria)}</td>
                          <td>${escapeHtml(m.lote || '—')}</td>
                          <td>${escapeHtml(m.fechaCaducidad || '—')}</td>
                          <td>${d !== null ? `${d}d` : '—'}</td>
                          <td><strong>${m.stock}</strong> ${escapeHtml(m.unidad || 'uds')}</td>
                        </tr>`;
                      }).join('');

                  const body = `
                    <div class="as-sec" data-block="resumen_farmacia">RESUMEN DE INVENTARIO Y CADUCIDADES</div>
                    <div class="as-grid as-g3" data-block="resumen_farmacia">
                      <div class="as-field"><label>Sede / Institución</label><div class="val">${escapeHtml(branding.name || '—')}</div></div>
                      <div class="as-field"><label>Fecha y hora de emisión</label><div class="val">${escapeHtml(emissionText)}</div></div>
                      <div class="as-field row-end"><label>Ventana de alerta</label><div class="val">≤ ${alertDaysThreshold} días</div></div>
                      <div class="as-field row-last"><label>Total medicamentos</label><div class="val">${medStock.length}</div></div>
                      <div class="as-field row-last"><label>En riesgo / caducados</label><div class="val" style="color:#dc2626;font-weight:800;">${expired.length}</div></div>
                      <div class="as-field row-last row-end"><label>Unidades en existencia</label><div class="val">${totalUnits}</div></div>
                    </div>
                    <div class="as-sec" data-block="detalle_inventario">DETALLE DE EXISTENCIAS EN FARMACIA</div>
                    <table class="as-table" data-block="detalle_inventario">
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
                      <tbody>${rowsHtml}</tbody>
                    </table>
                  `;

                  openAsDocWin(
                    'Reporte de Inventario de Farmacia',
                    `${asHeader('INVENTARIO DE FARMACIA Y CADUCIDADES')}${body}${asFooter()}`,
                    { docType: 'inventario_farmacia', enableInlineEdit: false, width: 920, height: 1100 },
                  );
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
              <span className="flex items-center gap-1.5">
                <Bell className="w-3.5 h-3.5 text-amber-500" />
                Días de alerta de caducidad:
              </span>
              <div className="inline-flex rounded-lg border border-slate-300 dark:border-slate-600 p-0.5 bg-white dark:bg-slate-900">
                {[7, 15, 30, 60, 90].map((days) => (
                  <button
                    key={days}
                    type="button"
                    onClick={() => handleThresholdChange(days)}
                    className={`px-2.5 py-1 min-h-[28px] rounded-[2px] text-xs font-bold transition cursor-pointer ${
                      alertDaysThreshold === days
                        ? 'bg-[var(--ms-primary)] text-[var(--ms-on-primary,#ffffff)] dark:bg-[var(--ms-primary-dark)] dark:text-[var(--ms-on-primary-dark,#0D1F1B)] shadow-xs'
                        : 'text-[var(--ms-muted)] hover:text-[var(--ms-text)]'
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
                    : 'bg-red-500/10 text-red-700 dark:text-red-300 hover:bg-red-500/20'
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
                    : 'bg-red-500/10 text-red-700 dark:text-red-300 hover:bg-red-500/20'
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
                    : 'bg-amber-500/10 text-amber-800 dark:text-amber-300 hover:bg-amber-500/20'
                }`}
              >
                Por caducar ({stats.expiringSoon})
              </button>
              <button
                type="button"
                onClick={() => setActiveFilter('low')}
                className={`px-2.5 py-1 min-h-[28px] rounded-[2px] font-bold text-xs transition cursor-pointer ${
                  activeFilter === 'low'
                    ? 'bg-orange-700 text-white shadow-xs'
                    : 'bg-orange-500/10 text-orange-800 dark:text-orange-300 hover:bg-orange-500/20'
                }`}
              >
                Stock bajo ({stats.bajo + stats.agotado})
              </button>
              <button
                type="button"
                onClick={() => setActiveFilter('controlled')}
                className={`px-2.5 py-1 min-h-[28px] rounded-[2px] font-bold text-xs transition cursor-pointer ${
                  activeFilter === 'controlled'
                    ? 'bg-purple-700 text-white shadow-xs'
                    : 'bg-purple-500/10 text-purple-800 dark:text-purple-300 hover:bg-purple-500/20'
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
                  Validación de Excel completada: {importReport.meds.length} medicamentos procesados · Encabezados detectados: [{importReport.detectedHeaders.join(', ')}]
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

          {/* Filtros avanzados por columna */}
          <div className="flex flex-wrap items-center gap-2 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900/40 border border-slate-200 dark:border-slate-800 text-xs">
            <div className="flex items-center gap-1.5 font-bold text-slate-700 dark:text-slate-200">
              <Filter className="w-3.5 h-3.5 text-mdc-blue dark:text-mdc-teal" />
              <span>Filtros avanzados:</span>
            </div>

            {/* Categoría */}
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className={`px-2.5 py-1.5 border rounded-lg text-xs font-semibold ${theme.input} max-w-[190px] truncate`}
              title="Filtrar por categoría farmacéutica"
              aria-label="Filtrar por categoría"
            >
              <option value="all">Todas las categorías ({uniqueCategories.length})</option>
              {uniqueCategories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>

            {/* Ubicación */}
            <select
              value={locationFilter}
              onChange={(e) => setLocationFilter(e.target.value)}
              className={`px-2.5 py-1.5 border rounded-lg text-xs font-semibold ${theme.input} max-w-[190px] truncate`}
              title="Filtrar por estante o ubicación física"
              aria-label="Filtrar por ubicación"
            >
              <option value="all">Todas las ubicaciones ({uniqueLocations.length})</option>
              {uniqueLocations.map((loc) => (
                <option key={loc} value={loc}>
                  {loc}
                </option>
              ))}
            </select>

            {/* Nivel de stock */}
            <select
              value={stockStatusFilter}
              onChange={(e) => setStockStatusFilter(e.target.value as typeof stockStatusFilter)}
              className={`px-2.5 py-1.5 border rounded-lg text-xs font-semibold ${theme.input}`}
              title="Filtrar por nivel de existencia"
              aria-label="Filtrar por existencia"
            >
              <option value="all">Todos los niveles</option>
              <option value="normal">Normal (&gt;5)</option>
              <option value="low">Stock bajo (1-5)</option>
              <option value="out">Agotados (0)</option>
            </select>

            {/* Botón Restablecer si hay filtros aplicados */}
            {isFilteredOrSorted && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="his-btn-secondary text-xs px-2.5 py-1.5 flex items-center gap-1 font-semibold text-slate-600 dark:text-slate-300 hover:text-red-600 dark:hover:text-red-400 transition"
                title="Restablecer filtros, búsqueda y orden"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Restablecer</span>
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Search className={`absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 ${theme.muted}`} />
              <input
                data-pharmacy-search="true"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && search.trim()) {
                    handleBarcodeScan(search.trim());
                  }
                }}
                placeholder="Buscar medicamento, código ATC o lote…"
                aria-label="Buscar medicamento en farmacia"
                className={`w-full pl-10 pr-10 py-2 text-sm border rounded-[2px] min-h-[36px] ${theme.input}`}
              />
              {search && (
                <button
                  type="button"
                  onClick={() => {
                    setSearch('');
                    setDebouncedSearch('');
                  }}
                  className={`absolute right-3 top-1/2 -translate-y-1/2 p-1 rounded-md ${theme.muted} hover:${theme.text}`}
                  title="Limpiar búsqueda"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() => setIsCameraScannerOpen(true)}
              className="his-btn-secondary text-xs px-3 py-2.5 flex items-center gap-1.5 shrink-0 font-semibold"
              title="Abrir lector de código de barras con cámara web o móvil"
            >
              <Camera className="w-4 h-4 text-mdc-blue dark:text-mdc-teal" />
              <span className="hidden sm:inline">Escanear cámara</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] mt-1.5">
            <span className={theme.muted}>
              {filtered.length} de {medStock.length} medicamentos
              {debouncedSearch.trim() ? ` · filtro: “${debouncedSearch.trim()}”` : ''}
              {activeFilter !== 'all' ? ` · estado: ${activeFilter}` : ''}
              {categoryFilter !== 'all' ? ` · categoría: ${categoryFilter}` : ''}
              {locationFilter !== 'all' ? ` · ubicación: ${locationFilter}` : ''}
              {stockStatusFilter !== 'all' ? ` · stock: ${stockStatusFilter}` : ''}
            </span>
            <span className={`text-[11px] ${theme.muted}`}>
              Ordenado por: <strong className={theme.text}>{sortField}</strong> ({sortDirection === 'asc' ? 'ascendente' : 'descendente'})
            </span>
          </div>
        </div>

        {loading ? (
          <p className={theme.muted}>Cargando inventario…</p>
        ) : (
          <>
            {/* Vista Móvil (< md) o Tablet/Escritorio (>= md) — sin doble DOM */}
            {!isDesktopTable ? (
            <div className="grid grid-cols-1 gap-2.5">
              {visibleMeds.map((med) => {
                const stock = getStockLevel(med.stock);
                const code = medInternationalCode(med);
                const expBadge = getExpirationBadge(med.fechaCaducidad);
                const isHighlighted = highlightedMedId === med.id;
                return (
                  <div
                    key={med.id}
                    id={`med-card-${med.id}`}
                    className={`p-3 rounded-xl border ${theme.border} ${theme.panelAlt} space-y-2 shadow-2xs transition-colors ${
                      isHighlighted ? 'ring-2 ring-emerald-500 bg-emerald-500/10' : ''
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="font-mono text-[11px] font-bold px-1.5 py-0.5 rounded bg-mdc-blue/10 text-mdc-blue">
                            {code}
                          </span>
                          {med.esControlado && (
                            <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-purple-500/15 text-purple-600">
                              Controlado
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
                        {med.ubicacion && (
                          <span className={theme.muted}>
                            <MapPin className="w-3 h-3 inline mr-0.5 text-slate-400" />
                            {med.ubicacion}
                          </span>
                        )}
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
                              aria-label="Cancelar edición de stock"
                              className="his-btn-secondary text-xs px-2.5 py-1.5 min-h-[40px] inline-flex items-center justify-center"
                            >
                              <X className="w-3.5 h-3.5" />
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
            ) : (
            /* Vista Tablet/Escritorio: Tabla Completa con Ordenación por Encabezado (≥ md) */
            <div className="his-table-wrap ms-table-container max-h-[calc(100dvh-320px)]" tabIndex={0} role="region" aria-label="Inventario de farmacia">
              <table className="w-full text-sm min-w-[640px] tabular-nums">
                <thead>
                  <tr className={`text-left text-[10px] uppercase tracking-wide ${theme.muted} border-b ${theme.border}`}>
                    <th
                      onClick={() => handleSort('codigo')}
                      className="py-2.5 pr-3 cursor-pointer select-none hover:text-mdc-blue dark:hover:text-mdc-teal transition group"
                      title="Ordenar por Código ATC / int."
                    >
                      <div className="flex items-center gap-1">
                        <span className={sortField === 'codigo' ? 'text-mdc-blue dark:text-mdc-teal font-bold' : ''}>
                          Código ATC / int.
                        </span>
                        {sortField === 'codigo' ? (
                          sortDirection === 'asc' ? <ArrowUp className="w-3.5 h-3.5 text-mdc-blue dark:text-mdc-teal" /> : <ArrowDown className="w-3.5 h-3.5 text-mdc-blue dark:text-mdc-teal" />
                        ) : (
                          <ArrowUpDown className="w-3.5 h-3.5 opacity-40 group-hover:opacity-100 transition" />
                        )}
                      </div>
                    </th>
                    <th
                      onClick={() => handleSort('nombre')}
                      className="py-2.5 pr-3 cursor-pointer select-none hover:text-mdc-blue dark:hover:text-mdc-teal transition group"
                      title="Ordenar por Medicamento"
                    >
                      <div className="flex items-center gap-1">
                        <span className={sortField === 'nombre' ? 'text-mdc-blue dark:text-mdc-teal font-bold' : ''}>
                          Medicamento
                        </span>
                        {sortField === 'nombre' ? (
                          sortDirection === 'asc' ? <ArrowUp className="w-3.5 h-3.5 text-mdc-blue dark:text-mdc-teal" /> : <ArrowDown className="w-3.5 h-3.5 text-mdc-blue dark:text-mdc-teal" />
                        ) : (
                          <ArrowUpDown className="w-3.5 h-3.5 opacity-40 group-hover:opacity-100 transition" />
                        )}
                      </div>
                    </th>
                    <th
                      onClick={() => handleSort('presentacion')}
                      className="py-2.5 pr-3 cursor-pointer select-none hover:text-mdc-blue dark:hover:text-mdc-teal transition group"
                      title="Ordenar por Presentación"
                    >
                      <div className="flex items-center gap-1">
                        <span className={sortField === 'presentacion' ? 'text-mdc-blue dark:text-mdc-teal font-bold' : ''}>
                          Presentación
                        </span>
                        {sortField === 'presentacion' ? (
                          sortDirection === 'asc' ? <ArrowUp className="w-3.5 h-3.5 text-mdc-blue dark:text-mdc-teal" /> : <ArrowDown className="w-3.5 h-3.5 text-mdc-blue dark:text-mdc-teal" />
                        ) : (
                          <ArrowUpDown className="w-3.5 h-3.5 opacity-40 group-hover:opacity-100 transition" />
                        )}
                      </div>
                    </th>
                    <th
                      onClick={() => handleSort('lote')}
                      className="py-2.5 pr-3 cursor-pointer select-none hover:text-mdc-blue dark:hover:text-mdc-teal transition group"
                      title="Ordenar por Lote / Caducidad"
                    >
                      <div className="flex items-center gap-1">
                        <span className={sortField === 'lote' ? 'text-mdc-blue dark:text-mdc-teal font-bold' : ''}>
                          Lote / Caducidad
                        </span>
                        {sortField === 'lote' ? (
                          sortDirection === 'asc' ? <ArrowUp className="w-3.5 h-3.5 text-mdc-blue dark:text-mdc-teal" /> : <ArrowDown className="w-3.5 h-3.5 text-mdc-blue dark:text-mdc-teal" />
                        ) : (
                          <ArrowUpDown className="w-3.5 h-3.5 opacity-40 group-hover:opacity-100 transition" />
                        )}
                      </div>
                    </th>
                    <th
                      onClick={() => handleSort('caducidad')}
                      className="py-2.5 pr-3 text-center cursor-pointer select-none hover:text-mdc-blue dark:hover:text-mdc-teal transition group"
                      title="Ordenar por Estado de Caducidad"
                    >
                      <div className="flex items-center justify-center gap-1">
                        <span className={sortField === 'caducidad' ? 'text-mdc-blue dark:text-mdc-teal font-bold' : ''}>
                          Estado Caducidad
                        </span>
                        {sortField === 'caducidad' ? (
                          sortDirection === 'asc' ? <ArrowUp className="w-3.5 h-3.5 text-mdc-blue dark:text-mdc-teal" /> : <ArrowDown className="w-3.5 h-3.5 text-mdc-blue dark:text-mdc-teal" />
                        ) : (
                          <ArrowUpDown className="w-3.5 h-3.5 opacity-40 group-hover:opacity-100 transition" />
                        )}
                      </div>
                    </th>
                    <th
                      onClick={() => handleSort('stock')}
                      className="py-2.5 pr-3 text-center cursor-pointer select-none hover:text-mdc-blue dark:hover:text-mdc-teal transition group"
                      title="Ordenar por Existencia"
                    >
                      <div className="flex items-center justify-center gap-1">
                        <span className={sortField === 'stock' ? 'text-mdc-blue dark:text-mdc-teal font-bold' : ''}>
                          Existencia
                        </span>
                        {sortField === 'stock' ? (
                          sortDirection === 'asc' ? <ArrowUp className="w-3.5 h-3.5 text-mdc-blue dark:text-mdc-teal" /> : <ArrowDown className="w-3.5 h-3.5 text-mdc-blue dark:text-mdc-teal" />
                        ) : (
                          <ArrowUpDown className="w-3.5 h-3.5 opacity-40 group-hover:opacity-100 transition" />
                        )}
                      </div>
                    </th>
                    <th
                      onClick={() => handleSort('ubicacion')}
                      className="py-2.5 pr-3 cursor-pointer select-none hover:text-mdc-blue dark:hover:text-mdc-teal transition group"
                      title="Ordenar por Ubicación"
                    >
                      <div className="flex items-center gap-1">
                        <span className={sortField === 'ubicacion' ? 'text-mdc-blue dark:text-mdc-teal font-bold' : ''}>
                          Ubicación
                        </span>
                        {sortField === 'ubicacion' ? (
                          sortDirection === 'asc' ? <ArrowUp className="w-3.5 h-3.5 text-mdc-blue dark:text-mdc-teal" /> : <ArrowDown className="w-3.5 h-3.5 text-mdc-blue dark:text-mdc-teal" />
                        ) : (
                          <ArrowUpDown className="w-3.5 h-3.5 opacity-40 group-hover:opacity-100 transition" />
                        )}
                      </div>
                    </th>
                    {!readOnly && <th className="py-2.5 pr-2 text-right">Acción</th>}
                  </tr>
                </thead>
                <tbody>
                  {visibleMeds.map((med) => {
                    const stock = getStockLevel(med.stock);
                    const code = medInternationalCode(med);
                    const expBadge = getExpirationBadge(med.fechaCaducidad);
                    const isHighlighted = highlightedMedId === med.id;

                    return (
                      <tr
                        key={med.id}
                        id={`med-row-${med.id}`}
                        className={`border-b ${theme.border} transition-colors ${
                          isHighlighted
                            ? 'bg-emerald-500/15 ring-2 ring-emerald-500 ring-inset'
                            : 'hover:bg-slate-50/80 dark:hover:bg-slate-800/40'
                        }`}
                      >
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
                                  aria-label="Cancelar edición de stock"
                                  className="his-btn-secondary text-xs px-2 py-1 min-h-0 inline-flex items-center justify-center"
                                >
                                  <X className="w-3.5 h-3.5" />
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
            )}

            {filtered.length > visibleMeds.length && (
              <div className={`flex flex-wrap items-center justify-between gap-2 pt-3 mt-3 border-t ${theme.border} text-xs`}>
                <span className={`${theme.muted} tabular-nums`}>
                  Mostrando <strong className={theme.text}>{visibleMeds.length}</strong> de{' '}
                  <strong className={theme.text}>{filtered.length}</strong> medicamentos
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setVisibleCount((prev) => prev + MEDS_PAGE_SIZE)}
                    className="his-btn-secondary text-xs px-3 py-1.5 min-h-[36px] font-semibold cursor-pointer"
                  >
                    Mostrar {Math.min(MEDS_PAGE_SIZE, filtered.length - visibleMeds.length)} más
                  </button>
                  <button
                    type="button"
                    onClick={() => setVisibleCount(filtered.length)}
                    className={`px-3 py-1.5 min-h-[36px] text-xs font-medium ${theme.muted} hover:${theme.text} transition-colors cursor-pointer`}
                  >
                    Ver todos
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </HisPanel>

      {/* Modal de Escáner de Código de Barras con Cámara */}
      {isCameraScannerOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs animate-in fade-in duration-150">
          <div className={`w-full max-w-md rounded-2xl border shadow-2xl p-5 ${theme.panel} ${theme.border} space-y-4`}>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ScanBarcode className="w-5 h-5 text-mdc-teal" />
                <h4 className={`font-bold text-base ${theme.text}`}>Escanear código de barras</h4>
              </div>
              <button
                type="button"
                onClick={() => setIsCameraScannerOpen(false)}
                className={`p-1.5 rounded-lg ${theme.muted} hover:${theme.text}`}
                title="Cerrar escáner"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {cameraError ? (
              <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/20 text-red-600 dark:text-red-400 text-xs">
                {cameraError}
              </div>
            ) : (
              <div className="relative aspect-video bg-black rounded-xl overflow-hidden flex items-center justify-center">
                <video ref={videoRef} autoPlay playsInline muted className="w-full h-full object-cover" />
                <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                  <div className="w-3/4 h-1/2 border-2 border-dashed border-mdc-teal/90 rounded-xl flex items-center justify-center shadow-lg">
                    <span className="text-[10px] text-white/90 bg-black/60 px-2 py-0.5 rounded font-mono">
                      Alinee el código aquí
                    </span>
                  </div>
                </div>
              </div>
            )}

            <p className={`text-xs text-center ${theme.muted}`}>
              Alinee el código de barras (EAN, UPC, Code 128 o QR) del medicamento frente a la cámara.
            </p>

            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setIsCameraScannerOpen(false)}
                className="his-btn-secondary text-xs px-4 py-2 font-semibold"
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

