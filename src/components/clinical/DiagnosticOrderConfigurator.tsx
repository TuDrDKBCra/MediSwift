import { useState, useEffect, useMemo, useRef } from 'react';
import {
  getHospitalStudiesCatalog,
  loadHospitalStudiesCatalog,
  saveHospitalStudiesCatalog,
  STUDIES_CATALOG_CHANGED_EVENT,
  type HospitalStudiesCatalog,
  type ImagingCategory,
  type LabCategory,
  type LabPackageCatalogItem,
} from '../../services/hospitalStudiesCatalogService';
import { tenantService } from '../../services/tenantService';
import { normalizeInstitutionId } from '../../services/tenantStorage';
import {
  Check,
  Plus,
  Trash2,
  Edit3,
  Search,
  FlaskConical,
  Activity,
  DollarSign,
  SlidersHorizontal,
  X,
} from '../../constants/icons';
import { Settings, Package } from 'lucide-react';

interface Props {
  mode: 'sol_lab' | 'sol_imagen';
  values: Record<string, string>;
  onChange: (key: string, value: string) => void;
  readOnly?: boolean;
}

const IMAGING_CATEGORIES: ImagingCategory[] = [
  'Rayos X',
  'Ultrasonido y Doppler',
  'Tomografía (TAC)',
  'Resonancia y Especiales',
];

const LAB_CATEGORIES: LabCategory[] = [
  'Hematología y Coagulación',
  'Química y Electrolitos',
  'Urianálisis y Microbiología',
  'Marcadores y Especiales',
];

/**
 * Parsea el texto actual del campo `estudios` para reconstruir qué estudios
 * y qué descripciones breves están seleccionados.
 */
export function parseEstudiosField(rawText?: string): {
  selectedMap: Record<string, string>;
  packages: string[];
} {
  const selectedMap: Record<string, string> = {};
  const packages: string[] = [];
  if (!rawText) return { selectedMap, packages };

  const lines = rawText
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);
  for (const line of lines) {
    if (line.startsWith('[PAQUETE:') || line.startsWith('Paquete:') || line.startsWith('📦 Paquete:')) {
      const cleaned = line
        .replace(/^\[PAQUETE:\s*/i, '')
        .replace(/^Paquete:\s*/i, '')
        .replace(/^📦\s*Paquete:\s*/i, '')
        .replace(/\]$/, '')
        .replace(/\(\$\d[\d,.]*\s*MXN\)$/i, '')
        .split('—')[0]
        .trim();
      if (cleaned) packages.push(cleaned);
      continue;
    }
    const cleanLine = line.replace(/^[•\-\d.)\s]+/, '').trim();
    if (!cleanLine) continue;
    const sepIdx = cleanLine.indexOf(' — ');
    if (sepIdx !== -1) {
      const name = cleanLine.slice(0, sepIdx).trim();
      const desc = cleanLine.slice(sepIdx + 3).trim();
      selectedMap[name] = desc;
    } else {
      selectedMap[cleanLine] = '';
    }
  }
  return { selectedMap, packages };
}

