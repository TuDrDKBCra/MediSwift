import type { ReactNode } from 'react';
import { AppConfigContext, useAppConfigState } from '../hooks/useAppConfig';

export function AppConfigProvider({ children }: { children: ReactNode }) {
  const appConfigState = useAppConfigState();
  return <AppConfigContext.Provider value={appConfigState}>{children}</AppConfigContext.Provider>;
}
