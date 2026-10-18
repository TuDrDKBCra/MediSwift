import { HOSPITAL_ADDRESS, HOSPITAL_LOGO_BASE64, HOSPITAL_NAME, HOSPITAL_PHONE, HOSPITAL_TAGLINE } from '../constants/hospitalBranding';
import { cleanImageSource } from '../utils/imageInputHelper';
import { ACHE_SWIFT_CHANNEL_NAME } from './acheSwiftSyncService';
import { tenantService } from './tenantService';

export interface ClinicalInstitution {
  id: string;
  name: string;
  logoUrl: string;
  templateId: string;
  address?: string;
  phone?: string;
  tagline?: string;
  updatedAt?: string;
}

export const INSTITUTIONS_STORAGE_KEY = 'ache_swift_institutions_v1';
export const ACTIVE_INSTITUTION_STORAGE_KEY = 'ache_swift_active_institution_id';
export const INSTITUTION_CHANGED_EVENT = 'ache_swift:institution_changed';

export const DEFAULT_CLINICAL_INSTITUTIONS: ClinicalInstitution[] = [
  {
    id: 'mediswift-general',
    name: 'MediSwift Clinical Platform · Consultorio Privado',
    logoUrl: '/mediswift-logo.png',
    templateId: 'hc',
    address: 'Consultorio Médico Especializado',
    phone: '',
    tagline: 'Expediente Clínico Oficial NOM-004-SSA3-2012',
  },
  {
    id: 'medicaciudad',
    name: HOSPITAL_NAME,
    logoUrl: HOSPITAL_LOGO_BASE64,
    templateId: 'hc',
    address: HOSPITAL_ADDRESS,
    phone: HOSPITAL_PHONE,
    tagline: HOSPITAL_TAGLINE.split('—')[0].trim(),
  },
];

function slugifyId(text: string): string {
  return (
    text
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || `inst-${Date.now()}`
  );
}

class ClinicalInstitutionService {
  private channel: BroadcastChannel | null = null;

  constructor() {
    if (typeof window !== 'undefined') {
      try {
        if ('BroadcastChannel' in window) {
          this.channel = new BroadcastChannel(ACHE_SWIFT_CHANNEL_NAME);
          this.channel.onmessage = (ev) => {
            const data = ev.data;
            if (!data) return;
            if (data.type === 'ACHE_SWIFT_INSTITUTION_UPDATED') {
              if (Array.isArray(data.institutions)) {
                try {
                  localStorage.setItem(INSTITUTIONS_STORAGE_KEY, JSON.stringify(data.institutions));
                } catch {}
              }
              if (data.activeId) {
                try {
                  localStorage.setItem(ACTIVE_INSTITUTION_STORAGE_KEY, String(data.activeId));
                } catch {}
              }
              window.dispatchEvent(new CustomEvent(INSTITUTION_CHANGED_EVENT, { detail: data }));
            }
          };
        }
      } catch {}

      window.addEventListener('storage', (ev) => {
        if (ev.key === INSTITUTIONS_STORAGE_KEY || ev.key === ACTIVE_INSTITUTION_STORAGE_KEY) {
          window.dispatchEvent(new CustomEvent(INSTITUTION_CHANGED_EVENT));
        }
      });
    }
  }

  public getInstitutions(): ClinicalInstitution[] {
    let stored: ClinicalInstitution[] = [];
    try {
      const raw = localStorage.getItem(INSTITUTIONS_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) {
          stored = parsed;
        }
      }
    } catch {}

    if (stored.length === 0) {
      stored = [...DEFAULT_CLINICAL_INSTITUTIONS];
      try {
        localStorage.setItem(INSTITUTIONS_STORAGE_KEY, JSON.stringify(stored));
      } catch {}
    }

    // Sincronizar también hospitales registrados en TenantService si no existen aún
    try {
      const tenants = tenantService.getRegistry();
      let changed = false;
      tenants.forEach((t) => {
        if (!t.id || t.id === 'mediswift-flagship') return;
        const existing = stored.find((i) => i.id === t.id);
        if (!existing) {
          stored.push({
            id: t.id,
            name: t.name,
            logoUrl: t.logoUrl === '/logo-mediswift.png' && t.id === 'medicaciudad' ? HOSPITAL_LOGO_BASE64 : (t.logoUrl || ''),
            templateId: 'hc',
            address: t.address,
            phone: t.phone,
            tagline: t.tagline,
          });
          changed = true;
        }
      });
      if (changed) {
        localStorage.setItem(INSTITUTIONS_STORAGE_KEY, JSON.stringify(stored));
      }
    } catch {}