export function DiagnosticOrderConfigurator({
  mode,
  values,
  onChange,
  readOnly = false,
}: Props) {
  const isLab = mode === 'sol_lab';
  const [activeTenantId, setActiveTenantId] = useState<string>(() =>
    normalizeInstitutionId(tenantService.getActiveTenant().id),
  );
  const [catalog, setCatalog] = useState<HospitalStudiesCatalog>(() =>
    getHospitalStudiesCatalog(),
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState<string>('Todas');
  const lastEmittedEstudiosRef = useRef<string | null>(null);
  const priceSaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [confirmDeletePkgId, setConfirmDeletePkgId] = useState<string | null>(null);

  // Estado de selección múltiple: mapa { [nombreEstudio]: descripcionBreve }
  const [selectedStudies, setSelectedStudies] = useState<Record<string, string>>(() => {
    const parsed = parseEstudiosField(values.estudios);
    return parsed.selectedMap;
  });
  const [selectedPackages, setSelectedPackages] = useState<string[]>(() => {
    const parsed = parseEstudiosField(values.estudios);
    return parsed.packages;
  });

  // Modales/paneles de configuración del hospital y paquetes
  const [isConfiguringHospital, setIsConfiguringHospital] = useState(false);
  const [isPackageBuilderOpen, setIsPackageBuilderOpen] = useState(false);
  const [editingPackageId, setEditingPackageId] = useState<string | null>(null);
  const [pkgName, setPkgName] = useState('');
  const [pkgDesc, setPkgDesc] = useState('');
  const [pkgPrice, setPkgPrice] = useState<string>('1200');
  const [pkgStudies, setPkgStudies] = useState<string[]>([]);

  // Campos para agregar un estudio nuevo al catálogo del hospital
  const [newStudyName, setNewStudyName] = useState('');
  const [newStudyCategory, setNewStudyCategory] = useState<string>(
    isLab ? LAB_CATEGORIES[0] : IMAGING_CATEGORIES[0],
  );
  const [newStudyPrice, setNewStudyPrice] = useState<string>('480');
  const [newStudyRegionOrInd, setNewStudyRegionOrInd] = useState('');
  const [configSavedToast, setConfigSavedToast] = useState<string | null>(null);

  useEffect(() => {
    return tenantService.subscribe((t) => {
      const nextTenant = normalizeInstitutionId(t.id);
      setActiveTenantId(nextTenant);
      setCatalog(getHospitalStudiesCatalog(nextTenant));
    });
  }, []);

  useEffect(() => {
    let cancelled = false;
    setCatalog(getHospitalStudiesCatalog(activeTenantId));
    void loadHospitalStudiesCatalog(activeTenantId).then((remote) => {
      if (!cancelled) setCatalog(remote);
    });
    const sync = () => setCatalog(getHospitalStudiesCatalog(activeTenantId));
    window.addEventListener(STUDIES_CATALOG_CHANGED_EVENT, sync);
    return () => {
      cancelled = true;
      window.removeEventListener(STUDIES_CATALOG_CHANGED_EVENT, sync);
    };
  }, [activeTenantId]);

  useEffect(() => {
    return () => {
      if (priceSaveTimerRef.current) clearTimeout(priceSaveTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (readOnly) {
      setIsConfiguringHospital(false);
      setIsPackageBuilderOpen(false);
      setConfirmDeletePkgId(null);
    }
  }, [readOnly]);

  // Re-sincronizar cuando cambia de formato (sol_lab <-> sol_imagen)
  useEffect(() => {
    setActiveCategory('Todas');
    setSearchQuery('');
    setNewStudyCategory(isLab ? LAB_CATEGORIES[0] : IMAGING_CATEGORIES[0]);
    const parsed = parseEstudiosField(values.estudios);
    setSelectedStudies(parsed.selectedMap);
    setSelectedPackages(parsed.packages);
    lastEmittedEstudiosRef.current = values.estudios ?? '';
  }, [mode]);

  // Re-sincronizar cuando values.estudios cambia externamente (cambio de paciente o carga de solicitud guardada)
  useEffect(() => {
    const currentRaw = values.estudios ?? '';
    if (lastEmittedEstudiosRef.current !== null && currentRaw === lastEmittedEstudiosRef.current) {
      return;
    }
    const parsed = parseEstudiosField(currentRaw);
    setSelectedStudies(parsed.selectedMap);
    setSelectedPackages(parsed.packages);
    lastEmittedEstudiosRef.current = currentRaw;
  }, [values.estudios]);

  // Función que redacta automáticamente el texto en el formato oficial
  const syncSelectionToSheet = (
    nextStudies: Record<string, string>,
    nextPackages: string[],
  ) => {
    const studyNames = Object.keys(nextStudies);
    const lines: string[] = [];

    if (isLab && nextPackages.length > 0) {
      for (const pkgTitle of nextPackages) {
        const pkgObj = catalog.labPackages.find((p) => p.nombre === pkgTitle);
        const priceTag = pkgObj ? ` ($${pkgObj.precio.toLocaleString('es-MX')} MXN)` : '';
        lines.push(`[PAQUETE: ${pkgTitle}${priceTag}]`);
      }
    }

    for (const name of studyNames) {
      const desc = (nextStudies[name] || '').trim();
      if (desc) {
        lines.push(`• ${name} — ${desc}`);
      } else {
        lines.push(`• ${name}`);
      }
    }

    const formattedText = lines.join('\n');
    lastEmittedEstudiosRef.current = formattedText;
    onChange('estudios', formattedText);

    // Si es Imagenología, autocompletar también Región Anatómica y Preparación sugerida
    if (!isLab && studyNames.length > 0) {
      const regions = new Set<string>();
      const preps = new Set<string>();
      for (const name of studyNames) {
        const item = catalog.imagingStudies.find((i) => i.nombre === name);
        if (item?.regionSugerida) regions.add(item.regionSugerida);
        if (item?.preparacionSugerida) preps.add(item.preparacionSugerida);
      }
      if (regions.size > 0) {
        onChange('regionAnatomica', Array.from(regions).join(' / '));
      }
      if (preps.size > 0) {
        onChange('indicacionesPreparacion', Array.from(preps).join(' '));
      }
    }

    // Si es Laboratorio, autocompletar indicaciones de toma de muestra si aplica
    if (isLab && studyNames.length > 0) {
      const inds = new Set<string>();
      for (const name of studyNames) {
        const item = catalog.labStudies.find((l) => l.nombre === name);
        if (item?.indicacionMuestra) inds.add(item.indicacionMuestra);
      }
      if (inds.size > 0) {
        onChange('indicacionesMuestra', Array.from(inds).join(' · '));
      }
    }
  };

  const handleToggleStudy = (studyName: string) => {
    if (readOnly) return;
    setSelectedStudies((prev) => {
      const next = { ...prev };
      if (studyName in next) {
        delete next[studyName];
      } else {
        next[studyName] = '';
      }
      syncSelectionToSheet(next, selectedPackages);
      return next;
    });
  };

  const handleStudyDescriptionChange = (studyName: string, desc: string) => {
    if (readOnly) return;
    setSelectedStudies((prev) => {
      const next = { ...prev, [studyName]: desc };
      syncSelectionToSheet(next, selectedPackages);
      return next;
    });
  };

  const handleAppendQuickProjection = (studyName: string, chip: string) => {
    if (readOnly) return;
    setSelectedStudies((prev) => {
      const cur = (prev[studyName] || '').trim();
      const nextDesc = cur
        ? cur.includes(chip)
          ? cur
          : `${cur}, ${chip}`
        : chip;
      const next = { ...prev, [studyName]: nextDesc };
      syncSelectionToSheet(next, selectedPackages);
      return next;
    });
  };

  const handleTogglePackage = (pkg: LabPackageCatalogItem) => {
    if (readOnly) return;
    const isSelected = selectedPackages.includes(pkg.nombre);
    let nextPackages: string[];
    const nextStudies = { ...selectedStudies };

    if (isSelected) {
      nextPackages = selectedPackages.filter((p) => p !== pkg.nombre);
      // Desmarcar estudios del paquete que no estén en otro paquete activo
      const otherActiveStudies = new Set(
        catalog.labPackages
          .filter((p) => nextPackages.includes(p.nombre))
          .flatMap((p) => p.estudios),
      );
      for (const st of pkg.estudios) {
        if (!otherActiveStudies.has(st)) {
          delete nextStudies[st];
        }
      }
    } else {
      nextPackages = [...selectedPackages, pkg.nombre];
      for (const st of pkg.estudios) {
        if (!(st in nextStudies)) {
          nextStudies[st] = `Incluido en ${pkg.nombre}`;
        }
      }
    }

    setSelectedPackages(nextPackages);
    setSelectedStudies(nextStudies);
    syncSelectionToSheet(nextStudies, nextPackages);
  };

  const handleClearAll = () => {
    if (readOnly) return;
    setSelectedStudies({});
    setSelectedPackages([]);
    lastEmittedEstudiosRef.current = '';
    onChange('estudios', '');
  };

  // Cálculo del total estimado según selección
  const estimatedTotal = useMemo(() => {
    let total = 0;
    const coveredByPackages = new Set<string>();

    if (isLab) {
      for (const pkgTitle of selectedPackages) {
        const pkg = catalog.labPackages.find((p) => p.nombre === pkgTitle);
        if (pkg) {
          total += Number(pkg.precio) || 0;
          pkg.estudios.forEach((s) => coveredByPackages.add(s));
        }
      }
      for (const stName of Object.keys(selectedStudies)) {
        if (!coveredByPackages.has(stName)) {
          const item = catalog.labStudies.find((l) => l.nombre === stName);
          if (item) total += Number(item.precio) || 0;
        }
      }
    } else {
      for (const stName of Object.keys(selectedStudies)) {
        const item = catalog.imagingStudies.find((i) => i.nombre === stName);
        if (item) total += Number(item.precio) || 0;
      }
    }
    return total;
  }, [isLab, selectedPackages, selectedStudies, catalog]);

  // --- Funciones de Configuración del Hospital ---
  const showToast = (msg: string) => {
    setConfigSavedToast(msg);
    setTimeout(() => setConfigSavedToast(null), 2800);
  };

  const handleToggleHospitalAvailability = async (id: string) => {
    if (readOnly) return;
    const nextCatalog: HospitalStudiesCatalog = {
      ...catalog,
      tenantId: activeTenantId,
      imagingStudies: isLab
        ? catalog.imagingStudies
        : catalog.imagingStudies.map((i) =>
            i.id === id ? { ...i, disponible: !i.disponible } : i,
          ),
      labStudies: isLab
        ? catalog.labStudies.map((l) =>
            l.id === id ? { ...l, disponible: !l.disponible } : l,
          )
        : catalog.labStudies,
    };
    setCatalog(nextCatalog);
    await saveHospitalStudiesCatalog(nextCatalog);
  };

  const handleUpdateStudyPrice = (id: string, newPrice: number) => {
    if (readOnly) return;
    const safePrice = Math.max(0, Number.isFinite(newPrice) ? newPrice : 0);
    const nextCatalog: HospitalStudiesCatalog = {
      ...catalog,
      tenantId: activeTenantId,
      imagingStudies: isLab
        ? catalog.imagingStudies
        : catalog.imagingStudies.map((i) =>
            i.id === id ? { ...i, precio: safePrice } : i,
          ),
      labStudies: isLab
        ? catalog.labStudies.map((l) =>
            l.id === id ? { ...l, precio: safePrice } : l,
          )
        : catalog.labStudies,
    };
    setCatalog(nextCatalog);
    if (priceSaveTimerRef.current) clearTimeout(priceSaveTimerRef.current);
    priceSaveTimerRef.current = setTimeout(() => {
      void saveHospitalStudiesCatalog(nextCatalog);
    }, 450);
  };

  const handleAddNewStudyToHospital = async () => {
    if (readOnly) return;
    const trimmed = newStudyName.trim();
    if (!trimmed) return;
    const priceNum = Math.max(0, Number(newStudyPrice) || 0);

    const nextCatalog: HospitalStudiesCatalog = { ...catalog, tenantId: activeTenantId };
    if (isLab) {
      nextCatalog.labStudies = [
        ...catalog.labStudies,
        {
          id: `lab-custom-${Date.now()}`,
          nombre: trimmed,
          categoria: (newStudyCategory as LabCategory) || 'Química y Electrolitos',
          precio: priceNum,
          disponible: true,
          indicacionMuestra: newStudyRegionOrInd.trim() || undefined,
        },
      ];
    } else {
      nextCatalog.imagingStudies = [
        ...catalog.imagingStudies,
        {
          id: `img-custom-${Date.now()}`,
          nombre: trimmed,
          categoria: (newStudyCategory as ImagingCategory) || 'Rayos X',
          precio: priceNum,
          disponible: true,
          regionSugerida: newStudyRegionOrInd.trim() || 'Según indicación clínica',
          proyeccionesSugeridas: ['AP y Lateral', 'Simple', 'Con contraste'],
        },
      ];
    }

    setCatalog(nextCatalog);
    await saveHospitalStudiesCatalog(nextCatalog);
    setNewStudyName('');
    setNewStudyRegionOrInd('');
    showToast(`Estudio «${trimmed}» agregado al catálogo del hospital.`);
  };

  // --- Funciones del Constructor de Paquetes de Laboratorio ---
  const openNewPackageModal = () => {
    if (readOnly) return;
    setEditingPackageId(null);
    setPkgName('');
    setPkgDesc('');
    setPkgPrice('1200');
    setPkgStudies(Object.keys(selectedStudies));
    setIsPackageBuilderOpen(true);
  };

  const openEditPackageModal = (pkg: LabPackageCatalogItem) => {
    if (readOnly) return;
    setEditingPackageId(pkg.id);
    setPkgName(pkg.nombre);
    setPkgDesc(pkg.descripcion);
    setPkgPrice(String(pkg.precio));
    setPkgStudies([...pkg.estudios]);
    setIsPackageBuilderOpen(true);
  };

  const handleSavePackage = async () => {
    if (readOnly) return;
    const trimmedName = pkgName.trim();
    if (!trimmedName || pkgStudies.length === 0) return;
    const priceNum = Math.max(0, Number(pkgPrice) || 0);

    const nextPackages = editingPackageId
      ? catalog.labPackages.map((p) =>
          p.id === editingPackageId
            ? {
                ...p,
                nombre: trimmedName,
                descripcion:
                  pkgDesc.trim() || `Incluye ${pkgStudies.length} estudios de laboratorio`,
                estudios: pkgStudies,
                precio: priceNum,
              }
            : p,
        )
      : [
          ...catalog.labPackages,
          {
            id: `pkg-custom-${Date.now()}`,
            nombre: trimmedName,
            descripcion:
              pkgDesc.trim() || `Incluye ${pkgStudies.length} estudios de laboratorio`,
            estudios: pkgStudies,
            precio: priceNum,
            disponible: true,
          },
        ];

    const nextCatalog: HospitalStudiesCatalog = {
      ...catalog,
      tenantId: activeTenantId,
      labPackages: nextPackages,
    };
    setCatalog(nextCatalog);
    await saveHospitalStudiesCatalog(nextCatalog);
    setIsPackageBuilderOpen(false);
    showToast(
      `Paquete «${trimmedName}» ($${priceNum.toLocaleString('es-MX')} MXN) guardado y sincronizado con el Tarifario.`,
    );
  };

  const handleDeletePackage = async (pkgId: string) => {
    if (readOnly) return;
    const nextCatalog: HospitalStudiesCatalog = {
      ...catalog,
      tenantId: activeTenantId,
      labPackages: catalog.labPackages.filter((p) => p.id !== pkgId),
    };
    setCatalog(nextCatalog);
    setConfirmDeletePkgId(null);
    await saveHospitalStudiesCatalog(nextCatalog);
    showToast('Paquete eliminado del catálogo.');
  };

  const categories = isLab ? LAB_CATEGORIES : IMAGING_CATEGORIES;
  const allStudies = isLab ? catalog.labStudies : catalog.imagingStudies;

  const visibleStudies = useMemo(() => {
    return allStudies.filter((item) => {
      if (!isConfiguringHospital && !item.disponible) return false;
      if (activeCategory !== 'Todas' && item.categoria !== activeCategory) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        return (
          item.nombre.toLowerCase().includes(q) ||
          item.categoria.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [allStudies, isConfiguringHospital, activeCategory, searchQuery]);

  const selectedCount = Object.keys(selectedStudies).length;

  // Suma individual de los estudios marcados dentro del constructor de paquetes
  const pkgIndividualSum = useMemo(() => {
    return pkgStudies.reduce((acc, stName) => {
      const found = catalog.labStudies.find((l) => l.nombre === stName);
      return acc + (found ? Number(found.precio) || 0 : 0);
    }, 0);
  }, [pkgStudies, catalog.labStudies]);

  return (
    <div className="print:hidden mb-4 rounded-2xl border-2 border-[#0B2F64]/20 dark:border-sky-500/30 bg-white dark:bg-slate-900 shadow-md overflow-hidden font-sans">
      {/* Cabecera del Asistente de Opción Múltiple */}
      <div className="px-4 py-3 bg-gradient-to-r from-[#0B1F3A] via-[#122a4c] to-[#0B1F3A] text-white flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-[#8AC30E]/20 border border-[#8AC30E]/40 flex items-center justify-center text-[#8AC30E] shrink-0">
            {isLab ? <FlaskConical className="w-5 h-5" /> : <Activity className="w-5 h-5" />}
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-sm font-black tracking-tight text-white">
                {isLab
                  ? 'Selector Múltiple de Laboratorio y Paquetes del Hospital'
                  : 'Selector Múltiple de Estudios de Imagenología del Hospital'}
              </h3>
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#8AC30E]/25 text-[#b8f23a] font-extrabold uppercase border border-[#8AC30E]/40">
                Llenado Automático de Solicitud
              </span>
            </div>
            <p className="text-[11px] text-slate-300">
              {isLab
                ? 'Seleccione paquetes o estudios disponibles y agregue indicaciones breves. El formato de abajo se llena automáticamente.'
                : 'Seleccione los estudios de imagen disponibles y escriba una breve descripción/proyección para cada uno.'}
            </p>
          </div>
        </div>

        {!readOnly && (
          <div className="flex items-center gap-2 flex-wrap">
            {isLab && (
              <button
                type="button"
                onClick={openNewPackageModal}
                className="px-3 py-1.5 rounded-xl bg-[#8AC30E] hover:bg-[#7ab00c] text-[#0B1F3A] text-xs font-black flex items-center gap-1.5 shadow-xs transition cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Armar Paquete con Precio</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setIsConfiguringHospital((prev) => !prev)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 border transition cursor-pointer ${
                isConfiguringHospital
                  ? 'bg-amber-400 text-slate-950 border-amber-300 font-black'
                  : 'bg-white/10 hover:bg-white/20 text-white border-white/20'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>
                {isConfiguringHospital
                  ? 'Cerrar Configuración del Hospital'
                  : 'Configurar Disponibles en Hospital'}
              </span>
            </button>
          </div>
        )}
      </div>

      {configSavedToast && (
        <div className="px-4 py-2 bg-emerald-50 dark:bg-emerald-950/60 border-b border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 text-xs font-bold flex items-center gap-2">
          <Check className="w-4 h-4 text-emerald-600" />
          <span>{configSavedToast}</span>
        </div>
      )}

      {/* MODO CONFIGURACIÓN DEL HOSPITAL (Agregar estudios / activar o desactivar lo que el hospital tiene en este momento) */}
      {isConfiguringHospital && (
        <div className="p-4 bg-amber-50/70 dark:bg-amber-950/20 border-b border-amber-200 dark:border-amber-800/60 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h4 className="text-xs font-black uppercase tracking-wider text-amber-900 dark:text-amber-300 flex items-center gap-1.5">
                <Settings className="w-4 h-4 text-amber-700 dark:text-amber-400" />
                <span>Configurar Catálogo Disponible en este Hospital ({isLab ? 'Laboratorio' : 'Imagenología'})</span>
              </h4>
              <p className="text-[11px] text-amber-800 dark:text-amber-400">
                Active o desactive las casillas según el equipo/reactivos con los que cuenta el hospital en este momento, ajuste precios o agregue nuevos estudios.
              </p>
            </div>
          </div>

          {/* Formulario rápido para dar de alta un nuevo estudio en el hospital */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 bg-white dark:bg-slate-900 p-3 rounded-xl border border-amber-200 dark:border-slate-700">
            <div className="sm:col-span-4">
              <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
                Nombre del nuevo estudio
              </label>
              <input
                type="text"
                value={newStudyName}
                onChange={(e) => setNewStudyName(e.target.value)}
                placeholder={
                  isLab
                    ? 'Nombre del panel o estudio de laboratorio'
                    : 'Nombre del estudio de imagenología'
                }
                className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
              />
            </div>
            <div className="sm:col-span-3">
              <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
                Categoría
              </label>
              <select
                value={newStudyCategory}
                onChange={(e) => setNewStudyCategory(e.target.value)}
                className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
              >
                {categories.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
                Precio ($ MXN)
              </label>
              <input
                type="number"
                min="0"
                step="10"
                value={newStudyPrice}
                onChange={(e) => setNewStudyPrice(e.target.value)}
                className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-mono"
              />
            </div>
            <div className="sm:col-span-3 flex items-end gap-1.5">
              <div className="flex-1">
                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
                  {isLab ? 'Muestra / Indicación' : 'Región anatómica'}
                </label>
                <input
                  type="text"
                  value={newStudyRegionOrInd}
                  onChange={(e) => setNewStudyRegionOrInd(e.target.value)}
                  placeholder={isLab ? 'Preparación o ayuno requerido' : 'Región anatómica y proyección'}
                  className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                />
              </div>
              <button
                type="button"
                onClick={handleAddNewStudyToHospital}
                disabled={!newStudyName.trim()}
                className="px-3 py-1.5 rounded-lg bg-[#0B2F64] hover:bg-blue-800 disabled:opacity-40 text-white text-xs font-black shrink-0 h-[32px] flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Agregar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL / PANEL PARA ARMAR O EDITAR PAQUETE DE LABORATORIO CON PRECIO */}
      {isLab && isPackageBuilderOpen && (
        <div className="p-4 bg-sky-50/80 dark:bg-sky-950/30 border-b border-sky-200 dark:border-sky-800 space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-black uppercase tracking-wider text-[#0B2F64] dark:text-sky-300 flex items-center gap-1.5">
              <DollarSign className="w-4 h-4 text-emerald-600" />
              <span>
                {editingPackageId
                  ? 'Editar Paquete / Conjunto de Laboratorio'
                  : 'Armar Nuevo Paquete / Conjunto de Laboratorio con Precio'}
              </span>
            </h4>
            <button
              type="button"
              onClick={() => setIsPackageBuilderOpen(false)}
              className="p-1 rounded-lg text-slate-500 hover:bg-slate-200 dark:hover:bg-slate-800"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 bg-white dark:bg-slate-900 p-3 rounded-xl border border-sky-200 dark:border-slate-700">
            <div className="sm:col-span-5">
              <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
                Nombre del Paquete / Perfil
              </label>
              <input
                type="text"
                value={pkgName}
                onChange={(e) => setPkgName(e.target.value)}
                placeholder="Ej. Perfil Preoperatorio Básico"
                className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-semibold"
              />
            </div>
            <div className="sm:col-span-4">
              <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
                Descripción Breve
              </label>
              <input
                type="text"
                value={pkgDesc}
                onChange={(e) => setPkgDesc(e.target.value)}
                placeholder="Descripción clínica breve del paquete"
                className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
              />
            </div>
            <div className="sm:col-span-3">
              <label className="block text-[10px] font-bold uppercase text-emerald-700 dark:text-emerald-400 mb-1">
                Precio del Paquete ($ MXN)
              </label>
              <input
                type="number"
                min="0"
                step="10"
                value={pkgPrice}
                onChange={(e) => setPkgPrice(e.target.value)}
                className="w-full px-2.5 py-1.5 text-xs rounded-lg border-2 border-emerald-500/60 bg-emerald-50/40 dark:bg-slate-800 text-slate-900 dark:text-white font-mono font-black"
              />
              {pkgIndividualSum > 0 && (
                <span className="block text-[10px] text-slate-500 mt-0.5">
                  Suma individual: ${pkgIndividualSum.toLocaleString('es-MX')} MXN
                </span>
              )}
            </div>
          </div>

          <div className="bg-white dark:bg-slate-900 p-3 rounded-xl border border-slate-200 dark:border-slate-700">
            <span className="block text-[10px] font-bold uppercase text-slate-500 mb-2">
              Seleccione los estudios de laboratorio que integran este paquete ({pkgStudies.length} seleccionados):
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-1.5 max-h-48 overflow-y-auto pr-1">
              {catalog.labStudies
                .filter((l) => l.disponible)
                .map((lab) => {
                  const checked = pkgStudies.includes(lab.nombre);
                  return (
                    <label
                      key={lab.id}
                      className={`flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg border text-xs cursor-pointer transition ${
                        checked
                          ? 'bg-sky-50 dark:bg-sky-950/50 border-sky-400 font-bold text-[#0B2F64] dark:text-sky-200'
                          : 'border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50'
                      }`}
                    >
                      <span className="flex items-center gap-2 truncate">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => {
                            setPkgStudies((prev) =>
                              prev.includes(lab.nombre)
                                ? prev.filter((x) => x !== lab.nombre)
                                : [...prev, lab.nombre],
                            );
                          }}
                          className="rounded border-slate-300 text-[#0B2F64]"
                        />
                        <span className="truncate">{lab.nombre}</span>
                      </span>
                      <span className="text-[10px] font-mono text-slate-400 shrink-0">
                        ${lab.precio}
                      </span>
                    </label>
                  );
                })}
            </div>
            <div className="flex items-center justify-end gap-2 mt-3 pt-2 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setIsPackageBuilderOpen(false)}
                className="px-3 py-1.5 rounded-lg text-xs font-bold text-slate-600 hover:bg-slate-100"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleSavePackage}
                disabled={!pkgName.trim() || pkgStudies.length === 0}
                className="px-4 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 text-white text-xs font-black flex items-center gap-1.5 shadow-xs cursor-pointer"
              >
                <Check className="w-3.5 h-3.5" />
                <span>Guardar Paquete y Asignar Precio</span>
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="p-4 space-y-4">
        {/* SECCIÓN DE PAQUETES DE LABORATORIO (Solo en sol_lab) */}
        {isLab && catalog.labPackages.length > 0 && (
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-black uppercase tracking-wider text-[#0B2F64] dark:text-sky-400 flex items-center gap-1.5">
                <Package className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
                <span>Paquetes y Conjuntos de Laboratorio Disponibles</span>
              </span>
              <span className="text-[11px] text-slate-500">
                Toque un paquete para marcar todos sus estudios automáticamente
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {catalog.labPackages.map((pkg) => {
                const isSelected = selectedPackages.includes(pkg.nombre);
                return (
                  <div
                    key={pkg.id}
                    className={`rounded-xl border p-3 transition flex flex-col justify-between gap-2 ${
                      isSelected
                        ? 'bg-emerald-50/90 dark:bg-emerald-950/40 border-emerald-500 ring-1 ring-emerald-500/40 shadow-xs'
                        : 'bg-slate-50/70 dark:bg-slate-800/50 border-slate-200 dark:border-slate-700 hover:border-slate-300'
                    }`}
                  >
                    <div
                      onClick={() => handleTogglePackage(pkg)}
                      className="cursor-pointer space-y-1"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onClick={(e) => e.stopPropagation()}
                            onChange={() => handleTogglePackage(pkg)}
                            disabled={readOnly}
                            aria-label={`Seleccionar paquete ${pkg.nombre}`}
                            className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 cursor-pointer"
                          />
                          <span className="text-xs font-black text-slate-900 dark:text-white leading-tight">
                            {pkg.nombre}
                          </span>
                        </div>
                        <span className="px-2 py-0.5 rounded-full text-[11px] font-mono font-black bg-emerald-600 text-white shrink-0">
                          ${pkg.precio.toLocaleString('es-MX')}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-600 dark:text-slate-300 line-clamp-2 pl-6">
                        {pkg.estudios.join(' · ')}
                      </p>
                    </div>
                    <div className="flex items-center justify-between pt-1.5 border-t border-slate-200/70 dark:border-slate-700/60 pl-6">
                      <span className="text-[10px] font-semibold text-slate-500">
                        {pkg.estudios.length} estudios incluidos
                      </span>
                      {!readOnly && (
                        <div className="flex items-center gap-1">
                          {confirmDeletePkgId === pkg.id ? (
                            <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                              <span className="text-[10px] font-bold text-rose-600 dark:text-rose-400">¿Eliminar?</span>
                              <button
                                type="button"
                                onClick={() => void handleDeletePackage(pkg.id)}
                                className="px-1.5 py-0.5 rounded bg-rose-600 hover:bg-rose-700 text-white text-[10px] font-bold cursor-pointer"
                              >
                                Sí
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeletePkgId(null)}
                                className="px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 text-[10px] font-bold cursor-pointer"
                              >
                                No
                              </button>
                            </div>
                          ) : (
                            <>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  openEditPackageModal(pkg);
                                }}
                                className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-500 hover:text-slate-800 dark:hover:text-white text-[10px] flex items-center gap-0.5 cursor-pointer"
                                title="Editar estudios o precio del paquete"
                              >
                                <Edit3 className="w-3 h-3" />
                                <span>Precio/Editar</span>
                              </button>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setConfirmDeletePkgId(pkg.id);
                                }}
                                className="p-1 rounded hover:bg-red-100 dark:hover:bg-rose-950/60 text-slate-400 hover:text-red-600 cursor-pointer"
                                title="Eliminar paquete"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            </>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* BARRA DE FILTRO POR CATEGORÍA Y BUSCADOR DE ESTUDIOS INDIVIDUALES */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-1 border-t border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            {(['Todas', ...categories] as const).map((cat) => {
              const active = activeCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setActiveCategory(cat)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold whitespace-nowrap transition cursor-pointer ${
                    active
                      ? 'bg-[#0B2F64] text-white shadow-xs'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>

          <div className="relative min-w-[210px]">
            <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={isLab ? 'Buscar estudio de laboratorio…' : 'Buscar estudio de imagen…'}
              className="w-full pl-8 pr-3 py-1.5 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
            />
          </div>
        </div>

        {/* GRILLA DE OPCIÓN MÚLTIPLE DE ESTUDIOS */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
          {visibleStudies.map((study) => {
            const isSelected = study.nombre in selectedStudies;
            const imgStudy = !isLab
              ? catalog.imagingStudies.find((i) => i.id === study.id)
              : undefined;

            return (
              <div
                key={study.id}
                className={`rounded-xl border p-2.5 transition flex flex-col gap-2 ${
                  !study.disponible
                    ? 'opacity-55 bg-slate-100 dark:bg-slate-900 border-dashed border-slate-300'
                    : isSelected
                      ? 'bg-blue-50/80 dark:bg-sky-950/40 border-[#0B2F64] dark:border-sky-400 ring-1 ring-[#0B2F64]/25 shadow-xs'
                      : 'bg-white dark:bg-slate-800/70 border-slate-200 dark:border-slate-700/80 hover:border-slate-300'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <label className="flex items-start gap-2 cursor-pointer flex-1 min-w-0">
                    <input
                      type="checkbox"
                      checked={isSelected}
                      disabled={readOnly || !study.disponible}
                      onChange={() => handleToggleStudy(study.nombre)}
                      className="mt-0.5 rounded border-slate-300 text-[#0B2F64] focus:ring-[#0B2F64]"
                    />
                    <div className="min-w-0">
                      <span className="text-xs font-bold text-slate-900 dark:text-white block leading-snug">
                        {study.nombre}
                      </span>
                      <span className="text-[10px] text-slate-500 dark:text-slate-400 block">
                        {study.categoria}
                      </span>
                    </div>
                  </label>

                  {isConfiguringHospital && !readOnly ? (
                    <div className="flex items-center gap-1.5 shrink-0">
                      <input
                        type="number"
                        min="0"
                        step="10"
                        value={study.precio}
                        onChange={(e) =>
                          handleUpdateStudyPrice(study.id, Number(e.target.value) || 0)
                        }
                        className="w-16 px-1.5 py-0.5 text-[11px] font-mono rounded border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-right"
                        title="Precio del estudio ($ MXN)"
                      />
                      <button
                        type="button"
                        onClick={() => void handleToggleHospitalAvailability(study.id)}
                        className={`px-2 py-0.5 rounded text-[10px] font-black uppercase cursor-pointer ${
                          study.disponible
                            ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                            : 'bg-rose-100 text-rose-800 border border-rose-300'
                        }`}
                        title="Activar o desactivar disponibilidad en este hospital"
                      >
                        {study.disponible ? 'Activo' : 'No disp.'}
                      </button>
                    </div>
                  ) : (
                    <span className="text-[11px] font-mono font-bold text-slate-500 dark:text-slate-400 shrink-0">
                      ${study.precio.toLocaleString('es-MX')}
                    </span>
                  )}
                </div>

                {/* CAMPO DE BREVE DESCRIPCIÓN / PROYECCIÓN AL SELECCIONAR EL ESTUDIO */}
                {isSelected && (
                  <div className="pt-1.5 border-t border-blue-200/60 dark:border-sky-800/60 space-y-1.5 animate-in fade-in duration-150">
                    {!readOnly &&
                      imgStudy?.proyeccionesSugeridas &&
                      imgStudy.proyeccionesSugeridas.length > 0 && (
                        <div className="flex flex-wrap gap-1">
                          {imgStudy.proyeccionesSugeridas.map((chip) => (
                            <button
                              key={chip}
                              type="button"
                              onClick={() => handleAppendQuickProjection(study.nombre, chip)}
                              className="px-1.5 py-0.5 rounded bg-white dark:bg-slate-800 hover:bg-[#0B2F64] hover:text-white text-[10px] font-semibold text-[#0B2F64] dark:text-sky-300 border border-blue-200 dark:border-slate-700 transition cursor-pointer"
                            >
                              + {chip}
                            </button>
                          ))}
                        </div>
                      )}
                    <input
                      type="text"
                      value={selectedStudies[study.nombre] || ''}
                      readOnly={readOnly}
                      onChange={(e) =>
                        handleStudyDescriptionChange(study.nombre, e.target.value)
                      }
                      placeholder={
                        isLab
                          ? 'Breve indicación o nota para este estudio (opcional)…'
                          : 'Breve descripción: región, proyección, lateralidad o sospecha…'
                      }
                      className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-blue-300 dark:border-sky-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:ring-2 focus:ring-[#0B2F64]"
                    />
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* RESUMEN DE SELECCIÓN Y TOTAL ESTIMADO */}
        <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 flex-wrap">
            <span className="text-xs font-black text-slate-800 dark:text-slate-100">
              {selectedCount} estudio{selectedCount === 1 ? '' : 's'} seleccionado
              {selectedCount === 1 ? '' : 's'}
              {selectedPackages.length > 0
                ? ` (${selectedPackages.length} paquete${selectedPackages.length === 1 ? '' : 's'})`
                : ''}
            </span>
            {estimatedTotal > 0 && (
              <span className="px-2.5 py-0.5 rounded-full text-xs font-mono font-black bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800">
                Total tabulado: ${estimatedTotal.toLocaleString('es-MX')} MXN
              </span>
            )}
          </div>

          {selectedCount > 0 && !readOnly && (
            <button
              type="button"
              onClick={handleClearAll}
              className="text-xs font-bold text-rose-600 hover:text-rose-700 hover:underline cursor-pointer"
            >
              Limpiar selección
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
