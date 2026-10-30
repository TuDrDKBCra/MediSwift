import { useState, useEffect, useCallback } from 'react';
import { tenantService } from '../services/tenantService';
import type { TenantProfile } from '../types/tenant';

export function useTenant() {
  const [activeTenant, setActiveTenantState] = useState<TenantProfile>(() =>
    tenantService.getActiveTenant()
  );
  const [fleet, setFleet] = useState<TenantProfile[]>(() =>
    tenantService.getRegistry()
  );

  useEffect(() => {
    const unsubscribe = tenantService.subscribe((updated) => {
      setActiveTenantState(updated);
      setFleet(tenantService.getRegistry());
    });
    return unsubscribe;
  }, []);

  const switchTenant = useCallback((id: string) => {
    const next = tenantService.setActiveTenant(id);
    setActiveTenantState(next);
    setFleet(tenantService.getRegistry());
  }, []);

  const updateTenant = useCallback(async (tenant: TenantProfile) => {
    await tenantService.saveTenant(tenant);
    setFleet(tenantService.getRegistry());
  }, []);

  const createTenant = useCallback((draft: Partial<TenantProfile>) => {
    const created = tenantService.createNewTenant(draft);
    setFleet(tenantService.getRegistry());
    return created;
  }, []);

  const removeTenant = useCallback((id: string) => {
    const success = tenantService.deleteTenant(id);
    setFleet(tenantService.getRegistry());
    return success;
  }, []);

  const exportTenant = useCallback((id: string) => {
    return tenantService.exportTenantJson(id);
  }, []);

  const importTenant = useCallback((json: string) => {
    const imported = tenantService.importTenantJson(json);
    setFleet(tenantService.getRegistry());
    return imported;
  }, []);

  return {
    activeTenant,
    fleet,
    isNeutral: activeTenant.isNeutral,
    switchTenant,
    updateTenant,
    createTenant,
    removeTenant,
    exportTenant,
    importTenant,
  };
}
