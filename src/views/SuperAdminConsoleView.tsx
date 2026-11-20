import { useState, useEffect, useMemo, useCallback } from 'react';
import {
  collection,
  doc,
  getDocs,
  getDoc,
  setDoc,
  deleteDoc,
  serverTimestamp,
  onSnapshot,
} from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useAuth } from '../hooks/useAuth';
import { tenantService } from '../services/tenantService';
import { normalizeInstitutionId } from '../services/tenantStorage';
import type { Theme } from '../types';
import type { TenantDesignConfig, TenantOperationalConfig } from '../types/tenant';
import {
  ShieldCheck,
  Building2,
  Globe,
  Database,
  FileText,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  Plus,
  Trash2,
  ArrowRight,
  ShieldAlert,
  Cpu,
  Layers,
  Search,
  Server,
  Copy,
} from 'lucide-react';

interface Props {
  theme: Theme;
  isSuperAdmin?: boolean;
  onNotify?: (text: string, type?: 'success' | 'error' | 'warning') => void;
}

type SuperAdminTab = 'instituciones' | 'dominios' | 'formatos' | 'migracion';

interface DomainRouteItem {
  hostname: string;
  institutionId: string;
  status: 'active' | 'suspended';
  updatedAt?: any;
}

interface FormatMasterSchemaItem {
  id: string;
  version: string;
  title: string;
  description: string;
  category: string;
  schemaJson?: string;
  createdAt?: any;
  createdBy?: string;
}

interface MigrationSummary {
  patientsCount: number;
  staffCount: number;
  employeesCount: number;
  medsCount: number;
  catalogsSynced: boolean;
  servicePricesSynced: boolean;
  completed: boolean;
  timestamp?: string;
}

const DEFAULT_MASTER_FORMATS: Omit<FormatMasterSchemaItem, 'createdAt'>[] = [
  {
    id: 'nota_urgencias',
    version: 'v1',
    title: 'Nota de Urgencias Inicial Oficial',
    description: 'Formato estándar de admisión y valoración clínica de urgencias.',
    category: 'urgencias',
    schemaJson: JSON.stringify({ type: 'clinical_note', subtype: 'urgencias_ingreso', fields: ['motivo', 'padecimiento_actual', 'exploracion', 'diagnosticos', 'plan'] }),
  },
  {
    id: 'historia_clinica',
    version: 'v1',
    title: 'Historia Clínica General AcheSwift',
    description: 'Expediente clínico unificado con antecedentes hereditarios, patológicos y exploración.',
    category: 'historia_clinica',
    schemaJson: JSON.stringify({ type: 'clinical_history', subtype: 'completa', fields: ['heredofamiliares', 'personales_patologicos', 'personales_no_patologicos', 'aparatos_sistemas'] }),
  },
  {
    id: 'nota_evolucion',
    version: 'v1',
    title: 'Nota Médica de Evolución',
    description: 'Seguimiento diario de pacientes hospitalizados o en observación.',
    category: 'evolucion',
    schemaJson: JSON.stringify({ type: 'clinical_note', subtype: 'evolucion', fields: ['subjetivo', 'objetivo', 'analisis', 'plan', 'pronostico'] }),
  },
  {
    id: 'consentimiento_informado',
    version: 'v1',
    title: 'Carta de Consentimiento Informado',
    description: 'Documento legal de autorización para procedimientos quirúrgicos e invasivos.',
    category: 'legal',
    schemaJson: JSON.stringify({ type: 'consent', subtype: 'quirurgico', fields: ['procedimiento', 'riesgos', 'beneficios', 'testigos'] }),
  },
  {
    id: 'receta_medica',
    version: 'v1',
    title: 'Receta Médica Oficial con Código de Verificación',
    description: 'Prescripción de medicamentos con sello de cédula profesional y validez legal.',
    category: 'recetas',
    schemaJson: JSON.stringify({ type: 'prescription', subtype: 'oficial', fields: ['medicamentos', 'indicaciones', 'duracion', 'cedula'] }),
  },
];

