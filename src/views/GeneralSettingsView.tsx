import { useEffect, useState } from 'react';
import type { Theme } from '../types';
import {
  useAppConfig,
  DEFAULT_CONFIG,
  type AppConfig,
  type DefaultLanding,
} from '../hooks/useAppConfig';
import { db } from '../lib/firebase';
import { doc, setDoc } from 'firebase/firestore';
import { Settings2, Building2, LayoutDashboard, Bell, Shield, Undo, RefreshCw } from '../constants/icons';
import { AseguradorasAdminView } from './AseguradorasAdminView';
import { EspecialidadesAdminPanel } from '../components/admin/EspecialidadesAdminPanel';

interface Props {
  theme: Theme;
  onNotify: (msg: string, type: 'success' | 'error' | 'warning') => void;
  isAdmin?: boolean;
}

export function GeneralSettingsView({ theme, onNotify, isAdmin }: Props) {
  const { config: globalConfig, loading, error } = useAppConfig();
  const [local, setLocal] = useState<AppConfig>(globalConfig);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!loading) setLocal(globalConfig);
  }, [globalConfig, loading]);

  const patch = (partial: Partial<AppConfig>) => setLocal((p) => ({ ...p, ...partial }));

  const handleSave = async () => {
    setSaving(true);
    try {
      await setDoc(
        doc(db, 'settings', 'hospital'),
        {
          hospitalDisplayName: local.hospitalDisplayName,
          defaultLanding: local.defaultLanding,
          showPatientCounter: local.showPatientCounter,
          compactHeader: local.compactHeader,
          soundNotifications: local.soundNotifications,
          autoLockReminders: local.autoLockReminders,
        },
        { merge: true },
      );
      onNotify('Configuración general guardada para el hospital.', 'success');
    } catch (e) {
      console.error(e);
      onNotify(e instanceof Error ? e.message : 'No se pudo guardar la configuración.', 'error');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <p className={`p-8 text-sm ${theme.muted}`}>Cargando configuración…</p>;
  }

  return (
    <div className={`${isAdmin ? 'max-w-5xl' : 'max-w-3xl'} mx-auto pb-10 space-y-6`}>
      <div>
        <h2 className={`text-xl font-bold uppercase tracking-wide flex items-center gap-2 ${theme.text}`}>
          <Settings2 className="w-5 h-5 text-mdc-blue" strokeWidth={1.75} />
          Configuración general
        </h2>
        <p className={`mt-1 text-sm ${theme.muted}`}>
          Opciones operativas de la aplicación web. Los cambios se aplican a todo el personal del hospital.
        </p>
        {error && (
          <p className="mt-2 text-xs text-amber-700 bg-amber-50 dark:bg-amber-900/30 border border-amber-300 rounded px-3 py-2">
            Aviso: {error}
          </p>
        )}
      </div>

      <section className={`rounded-xl border overflow-hidden ${theme.panel}`}>
        <header className={`px-4 py-3 border-b flex items-center gap-2 ${theme.border}`}>
          <Building2 className="w-4 h-4 text-mdc-teal" strokeWidth={1.75} />
          <h3 className={`font-bold text-sm uppercase ${theme.text}`}>Identidad del hospital</h3>
        </header>
        <div className="p-4 space-y-3">
          <label className="block">
            <span className={`text-xs font-bold uppercase ${theme.muted}`}>Nombre mostrado</span>
            <input
              type="text"
              value={local.hospitalDisplayName}
              onChange={(e) => patch({ hospitalDisplayName: e.target.value })}
              className={`mt-1.5 w-full px-3 py-2.5 border rounded-lg text-sm ${theme.input}`}
              placeholder="MediSwift Hospital"
            />
          </label>
        </div>
      </section>

      <section className={`rounded-xl border overflow-hidden ${theme.panel}`}>
        <header className={`px-4 py-3 border-b flex items-center gap-2 ${theme.border}`}>
          <LayoutDashboard className="w-4 h-4 text-mdc-teal" strokeWidth={1.75} />
          <h3 className={`font-bold text-sm uppercase ${theme.text}`}>Inicio y cabecera</h3>
        </header>
        <div className="p-4 space-y-4">
          <div>
            <span className={`text-xs font-bold uppercase ${theme.muted}`}>Pantalla al iniciar sesión</span>
            <div className="mt-2 flex flex-wrap gap-2">
              {(
                [
                  { id: 'inicio' as DefaultLanding, label: 'Panel Inicio' },
                  { id: 'urgencias' as DefaultLanding, label: 'Urgencias (cola)' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => patch({ defaultLanding: opt.id })}
                  className={`px-3 py-2 rounded-lg border text-sm font-semibold ${
                    local.defaultLanding === opt.id
                      ? 'bg-mdc-teal text-white border-mdc-teal'
                      : `${theme.border} ${theme.text}`
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <label className="flex items-start gap-3 cursor-pointer">
            <input
              type="checkbox"
              className="mt-1 accent-[var(--mdc-teal)]"
              checked={local.showPatientCounter}
              onChange={(e) => patch({ showPatientCounter: e.target.checked })}
            />
            <span>
              <span className={`block font-semibold text-sm ${theme.text}`}>Contador de pacientes en cabecera</span>
              <span className={`block text-xs ${theme.muted}`}>Muestra cuántos registros hay en cola/sistema.</span>
            </span>
          </label>

          <label className="flex items-start gap-3 cursor-pointer">
            <input
              type="checkbox"
              className="mt-1 accent-[var(--mdc-teal)]"
              checked={local.compactHeader}
              onChange={(e) => patch({ compactHeader: e.target.checked })}
            />
            <span>
              <span className={`block font-semibold text-sm ${theme.text}`}>Cabecera compacta</span>
              <span className={`block text-xs ${theme.muted}`}>Reduce la altura del menú superior.</span>
            </span>
          </label>
        </div>
      </section>

      <section className={`rounded-xl border overflow-hidden ${theme.panel}`}>
        <header className={`px-4 py-3 border-b flex items-center gap-2 ${theme.border}`}>
          <Bell className="w-4 h-4 text-mdc-teal" strokeWidth={1.75} />
          <h3 className={`font-bold text-sm uppercase ${theme.text}`}>Avisos y seguridad</h3>
        </header>
        <div className="p-4 space-y-4">
          <label className="flex items-start gap-3 cursor-pointer">
            <input
              type="checkbox"
              className="mt-1 accent-[var(--mdc-teal)]"
              checked={local.soundNotifications}
              onChange={(e) => patch({ soundNotifications: e.target.checked })}
            />
            <span>
              <span className={`block font-semibold text-sm ${theme.text}`}>Notificaciones sonoras</span>
              <span className={`block text-xs ${theme.muted}`}>
                Preferencia global (implementación de tonos por módulo en siguientes versiones).
              </span>
            </span>
          </label>

          <label className="flex items-start gap-3 cursor-pointer">
            <input
              type="checkbox"
              className="mt-1 accent-[var(--mdc-teal)]"
              checked={local.autoLockReminders}
              onChange={(e) => patch({ autoLockReminders: e.target.checked })}
            />
            <span>
              <span className={`block font-semibold text-sm ${theme.text}`}>Recordatorios de bloqueo por inactividad</span>
              <span className={`block text-xs ${theme.muted}`}>
                Mantiene avisos de seguridad de sesión en pantallas clínicas.
              </span>
            </span>
          </label>

          <div className={`flex items-start gap-2 p-3 rounded-lg border text-xs ${theme.border} ${theme.muted}`}>
            <Shield className="w-4 h-4 shrink-0 text-mdc-teal" strokeWidth={1.75} />
            El bloqueo por PIN y el cierre de sesión por inactividad siguen activos según la política del hospital.
          </div>
        </div>
      </section>

      {/* Sincronización e Integración Total de Base de Datos Ache-Swift */}
      <section className={`p-6 rounded-2xl border ${theme.panel} ${theme.border} space-y-4 shadow-sm`}>
        <div className="flex items-center justify-between gap-3 border-b pb-3 border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-teal-500/15 text-teal-600 dark:text-teal-400">
              <RefreshCw className="w-5 h-5" />
            </div>
            <div>
              <h3 className={`font-bold text-base ${theme.text}`}>Base de Datos Ache-Swift ↔ Medi-Swift</h3>
              <p className={`text-xs ${theme.muted}`}>
                Integración y reconciliación bidireccional en tiempo real entre Firestore (`hc_pacientes_global` ↔ `patients`).
              </p>
            </div>
          </div>
          <span className="text-xs font-black px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-600 border border-emerald-500/30">
            🟢 Puente Activo
          </span>
        </div>

        <p className={`text-xs leading-relaxed ${theme.muted}`}>
          Trae a MediSwift las historias de AcheSwift (nube, este navegador y el respaldo del hospital). Empareja por folio o por el mismo nombre, aunque la fecha de nacimiento venga vacía.
        </p>

        <button
          type="button"
          onClick={async () => {
            onNotify('Trayendo expedientes de AcheSwift…', 'warning');
            try {
              const { AcheSwiftSyncService } = await import('../services/acheSwiftSyncService');
              const res = await AcheSwiftSyncService.reconcileAllAcheSwiftPatients(db);
              onNotify(
                `AcheSwift: ${res.imported} nuevos, ${res.updated} actualizados, ${res.skipped} sin cambio.`,
                'success',
              );
            } catch (err) {
              onNotify('Error al traer expedientes de AcheSwift.', 'error');
            }
          }}
          className="his-btn-primary text-xs font-bold px-4 py-2.5 flex items-center gap-2 shadow-xs"
        >
          <RefreshCw className="w-4 h-4" />
          <span>Traer expedientes de AcheSwift</span>
        </button>
      </section>

      {/* Gestión de Cartera de Servicios y Especialidades de Interconsulta */}
      <EspecialidadesAdminPanel theme={theme} onNotify={onNotify} />

      {isAdmin && (
        <section id="plantillas-aseguradoras" className="space-y-3">
          <header className={`rounded-xl border px-4 py-3 flex items-center gap-2 ${theme.panel}`}>
            <Shield className="w-4 h-4 text-mdc-teal" strokeWidth={1.75} />
            <div>
              <h3 className={`font-bold text-sm uppercase ${theme.text}`}>Plantillas de aseguradoras</h3>
              <p className={`text-xs ${theme.muted}`}>
                Catálogo de formatos en blanco. Los informes se siguen generando en Seguros con el paciente
                seleccionado.
              </p>
            </div>
          </header>
          <AseguradorasAdminView
            theme={theme}
            onNotify={(msg, type) => onNotify(msg, type ?? 'success')}
          />
        </section>
      )}

      <div className={`sticky bottom-4 flex flex-wrap justify-end gap-3 p-3 rounded-xl border backdrop-blur shadow-md ${theme.panel}`}>
        <button
          type="button"
          className="his-btn-secondary"
          disabled={saving}
          onClick={() =>
            setLocal({
              ...local,
              hospitalDisplayName: DEFAULT_CONFIG.hospitalDisplayName,
              defaultLanding: DEFAULT_CONFIG.defaultLanding,
              showPatientCounter: DEFAULT_CONFIG.showPatientCounter,
              compactHeader: DEFAULT_CONFIG.compactHeader,
              soundNotifications: DEFAULT_CONFIG.soundNotifications,
              autoLockReminders: DEFAULT_CONFIG.autoLockReminders,
            })
          }
        >
          <Undo className="w-4 h-4" strokeWidth={1.75} />
          Restaurar
        </button>
        <button type="button" className="his-btn-primary" disabled={saving} onClick={handleSave}>
          {saving ? 'Guardando…' : 'Guardar configuración'}
        </button>
      </div>
    </div>
  );
}
