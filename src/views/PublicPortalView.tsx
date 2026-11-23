import React, { useState, useEffect } from 'react';
import { doc, getDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useAuxiliaryRequests } from '../hooks/useAuxiliaryRequests';
import { tenantService } from '../services/tenantService';
import { tenantDatabaseBridge } from '../services/tenantDatabaseBridge';
import type { Patient } from '../types';
import { Lock, FileText, Download, LogOut, Loader2, Hospital } from 'lucide-react';

interface Props {
  patientId: string;
  onExit: () => void;
}

export const PublicPortalView: React.FC<Props> = ({ patientId, onExit }) => {
  const [patient, setPatient] = useState<Patient | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  
  const [pin, setPin] = useState('');
  const [pinError, setPinError] = useState<string | null>(null);
  const [authenticated, setAuthenticated] = useState(false);

  const activeTenant = tenantService.getActiveTenant();
  const brandName = activeTenant?.name || 'MediSwift';

  // Load patient data to verify access and PIN
  useEffect(() => {
    const splash = document.getElementById('boot-splash');
    if (splash) splash.remove();

    const loadPatient = async () => {
      try {
        const tenant = tenantService.getActiveTenant();
        const primaryCol = tenantDatabaseBridge.getCollectionNamespace('patients', tenant);
        const candidateCols = Array.from(new Set([primaryCol, 'mediswift_patients', 'patients']));

        let foundSnap = null;
        for (const col of candidateCols) {
          const snap = await getDoc(doc(db, col, patientId));
          if (snap.exists()) {
            foundSnap = snap;
            break;
          }
        }

        if (!foundSnap) {
          setError('Expediente no encontrado.');
          return;
        }
        
        const data = foundSnap.data() as Patient;
        const asegNorm = String(data.aseguradora || '').trim().toLowerCase();
        const isAllowedAseg =
          !asegNorm ||
          asegNorm === 'consultas privadas' ||
          asegNorm === 'consulta privada' ||
          asegNorm === 'consulta_privada' ||
          asegNorm === 'particular';

        if (!isAllowedAseg && !data.portalAccessEnabled) {
          setError('El acceso al portal de pacientes no está habilitado para este expediente.');
          return;
        }

        setPatient({ ...data, id: foundSnap.id });
      } catch (err) {
        console.error(err);
        setError('Error de conexión.');
      } finally {
        setLoading(false);
      }
    };
    loadPatient();
  }, [patientId]);

  const { requests, loading: reqsLoading } = useAuxiliaryRequests(
    patientId,
    undefined,
    { enabled: authenticated, allowUnauthenticated: true },
  );

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    if (!patient) return;
    setPinError(null);
    
    const lastDigits = (patient.folioNumero || patient.id).slice(-4);
    const expectedPin = patient.portalPin || lastDigits;
    
    if (pin === expectedPin) {
      setAuthenticated(true);
    } else {
      setPinError('Código de acceso incorrecto. Verifique e intente nuevamente.');
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <Loader2 className="w-8 h-8 animate-spin text-teal-600" />
      </div>
    );
  }

  if (error || !patient) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 p-4 text-center">
        <div className="bg-white p-8 rounded-2xl shadow-xl max-w-sm w-full border border-slate-200">
          <Lock className="w-12 h-12 text-slate-300 mx-auto mb-4" />
          <h1 className="text-lg font-bold text-slate-800 mb-2">Acceso Denegado</h1>
          <p className="text-slate-500 mb-6 text-sm">{error}</p>
          <button onClick={onExit} className="his-btn-secondary w-full">Volver al Inicio</button>
        </div>
      </div>
    );
  }

  if (!authenticated) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 p-4">
        <div className="bg-white p-8 rounded-2xl shadow-xl max-w-sm w-full border border-slate-200">
          <div className="text-center mb-6">
            <div className="w-16 h-16 bg-teal-50 rounded-full flex items-center justify-center mx-auto mb-4">
              <Hospital className="w-8 h-8 text-teal-600" />
            </div>
            <h1 className="text-xl font-bold text-slate-900">Portal del Paciente</h1>
            <p className="text-slate-500 text-sm mt-1">{patient.nombre}</p>
          </div>
          
          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-600 uppercase tracking-wide mb-1">
                PIN de Seguridad
              </label>
              <input
                type="password"
                maxLength={6}
                value={pin}
                onChange={(e) => { setPin(e.target.value); setPinError(null); }}
                placeholder="Ingresa tu PIN"
                className="w-full px-4 py-3 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:ring-2 focus:ring-teal-500 focus:border-transparent outline-none transition text-center tracking-[0.5em] font-mono text-lg"
                autoFocus
              />
              {pinError && (
                <p className="mt-2 text-xs font-semibold text-red-600 text-center bg-red-50 border border-red-200 rounded-lg py-1.5 px-2">
                  {pinError}
                </p>
              )}
            </div>
            <button type="submit" className="w-full bg-teal-600 hover:bg-teal-700 text-white font-bold py-3 rounded-xl transition shadow-sm">
              Acceder a Resultados
            </button>
          </form>
          <div className="mt-6 text-center">
            <button onClick={onExit} className="text-slate-500 hover:text-slate-700 text-sm font-medium">
              Regresar al sistema hospitalario
            </button>
          </div>
        </div>
      </div>
    );
  }

  const completedRequests = requests.filter(r => r.status === 'completado');

  return (
    <div className="min-h-screen bg-slate-50 font-sans">
      <header className="bg-white border-b border-slate-200 sticky top-0 z-10 px-4 py-3 flex items-center justify-between shadow-sm">
        <div className="flex items-center gap-2">
          <Hospital className="w-6 h-6 text-teal-600" />
          <h1 className="font-bold text-slate-800 hidden sm:block">Portal de Resultados · {brandName}</h1>
        </div>
        <div className="flex items-center gap-4">
          <div className="text-right">
            <p className="text-sm font-bold text-slate-900 leading-none">{patient.nombre}</p>
            <p className="text-xs text-slate-500 mt-1">
              Folio: {patient.folioPrefijo || 'MDC'}-{patient.folioNumero || patient.id}
            </p>
          </div>
          <button
            onClick={() => setAuthenticated(false)}
            className="p-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600 transition"
            title="Cerrar sesión"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </header>

      <main className="max-w-4xl mx-auto p-4 py-8 space-y-6">
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6">
          <h2 className="text-lg font-bold text-slate-800 mb-4 flex items-center gap-2">
            <FileText className="w-5 h-5 text-teal-600" />
            Resultados de Laboratorio e Imagenología
          </h2>
          
          {reqsLoading ? (
            <div className="py-8 flex justify-center"><Loader2 className="w-6 h-6 animate-spin text-teal-600" /></div>
          ) : completedRequests.length === 0 ? (
            <div className="text-center py-12 border-2 border-dashed border-slate-200 rounded-xl">
              <p className="text-slate-500">No hay resultados de estudios disponibles por el momento.</p>
              <p className="text-xs text-slate-400 mt-2">Los resultados aparecerán aquí una vez que el personal médico los haya liberado.</p>
            </div>
          ) : (
            <div className="space-y-4">
              {completedRequests.map((req) => (
                <div key={req.id} className="p-4 border border-slate-100 bg-slate-50 rounded-xl">
                  <div className="flex flex-col sm:flex-row sm:justify-between sm:items-start gap-2 mb-3">
                    <div>
                      <span className="text-xs font-bold uppercase tracking-wide text-teal-700 bg-teal-100 px-2 py-0.5 rounded-full inline-block mb-1">
                        {req.type === 'laboratorio' ? 'Laboratorio Clínico' : 'Imagenología'}
                      </span>
                      <h3 className="font-bold text-slate-800 text-base">{req.studies.join(', ')}</h3>
                      <p className="text-xs text-slate-500">
                        Publicado el {new Date(req.completedAt!).toLocaleDateString()} a las {new Date(req.completedAt!).toLocaleTimeString()}
                      </p>
                    </div>
                  </div>
                  
                  {req.resultsText && (
                    <div className="mt-3 p-3 bg-white border border-slate-200 rounded-lg text-sm text-slate-700 whitespace-pre-wrap">
                      {req.resultsText}
                    </div>
                  )}

                  {req.resultAttachments && req.resultAttachments.length > 0 && (
                    <div className="mt-4 flex flex-wrap gap-2">
                      {req.resultAttachments.map((att, i) => (
                        <a
                          key={i}
                          href={att.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-2 px-4 py-2 bg-white border border-slate-300 hover:border-teal-500 hover:text-teal-700 rounded-lg text-sm font-semibold text-slate-700 transition shadow-sm"
                        >
                          <Download className="w-4 h-4" />
                          Descargar {att.name}
                        </a>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </main>
    </div>
  );
};
