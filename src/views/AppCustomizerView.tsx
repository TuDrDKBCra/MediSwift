import type { Theme } from '../types';
import { GeneralSettingsView } from './GeneralSettingsView';

interface Props {
  theme: Theme;
  onNotify: (msg: string, type: 'success' | 'error' | 'warning') => void;
}

export function AppCustomizerView({ theme, onNotify }: Props) {
  return (
    <GeneralSettingsView
      theme={theme}
      onNotify={onNotify}
      isAdmin={true}
      initialTab="apariencia"
    />
  );
}

