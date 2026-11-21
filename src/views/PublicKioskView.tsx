/**
 * MediSwift Hospital Information System (HIS)
 * Public Patient Kiosk & Real-time Queue Tracing View (Milestone 2)
 *
 * Designed for public waiting room displays, TV monitors, and mobile patient tracing.
 * STRICT ZERO CLINICAL DATA LEAKAGE:
 * Displays only allowlisted tracing information (Folio, Masked Surname, Priority, Step, Room/Bed, Queue Position).
 */

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  Search,
  Clock,
  ShieldCheck,
  User,
  Activity,
  CheckCircle2,
  ChevronRight,
  ArrowLeft,
  RefreshCw,
  Bed,
  Users,
  LogOut,
  Sparkles,
} from 'lucide-react';
import type { PublicKioskTracingData, KioskPriority } from '../types/kiosk';
import { sanitizeForPublicKiosk } from '../utils/kioskSanitizer';
import { BRAND_NAME, BRAND_SHORT, BRAND_LOCATION } from '../constants/brandMeta';
import { BrandLogo } from '../components/BrandLogo';
import { isDemoSession } from '../constants/demo';

interface PublicKioskViewProps {
  kioskId?: string;
  onExitToLogin?: () => void;
  profile?: { isDemoAccount?: boolean; email?: string } | null;
}

// 6 Official Stepper Stages
const KIOSK_STEPS = [
  { step: 1, label: 'Recepción', desc: 'Registro inicial' },
  { step: 2, label: 'Verificación', desc: 'Validación de datos' },
  { step: 3, label: 'Triage / Signos', desc: 'Toma de signos vitales' },
  { step: 4, label: 'Consulta Médica', desc: 'Atención con especialista' },
  { step: 5, label: 'Farmacia', desc: 'Preparación de medicamentos' },
  { step: 6, label: 'Alta Médica', desc: 'Finalización del servicio' },
];

// Seeded realistic waiting room patients for instant fallback
const SEEDED_FALLBACK_PATIENTS: any[] = [
  {
    id: 'PAT-2026-9812',
    folioPrefijo: 'URG',
    folioNumero: '042',
    primerNombre: 'Carlos',
    segundoNombre: 'Eduardo',
    apellidoPaterno: 'Ramírez',
    apellidoMaterno: 'Mendoza',
    estado: 'En consulta',
    prioridad: 'Amarillo',
    camaLabel: 'OBS-03',
    habitacion: 'Observación Adultos',
    horaRecepcion: '2026-09-18T08:15:00Z',
  },
  {
    id: 'PAT-7712',
    folioPrefijo: 'URG',
    folioNumero: '109',
    primerNombre: 'Ana',
    apellidoPaterno: 'Soto',
    estado: 'En toma de signos vitales',
    prioridad: 'Rojo',
    camaLabel: 'CHOQUE-01',
    habitacion: 'Área de Choque',
    horaRecepcion: '2026-09-18T09:00:00Z',
  },
  {
    id: 'PAT-2026-015',
    folioPrefijo: 'URG',
    folioNumero: '015',
    primerNombre: 'Roberto',
    apellidoPaterno: 'Gómez',
    apellidoMaterno: 'Lara',
    estado: 'En sala de espera',
    prioridad: 'Verde',
    habitacion: 'Sala de Espera General',
    horaRecepcion: '2026-09-18T09:12:00Z',
  },
  {
    id: 'PAT-2026-088',
    folioPrefijo: 'URG',
    folioNumero: '088',
    primerNombre: 'María',
    apellidoPaterno: 'Valenzuela',
    apellidoMaterno: 'Hernández',
    estado: 'En espera de medicamentos',
    prioridad: 'Verde',
    camaLabel: 'REC-02',
    habitacion: 'Recuperación Corta Estancia',
    horaRecepcion: '2026-09-18T07:45:00Z',
  },
  {
    id: 'PAT-2026-104',
    folioPrefijo: 'URG',
    folioNumero: '104',
    primerNombre: 'Fernando',
    apellidoPaterno: 'Torres',
    apellidoMaterno: 'Ríos',
    estado: 'Registrado',
    prioridad: 'Verde',
    habitacion: 'Módulo de Recepción',
    horaRecepcion: '2026-09-18T09:25:00Z',
  },
  {
    id: 'PAT-2026-031',
    folioPrefijo: 'URG',
    folioNumero: '031',
    primerNombre: 'Guadalupe',
    apellidoPaterno: 'Navarro',
    estado: 'Alta',
    prioridad: 'Verde',
    habitacion: 'Módulo de Egresos',
    horaRecepcion: '2026-09-18T06:30:00Z',
  },
];