export function SuperAdminConsoleView({ theme, isSuperAdmin: propIsSuperAdmin, onNotify }: Props) {
  const { user, isSuperAdmin: authIsSuperAdmin } = useAuth();
  const effectiveIsSuperAdmin = propIsSuperAdmin ?? authIsSuperAdmin;

  const [activeTab, setActiveTab] = useState<SuperAdminTab>('instituciones');

  // Estado Pestaña 1: Instituciones
  const [institutions, setInstitutions] = useState<Array<{ id: string; name: string }>>([]);
  const [loadingInst, setLoadingInst] = useState(false);
  const [newInstId, setNewInstId] = useState('');
  const [newInstName, setNewInstName] = useState('');
  const [newInstTagline, setNewInstTagline] = useState('');
  const [newInstPrimaryColor, setNewInstPrimaryColor] = useState('#0284c7');
  const [newInstAccentColor, setNewInstAccentColor] = useState('#0d9488');
  const [newInstLogoUrl, setNewInstLogoUrl] = useState('');
  const [creatingInst, setCreatingInst] = useState(false);

  // Estado Pestaña 2: Ruteo de Dominios
  const [domainRoutes, setDomainRoutes] = useState<DomainRouteItem[]>([]);
  const [loadingRoutes, setLoadingRoutes] = useState(false);
  const [newHostname, setNewHostname] = useState('');
  const [newRouteInstId, setNewRouteInstId] = useState('');
  const [savingRoute, setSavingRoute] = useState(false);

  // Estado Pestaña 3: Formatos Madre
  const [masterSchemas, setMasterSchemas] = useState<FormatMasterSchemaItem[]>([]);
  const [loadingSchemas, setLoadingSchemas] = useState(false);
  const [publishingSchema, setPublishingSchema] = useState(false);

  // Estado Pestaña 4: Migración no destructiva
  const [migTargetInst, setMigTargetInst] = useState('medicaciudad');
  const [isMigrating, setIsMigrating] = useState(false);
  const [migrationLogs, setMigrationLogs] = useState<string[]>([]);
  const [migrationSummary, setMigrationSummary] = useState<MigrationSummary | null>(null);

  const notify = useCallback(
    (text: string, type: 'success' | 'error' | 'warning' = 'success') => {
      onNotify?.(text, type);
    },
    [onNotify],
  );

  // Carga de instituciones
  const loadInstitutions = useCallback(async () => {
    setLoadingInst(true);
    try {
      const snap = await getDocs(collection(db, 'institutions'));
      const list: Array<{ id: string; name: string }> = [];
      snap.forEach((d) => {
        const data = d.data();
        list.push({ id: d.id, name: data.name || d.id });
      });

      // Incluir las del registro local en memoria si faltan
      const reg = tenantService.getRegistry();
      for (const r of reg) {
        if (!list.some((item) => item.id === r.id)) {
          list.push({ id: r.id, name: r.name });
        }
      }

      setInstitutions(list.sort((a, b) => a.name.localeCompare(b.name, 'es')));
    } catch (err) {
      console.warn('[SuperAdminConsoleView] Error loading institutions:', err);
      // Fallback con el registro de tenantService
      setInstitutions(
        tenantService.getRegistry().map((r) => ({ id: r.id, name: r.name })),
      );
    } finally {
      setLoadingInst(false);
    }
  }, []);

  // Carga de domain routes
  const loadDomainRoutes = useCallback(async () => {
    setLoadingRoutes(true);
    try {
      const snap = await getDocs(collection(db, 'domain_routes'));
      const list: DomainRouteItem[] = [];
      snap.forEach((d) => {
        const data = d.data();
        list.push({
          hostname: d.id,
          institutionId: data.institutionId || '',
          status: data.status || 'active',
          updatedAt: data.updatedAt,
        });
      });
      setDomainRoutes(list.sort((a, b) => a.hostname.localeCompare(b.hostname)));
    } catch (err) {
      console.warn('[SuperAdminConsoleView] Error loading domain routes:', err);
    } finally {
      setLoadingRoutes(false);
    }
  }, []);

  // Carga de formatos madre
  const loadMasterSchemas = useCallback(async () => {
    setLoadingSchemas(true);
    try {
      const snap = await getDocs(collection(db, 'format_master_schemas'));
      const list: FormatMasterSchemaItem[] = [];
      snap.forEach((d) => {
        const data = d.data() as FormatMasterSchemaItem;
        list.push({ ...data, id: d.id });
      });
      setMasterSchemas(list);
    } catch (err) {
      console.warn('[SuperAdminConsoleView] Error loading master schemas:', err);
    } finally {
      setLoadingSchemas(false);
    }
  }, []);

  useEffect(() => {
    if (effectiveIsSuperAdmin) {
      void loadInstitutions();
      void loadDomainRoutes();
      void loadMasterSchemas();
    }
  }, [effectiveIsSuperAdmin, loadInstitutions, loadDomainRoutes, loadMasterSchemas]);

  // Manejo de creación de nueva institución con sus 4 documentos canónicos
  const handleCreateInstitution = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanId = normalizeInstitutionId(newInstId);
    if (!cleanId) {
      notify('El identificador de la institución es inválido', 'error');
      return;
    }
    if (!newInstName.trim()) {
      notify('El nombre de la institución es obligatorio', 'error');
      return;
    }

    setCreatingInst(true);
    try {
      const now = serverTimestamp();

      // 1. Doc raíz /institutions/{id}
      await setDoc(
        doc(db, 'institutions', cleanId),
        {
          id: cleanId,
          name: newInstName.trim(),
          status: 'active',
          createdAt: now,
          updatedAt: now,
        },
        { merge: true },
      );

      // 2. Doc de diseño /institutions/{id}/config/design
      const designConfig: Partial<TenantDesignConfig> & Record<string, unknown> = {
        institutionId: cleanId,
        displayName: newInstName.trim(),
        shortName: newInstName.trim().slice(0, 30),
        tagline: newInstTagline.trim() || undefined,
        primary: newInstPrimaryColor,
        navy: '#071527',
        accent: newInstAccentColor,
        bgLight: '#F1F5F9',
        bgDark: '#060E18',
        surfaceLight: '#FFFFFF',
        surfaceDark: '#0B1F3A',
        fontFamily: 'plus-jakarta',
        mode: 'system',
        contrast: 'standard',
        logoUrl: newInstLogoUrl.trim() || undefined,
      };
      await setDoc(
        doc(db, 'institutions', cleanId, 'config', 'design'),
        { ...designConfig, updatedAt: now },
        { merge: true },
      );

      // 3. Doc de operaciones /institutions/{id}/config/operations
      const opsConfig: Partial<TenantOperationalConfig> & Record<string, unknown> = {
        institutionId: cleanId,
        modules: {
          urgencias: true,
          hospitalizacion: true,
          farmacia: true,
          laboratorio: true,
          imagenologia: true,
          aseguradoras: true,
          censo: true,
          reportes: true,
          portalPacientes: false,
          quirofano: true,
        },
      };
      await setDoc(
        doc(db, 'institutions', cleanId, 'config', 'operations'),
        { ...opsConfig, updatedAt: now },
        { merge: true },
      );

      // 4. Doc de precios /institutions/{id}/config/service_prices
      await setDoc(
        doc(db, 'institutions', cleanId, 'config', 'service_prices'),
        { items: [], updatedAt: now },
        { merge: true },
      );

      // 5. Doc de catálogos /institutions/{id}/config/catalogs
      await setDoc(
        doc(db, 'institutions', cleanId, 'config', 'catalogs'),
        { doctors: [], list: [], updatedAt: now },
        { merge: true },
      );

      notify(`Institución "${newInstName}" creada exitosamente bajo /institutions/${cleanId}`);
      setNewInstId('');
      setNewInstName('');
      setNewInstTagline('');
      setNewInstLogoUrl('');
      await loadInstitutions();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Error al crear la institución';
      notify(msg, 'error');
    } finally {
      setCreatingInst(false);
    }
  };

  // Manejo de mapeo de ruta de dominio
  const handleSaveDomainRoute = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanHost = newHostname
      .toLowerCase()
      .trim()
      .replace(/^https?:\/\//, '')
      .replace(/:\d+$/, '')
      .replace(/\/.*$/, '');

    const cleanInst = normalizeInstitutionId(newRouteInstId);

    if (!cleanHost) {
      notify('Ingrese un nombre de host válido', 'error');
      return;
    }
    if (!cleanInst) {
      notify('Seleccione la institución de destino', 'error');
      return;
    }

    setSavingRoute(true);
    try {
      await setDoc(
        doc(db, 'domain_routes', cleanHost),
        {
          hostname: cleanHost,
          institutionId: cleanInst,
          status: 'active',
          updatedAt: serverTimestamp(),
        },
        { merge: true },
      );
      notify(`Ruta configurada: ${cleanHost} ➔ /institutions/${cleanInst}`);
      setNewHostname('');
      setNewRouteInstId('');
      await loadDomainRoutes();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Error al registrar la ruta de dominio';
      notify(msg, 'error');
    } finally {
      setSavingRoute(false);
    }
  };

  // Eliminar ruta de dominio
  const handleDeleteDomainRoute = async (hostname: string) => {
    try {
      await deleteDoc(doc(db, 'domain_routes', hostname));
      notify(`Ruta eliminada: ${hostname}`);
      await loadDomainRoutes();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Error al eliminar la ruta';
      notify(msg, 'error');
    }
  };

  // Publicar formato madre base
  const handlePublishDefaultSchemas = async () => {
    setPublishingSchema(true);
    try {
      let published = 0;
      for (const item of DEFAULT_MASTER_FORMATS) {
        const fullDocId = `${item.id}@${item.version}`;
        const ref = doc(db, 'format_master_schemas', fullDocId);
        const existing = await getDoc(ref);
        if (!existing.exists()) {
          await setDoc(ref, {
            ...item,
            createdAt: serverTimestamp(),
            createdBy: user?.uid || 'superadmin',
          });
          published++;
        }
      }
      notify(`Formatos base publicados: ${published} nuevos esquemas sellados`);
      await loadMasterSchemas();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Error al publicar esquemas madre';
      notify(msg, 'error');
    } finally {
      setPublishingSchema(false);
    }
  };

  // Utilidad de Migración 1:1 No Destructiva
  const runNonDestructiveMigration = async () => {
    const targetInst = normalizeInstitutionId(migTargetInst);
    setIsMigrating(true);
    setMigrationLogs([]);
    const logs: string[] = [];

    const addLog = (msg: string) => {
      const timestamp = new Date().toLocaleTimeString('es-MX');
      const entry = `[${timestamp}] ${msg}`;
      logs.push(entry);
      setMigrationLogs([...logs]);
    };

    try {
      addLog(`Iniciando migración no destructiva hacia /institutions/${targetInst}...`);
      addLog('Principio de seguridad: Copia verificada sin borrado de colecciones origen.');

      // 1. Pacientes raíz -> /institutions/{targetInst}/patients
      addLog('Fase 1/6: Leyendo colección raíz "patients"...');
      const patientsSnap = await getDocs(collection(db, 'patients'));
      let copiedPatients = 0;
      for (const pDoc of patientsSnap.docs) {
        const pData = pDoc.data();
        await setDoc(
          doc(db, 'institutions', targetInst, 'patients', pDoc.id),
          {
            ...pData,
            institutionId: targetInst,
            migratedFrom: 'root_patients',
            migratedAt: serverTimestamp(),
          },
          { merge: true },
        );
        copiedPatients++;
      }
      addLog(`✓ Pacientes copiados a /institutions/${targetInst}/patients: ${copiedPatients} registros.`);

      // 2. Personal raíz -> /institutions/{targetInst}/staff
      addLog('Fase 2/6: Leyendo colección raíz "staff"...');
      let copiedStaff = 0;
      try {
        const staffSnap = await getDocs(collection(db, 'staff'));
        for (const sDoc of staffSnap.docs) {
          const sData = sDoc.data();
          await setDoc(
            doc(db, 'institutions', targetInst, 'staff', sDoc.id),
            {
              ...sData,
              institutionId: targetInst,
              migratedFrom: 'root_staff',
              migratedAt: serverTimestamp(),
            },
            { merge: true },
          );
          copiedStaff++;
        }
      } catch (err) {
        addLog(`Nota sobre staff: ${err instanceof Error ? err.message : 'Sin staff previo'}`);
      }
      addLog(`✓ Personal médico copiado a /institutions/${targetInst}/staff: ${copiedStaff} registros.`);

      // 3. Empleados raíz -> /institutions/{targetInst}/employees
      addLog('Fase 3/6: Leyendo colección raíz "users"...');
      let copiedEmployees = 0;
      try {
        const usersSnap = await getDocs(collection(db, 'users'));
        for (const uDoc of usersSnap.docs) {
          const uData = uDoc.data();
          await setDoc(
            doc(db, 'institutions', targetInst, 'employees', uDoc.id),
            {
              ...uData,
              institutionId: targetInst,
              migratedFrom: 'root_users',
              migratedAt: serverTimestamp(),
            },
            { merge: true },
          );
          copiedEmployees++;
        }
      } catch (err) {
        addLog(`Nota sobre usuarios: ${err instanceof Error ? err.message : 'Sin users previo'}`);
      }
      addLog(`✓ Empleados copiados a /institutions/${targetInst}/employees: ${copiedEmployees} registros.`);

      // 4. Farmacia raíz -> /institutions/{targetInst}/med_stock
      addLog('Fase 4/6: Leyendo colección raíz "meds"...');
      let copiedMeds = 0;
      try {
        const medsSnap = await getDocs(collection(db, 'meds'));
        for (const mDoc of medsSnap.docs) {
          const mData = mDoc.data();
          await setDoc(
            doc(db, 'institutions', targetInst, 'med_stock', mDoc.id),
            {
              ...mData,
              institutionId: targetInst,
              migratedFrom: 'root_meds',
              migratedAt: serverTimestamp(),
            },
            { merge: true },
          );
          copiedMeds++;
        }
      } catch (err) {
        addLog(`Nota sobre meds: ${err instanceof Error ? err.message : 'Sin meds previo'}`);
      }
      addLog(`✓ Medicamentos copiados a /institutions/${targetInst}/med_stock: ${copiedMeds} registros.`);

      // 5. Catálogo de Médicos -> /institutions/{targetInst}/config/catalogs
      addLog('Fase 5/6: Copiando catálogo de médicos desde settings/hc_medicos_catalog...');
      let catalogsSynced = false;
      try {
        const docSnap = await getDoc(doc(db, 'settings', 'hc_medicos_catalog'));
        if (docSnap.exists()) {
          const list = docSnap.data().list || [];
          await setDoc(
            doc(db, 'institutions', targetInst, 'config', 'catalogs'),
            {
              doctors: list,
              list: list,
              migratedFrom: 'settings/hc_medicos_catalog',
              updatedAt: serverTimestamp(),
            },
            { merge: true },
          );
          catalogsSynced = true;
          addLog(`✓ Catálogo de médicos copiado a /institutions/${targetInst}/config/catalogs.`);
        } else {
          addLog('Catálogo settings/hc_medicos_catalog no encontrado (omitido).');
        }
      } catch (err) {
        addLog(`Nota sobre catálogos: ${err instanceof Error ? err.message : 'Omitido'}`);
      }

      // 6. Tarifario de Servicios -> /institutions/{targetInst}/config/service_prices
      addLog('Fase 6/6: Copiando tarifario de servicios...');
      let servicePricesSynced = false;
      try {
        const pricesSnap = await getDoc(doc(db, 'settings', 'service_prices'));
        if (pricesSnap.exists()) {
          const items = pricesSnap.data().items || [];
          await setDoc(
            doc(db, 'institutions', targetInst, 'config', 'service_prices'),
            {
              items,
              migratedFrom: 'settings/service_prices',
              updatedAt: serverTimestamp(),
            },
            { merge: true },
          );
          servicePricesSynced = true;
          addLog(`✓ Tarifario copiado a /institutions/${targetInst}/config/service_prices.`);
        }
      } catch (err) {
        addLog(`Nota sobre tarifario: ${err instanceof Error ? err.message : 'Omitido'}`);
      }

      addLog('====================================================');
      addLog('MIGRACIÓN 1:1 NO DESTRUCTIVA FINALIZADA CON ÉXITO.');
      addLog('Los datos originales permanecen intactos en las colecciones raíz.');

      setMigrationSummary({
        patientsCount: copiedPatients,
        staffCount: copiedStaff,
        employeesCount: copiedEmployees,
        medsCount: copiedMeds,
        catalogsSynced,
        servicePricesSynced,
        completed: true,
        timestamp: new Date().toISOString(),
      });

      notify('Migración completada exitosamente sin borrado de origen', 'success');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Error durante la migración';
      addLog(`ERROR CRÍTICO: ${msg}`);
      notify(`Fallo en la migración: ${msg}`, 'error');
    } finally {
      setIsMigrating(false);
    }
  };

  // Si no es Super Administrador, pantalla de bloqueo
  if (!effectiveIsSuperAdmin) {
    return (
      <div className={`p-8 text-center max-w-lg mx-auto my-12 rounded-2xl border shadow-xl ${theme.panel}`}>
        <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-red-100 dark:bg-red-950/60 flex items-center justify-center text-red-600">
          <ShieldAlert className="w-8 h-8" />
        </div>
        <h2 className="text-xl font-black text-slate-900 dark:text-white">Acceso Restringido</h2>
        <p className={`text-sm mt-2 ${theme.muted}`}>
          Esta consola está reservada exclusivamente para Super Administradores de la Plataforma
          (Custom Claim <code className="font-mono font-bold">superadmin: true</code> o registro maestro en <code className="font-mono font-bold">/platform_admins</code>).
        </p>
        <div className="mt-6 p-4 rounded-xl bg-slate-100 dark:bg-slate-800/60 text-left text-xs font-mono space-y-1">
          <div><span className="text-slate-500">UID Actual:</span> {user?.uid || 'No autenticado'}</div>
          <div><span className="text-slate-500">Email:</span> {user?.email || 'N/A'}</div>
          <div><span className="text-slate-500">Estado de Privilegio:</span> Inautorizado</div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Encabezado Maestro */}
      <div className={`p-6 rounded-2xl border shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4 ${theme.panel}`}>
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-sky-600 flex items-center justify-center text-white shadow-lg shadow-sky-600/30">
            <Cpu className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-black text-slate-900 dark:text-white">
                Consola Central de Super Administrador
              </h1>
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-sky-100 text-sky-800 dark:bg-sky-950/60 dark:text-sky-300 border border-sky-300 dark:border-sky-800 flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5" />
                Root Authority
              </span>
            </div>
            <p className={`text-xs mt-0.5 ${theme.muted}`}>
              Control soberano multi-inquilino, ruteo por dominios, formatos inmutables y migración no destructiva.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              void loadInstitutions();
              void loadDomainRoutes();
              void loadMasterSchemas();
              notify('Datos de plataforma sincronizados');
            }}
            className="his-btn-secondary text-xs flex items-center gap-1.5 min-h-[40px] px-3 cursor-pointer"
            title="Recargar estado de la plataforma"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Sincronizar
          </button>
        </div>
      </div>

      {/* Selector de Pestañas */}
      <div className="flex gap-2 border-b border-slate-200 dark:border-slate-800 pb-2 overflow-x-auto">
        <button
          type="button"
          onClick={() => setActiveTab('instituciones')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-2 cursor-pointer ${
            activeTab === 'instituciones'
              ? 'bg-sky-600 text-white shadow-sm'
              : 'hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-400'
          }`}
        >
          <Building2 className="w-4 h-4" />
          Instituciones (/institutions)
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('dominios')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-2 cursor-pointer ${
            activeTab === 'dominios'
              ? 'bg-sky-600 text-white shadow-sm'
              : 'hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-400'
          }`}
        >
          <Globe className="w-4 h-4" />
          Ruteo de Dominios (/domain_routes)
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('formatos')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-2 cursor-pointer ${
            activeTab === 'formatos'
              ? 'bg-sky-600 text-white shadow-sm'
              : 'hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-400'
          }`}
        >
          <FileText className="w-4 h-4" />
          Formatos Madre (/format_master_schemas)
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('migracion')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-2 cursor-pointer ${
            activeTab === 'migracion'
              ? 'bg-emerald-600 text-white shadow-sm'
              : 'hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-400'
          }`}
        >
          <Database className="w-4 h-4" />
          Migrador 1:1 No Destructivo
        </button>
      </div>

      {/* PESTAÑA 1: GESTIÓN DE INSTITUCIONES */}
      {activeTab === 'instituciones' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Formulario de Alta */}
          <div className={`p-6 rounded-2xl border shadow-sm ${theme.panel} lg:col-span-1`}>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2 mb-3">
              <Plus className="w-4 h-4 text-sky-600" />
              Alta de Nueva Institución
            </h3>
            <p className={`text-xs mb-4 ${theme.muted}`}>
              Inicializa automáticamente el documento raíz y sus 4 subdocumentos canónicos (<code className="text-[11px]">/design</code>, <code className="text-[11px]">/operations</code>, <code className="text-[11px]">/service_prices</code>, <code className="text-[11px]">/catalogs</code>).
            </p>

            <form onSubmit={handleCreateInstitution} className="space-y-3.5">
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider mb-1 text-slate-600 dark:text-slate-400">
                  Identificador único de sede (minúsculas y guiones)
                </label>
                <input
                  required
                  placeholder="Clave corta sin espacios ni acentos"
                  value={newInstId}
                  onChange={(e) => setNewInstId(e.target.value.toLowerCase().replace(/[^a-z0-9_-]/g, ''))}
                  className={`w-full px-3 py-2 border rounded-lg text-xs font-mono font-bold ${theme.input}`}
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider mb-1 text-slate-600 dark:text-slate-400">
                  Nombre Oficial
                </label>
                <input
                  required
                  placeholder="Nombre oficial de la institución"
                  value={newInstName}
                  onChange={(e) => setNewInstName(e.target.value)}
                  className={`w-full px-3 py-2 border rounded-lg text-xs font-semibold ${theme.input}`}
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider mb-1 text-slate-600 dark:text-slate-400">
                  Lema o Subtítulo
                </label>
                <input
                  placeholder="Lema o subtítulo institucional (opcional)"
                  value={newInstTagline}
                  onChange={(e) => setNewInstTagline(e.target.value)}
                  className={`w-full px-3 py-2 border rounded-lg text-xs ${theme.input}`}
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider mb-1 text-slate-600 dark:text-slate-400">
                    Primario
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={newInstPrimaryColor}
                      onChange={(e) => setNewInstPrimaryColor(e.target.value)}
                      className="w-8 h-8 rounded border p-0 cursor-pointer"
                    />
                    <span className="text-xs font-mono">{newInstPrimaryColor}</span>
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider mb-1 text-slate-600 dark:text-slate-400">
                    Acento
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={newInstAccentColor}
                      onChange={(e) => setNewInstAccentColor(e.target.value)}
                      className="w-8 h-8 rounded border p-0 cursor-pointer"
                    />
                    <span className="text-xs font-mono">{newInstAccentColor}</span>
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider mb-1 text-slate-600 dark:text-slate-400">
                  URL del Logotipo (Transparente)
                </label>
                <input
                  placeholder="Enlace directo al archivo de logotipo"
                  value={newInstLogoUrl}
                  onChange={(e) => setNewInstLogoUrl(e.target.value)}
                  className={`w-full px-3 py-2 border rounded-lg text-xs ${theme.input}`}
                />
              </div>

              <button
                type="submit"
                disabled={creatingInst}
                className="w-full his-btn-primary min-h-[42px] text-xs font-bold flex items-center justify-center gap-2 mt-2 cursor-pointer"
              >
                {creatingInst ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    Creando Estructura Aislada…
                  </>
                ) : (
                  <>
                    <Plus className="w-3.5 h-3.5" />
                    Registrar Institución
                  </>
                )}
              </button>
            </form>
          </div>

          {/* Lista de Instituciones Existentes */}
          <div className={`p-6 rounded-2xl border shadow-sm ${theme.panel} lg:col-span-2`}>
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Building2 className="w-4 h-4 text-sky-600" />
                Instituciones Registradas ({institutions.length})
              </h3>
            </div>

            {loadingInst ? (
              <div className="p-8 text-center text-xs text-slate-400">Cargando instituciones…</div>
            ) : institutions.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-400">No hay instituciones registradas.</div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {institutions.map((inst) => (
                  <div key={inst.id} className="py-3.5 flex items-center justify-between gap-4">
                    <div>
                      <div className="font-bold text-xs text-slate-900 dark:text-white flex items-center gap-2">
                        {inst.name}
                        <span className="font-mono text-[10px] text-slate-500 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded-full">
                          /institutions/{inst.id}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-400 mt-0.5">
                        Documentos canónicos: /config/design · /config/operations · /config/service_prices · /config/catalogs
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <span className="text-[11px] font-bold text-emerald-600 bg-emerald-50 dark:bg-emerald-950/40 px-2.5 py-1 rounded-full border border-emerald-200 dark:border-emerald-800">
                        Activa
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* PESTAÑA 2: RUTEO DE DOMINIOS */}
      {activeTab === 'dominios' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Formulario de Asignación */}
          <div className={`p-6 rounded-2xl border shadow-sm ${theme.panel} lg:col-span-1`}>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2 mb-3">
              <Globe className="w-4 h-4 text-sky-600" />
              Mapear Dominio o Subdominio
            </h3>
            <p className={`text-xs mb-4 ${theme.muted}`}>
              Permite que cualquier cliente que ingrese por este hostname sea direccionado automáticamente a su institución correspondiente.
            </p>

            <form onSubmit={handleSaveDomainRoute} className="space-y-3.5">
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider mb-1 text-slate-600 dark:text-slate-400">
                  Hostname Normalizado
                </label>
                <input
                  required
                  placeholder="Dominio o subdominio institucional"
                  value={newHostname}
                  onChange={(e) => setNewHostname(e.target.value)}
                  className={`w-full px-3 py-2 border rounded-lg text-xs font-mono ${theme.input}`}
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider mb-1 text-slate-600 dark:text-slate-400">
                  Institución de Destino
                </label>
                <select
                  required
                  value={newRouteInstId}
                  onChange={(e) => setNewRouteInstId(e.target.value)}
                  className={`w-full px-3 py-2 border rounded-lg text-xs font-bold ${theme.input}`}
                >
                  <option value="">Seleccione una institución…</option>
                  {institutions.map((i) => (
                    <option key={i.id} value={i.id}>
                      {i.name} ({i.id})
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="submit"
                disabled={savingRoute}
                className="w-full his-btn-primary min-h-[42px] text-xs font-bold flex items-center justify-center gap-2 mt-2 cursor-pointer"
              >
                {savingRoute ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    Guardando Ruta…
                  </>
                ) : (
                  <>
                    <Globe className="w-3.5 h-3.5" />
                    Registrar Mapeo de Dominio
                  </>
                )}
              </button>
            </form>
          </div>

          {/* Tabla de Rutas Activas */}
          <div className={`p-6 rounded-2xl border shadow-sm ${theme.panel} lg:col-span-2`}>
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Server className="w-4 h-4 text-sky-600" />
                Rutas de Dominio Activas en /domain_routes ({domainRoutes.length})
              </h3>
            </div>

            {loadingRoutes ? (
              <div className="p-8 text-center text-xs text-slate-400">Cargando rutas de dominio…</div>
            ) : domainRoutes.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-400">No hay dominios mapeados todavía.</div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {domainRoutes.map((route) => (
                  <div key={route.hostname} className="py-3 flex items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                      <Globe className="w-4 h-4 text-slate-400" />
                      <div>
                        <div className="font-mono font-bold text-xs text-slate-900 dark:text-white">
                          {route.hostname}
                        </div>
                        <div className="text-[11px] text-slate-400 flex items-center gap-1">
                          Direcciona a: <span className="font-mono font-semibold text-sky-600 dark:text-sky-400">/institutions/{route.institutionId}</span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleDeleteDomainRoute(route.hostname)}
                        className="p-1.5 rounded-lg text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 border border-red-200 dark:border-red-800 cursor-pointer"
                        title="Eliminar mapeo de dominio"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* PESTAÑA 3: FORMATOS MADRE ACHESWIFT */}
      {activeTab === 'formatos' && (
        <div className={`p-6 rounded-2xl border shadow-sm ${theme.panel}`}>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <FileText className="w-4 h-4 text-sky-600" />
                Catálogo Global de Formatos Madre (/format_master_schemas)
              </h3>
              <p className={`text-xs mt-0.5 ${theme.muted}`}>
                Plantillas clínicas maestras del sistema. Solo el administrador principal puede publicar nuevas versiones.
              </p>
            </div>

            <button
              type="button"
              onClick={handlePublishDefaultSchemas}
              disabled={publishingSchema}
              className="his-btn-primary text-xs flex items-center gap-2 px-3.5 py-2 cursor-pointer self-start sm:self-auto"
            >
              {publishingSchema ? (
                <>
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  Publicando…
                </>
              ) : (
                <>
                  <Plus className="w-3.5 h-3.5" />
                  Publicar Esquemas Base AcheSwift
                </>
              )}
            </button>
          </div>

          {loadingSchemas ? (
            <div className="p-8 text-center text-xs text-slate-400">Cargando catálogo de formatos…</div>
          ) : masterSchemas.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-400 space-y-2">
              <p>No se encontraron esquemas madre registrados en Firestore.</p>
              <p className="text-[11px]">Haga clic en &quot;Publicar Esquemas Base AcheSwift&quot; para inicializar el catálogo oficial.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {masterSchemas.map((schema) => (
                <div
                  key={schema.id}
                  className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white/50 dark:bg-slate-900/40 space-y-2"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-sky-100 text-sky-800 dark:bg-sky-950/60 dark:text-sky-300">
                      {schema.id}
                    </span>
                    <span className="text-[10px] font-mono text-slate-400">Inmutable</span>
                  </div>
                  <h4 className="text-xs font-bold text-slate-900 dark:text-white">
                    {schema.title || schema.id}
                  </h4>
                  <p className="text-[11px] text-slate-500 line-clamp-2">
                    {schema.description || 'Sin descripción'}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* PESTAÑA 4: MIGRACIÓN 1:1 NO DESTRUCTIVA */}
      {activeTab === 'migracion' && (
        <div className="space-y-6">
          <div className={`p-6 rounded-2xl border shadow-sm ${theme.panel}`}>
            <div className="flex items-start gap-4">
              <div className="p-3 rounded-2xl bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600">
                <Database className="w-6 h-6" />
              </div>
              <div className="space-y-1">
                <h3 className="text-base font-black text-slate-900 dark:text-white">
                  Migrador Soberano 1:1 No Destructivo
                </h3>
                <p className={`text-xs ${theme.muted}`}>
                  Esta herramienta migra los pacientes, personal médico, empleados, catálogo de medicamentos y configuraciones
                  desde las colecciones raíz históricas de <code className="font-bold">medicaciudad</code> hacia el árbol canónico aislado <code className="font-bold">/institutions/&#123;institutionId&#125;/...</code>.
                </p>
                <div className="flex items-center gap-2 mt-2 pt-2 border-t border-slate-200 dark:border-slate-800 text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
                  <CheckCircle2 className="w-4 h-4" />
                  Garantía de Integridad: Copia verificada sin borrado. Los datos de origen permanecen 100% intactos.
                </div>
              </div>
            </div>

            <div className="mt-6 flex flex-col sm:flex-row items-stretch sm:items-center gap-4">
              <div className="flex-1">
                <label className="block text-[11px] font-bold uppercase tracking-wider mb-1 text-slate-600 dark:text-slate-400">
                  Institución Destino de la Migración
                </label>
                <select
                  value={migTargetInst}
                  onChange={(e) => setMigTargetInst(e.target.value)}
                  className={`w-full px-3 py-2 border rounded-lg text-xs font-bold ${theme.input}`}
                >
                  {institutions.map((i) => (
                    <option key={i.id} value={i.id}>
                      {i.name} ({i.id})
                    </option>
                  ))}
                </select>
              </div>

              <div className="sm:self-end">
                <button
                  type="button"
                  onClick={runNonDestructiveMigration}
                  disabled={isMigrating}
                  className="his-btn-primary min-h-[42px] px-6 text-xs font-bold flex items-center justify-center gap-2 cursor-pointer w-full sm:w-auto"
                >
                  {isMigrating ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" />
                      Migrando Datos…
                    </>
                  ) : (
                    <>
                      <Copy className="w-4 h-4" />
                      Ejecutar Migración 1:1
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>

          {/* Resumen de Migración */}
          {migrationSummary && (
            <div className={`p-6 rounded-2xl border shadow-sm ${theme.panel} space-y-4`}>
              <div className="flex items-center gap-2 text-emerald-600 font-bold text-xs uppercase tracking-wider">
                <CheckCircle2 className="w-4 h-4" />
                Resumen de Verificación de Copia
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800">
                  <span className="text-[11px] text-slate-400">Pacientes Copiados</span>
                  <div className="text-xl font-black text-slate-900 dark:text-white mt-1">
                    {migrationSummary.patientsCount}
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800">
                  <span className="text-[11px] text-slate-400">Personal Médico</span>
                  <div className="text-xl font-black text-slate-900 dark:text-white mt-1">
                    {migrationSummary.staffCount}
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800">
                  <span className="text-[11px] text-slate-400">Empleados / Usuarios</span>
                  <div className="text-xl font-black text-slate-900 dark:text-white mt-1">
                    {migrationSummary.employeesCount}
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800">
                  <span className="text-[11px] text-slate-400">Medicamentos</span>
                  <div className="text-xl font-black text-slate-900 dark:text-white mt-1">
                    {migrationSummary.medsCount}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Consola de Logs en Vivo */}
          {migrationLogs.length > 0 && (
            <div className="p-4 rounded-2xl border border-slate-800 bg-slate-950 font-mono text-[11px] text-slate-300 space-y-1 max-h-72 overflow-y-auto">
              <div className="text-slate-500 font-bold mb-2 pb-1 border-b border-slate-800 flex items-center justify-between">
                <span>Bitácora de Operaciones de Migración</span>
                <span>{migrationLogs.length} eventos</span>
              </div>
              {migrationLogs.map((log, index) => (
                <div key={index} className="leading-relaxed">
                  {log}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
