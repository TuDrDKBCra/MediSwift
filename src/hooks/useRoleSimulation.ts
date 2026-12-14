import { useState, useCallback, useMemo } from 'react';
import type { UserProfile, UserRole } from '../types/auth';
import type { SessionIdentity } from '../types/comms';
import type { AppSection } from '../constants/navigation';
import type { RolePreviewState } from '../components/AdminRolePreviewModal';

import {
  getAllowedSections,
  getAllowedTabs,
  getDefaultSection,
  canPerform,
  canAccessSection,
  canAccessTab,
} from '../constants/permissions';
import { canCreatePharmacyRequest } from '../types/pharmacy';

export const ROLE_PREVIEW_KEY = 'mediswift_role_preview';
export const LEGACY_ROLE_PREVIEW_KEY = 'mdc_role_preview';

export function loadStoredRolePreview(): RolePreviewState | null {
  try {
    const raw =
      sessionStorage.getItem(ROLE_PREVIEW_KEY) ??
      sessionStorage.getItem(LEGACY_ROLE_PREVIEW_KEY);
    return raw ? (JSON.parse(raw) as RolePreviewState) : null;
  } catch {
    return null;
  }
}

export interface UseRoleSimulationOptions {
  profile: UserProfile | null;
  role: UserRole | null;
  isSuperAdmin?: boolean;
  sessionIdentity?: SessionIdentity | null;
  activeSection?: AppSection;
  onSectionRedirect?: (section: AppSection) => void;
}

export interface RoleSimulationPermissions {
  canCreatePatient: boolean;
  canEditPatientDemographics: boolean;
  canDeletePatient: boolean;
  canChangeStatus: boolean;
  canManagePharmacy: boolean;
  canManageFormats: boolean;
  canManageServicePrices: boolean;
  canBroadcast: boolean;
  canManageStaff: boolean;
  canManageSystem: boolean;
  canManageUsers: boolean;
  canRequestPharmacy: boolean;
}

export function useRoleSimulation({
  profile,
  role,
  isSuperAdmin,
  sessionIdentity,
  activeSection,
  onSectionRedirect,
}: UseRoleSimulationOptions) {
  const [rolePreview, setRolePreview] = useState<RolePreviewState | null>(loadStoredRolePreview);
  const [showRolePreview, setShowRolePreview] = useState(false);

  const isAdminAccount = profile?.role === 'administradora';
  const effectiveRole: UserRole | null =
    isAdminAccount && rolePreview ? rolePreview.role : role;

  const uiProfile: UserProfile | null =
    profile && isAdminAccount && rolePreview
      ? { ...profile, role: rolePreview.role, nombre: rolePreview.displayName }
      : profile && sessionIdentity
        ? {
            ...profile,
            nombre: sessionIdentity.staffNombre,
            cedulaProfesional: sessionIdentity.cedulaProfesional || profile.cedulaProfesional,
            especialidad: sessionIdentity.especialidad || profile.especialidad,
            area: sessionIdentity.area || profile.area,
          }
        : profile;

  const senderName =
    (isAdminAccount && rolePreview ? rolePreview.displayName : sessionIdentity?.staffNombre) ??
    uiProfile?.nombre ??
    profile?.nombre ??
    'Usuario';

  const applyRolePreview = useCallback(
    (preview: RolePreviewState | null) => {
      setRolePreview(preview);
      if (preview) {
        sessionStorage.setItem(ROLE_PREVIEW_KEY, JSON.stringify(preview));
      } else {
        sessionStorage.removeItem(ROLE_PREVIEW_KEY);
      }
      if (preview && activeSection && !canAccessSection(preview.role, activeSection)) {
        onSectionRedirect?.(getDefaultSection(preview.role));
      }
    },
    [activeSection, onSectionRedirect],
  );

  const clearRolePreview = useCallback(() => {
    setRolePreview(null);
    sessionStorage.removeItem(ROLE_PREVIEW_KEY);
  }, []);

  const effectiveIsSuperAdmin = Boolean(isSuperAdmin ?? profile?.isSuperAdmin) && !rolePreview;

  const allowedSections = useMemo(
    () => (effectiveRole ? getAllowedSections(effectiveRole, effectiveIsSuperAdmin) : []),
    [effectiveRole, effectiveIsSuperAdmin],
  );

  const allowedTabs = useMemo(
    () => (effectiveRole ? getAllowedTabs(effectiveRole) : []),
    [effectiveRole],
  );

  const permissions: RoleSimulationPermissions = useMemo(() => {
    const canCreate = effectiveRole ? canPerform(effectiveRole, 'createPatient') : false;
    const canChange = effectiveRole ? canPerform(effectiveRole, 'changeStatus') : false;
    const canDel = isAdminAccount
      ? canPerform('administradora', 'deletePatient')
      : profile?.canDeletePatient === true || (effectiveRole ? canPerform(effectiveRole, 'deletePatient') : false);

    return {
      canCreatePatient: canCreate,
      canEditPatientDemographics: canCreate || canChange,
      canDeletePatient: canDel,
      canChangeStatus: canChange,
      canManagePharmacy: isAdminAccount ? true : effectiveRole ? canPerform(effectiveRole, 'managePharmacy') : false,
      canManageFormats: isAdminAccount ? true : effectiveRole ? canPerform(effectiveRole, 'manageFormats') : false,
      canManageServicePrices: isAdminAccount ? true : effectiveRole ? canPerform(effectiveRole, 'manageServicePrices') : false,
      canBroadcast: isAdminAccount ? true : effectiveRole ? canPerform(effectiveRole, 'broadcastAnnouncements') : false,
      canManageStaff: isAdminAccount ? true : effectiveRole ? canPerform(effectiveRole, 'manageStaff') : false,
      canManageSystem: isAdminAccount ? canPerform('administradora', 'manageSystemControl') : false,
      canManageUsers: isAdminAccount,
      canRequestPharmacy: effectiveRole ? canCreatePharmacyRequest(effectiveRole) : false,
    };
  }, [effectiveRole, isAdminAccount]);

  const isRoleRestricted = useCallback(
    (targetSection: AppSection) => {
      if (!effectiveRole) return true;
      return !canAccessSection(effectiveRole, targetSection, effectiveIsSuperAdmin);
    },
    [effectiveRole, effectiveIsSuperAdmin],
  );

  return {
    rolePreview,
    setRolePreview,
    showRolePreview,
    setShowRolePreview,
    isAdminAccount,
    effectiveRole,
    uiProfile,
    senderName,
    applyRolePreview,
    clearRolePreview,
    allowedSections,
    allowedTabs,
    permissions,
    isRoleRestricted,
    canAccessSection,
    canAccessTab,
  };
}

export type RoleSimulationState = ReturnType<typeof useRoleSimulation>;
