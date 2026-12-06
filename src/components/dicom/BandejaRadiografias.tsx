// Lista las placas que el puente de Orthanc escribió en Firestore
// (aisladas por institución activa vía tenantDatabaseBridge) y abre el visor integrado.

import { useEffect, useMemo, useState } from 'react';
import { collection, onSnapshot, query, where } from 'firebase/firestore';
import { getDownloadURL, ref } from 'firebase/storage';
import {
  Image as ImageIcon,
  Monitor,
  PlusCircle,
  Search,
  X,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import type { Theme } from '../../types';
import { storage } from '../../lib/firebase';
import { tenantService } from '../../services/tenantService';
import { tenantDatabaseBridge } from '../../services/tenantDatabaseBridge';
import { normalizeInstitutionId } from '../../services/tenantStorage';
import { RadiografiaViewer } from './RadiografiaViewer';

type Placa = {
  id: string;
  storagePath: string;
  patientId: string;
  patientName: string;
  studyDate: string;
  studyDescription: string;
  studyInstanceUid?: string;
  seriesInstanceUid?: string;
  modality?: string;
  orthancId?: string;
};

type StudyGroup = {
  key: string;
  representative: Placa;
  items: Placa[];
  patientName: string;
  patientId: string;
  modality?: string;
  studyDate: string;
  studyDescription: string;
  studyInstanceUid?: string;
  orthancId?: string;
  seriesCount: number;
};

type Props = {
  theme: Theme;
};

function nombreLegible(crudo: string) {
  // DICOM guarda el nombre como APELLIDO^NOMBRE.
  return (crudo || 'Sin nombre').replace(/\^/g, ' ').trim();
}

export function BandejaRadiografias({ theme }: Props) {
  void theme;
  const [activeTenantId, setActiveTenantId] = useState<string>(() =>
    normalizeInstitutionId(tenantService.getActiveTenant().id),
  );
  const [scopedPlacas, setScopedPlacas] = useState<{ tenantId: string; items: Placa[] }>({
    tenantId: '',
    items: [],
  });
  const [estudioAbierto, setEstudioAbierto] = useState<{
    url?: string;
    title: string;
    studyInstanceUid?: string;
    orthancId?: string;
    initialMode: 'integrated' | 'stone';
  } | null>(null);
  const [abriendoId, setAbriendoId] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [expandedGroupKey, setExpandedGroupKey] = useState<string | null>(null);
  const [scopedError, setScopedError] = useState<{ tenantId: string; message: string | null }>({
    tenantId: '',
    message: null,
  });

  useEffect(() => {
    return tenantService.subscribe((t) => {
      const nextId = normalizeInstitutionId(t.id);
      setActiveTenantId(nextId);
      setScopedPlacas({ tenantId: nextId, items: [] });
      setScopedError({ tenantId: nextId, message: null });
      setEstudioAbierto(null);
      setExpandedGroupKey(null);
    });
  }, []);

  useEffect(() => {
    const instId = normalizeInstitutionId(activeTenantId);
    const targetDb = tenantDatabaseBridge.getFirestoreForTenant();
    const isolatedCol = tenantDatabaseBridge.getCollectionNamespace('radiografias', instId);
    let cancelled = false;
    let fallbackUnsub: (() => void) | null = null;

    const mapDocs = (
      docs: Array<{ id: string; data: () => Record<string, unknown> | undefined }>,
      requireTenantMatch: boolean,
    ): Placa[] => {
      const lista: Placa[] = [];
      for (const docSnap of docs) {
        const data = docSnap.data() || {};
        const docTenantRaw = data.institutionId || data.tenantId || data.clinicId;
        if (docTenantRaw && normalizeInstitutionId(String(docTenantRaw)) !== instId) continue;
        if (requireTenantMatch && !docTenantRaw) continue;
        const modalityRaw = data.modality ?? data.modalidad;
        const seriesRaw = data.seriesInstanceUid;
        lista.push({
          id: docSnap.id,
          storagePath: String(data.storagePath || ''),
          patientId: String(data.patientId || ''),
          patientName: String(data.patientName || ''),
          studyDate: String(data.studyDate || ''),
          studyDescription: String(data.studyDescription || ''),
          studyInstanceUid: String(data.studyInstanceUid || ''),
          seriesInstanceUid: seriesRaw ? String(seriesRaw) : undefined,
          modality: modalityRaw ? String(modalityRaw).trim() : undefined,
          orthancId: String(data.orthancId || ''),
        });
      }
      lista.sort((a, b) => b.studyDate.localeCompare(a.studyDate));
      return lista;
    };

    const primaryUnsub = onSnapshot(
      collection(targetDb, isolatedCol),
      (snap) => {
        if (cancelled || instId !== normalizeInstitutionId(tenantService.getActiveTenant().id)) return;
        setScopedPlacas({ tenantId: instId, items: mapDocs(snap.docs, false) });
        setScopedError({ tenantId: instId, message: null });
      },
      () => {
        if (cancelled) return;
        // Fallback transicional filtrado estrictamente por tenantId (nunca lee radiografias global sin filtro)
        const filteredQuery = query(
          collection(targetDb, 'radiografias'),
          where('tenantId', '==', instId),
        );
        fallbackUnsub = onSnapshot(
          filteredQuery,
          (snap) => {
            if (cancelled || instId !== normalizeInstitutionId(tenantService.getActiveTenant().id)) return;
            setScopedPlacas({ tenantId: instId, items: mapDocs(snap.docs, true) });
            setScopedError({ tenantId: instId, message: null });
          },
          (err) => {
            if (cancelled) return;
            console.error('[BandejaRadiografias] Error leyendo placas del tenant:', err);
            setScopedPlacas({ tenantId: instId, items: [] });
            setScopedError({
              tenantId: instId,
              message: 'No se pudo leer la bandeja de radiografías de esta institución.',
            });
          },
        );
      },
    );

    return () => {
      cancelled = true;
      primaryUnsub();
      try {
        fallbackUnsub?.();
      } catch {
        // ignore
      }
    };
  }, [activeTenantId]);

  const error = scopedError.tenantId === activeTenantId ? scopedError.message : null;

  const placas = useMemo(
    () => (scopedPlacas.tenantId === activeTenantId ? scopedPlacas.items : []),
    [scopedPlacas, activeTenantId],
  );

  const studyGroups = useMemo<StudyGroup[]>(() => {
    const grouped = new Map<string, Placa[]>();
    for (const placa of placas) {
      const uid = (placa.studyInstanceUid || '').trim();
      const key = uid || `record:${placa.id}`;
      const list = grouped.get(key);
      if (list) list.push(placa);
      else grouped.set(key, [placa]);
    }

    const result: StudyGroup[] = [];
    for (const [key, items] of grouped.entries()) {
      const rep = items[0];
      const uniqueSeries = new Set(
        items.map((it) => (it.seriesInstanceUid || '').trim()).filter(Boolean),
      );
      const modality = items.find((it) => it.modality)?.modality;
      const orthancId = items.find((it) => it.orthancId)?.orthancId || rep.orthancId;
      result.push({
        key,
        representative: rep,
        items,
        patientName: nombreLegible(rep.patientName),
        patientId: rep.patientId,
        modality,
        studyDate: rep.studyDate,
        studyDescription: rep.studyDescription,
        studyInstanceUid: rep.studyInstanceUid || undefined,
        orthancId: orthancId || undefined,
        seriesCount: uniqueSeries.size,
      });
    }
    return result;
  }, [placas]);

  const filteredGroups = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return studyGroups;
    return studyGroups.filter(
      (g) =>
        g.patientName.toLowerCase().includes(q) ||
        g.patientId.toLowerCase().includes(q) ||
        g.studyDescription.toLowerCase().includes(q) ||
        g.studyDate.toLowerCase().includes(q) ||
        (g.modality && g.modality.toLowerCase().includes(q)) ||
        (g.studyInstanceUid && g.studyInstanceUid.toLowerCase().includes(q)),
    );
  }, [studyGroups, searchTerm]);

  async function abrir(placa: Placa, mode: 'integrated' | 'stone' = 'integrated') {
    setAbriendoId(placa.id);
    try {
      let url: string | undefined = undefined;
      if (placa.storagePath) {
        try {
          url = await getDownloadURL(ref(storage, placa.storagePath));
        } catch {
          // Si Storage no responde, continuará con los datos de Orthanc
        }
      }
      setEstudioAbierto({
        url,
        title: `${nombreLegible(placa.patientName)} · ${placa.studyDescription || 'Estudio DICOM'}`,
        studyInstanceUid: placa.studyInstanceUid,
        orthancId: placa.orthancId,
        initialMode: mode,
      });
    } catch (err) {
      console.error(err);
      setScopedError({
        tenantId: normalizeInstitutionId(activeTenantId),
        message: 'Error al preparar el estudio.',
      });
    } finally {
      setAbriendoId(null);
    }
  }

  return (
    <section
      className="rounded-2xl border border-[var(--ms-border)] bg-[var(--ms-surface)] p-4 sm:p-5 space-y-4"
      aria-label="Bandeja de Imagenología DICOM"
    >
      {estudioAbierto && (
        <RadiografiaViewer
          dicomUrl={estudioAbierto.url}
          title={estudioAbierto.title}
          studyInstanceUid={estudioAbierto.studyInstanceUid}
          orthancId={estudioAbierto.orthancId}
          initialMode={estudioAbierto.initialMode}
          onClose={() => setEstudioAbierto(null)}
        />
      )}

      {/* Cabecera de bandeja con acciones reales conservadas */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-base sm:text-lg font-semibold tracking-tight text-[var(--ms-text)]">
            Servicio de Imagenología y Diagnóstico por Imagen
          </h2>
          <p className="text-xs text-[var(--ms-muted)] mt-0.5">
            Estudios radiológicos digitales sincronizados (Radiografía, Tomografía TC y Resonancia Magnética RM).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() =>
              setEstudioAbierto({
                title: 'Visor Multicorte · Cargar Estudio',
                initialMode: 'integrated',
              })
            }
            className="his-btn-primary !min-h-[44px] lg:!min-h-[38px] !px-3.5 !py-1.5 !text-xs !rounded-xl flex items-center gap-1.5 cursor-pointer"
          >
            <PlusCircle className="w-3.5 h-3.5 shrink-0" aria-hidden />
            <span>Importar Estudio DICOM</span>
          </button>

          <button
            type="button"
            onClick={() =>
              setEstudioAbierto({
                title: 'Visor PACS Hospitalario',
                initialMode: 'stone',
              })
            }
            className="his-btn-secondary !min-h-[44px] lg:!min-h-[38px] !px-3.5 !py-1.5 !text-xs !rounded-xl flex items-center gap-1.5 cursor-pointer"
            title="Abrir Stone PACS en ventana emergente"
          >
            <Monitor className="w-3.5 h-3.5 text-[var(--ms-muted)] shrink-0" aria-hidden />
            <span>Stone PACS</span>
          </button>
        </div>
      </div>

      {/* Buscador local por paciente / ID / estudio */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="relative flex-1 min-w-[220px]">
          <Search
            className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[var(--ms-muted)]"
            aria-hidden
          />
          <input
            type="search"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Buscar por paciente, ID, fecha o descripción del estudio…"
            aria-label="Buscar estudios DICOM"
            className="w-full pl-9 pr-8 py-2 min-h-[44px] lg:min-h-[38px] rounded-xl border border-[var(--ms-border)] bg-[var(--ms-bg-canvas)] text-xs text-[var(--ms-text)] placeholder:text-[var(--ms-muted)] focus:outline-none focus:ring-1 focus:ring-[var(--ms-primary)]"
          />
          {searchTerm && (
            <button
              type="button"
              onClick={() => setSearchTerm('')}
              className="absolute right-0.5 top-1/2 -translate-y-1/2 min-h-[44px] min-w-[44px] lg:min-h-[32px] lg:min-w-[32px] flex items-center justify-center text-[var(--ms-muted)] hover:text-[var(--ms-text)] cursor-pointer"
              aria-label="Limpiar búsqueda"
            >
              <X className="w-3.5 h-3.5" aria-hidden />
            </button>
          )}
        </div>

        <span className="text-xs text-[var(--ms-muted)] tabular-nums shrink-0">
          {filteredGroups.length} estudio{filteredGroups.length === 1 ? '' : 's'} · {placas.length}{' '}
          registro{placas.length === 1 ? '' : 's'} en memoria
        </span>
      </div>

      {error && (
        <p className="text-xs font-medium text-rose-600 dark:text-rose-400" role="alert">
          {error}
        </p>
      )}

      {/* Filas PACS limpias agrupadas por studyInstanceUid */}
      {placas.length === 0 ? (
        <p className="text-xs text-[var(--ms-muted)] py-4 border-t border-[var(--ms-border)]">
          No hay estudios radiológicos disponibles en la bandeja actual.
        </p>
      ) : filteredGroups.length === 0 ? (
        <p className="text-xs text-[var(--ms-muted)] py-4 border-t border-[var(--ms-border)]">
          Ningún estudio coincide con el criterio de búsqueda.
        </p>
      ) : (
        <div className="rounded-xl border border-[var(--ms-border)] overflow-hidden divide-y divide-[var(--ms-border)]">
          {filteredGroups.map((group) => {
            const rep = group.representative;
            const isOpening = group.items.some((item) => abriendoId === item.id);
            const hasMultiple = group.items.length > 1;
            const isExpanded = expandedGroupKey === group.key;
            const countText =
              group.seriesCount > 0
                ? `${group.seriesCount} serie${group.seriesCount === 1 ? '' : 's'} · ${group.items.length} instancia${group.items.length === 1 ? '' : 's'}`
                : `${group.items.length} instancia${group.items.length === 1 ? '' : 's'}`;

            return (
              <div key={group.key} className="bg-[var(--ms-surface)]">
                <div className="p-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3 hover:bg-[var(--ms-surface-alt)]/50 transition">
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-semibold text-[var(--ms-text)] truncate">
                        {group.patientName}
                      </span>
                      {group.modality && (
                        <span className="px-2 py-0.5 rounded-full text-[11px] font-medium bg-[var(--ms-brand-soft)] text-[var(--ms-primary)] dark:bg-sky-500/15 dark:text-sky-200">
                          {group.modality}
                        </span>
                      )}
                      <span className="px-2 py-0.5 rounded-full text-[11px] font-medium bg-[var(--ms-surface-alt)] border border-[var(--ms-border)] text-[var(--ms-muted)] tabular-nums">
                        {countText}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-[var(--ms-muted)]">
                      {group.patientId && (
                        <span className="font-mono tabular-nums">ID: {group.patientId}</span>
                      )}
                      <span className="tabular-nums">
                        Fecha: {group.studyDate || 'Sin fecha'}
                      </span>
                      <span className="truncate">
                        {group.studyDescription || 'Estudio DICOM'}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {hasMultiple && (
                      <button
                        type="button"
                        onClick={() => setExpandedGroupKey(isExpanded ? null : group.key)}
                        className="min-h-[44px] lg:min-h-[36px] px-2.5 py-1.5 rounded-xl border border-[var(--ms-border)] bg-[var(--ms-bg-canvas)] hover:bg-[var(--ms-surface-alt)] text-xs font-medium text-[var(--ms-text)] inline-flex items-center gap-1 transition cursor-pointer"
                      >
                        <span>{isExpanded ? 'Ocultar instancias' : 'Ver instancias'}</span>
                        {isExpanded ? (
                          <ChevronUp className="w-3.5 h-3.5 text-[var(--ms-muted)]" aria-hidden />
                        ) : (
                          <ChevronDown className="w-3.5 h-3.5 text-[var(--ms-muted)]" aria-hidden />
                        )}
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => abrir(rep, 'integrated')}
                      disabled={isOpening}
                      className="his-btn-primary !min-h-[44px] lg:!min-h-[36px] !px-3.5 !py-1.5 !text-xs !rounded-xl inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                      title="Abrir estudio en Visor PACS Avanzado integrado"
                    >
                      <ImageIcon className="w-3.5 h-3.5 shrink-0" aria-hidden />
                      <span>{isOpening ? 'Abriendo…' : 'Abrir Visor PACS Avanzado'}</span>
                    </button>

                    {(group.studyInstanceUid || group.orthancId) && (
                      <button
                        type="button"
                        onClick={() => abrir(rep, 'stone')}
                        disabled={isOpening}
                        className="his-btn-secondary !min-h-[44px] lg:!min-h-[36px] !px-3 !py-1.5 !text-xs !rounded-xl inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                        title="Abrir estudio con Stone PACS"
                      >
                        <Monitor className="w-3.5 h-3.5 text-[var(--ms-muted)] shrink-0" aria-hidden />
                        <span>Stone PACS</span>
                      </button>
                    )}
                  </div>
                </div>

                {hasMultiple && isExpanded && (
                  <div className="px-4 pb-3 pt-2 bg-[var(--ms-bg-canvas)] border-t border-[var(--ms-border)] space-y-1.5">
                    {group.items.map((item, idx) => (
                      <div
                        key={item.id}
                        className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl border border-[var(--ms-border)] bg-[var(--ms-surface)] text-xs"
                      >
                        <div className="min-w-0 flex items-center gap-2">
                          <span className="font-mono tabular-nums text-[var(--ms-muted)]">
                            #{idx + 1}
                          </span>
                          <span className="text-[var(--ms-text)] font-medium truncate">
                            {item.studyDescription || 'Instancia DICOM'}
                          </span>
                          {item.studyDate && (
                            <span className="text-[var(--ms-muted)] tabular-nums">
                              · {item.studyDate}
                            </span>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => abrir(item, 'integrated')}
                          disabled={abriendoId === item.id}
                          className="min-h-[44px] lg:min-h-[32px] px-2.5 py-1 rounded-lg border border-[var(--ms-border)] bg-[var(--ms-bg-canvas)] hover:bg-[var(--ms-surface-alt)] text-xs font-medium text-[var(--ms-text)] cursor-pointer"
                        >
                          {abriendoId === item.id ? 'Abriendo…' : 'Abrir instancia'}
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
