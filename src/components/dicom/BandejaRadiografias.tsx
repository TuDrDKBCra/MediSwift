// Lista las placas que el puente de Orthanc escribió en Firestore
// (aisladas por institución activa vía tenantDatabaseBridge) y abre el visor integrado.

import { useEffect, useState } from 'react';
import { collection, onSnapshot, query, where } from 'firebase/firestore';
import { getDownloadURL, ref } from 'firebase/storage';
import { Image as ImageIcon, Monitor, PlusCircle } from 'lucide-react';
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
  orthancId?: string;
};

type Props = {
  theme: Theme;
};

function nombreLegible(crudo: string) {
  // DICOM guarda el nombre como APELLIDO^NOMBRE.
  return (crudo || 'Sin nombre').replace(/\^/g, ' ').trim();
}

export function BandejaRadiografias({ theme }: Props) {
  const [activeTenantId, setActiveTenantId] = useState<string>(() =>
    normalizeInstitutionId(tenantService.getActiveTenant().id)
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
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    return tenantService.subscribe((t) => {
      const nextId = normalizeInstitutionId(t.id);
      setActiveTenantId(nextId);
      setEstudioAbierto(null);
    });
  }, []);

  useEffect(() => {
    const instId = normalizeInstitutionId(activeTenantId);
    const targetDb = tenantDatabaseBridge.getFirestoreForTenant();
    const isolatedCol = tenantDatabaseBridge.getCollectionNamespace('radiografias', instId);
    let cancelled = false;
    let fallbackUnsub: (() => void) | null = null;

    // Aislamiento inmediato al cambiar de clínica (cero fuga entre inquilinos)
    setScopedPlacas({ tenantId: instId, items: [] });
    setError(null);

    const mapDocs = (docs: any[], requireTenantMatch: boolean): Placa[] => {
      const lista: Placa[] = [];
      for (const docSnap of docs) {
        const data = docSnap.data() || {};
        const docTenantRaw = data.institutionId || data.tenantId || data.clinicId;
        if (docTenantRaw && normalizeInstitutionId(String(docTenantRaw)) !== instId) continue;
        if (requireTenantMatch && !docTenantRaw) continue;
        lista.push({
          id: docSnap.id,
          storagePath: String(data.storagePath || ''),
          patientId: String(data.patientId || ''),
          patientName: String(data.patientName || ''),
          studyDate: String(data.studyDate || ''),
          studyDescription: String(data.studyDescription || ''),
          studyInstanceUid: String(data.studyInstanceUid || ''),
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
        setError(null);
      },
      () => {
        if (cancelled) return;
        // Fallback transicional filtrado estrictamente por tenantId (nunca lee radiografias global sin filtro)
        const filteredQuery = query(
          collection(targetDb, 'radiografias'),
          where('tenantId', '==', instId)
        );
        fallbackUnsub = onSnapshot(
          filteredQuery,
          (snap) => {
            if (cancelled || instId !== normalizeInstitutionId(tenantService.getActiveTenant().id)) return;
            setScopedPlacas({ tenantId: instId, items: mapDocs(snap.docs, true) });
            setError(null);
          },
          (err) => {
            if (cancelled) return;
            console.error('[BandejaRadiografias] Error leyendo placas del tenant:', err);
            setScopedPlacas({ tenantId: instId, items: [] });
            setError('No se pudo leer la bandeja de radiografías de esta institución.');
          }
        );
      }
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

  const placas = scopedPlacas.tenantId === activeTenantId ? scopedPlacas.items : [];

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
      setError('Error al preparar el estudio.');
    } finally {
      setAbriendoId(null);
    }
  }

  return (
    <section className={`rounded-xl border p-4 ${theme.panel} ${theme.border}`}>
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
      <div className="flex items-center justify-between gap-3 mb-1 flex-wrap">
        <div>
          <h2 className={`font-bold ${theme.text}`}>Servicio de Imagenología y Diagnóstico por Imagen</h2>
          <p className={`text-sm ${theme.muted}`}>
            Estudios radiológicos digitales sincronizados (Radiografía, Tomografía TC y Resonancia Magnética RM).
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() =>
              setEstudioAbierto({
                title: 'Visor Multicorte · Cargar Estudio',
                initialMode: 'integrated',
              })
            }
            className="text-xs font-bold bg-cyan-600 hover:bg-cyan-500 text-white px-3 py-1.5 rounded-lg flex items-center gap-1.5 transition cursor-pointer shadow-xs"
          >
            <PlusCircle className="w-3.5 h-3.5" />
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
            className="text-xs font-bold bg-slate-800 hover:bg-slate-700 text-cyan-300 border border-slate-700 px-3 py-1.5 rounded-lg flex items-center gap-1.5 transition cursor-pointer"
            title="Abrir Visor PACS en ventana emergente"
          >
            <Monitor className="w-3.5 h-3.5 text-cyan-400" />
            <span>Visor PACS Avanzado</span>
          </button>
        </div>
      </div>
      {error && <p className="text-sm text-red-600 my-2">{error}</p>}
      {placas.length === 0 ? (
        <p className={`text-sm mt-3 ${theme.muted}`}>No hay estudios radiológicos pendientes de visualización.</p>
      ) : (
        <ul className="space-y-2 mt-3">
          {placas.map((placa) => (
            <li key={placa.id} className={`flex items-center justify-between gap-3 text-sm ${theme.text} p-2.5 rounded-lg bg-slate-50/50 dark:bg-slate-900/40 border ${theme.border}`}>
              <div>
                <span className="font-semibold">{nombreLegible(placa.patientName)}</span>
                <span className={`ml-2 ${theme.muted}`}>
                  {placa.patientId} · {placa.studyDate || 'sin fecha'} {placa.studyDescription}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => abrir(placa, 'integrated')}
                  disabled={abriendoId === placa.id}
                  className="text-xs font-bold bg-indigo-600 hover:bg-indigo-500 text-white px-3 py-1.5 rounded-lg flex items-center gap-1.5 transition cursor-pointer"
                  title="Abrir en Visor Diagnóstico Integrado (Radiografía, Tomografía Multicorte, Resonancia)"
                >
                  <ImageIcon className="w-3.5 h-3.5" />
                  {abriendoId === placa.id ? 'Abriendo…' : 'Visualizar Estudio'}
                </button>
                {(placa.studyInstanceUid || placa.orthancId) && (
                  <button
                    type="button"
                    onClick={() => abrir(placa, 'stone')}
                    className="text-xs font-bold bg-slate-800 hover:bg-slate-700 text-cyan-300 border border-slate-700 px-3 py-1.5 rounded-lg flex items-center gap-1.5 transition cursor-pointer"
                    title="Abrir con Visor PACS avanzado"
                  >
                    <Monitor className="w-3.5 h-3.5 text-cyan-400" />
                    <span>Visor PACS</span>
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
