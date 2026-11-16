import type { Theme, Patient, Notification } from '../../types';
import type { UserProfile } from '../../types/auth';
import type { SessionIdentity, StaffMember, SystemControl } from '../../types/comms';
import type { ShortcutConfig } from '../../hooks/useCustomShortcuts';
import type { AppModalsState } from '../../hooks/useAppModals';
import type { RoleSimulationState } from '../../hooks/useRoleSimulation';
import { uploadPatientDocument } from '../../utils/patientDocuments';
import { withSyncedAge } from '../../utils/patientAge';
import { displayFolio } from '../../utils/patientFolio';
import { ReceptionModal } from '../ReceptionModal';
import { PatientEditModal } from '../PatientEditModal';
import { ChangePasswordModal } from '../ChangePasswordModal';
import { AdminRolePreviewModal } from '../AdminRolePreviewModal';
import { AccountSettingsModal } from '../AccountSettingsModal';
import { InactivityWarningModal } from '../InactivityWarningModal';
import { ConfirmationModal } from '../ConfirmationModal';
import { ShortcutsConfigModal } from '../ShortcutsConfigModal';

export interface AppModalsContainerProps {
  theme: Theme;
  profile: UserProfile | null;
  sessionIdentity: SessionIdentity | null;
  activePatient?: Patient;
  patients: Patient[];
  allUsers: UserProfile[];
  staff: StaffMember[];
  control: SystemControl;
  modals: AppModalsState;
  roleSim: RoleSimulationState;
  isShortcutsConfigOpen: boolean;
  setIsShortcutsConfigOpen: (open: boolean) => void;
  shortcuts: ShortcutConfig[];
  saveShortcut: (id: string, newKey: string) => void;
  resetShortcutsDefaults: () => void;
  sessionSecurity: {
    showWarning: boolean;
    secondsLeft: number;
    hardLogoutMinutes: number;
    stayLoggedIn: () => void;
    logoutNow: () => void;
  };
  savePatient: (
    patient: Partial<Patient> & { id: string },
    audit?: { profile: UserProfile; identity: SessionIdentity | null },
  ) => Promise<void>;
  setSelectedPatientId: (id: string | null) => void;
  onPatientReady?: (patientId: string) => void;
  handleDeletePatient: (patientId: string) => Promise<void>;
  changePassword: (current: string, next: string) => Promise<void>;
  updateOwnProfile: (updates: Partial<UserProfile>) => Promise<void>;
  addStaff: (data: any) => Promise<any>;
  updateStaff?: (id: string, patch: Partial<StaffMember>) => Promise<any>;
  toggleActiveStaff?: (id: string) => Promise<any>;
  deleteStaff?: (id: string) => Promise<any>;
  handleChangeIdentity: () => void;
  onClearIdentity?: () => void;
  onSelectIdentity?: (
    staffId: string,
    staffNombre: string,
    area?: string,
    cedulaProfesional?: string,
    especialidad?: string,
  ) => void;
  scheduleSuspension: (msg: string, schedulerName: string) => Promise<void>;
  cancelSuspension: () => Promise<void>;
  triggerNotification: (text: string, type?: Notification['type']) => void;
}

