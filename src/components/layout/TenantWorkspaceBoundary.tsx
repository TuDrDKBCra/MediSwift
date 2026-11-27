import React, { useState, useMemo } from 'react';
import { tenantService } from '../../services/tenantService';
import { normalizeInstitutionId } from '../../services/tenantStorage';
import { isOriginLockedToSingleTenant } from '../../utils/bootBrandingSync';
import { ShieldCheck, Building2, ChevronDown, Check, AlertTriangle } from 'lucide-react';

interface TenantWorkspaceBoundaryProps {
  institutionId: string;
  isSuperAdmin?: boolean;
  children: React.ReactNode;
}

/**
 * Contenedor Soberano de Aislamiento de Espacio de Trabajo por Institución.
 * Utiliza `key={institutionId}` para forzar a React a desmontar y purgar completamente
 * todo el estado local al cambiar de clínica/institución.
 * El conmutador de institución es visible EXCLUSIVAMENTE para Super Administradores.
 */
export function TenantWorkspaceBoundary({
  institutionId,
  isSuperAdmin = false,
  children,
}: TenantWorkspaceBoundaryProps) {
  const normalizedId = normalizeInstitutionId(institutionId);
  const [dropdownOpen, setDropdownOpen] = useState(false);

  const registry = useMemo(() => {
    return tenantService.getRegistry();
  }, [institutionId]);

  const activeTenant = useMemo(() => {
    return registry.find((t) => t.id === normalizedId) || tenantService.getActiveTenant();
  }, [registry, normalizedId]);

  const originLocked = isOriginLockedToSingleTenant();
  const handleSwitch = (targetId: string) => {
    if (!isSuperAdmin || originLocked) return;
    setDropdownOpen(false);
    tenantService.setActiveTenant(targetId);
  };

  return (
    <div key={normalizedId} className="flex-1 flex flex-col min-w-0 min-h-0 relative h-full w-full">
      {/* Selector de Institución: Visible EXCLUSIVAMENTE para Super Administradores en orígenes compartidos */}
      {isSuperAdmin && !originLocked && (
        <div className="bg-slate-900 border-b border-sky-800/40 text-slate-200 px-3 py-1.5 text-xs flex items-center justify-between z-40">
          <div className="flex items-center gap-2">
            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-sky-950 text-sky-400 border border-sky-700/50 flex items-center gap-1">
              <ShieldCheck className="w-3 h-3" />
              SuperAdmin Scope
            </span>
            <span className="text-slate-400 text-[11px] hidden sm:inline">Institución activa:</span>
            <div className="relative">
              <button
                type="button"
                onClick={() => setDropdownOpen((prev) => !prev)}
                className="font-bold text-white hover:text-sky-300 flex items-center gap-1.5 px-2 py-1 rounded bg-slate-800/80 border border-slate-700/80 cursor-pointer"
                title="Conmutar institución (Solo Super Administrador)"
              >
                <Building2 className="w-3.5 h-3.5 text-sky-400" />
                <span>{activeTenant.name || normalizedId}</span>
                <ChevronDown className="w-3 h-3 text-slate-400" />
              </button>

              {dropdownOpen && (
                <div className="absolute left-0 mt-1 w-64 bg-slate-900 border border-slate-700 rounded-xl shadow-2xl py-1.5 z-50">
                  <div className="px-3 py-1 text-[10px] uppercase font-bold text-slate-400 border-b border-slate-800 mb-1">
                    Cambiar Institución Activa
                  </div>
                  <div className="max-h-60 overflow-y-auto">
                    {registry.map((item) => {
                      const isCurrent = item.id === normalizedId;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => handleSwitch(item.id)}
                          className={`w-full text-left px-3 py-1.5 text-xs flex items-center justify-between hover:bg-slate-800 transition cursor-pointer ${
                            isCurrent ? 'text-sky-400 font-bold bg-slate-800/50' : 'text-slate-300'
                          }`}
                        >
                          <div className="truncate">
                            <div>{item.name}</div>
                            <div className="text-[10px] text-slate-500 font-mono">/institutions/{item.id}</div>
                          </div>
                          {isCurrent && <Check className="w-3.5 h-3.5 text-sky-400 shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="text-[10px] text-slate-400 font-mono hidden md:inline">
            /institutions/{normalizedId}
          </div>
        </div>
      )}

      {/* Banner reactivo de suspensión si la institución está suspendida */}
      {Boolean((activeTenant as any).status === 'suspended' || activeTenant.subscription?.estado === 'suspendida') && (
        <div className="bg-red-500/15 border-b border-red-500/30 text-red-700 dark:text-red-300 px-4 py-2 text-xs font-bold text-center flex items-center justify-center gap-2 z-30">
          <AlertTriangle className="w-4 h-4 text-red-500 shrink-0" />
          <span>Servicio temporalmente suspendido para {activeTenant.name || normalizedId}. Contacte al administrador central de MediSwift.</span>
        </div>
      )}

      {/* Área de trabajo institucional completamente aislada */}
      {children}
    </div>
  );
}
