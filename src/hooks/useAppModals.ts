import { useState } from 'react';

export interface AppModalsState {
  showReceptionModal: boolean;
  setShowReceptionModal: (show: boolean) => void;
  showPatientEditModal: boolean;
  setShowPatientEditModal: (show: boolean) => void;
  showDeleteConfirmation: boolean;
  setShowDeleteConfirmation: (show: boolean) => void;
  showPasswordModal: boolean;
  setShowPasswordModal: (show: boolean) => void;
  showAccountSettings: boolean;
  setShowAccountSettings: (show: boolean) => void;
}

export function useAppModals(): AppModalsState {
  const [showReceptionModal, setShowReceptionModal] = useState(false);
  const [showPatientEditModal, setShowPatientEditModal] = useState(false);
  const [showDeleteConfirmation, setShowDeleteConfirmation] = useState(false);
  const [showPasswordModal, setShowPasswordModal] = useState(false);
  const [showAccountSettings, setShowAccountSettings] = useState(false);

  return {
    showReceptionModal,
    setShowReceptionModal,
    showPatientEditModal,
    setShowPatientEditModal,
    showDeleteConfirmation,
    setShowDeleteConfirmation,
    showPasswordModal,
    setShowPasswordModal,
    showAccountSettings,
    setShowAccountSettings,
  };
}