export const PublicKioskView: React.FC<PublicKioskViewProps> = ({ kioskId, onExitToLogin, profile }) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedPatientId, setSelectedPatientId] = useState<string | null>(kioskId || null);
  const [filterPriority, setFilterPriority] = useState<string>('todos');
  const [currentTime, setCurrentTime] = useState<string>('');
  const [currentDate, setCurrentDate] = useState<string>('');
  const [rawPatients, setRawPatients] = useState<any[]>([]);
  const [lastRefreshed, setLastRefreshed] = useState<Date>(new Date());
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Sync selected patient if kioskId prop changes
  useEffect(() => {
    // Quitar splash screen principal si aún existe (ya que esquivamos AppSecurityBoundary)
    const splash = document.getElementById('boot-splash');
    if (splash) splash.remove();

    if (kioskId) {
      setSelectedPatientId(kioskId);
    }
  }, [kioskId]);

  // Live Clock (Hospital Display Standards)
  useEffect(() => {
    const updateTime = () => {
      const now = new Date();
      setCurrentTime(
        now.toLocaleTimeString('es-MX', {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
          hour12: false,
        })
      );
      setCurrentDate(
        now.toLocaleDateString('es-MX', {
          weekday: 'long',
          year: 'numeric',
          month: 'long',
          day: 'numeric',
        })
      );
    };

    updateTime();
    const timer = setInterval(updateTime, 1000);
    return () => clearInterval(timer);
  }, []);

  // Data Loading: Local Storage -> Seeded Fallback (Resilient offline & public mode)
  const loadKioskData = useCallback(() => {
    setIsRefreshing(true);
    try {
      const collected: any[] = [];
      const seenIds = new Set<string>();

      // Check localStorage patient sources
      ['mediswift_patients', 'cola_recepcion', 'hc_historial', 'hc_historial_v1'].forEach((key) => {
        try {
          const raw = localStorage.getItem(key);
          if (raw) {
            const parsed = JSON.parse(raw);
            if (Array.isArray(parsed)) {
              parsed.forEach((item: any) => {
                const id = item?.id || item?.folio || item?.data?.id;
                if (id && !seenIds.has(String(id))) {
                  seenIds.add(String(id));
                  collected.push(item);
                }
              });
            }
          }
        } catch (_) {
          // Graceful fallback on parse errors
        }
      });

      // Merge seeded demo patients solo en modo demo (Demo-Only Guard)
      if (isDemoSession(profile)) {
        SEEDED_FALLBACK_PATIENTS.forEach((seed) => {
          if (!seenIds.has(seed.id)) {
            seenIds.add(seed.id);
            collected.push(seed);
          }
        });
      }

      setRawPatients(collected);
      setLastRefreshed(new Date());
    } finally {
      setTimeout(() => setIsRefreshing(false), 300);
    }
  }, []);

  useEffect(() => {
    loadKioskData();
  }, [loadKioskData]);

  // Sanitized patient projections (STRICT ZERO CLINICAL LEAKAGE)
  const sanitizedQueue = useMemo(() => {
    // Sort patients by priority & arrival
    const sorted = [...rawPatients].sort((a, b) => {
      const prioOrder: Record<string, number> = { Rojo: 1, Amarillo: 2, Verde: 3 };
      const pa = prioOrder[a.prioridad] ?? 4;
      const pb = prioOrder[b.prioridad] ?? 4;
      if (pa !== pb) return pa - pb;
      const ta = new Date(a.horaRecepcion || a.fechaIngreso || 0).getTime();
      const tb = new Date(b.horaRecepcion || b.fechaIngreso || 0).getTime();
      return ta - tb;
    });

    const totalActive = sorted.filter((p) => p.estado !== 'Alta').length;

    return sorted
      .map((patient, index) => {
        const queuePos = patient.estado !== 'Alta' ? index + 1 : undefined;
        return sanitizeForPublicKiosk(patient, {
          queuePosition: queuePos,
          totalInQueue: totalActive,
        });
      })
      .filter((p): p is PublicKioskTracingData => p !== null);
  }, [rawPatients]);

  // Selected patient projection
  const activePatient = useMemo(() => {
    if (!selectedPatientId) return null;
    const query = selectedPatientId.trim().toLowerCase();
    return (
      sanitizedQueue.find(
        (p) =>
          p.id.toLowerCase() === query ||
          p.displayFolio.toLowerCase() === query ||
          p.displayFolio.toLowerCase().replace(/[^a-z0-9]/g, '') === query.replace(/[^a-z0-9]/g, '')
      ) || null
    );
  }, [selectedPatientId, sanitizedQueue]);

  // Filtered queue for table display
  const filteredQueue = useMemo(() => {
    return sanitizedQueue.filter((p) => {
      if (filterPriority !== 'todos' && p.prioridad?.toLowerCase() !== filterPriority.toLowerCase()) {
        return false;
      }
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matchesFolio = p.displayFolio.toLowerCase().includes(q);
        const matchesMasked = p.maskedName.toLowerCase().includes(q);
        const matchesEstado = p.estadoLabel.toLowerCase().includes(q);
        const matchesHabitacion = (p.habitacion || '').toLowerCase().includes(q);
        if (!matchesFolio && !matchesMasked && !matchesEstado && !matchesHabitacion) {
          return false;
        }
      }
      return true;
    });
  }, [sanitizedQueue, filterPriority, searchQuery]);

  // Priority color styling helper
  const getPriorityBadge = (prioridad?: KioskPriority) => {
    switch (prioridad) {
      case 'Rojo':
        return {
          bg: 'bg-red-500/10 text-red-600 border-red-500/30',
          dot: 'bg-red-500',
          label: 'Triage Rojo · Inmediato',
        };
      case 'Amarillo':
        return {
          bg: 'bg-amber-500/10 text-amber-600 border-amber-500/30',
          dot: 'bg-amber-500',
          label: 'Triage Amarillo · Urgente',
        };
      case 'Verde':
      default:
        return {
          bg: 'bg-emerald-500/10 text-emerald-600 border-emerald-500/30',
          dot: 'bg-emerald-500',
          label: 'Triage Verde · Estándar',
        };
    }
  };

  const handleManualSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;
    const match = sanitizedQueue.find(
      (p) =>
        p.displayFolio.toLowerCase().includes(searchQuery.toLowerCase().trim()) ||
        p.id.toLowerCase().includes(searchQuery.toLowerCase().trim())
    );
    if (match) {
      setSelectedPatientId(match.id);
    }
  };

  const handleReturnToLogin = () => {
    if (onExitToLogin) {
      onExitToLogin();
      return;
    }
    // Default browser fallback to login screen
    window.location.href = '/';
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans selection:bg-blue-600 selection:text-white">
      {/* Top Public Header */}
      <header className="bg-slate-900/90 backdrop-blur border-b border-slate-800 px-6 py-4 sticky top-0 z-30 shadow-lg">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="bg-blue-600/20 p-1.5 rounded-xl border border-blue-500/30 flex items-center justify-center">
              <BrandLogo className="h-8 w-auto" alt={BRAND_NAME} onDark />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl font-bold tracking-tight text-white">{BRAND_SHORT}</h1>
                <span className="bg-blue-500/10 text-blue-400 border border-blue-500/30 text-xs px-2 py-0.5 rounded-full font-medium">
                  Kiosco Público
                </span>
              </div>
              <p className="text-xs text-slate-400">
                {[BRAND_LOCATION, 'Sala de Espera y Trazabilidad en Tiempo Real'].filter(Boolean).join(' · ')}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-6">
            {/* Live Clock Display */}
            <div className="text-right hidden sm:block">
              <div className="text-xl font-mono font-bold tracking-wider text-blue-400 flex items-center justify-end gap-1.5">
                <Clock className="w-4 h-4 text-blue-400 animate-pulse" />
                {currentTime || '00:00:00'}
              </div>
              <div className="text-xs text-slate-400 capitalize flex items-center justify-end gap-2">
                <span>{currentDate}</span>
                <span className="text-[10px] text-slate-500 font-mono">
                  (Sync: {lastRefreshed.toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' })})
                </span>
              </div>
            </div>

            {/* Quick Refresh */}
            <button
              onClick={loadKioskData}
              title={`Actualizar datos (última: ${lastRefreshed.toLocaleTimeString()})`}
              className="p-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 transition-colors border border-slate-700"
            >
              <RefreshCw className={`w-4 h-4 ${isRefreshing ? 'animate-spin text-blue-400' : ''}`} />
            </button>

            {/* Staff Access Portal */}
            <button
              onClick={handleReturnToLogin}
              className="flex items-center gap-2 text-xs font-semibold px-3 py-2 rounded-lg bg-slate-800 hover:bg-blue-600 text-slate-300 hover:text-white transition-all border border-slate-700 hover:border-blue-500 shadow-sm"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Personal Médico</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Kiosk Container */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-4 sm:p-6 lg:p-8 space-y-6">
        {/* Privacy Notification Banner */}
        <div className="bg-gradient-to-r from-blue-950/60 via-slate-900 to-slate-900 border border-blue-800/40 rounded-xl p-4 flex items-center justify-between gap-4 shadow-md">
          <div className="flex items-center gap-3">
            <div className="bg-blue-500/10 p-2 rounded-lg text-blue-400">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <p className="text-sm font-semibold text-white">
                Pantalla de Trazabilidad Pública Protegida
              </p>
              <p className="text-xs text-slate-400">
                Por protección de datos personales, los apellidos se muestran abreviados y no se exponen diagnósticos ni datos clínicos confidenciales.
              </p>
            </div>
          </div>
          <span className="hidden md:inline-flex items-center gap-1.5 text-xs font-mono text-emerald-400 bg-emerald-950/50 border border-emerald-800/50 px-2.5 py-1 rounded-full">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping" />
            En vivo
          </span>
        </div>

        {/* Search & Folio Query Bar */}
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 shadow-lg">
          <form onSubmit={handleManualSearch} className="flex flex-col sm:flex-row items-center gap-3">
            <div className="relative flex-1 w-full">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-500" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder=""
                className="w-full bg-slate-950 border border-slate-800 rounded-lg pl-11 pr-4 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-all"
              />
            </div>
            <div className="flex items-center gap-2 w-full sm:w-auto">
              <button
                type="submit"
                className="flex-1 sm:flex-none px-5 py-2.5 bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold rounded-lg transition-colors shadow-md flex items-center justify-center gap-2"
              >
                <span>Consultar</span>
                <ChevronRight className="w-4 h-4" />
              </button>
              {selectedPatientId && (
                <button
                  type="button"
                  onClick={() => setSelectedPatientId(null)}
                  className="px-4 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-300 text-sm font-medium rounded-lg transition-colors border border-slate-700"
                >
                  Ver Todos
                </button>
              )}
            </div>
          </form>
        </div>

        {/* ACTIVE SINGLE PATIENT TRACING CARD */}
        {activePatient ? (
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 sm:p-8 shadow-2xl space-y-8 animate-fadeIn">
            {/* Top Bar of Card */}
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-6">
              <div className="space-y-1">
                <div className="flex items-center gap-3">
                  <button
                    onClick={() => setSelectedPatientId(null)}
                    className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white transition-colors"
                    title="Volver a la cartelera"
                  >
                    <ArrowLeft className="w-5 h-5" />
                  </button>
                  <span className="text-2xl sm:text-3xl font-mono font-bold tracking-tight text-white bg-slate-950 px-4 py-1.5 rounded-xl border border-slate-800">
                    {activePatient.displayFolio}
                  </span>
                  <span
                    className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold border ${
                      getPriorityBadge(activePatient.prioridad).bg
                    }`}
                  >
                    <span
                      className={`w-2 h-2 rounded-full ${
                        getPriorityBadge(activePatient.prioridad).dot
                      }`}
                    />
                    {getPriorityBadge(activePatient.prioridad).label}
                  </span>
                </div>
                <h2 className="text-2xl font-bold text-white pt-2 flex items-center gap-2">
                  <User className="w-6 h-6 text-blue-400" />
                  {activePatient.maskedName}
                </h2>
              </div>

              {/* Status and Queue Position Highlight */}
              <div className="flex items-center gap-4">
                {activePatient.queuePosition && (
                  <div className="bg-blue-950/80 border border-blue-800/60 px-4 py-2 rounded-xl text-center">
                    <p className="text-xs text-blue-400 font-medium">Turno en Fila</p>
                    <p className="text-xl font-bold font-mono text-white">
                      #{activePatient.queuePosition}
                      <span className="text-xs font-normal text-slate-400 ml-1">
                        de {activePatient.totalInQueue || 0}
                      </span>
                    </p>
                  </div>
                )}
                <div className="bg-slate-950 border border-slate-800 px-4 py-2 rounded-xl text-center">
                  <p className="text-xs text-slate-400 font-medium">Ubicación Actual</p>
                  <p className="text-sm font-semibold text-emerald-400 flex items-center gap-1.5 justify-center">
                    <Bed className="w-4 h-4" />
                    {activePatient.habitacion}
                  </p>
                </div>
              </div>
            </div>

            {/* 6-STEP VISUAL TIMELINE PROGRESS */}
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-slate-300 uppercase tracking-wider flex items-center gap-2">
                  <Activity className="w-4 h-4 text-blue-400" />
                  Progreso del Proceso de Atención Hospitalaria
                </h3>
                <span className="text-xs text-slate-400">
                  Paso {activePatient.stepNumber} de 6 · {activePatient.estadoLabel}
                </span>
              </div>

              <div className="grid grid-cols-2 md:grid-cols-6 gap-3 pt-2">
                {KIOSK_STEPS.map((stepItem) => {
                  const isCompleted = stepItem.step < activePatient.stepNumber;
                  const isCurrent = stepItem.step === activePatient.stepNumber;

                  return (
                    <div
                      key={stepItem.step}
                      className={`relative p-4 rounded-xl border transition-all flex flex-col justify-between ${
                        isCurrent
                          ? 'bg-blue-950/60 border-blue-500 ring-2 ring-blue-500/30 shadow-lg'
                          : isCompleted
                          ? 'bg-slate-950/60 border-slate-800 opacity-90'
                          : 'bg-slate-950/20 border-slate-800/40 opacity-40'
                      }`}
                    >
                      {/* Status indicator icon */}
                      <div className="flex items-center justify-between mb-2">
                        <span
                          className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold ${
                            isCurrent
                              ? 'bg-blue-500 text-white'
                              : isCompleted
                              ? 'bg-emerald-600 text-white'
                              : 'bg-slate-800 text-slate-400'
                          }`}
                        >
                          {isCompleted ? <CheckCircle2 className="w-4 h-4" /> : stepItem.step}
                        </span>
                        {isCurrent && (
                          <span className="flex h-2.5 w-2.5 relative">
                            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-blue-400 opacity-75"></span>
                            <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-blue-500"></span>
                          </span>
                        )}
                      </div>

                      <div>
                        <p
                          className={`text-sm font-semibold leading-snug ${
                            isCurrent ? 'text-white' : isCompleted ? 'text-slate-200' : 'text-slate-500'
                          }`}
                        >
                          {stepItem.label}
                        </p>
                        <p className="text-xs text-slate-400 mt-1 line-clamp-2">
                          {stepItem.desc}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Current State Detailed Instructions */}
            <div className="bg-slate-950 border border-slate-800 rounded-xl p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div className="flex items-start gap-3.5">
                <div className="bg-blue-500/10 p-2.5 rounded-xl border border-blue-500/20 text-blue-400 mt-0.5">
                  <Sparkles className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="text-base font-bold text-white">
                    Estado Actual: {activePatient.estadoLabel}
                  </h4>
                  <p className="text-sm text-slate-300 mt-0.5">
                    {activePatient.estadoDescription}
                  </p>
                  <p className="text-xs text-slate-500 mt-2">
                    Por favor permanezca en la sala o módulo asignado ({activePatient.habitacion}). El equipo de urgencias lo llamará por su folio.
                  </p>
                </div>
              </div>

              <button
                onClick={() => setSelectedPatientId(null)}
                className="w-full sm:w-auto px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold rounded-lg border border-slate-700 transition-colors whitespace-nowrap"
              >
                Cerrar consulta individual
              </button>
            </div>
          </div>
        ) : (
          /* GENERAL WAITING ROOM TV QUEUE BOARD */
          <div className="space-y-6 animate-fadeIn">
            {/* Overview Stats Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex items-center justify-between">
                <div>
                  <p className="text-xs text-slate-400 font-medium">Pacientes en Atención</p>
                  <p className="text-2xl font-bold font-mono text-white mt-1">
                    {sanitizedQueue.filter((p) => p.estado !== 'Alta').length}
                  </p>
                </div>
                <div className="p-3 bg-blue-500/10 text-blue-400 rounded-xl">
                  <Users className="w-6 h-6" />
                </div>
              </div>

              <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex items-center justify-between">
                <div>
                  <p className="text-xs text-slate-400 font-medium">En Triage / Espera</p>
                  <p className="text-2xl font-bold font-mono text-amber-400 mt-1">
                    {
                      sanitizedQueue.filter(
                        (p) =>
                          p.estado === 'Registrado' ||
                          p.estado === 'En toma de signos vitales' ||
                          p.estado === 'En sala de espera'
                      ).length
                    }
                  </p>
                </div>
                <div className="p-3 bg-amber-500/10 text-amber-400 rounded-xl">
                  <Activity className="w-6 h-6" />
                </div>
              </div>

              <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex items-center justify-between">
                <div>
                  <p className="text-xs text-slate-400 font-medium">En Consulta Médica</p>
                  <p className="text-2xl font-bold font-mono text-emerald-400 mt-1">
                    {sanitizedQueue.filter((p) => p.estado === 'En consulta').length}
                  </p>
                </div>
                <div className="p-3 bg-emerald-500/10 text-emerald-400 rounded-xl">
                  <CheckCircle2 className="w-6 h-6" />
                </div>
              </div>
            </div>

            {/* Table Container */}
            <div className="bg-slate-900 border border-slate-800 rounded-2xl shadow-xl overflow-hidden">
              <div className="p-5 border-b border-slate-800 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h3 className="text-base font-bold text-white flex items-center gap-2">
                    <Activity className="w-5 h-5 text-blue-400" />
                    Cartelera General de Sala de Espera
                  </h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Turnos y trazabilidad en tiempo real para pacientes y acompañantes
                  </p>
                </div>

                {/* Filter Chips */}
                <div className="flex items-center gap-2">
                  <span className="text-xs text-slate-400 mr-1 hidden sm:inline">Prioridad:</span>
                  {(['todos', 'rojo', 'amarillo', 'verde'] as const).map((filter) => (
                    <button
                      key={filter}
                      onClick={() => setFilterPriority(filter)}
                      className={`px-3 py-1 rounded-lg text-xs font-semibold capitalize transition-all ${
                        filterPriority === filter
                          ? 'bg-blue-600 text-white shadow-md'
                          : 'bg-slate-800 text-slate-400 hover:bg-slate-700 hover:text-slate-200'
                      }`}
                    >
                      {filter}
                    </button>
                  ))}
                </div>
              </div>

              {/* Table */}
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-950/80 text-slate-400 text-xs uppercase font-semibold border-b border-slate-800">
                    <tr>
                      <th className="px-6 py-3.5">Folio</th>
                      <th className="px-6 py-3.5">Paciente</th>
                      <th className="px-6 py-3.5">Triage</th>
                      <th className="px-6 py-3.5">Estado</th>
                      <th className="px-6 py-3.5">Ubicación / Cama</th>
                      <th className="px-6 py-3.5 text-center">Fila</th>
                      <th className="px-6 py-3.5 text-right">Acción</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60 font-medium">
                    {filteredQueue.length > 0 ? (
                      filteredQueue.map((patient) => {
                        const prio = getPriorityBadge(patient.prioridad);
                        return (
                          <tr
                            key={patient.id}
                            className="hover:bg-slate-800/50 transition-colors group cursor-pointer"
                            onClick={() => setSelectedPatientId(patient.id)}
                          >
                            <td className="px-6 py-4">
                              <span className="font-mono font-bold text-white bg-slate-950 px-2.5 py-1 rounded-lg border border-slate-800 group-hover:border-blue-500/50 transition-colors">
                                {patient.displayFolio}
                              </span>
                            </td>
                            <td className="px-6 py-4 text-white font-semibold flex items-center gap-2">
                              <User className="w-4 h-4 text-slate-500" />
                              {patient.maskedName}
                            </td>
                            <td className="px-6 py-4">
                              <span
                                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border ${prio.bg}`}
                              >
                                <span className={`w-1.5 h-1.5 rounded-full ${prio.dot}`} />
                                {patient.prioridad || 'Verde'}
                              </span>
                            </td>
                            <td className="px-6 py-4">
                              <div className="flex items-center gap-2">
                                <span className="text-xs bg-slate-800 text-slate-300 px-2 py-0.5 rounded font-mono">
                                  Paso {patient.stepNumber}
                                </span>
                                <span className="text-slate-200">{patient.estadoLabel}</span>
                              </div>
                            </td>
                            <td className="px-6 py-4 text-slate-300">
                              <span className="flex items-center gap-1.5">
                                <Bed className="w-3.5 h-3.5 text-slate-500" />
                                {patient.habitacion}
                              </span>
                            </td>
                            <td className="px-6 py-4 text-center">
                              {patient.queuePosition ? (
                                <span className="font-mono text-xs font-bold text-blue-400 bg-blue-950/60 border border-blue-800/40 px-2 py-1 rounded">
                                  #{patient.queuePosition}
                                </span>
                              ) : (
                                <span className="text-xs text-slate-500">—</span>
                              )}
                            </td>
                            <td className="px-6 py-4 text-right">
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setSelectedPatientId(patient.id);
                                }}
                                className="inline-flex items-center gap-1 text-xs font-semibold text-blue-400 hover:text-blue-300 bg-blue-950/40 hover:bg-blue-900/40 border border-blue-800/40 px-3 py-1.5 rounded-lg transition-all"
                              >
                                <span>Ver Turno</span>
                                <ChevronRight className="w-3.5 h-3.5" />
                              </button>
                            </td>
                          </tr>
                        );
                      })
                    ) : (
                      <tr>
                        <td colSpan={7} className="px-6 py-12 text-center text-slate-500">
                          <Activity className="w-8 h-8 mx-auto mb-2 text-slate-600" />
                          <p className="text-sm font-semibold">Sin pacientes en espera</p>
                          <p className="text-xs mt-1 text-slate-400">Los registros de recepción y consulta médica aparecerán aquí en tiempo real.</p>
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Public Footer */}
      <footer className="bg-slate-900/80 border-t border-slate-800 py-4 px-6 text-center text-xs text-slate-500">
        <p>
          {BRAND_NAME} · Sistema de Información Hospitalaria MediSwift · Todos los derechos reservados.
        </p>
        <p className="text-[11px] text-slate-600 mt-0.5">
          Para atención médica inmediata diríjase al módulo central de enfermería o recepción de urgencias.
        </p>
      </footer>
    </div>
  );
};