export function AppModalsContainer({
  theme,
  profile,
  sessionIdentity,
  activePatient,
  patients,
  allUsers,
  staff,
  control,
  modals,
  roleSim,
  isShortcutsConfigOpen,
  setIsShortcutsConfigOpen,
  shortcuts,
  saveShortcut,
  resetShortcutsDefaults,
  sessionSecurity,
  savePatient,
  setSelectedPatientId,
  onPatientReady,
  handleDeletePatient,
  changePassword,
  updateOwnProfile,
  addStaff,
  updateStaff,
  toggleActiveStaff,
  deleteStaff,
  handleChangeIdentity,
  onClearIdentity,
  onSelectIdentity,
  scheduleSuspension,
  cancelSuspension,
  triggerNotification,
}: AppModalsContainerProps) {
  const {
    showReceptionModal,
    setShowReceptionModal,
    showPatientEditModal,
    setShowPatientEditModal,
    showPasswordModal,
    setShowPasswordModal,
    showAccountSettings,
    setShowAccountSettings,
    showDeleteConfirmation,
    setShowDeleteConfirmation,
  } = modals;

  const {
    showRolePreview,
    setShowRolePreview,
    rolePreview,
    applyRolePreview,
    isAdminAccount,
    permissions,
  } = roleSim;

  const {
    canCreatePatient,
    canEditPatientDemographics,
    canManageStaff,
    canManageSystem,
  } = permissions;


  return (

    <>
      {showReceptionModal && canCreatePatient && (
        <ReceptionModal
          onClose={() => setShowReceptionModal(false)}
          patients={patients}
          onOpenExisting={(patient) => {
            setSelectedPatientId(patient.id);
            onPatientReady?.(patient.id);
            setShowReceptionModal(false);
            triggerNotification(`Expediente existente: ${patient.nombre} · ${displayFolio(patient)}`);
          }}
          onAddPatient={async ({ patient, identificacionFile, paseMedicoFile }) => {
            if (!profile) throw new Error('Sin sesión activa');
            const reingreso = patients.some((p) => p.id === patient.id);
            const record = { ...patient };
            if (identificacionFile) {
              record.identificacionScan = await uploadPatientDocument(
                patient.id,
                'identificacion',
                identificacionFile,
              );
            }
            if (paseMedicoFile) {
              record.paseMedicoScan = await uploadPatientDocument(
                patient.id,
                'pase-medico',
                paseMedicoFile,
              );
            }
            await savePatient(record, { profile, identity: sessionIdentity });
            setSelectedPatientId(patient.id);
            onPatientReady?.(patient.id);
            triggerNotification(
              reingreso
                ? `Reingreso: ${patient.nombre} · ${displayFolio(patient)}`
                : `Registrado: ${patient.nombre} · ${displayFolio(patient)}`,
            );
          }}
          theme={theme}
        />
      )}

      {showPatientEditModal && activePatient && canEditPatientDemographics && (
        <PatientEditModal
          patient={activePatient}
          patients={patients}
          theme={theme}
          onClose={() => setShowPatientEditModal(false)}
          onSave={async ({ updates }) => {
            if (!profile) throw new Error('Sin sesión activa');
            await savePatient(withSyncedAge(updates), { profile, identity: sessionIdentity });
            triggerNotification(`Datos actualizados: ${updates.nombre ?? activePatient.nombre}`);
          }}
        />
      )}

      {showPasswordModal && (
        <ChangePasswordModal
          theme={theme}
          onClose={() => setShowPasswordModal(false)}
          onSubmit={async (current, next) => {
            await changePassword(current, next);
            triggerNotification('Contraseña actualizada correctamente');
          }}
        />
      )}

      {showRolePreview && isAdminAccount && (
        <AdminRolePreviewModal
          theme={theme}
          users={allUsers}
          current={rolePreview}
          onApply={applyRolePreview}
          onClose={() => setShowRolePreview(false)}
        />
      )}

      {showAccountSettings && profile && (
        <AccountSettingsModal
          theme={theme}
          profile={profile}
          identity={sessionIdentity}
          staff={staff}
          onClose={() => setShowAccountSettings(false)}
          onSaveProfile={updateOwnProfile}
          onAddStaff={async (data) => {
            if (!canManageStaff) return;
            await addStaff({ ...data, activo: true });
            triggerNotification(`Personal agregado: ${data.nombre}`);
          }}
          onUpdateStaff={async (id, patch) => {
            if (!canManageStaff || !updateStaff) return;
            await updateStaff(id, patch);
            triggerNotification('Datos de personal actualizados');
          }}
          onToggleActiveStaff={async (id) => {
            if (!canManageStaff || !toggleActiveStaff) return;
            await toggleActiveStaff(id);
            triggerNotification('Estado de personal actualizado');
          }}
          onDeleteStaff={async (id) => {
            if (!canManageStaff || !deleteStaff) return;
            await deleteStaff(id);
            triggerNotification('Personal eliminado de la plantilla', 'warning');
          }}
          onChangeIdentity={handleChangeIdentity}
          onClearIdentity={onClearIdentity}
          onSelectIdentity={onSelectIdentity}
          onChangePassword={() => {
            setShowAccountSettings(false);
            setShowPasswordModal(true);
          }}
          onScheduleSuspension={
            canManageSystem && !profile.isDemoAccount
              ? async (msg) => {
                  await scheduleSuspension(msg, profile.nombre);
                  triggerNotification('Suspensión programada con 1 semana de anticipación', 'warning');
                }
              : undefined
          }
          onCancelSuspension={
            canManageSystem
              ? async () => {
                  await cancelSuspension();
                  triggerNotification('Suspensión cancelada');
                }
              : undefined
          }
          systemMessage={control.suspensionScheduled ? control.message : undefined}
        />
      )}


      {sessionSecurity.showWarning && (
        <InactivityWarningModal
          theme={theme}
          secondsLeft={sessionSecurity.secondsLeft}
          timeoutMinutes={sessionSecurity.hardLogoutMinutes}
          onStayLoggedIn={sessionSecurity.stayLoggedIn}
          onLogoutNow={sessionSecurity.logoutNow}
        />
      )}

      {showDeleteConfirmation && activePatient && (
        <ConfirmationModal
          title="Eliminar registro"
          message={`¿Eliminar a ${activePatient.nombre}?`}
          onConfirm={() => handleDeletePatient(activePatient.id)}
          onCancel={() => setShowDeleteConfirmation(false)}
          theme={theme}
        />
      )}

      <ShortcutsConfigModal
        isOpen={isShortcutsConfigOpen}
        theme={theme}
        shortcuts={shortcuts}
        onSaveShortcut={saveShortcut}
        onResetDefaults={resetShortcutsDefaults}
        onClose={() => setIsShortcutsConfigOpen(false)}
        onNotify={triggerNotification}
      />
    </>
  );
}
