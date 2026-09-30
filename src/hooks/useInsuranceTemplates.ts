import { useCallback, useEffect, useState } from 'react';
import type { InsuranceTemplate } from '../types/insuranceTemplate';
import {
  deleteInsuranceTemplate,
  ensureInsuranceTemplateSeed,
  saveInsuranceTemplate,
  subscribeInsuranceTemplates,
} from '../services/insuranceTemplatesService';

export function useInsuranceTemplates(enabled = true) {
  const [templates, setTemplates] = useState<InsuranceTemplate[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!enabled) {
      setTemplates([]);
      setLoading(false);
      return;
    }
    let unsub: (() => void) | undefined;
    let cancelled = false;
    (async () => {
      try {
        await ensureInsuranceTemplateSeed();
      } catch {
        /* semilla opcional: si no hay permiso de escritura, igual se escucha */
      }
      if (cancelled) return;
      unsub = subscribeInsuranceTemplates(
        (list) => {
          setTemplates(list);
          setLoading(false);
          setError(null);
        },
        (err) => {
          setError(err.message || 'No se pudieron cargar las plantillas');
          setLoading(false);
        },
      );
    })();
    return () => {
      cancelled = true;
      unsub?.();
    };
  }, [enabled]);

  const save = useCallback(async (template: InsuranceTemplate) => {
    await saveInsuranceTemplate(template);
  }, []);

  const remove = useCallback(async (id: string) => {
    await deleteInsuranceTemplate(id);
  }, []);

  return { templates, loading, error, save, remove };
}