    return stored;
  }

  public getActiveInstitution(): ClinicalInstitution {
    const list = this.getInstitutions();
    const activeTenant = tenantService.getActiveTenant();
    const tenantId = activeTenant?.id || 'mediswift-flagship';

    try {
      const scopedActiveId = localStorage.getItem(`${ACTIVE_INSTITUTION_STORAGE_KEY}:${tenantId}`);
      if (scopedActiveId) {
        const found = list.find((i) => i.id === scopedActiveId);
        if (found) return found;
      }
    } catch {}

    if (tenantId === 'mediswift-flagship') {
      const general = list.find((i) => i.id === 'mediswift-general');
      if (general) return general;
    } else {
      const match = list.find((i) => i.id === tenantId);
      if (match) return match;
    }

    return list[0] || DEFAULT_CLINICAL_INSTITUTIONS[0];
  }

  public setActiveInstitution(id: string): ClinicalInstitution {
    const list = this.getInstitutions();
    const found = list.find((i) => i.id === id) || list[0] || DEFAULT_CLINICAL_INSTITUTIONS[0];
    try {
      const tenantId = tenantService.getActiveTenant()?.id || 'mediswift-flagship';
      localStorage.setItem(`${ACTIVE_INSTITUTION_STORAGE_KEY}:${tenantId}`, found.id);
    } catch {}
    this.broadcast(list, found.id);
    return found;
  }

  public saveInstitution(input: {
    id?: string;
    name: string;
    logoUrl: string;
    templateId?: string;
    address?: string;
    phone?: string;
    tagline?: string;
  }): ClinicalInstitution {
    const list = this.getInstitutions();
    const cleanName = input.name.trim() || 'Institución Médica';
    const cleanLogo = cleanImageSource(input.logoUrl) || HOSPITAL_LOGO_BASE64;
    const cleanTemplate = (input.templateId || 'hc').trim() || 'hc';
    const id = input.id?.trim() ? slugifyId(input.id) : slugifyId(cleanName);

    const record: ClinicalInstitution = {
      id,
      name: cleanName,
      logoUrl: cleanLogo,
      templateId: cleanTemplate,
      address: (input.address ?? '').trim(),
      phone: (input.phone ?? '').trim(),
      tagline: (input.tagline ?? 'Expediente Clínico Oficial NOM-004-SSA3-2012').trim(),
      updatedAt: new Date().toISOString(),
    };

    const idx = list.findIndex((i) => i.id === id);
    const nextList = idx >= 0 ? list.map((item, i) => (i === idx ? record : item)) : [...list, record];

    try {
      localStorage.setItem(INSTITUTIONS_STORAGE_KEY, JSON.stringify(nextList));
      localStorage.setItem(ACTIVE_INSTITUTION_STORAGE_KEY, record.id);
    } catch {}

    this.broadcast(nextList, record.id);
    return record;
  }

  public deleteInstitution(id: string): ClinicalInstitution[] {
    const list = this.getInstitutions();
    if (list.length <= 1) return list;
    const nextList = list.filter((i) => i.id !== id);
    const activeId = this.getActiveInstitution().id;
    const nextActiveId = activeId === id ? nextList[0].id : activeId;

    try {
      localStorage.setItem(INSTITUTIONS_STORAGE_KEY, JSON.stringify(nextList));
      localStorage.setItem(ACTIVE_INSTITUTION_STORAGE_KEY, nextActiveId);
    } catch {}

    this.broadcast(nextList, nextActiveId);
    return nextList;
  }

  private broadcast(institutions: ClinicalInstitution[], activeId: string): void {
    const detail = {
      type: 'ACHE_SWIFT_INSTITUTION_UPDATED',
      institutions,
      activeId,
      timestamp: Date.now(),
    };
    try {
      this.channel?.postMessage(detail);
    } catch {}
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent(INSTITUTION_CHANGED_EVENT, { detail }));
    }
  }
}

export const clinicalInstitutionService = new ClinicalInstitutionService();
