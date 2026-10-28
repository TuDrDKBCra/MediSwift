import { useEffect, useState } from 'react';
import type { Notification } from '../../types';
import type { UserProfile } from '../../types/auth';
import type { RolePreviewState } from '../AdminRolePreviewModal';
import type { SystemControl, Announcement } from '../../types/comms';
import type { TenantProfile } from '../../types/tenant';
import { tenantService } from '../../services/tenantService';
import { ROLE_LABELS } from '../../constants/permissions';
import { OfflineBanner } from '../OfflineBanner';
import { ServiceNoticeBanner } from '../ServiceNoticeBanner';
import { AnnouncementBanner } from '../AnnouncementBanner';

export interface AppBannersProps {
  profile: UserProfile;
  rolePreview: RolePreviewState | null;
  isAdminAccount: boolean;
  onExitRolePreview: () => void;
  control: SystemControl;
  isNoticePeriod: boolean;
  isSuspended: boolean;
  latestAnnouncement: Announcement | null;
  connectionError: string | null;
  notification?: Notification | null;
}

export function AppBanners({
  profile,
  rolePreview,
  isAdminAccount,
  onExitRolePreview,
  control,
  isNoticePeriod,
  isSuspended,
  latestAnnouncement,
  connectionError,
}: AppBannersProps) {
  const [tenant, setTenant] = useState<TenantProfile>(() => tenantService.getActiveTenant());

  useEffect(() => {
    return tenantService.subscribe((t) => setTenant(t));
  }, []);

  const sub = tenant.subscription;

  return (
    <>
      <OfflineBanner />

      {sub?.estado === 'suspendida' ? (
        <div
          className="px-4 py-2 bg-red-800 text-white text-xs font-semibold flex items-center justify-between gap-3 border-b border-red-900"
          role="alert"
        >
          <div className="flex items-center gap-2">
            <span className="uppercase tracking-wider font-bold bg-red-950 px-2 py-0.5 rounded text-[10px]">
              Suscripción Suspendida
            </span>
            <span>
              La suscripción de <strong>{tenant.name || tenant.shortName}</strong> está suspendida. El sistema opera en modo de consulta histórica conforme a la NOM-024-SSA3-2012.
            </span>
          </div>
          <span className="text-[11px] opacity-90 shrink-0">Contacte a Soporte MediSwift</span>
        </div>
      ) : sub?.estado === 'periodo_gracia' ? (
        <div
          className="px-4 py-1.5 bg-amber-500 text-slate-950 text-xs font-semibold flex items-center justify-between gap-3 border-b border-amber-600"
          role="status"
        >
          <div className="flex items-center gap-2">
            <span className="uppercase tracking-wider font-bold bg-amber-700/30 text-slate-900 px-2 py-0.5 rounded text-[10px]">
              Período de Gracia
            </span>
            <span>
              La renta SaaS de <strong>{tenant.name || tenant.shortName}</strong> está en período de gracia{sub.vigenciaHasta ? ` (vence: ${sub.vigenciaHasta})` : ''}. Renueve su licencia para evitar la suspensión.
            </span>
          </div>
        </div>
      ) : sub?.plan === 'trial' ? (
        <div
          className="px-4 py-1 bg-sky-900 text-sky-100 text-[11px] font-medium flex items-center justify-between gap-3 border-b border-sky-800"
          role="status"
        >
          <div className="flex items-center gap-2">
            <span className="uppercase tracking-wider font-bold bg-sky-800 px-1.5 py-0.5 rounded text-[9px] text-sky-200">
              Evaluación SaaS
            </span>
            <span>
              Sede clínica en período de evaluación técnica{sub.vigenciaHasta ? ` (válido hasta: ${sub.vigenciaHasta})` : ''}.
            </span>
          </div>
        </div>
      ) : null}

      {profile.isDemoAccount && (
        <div
          className="px-3 py-1 bg-teal-800 text-teal-50 text-[11px] font-semibold text-center"
          role="status"
        >
          <span className="hidden sm:inline">Demostración · menú de cuenta → Vista previa de rol para simular otros perfiles</span>
          <span className="sm:hidden">Modo demostración</span>
        </div>
      )}

      {rolePreview && isAdminAccount && (
        <div
          className="px-4 py-1.5 bg-amber-500 text-mdc-navy text-xs font-semibold flex items-center justify-between gap-2"
          role="status"
        >
          <span>
            Vista previa: {rolePreview.displayName} ({ROLE_LABELS[rolePreview.role]}) — cuenta
            de administrador activa
          </span>
          <button
            type="button"
            onClick={onExitRolePreview}
            className="underline font-bold shrink-0"
          >
            Salir
          </button>
        </div>
      )}

      <ServiceNoticeBanner
        control={control}
        isNoticePeriod={isNoticePeriod}
        isSuspended={isSuspended}
      />

      {latestAnnouncement && <AnnouncementBanner announcement={latestAnnouncement} />}

      {connectionError && (
        <div
          className="px-4 py-1.5 bg-red-900 text-red-100 text-xs border-b border-red-800"
          role="alert"
        >
          <strong>Sistema:</strong> {connectionError}
        </div>
      )}
    </>
  );
}
