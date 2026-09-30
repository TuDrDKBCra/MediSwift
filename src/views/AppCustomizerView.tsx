import type { Theme } from '../types';
import { GeneralSettingsView } from './GeneralSettingsView';

interface Props {
  theme: Theme;
  onNotify: (msg: string, type: 'success' | 'error' | 'warning') => void;
  isAdmin?: boolean;
  onOpenUsers?: () => void;
}

export function AppCustomizerView({ theme, onNotify, isAdmin = false, onOpenUsers }: Props) {
  return (
    <GeneralSettingsView
      theme={theme}
      onNotify={onNotify}
      isAdmin={isAdmin}
      onOpenUsers={onOpenUsers}
      initialTab="apariencia"
    />
  );
}

