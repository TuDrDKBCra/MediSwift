import type { Notification } from '../../types';
import type { UserProfile } from '../../types/auth';
import type { RolePreviewState } from '../AdminRolePreviewModal';
import type { SystemControl, Announcement } from '../../types/comms';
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
  notification: Notification | null;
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
  notification,
}: AppBannersProps) {
  return (
    <>
      <OfflineBanner />

      {profile.isDemoAccount && (
        <div
          className="px-4 py-1.5 bg-mdc-teal text-mdc-navy text-xs font-semibold text-center"
          role="status"
        >
          <span className="hidden sm:inline">Modo demostración — acceso completo al HIS. Use el menú de cuenta → Vista previa de rol para simular otros perfiles.</span>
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

      {notification && (
        <div
          className={`fixed top-14 right-3 left-3 sm:left-auto sm:right-4 z-50 px-4 py-3 shadow-lg text-sm font-semibold sm:max-w-sm border rounded-lg ${
            notification.type === 'success'
              ? 'bg-mdc-teal text-mdc-navy'
              : notification.type === 'warning'
                ? 'bg-mdc-gold text-mdc-navy'
                : 'bg-red-600 text-white'
          }`}
          role="status"
          aria-live="polite"
        >
          {notification.text}
        </div>
      )}
    </>
  );
}
