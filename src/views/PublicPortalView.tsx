import React, { useState, useEffect } from 'react';
import { tenantService } from '../services/tenantService';
import type { PortalPublicLookupResponse, PortalPublicResultItem } from '../services/publicPortalPinCore';
import { Lock, FileText, Download, LogOut, Loader2, Hospital } from 'lucide-react';

interface Props {
  patientId: string;
  onExit: () => void;
}

export const PublicPortalView: React.FC<Props> = ({ patientId, onExit }) => {
  const [pin, setPin] = useState('');
  const [pinError, setPinError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [portalData, setPortalData] = useState<PortalPublicLookupResponse | null>(null);

  const activeTenant = tenantService.getActiveTenant();
  const brandName = activeTenant?.name || 'MediSwift';

  useEffect(() => {
    const splash = document.getElementById('boot-splash');
    if (splash) splash.remove();
  }, []);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanPin = pin.trim();
    if (!cleanPin) {
      setPinError('Ingresa tu PIN de seguridad.');
      return;
    }

    setPinError(null);
    setSubmitting(true);
    try {
      const [{ getFunctions, httpsCallable }, { app }] = await Promise.all([
        import('firebase/functions'),
        import('../lib/firebase'),
      ]);
      const functions = getFunctions(app, 'us-central1');
      const verifyFn = httpsCallable<
        { institutionId: string; patientId: string; pin: string },
        PortalPublicLookupResponse
      >(functions, 'verifyPublicPortalPin');
      const res = await verifyFn({
        institutionId: activeTenant.id,
        patientId,
        pin: cleanPin,
      });
      setPortalData(res.data);
    } catch (err: unknown) {
      const rawCode =
        err && typeof err === 'object' && 'code' in err ? String((err as { code?: unknown }).code) : '';
      if (rawCode.includes('resource-exhausted')) {
        setPinError('Demasiados intentos fallidos. Intenta de nuevo en unos minutos.');
      } else if (rawCode.includes('permission-denied') || rawCode.includes('invalid-argument')) {
        setPinError('Código de acceso incorrecto o portal no habilitado.');
      } else {
        setPinError('No se pudo validar el PIN en este momento. Intenta de nuevo.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (!portalData) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 p-4">
        <div className="bg-white p-8 rounded-2xl shadow-xl max-w-sm w-full border border-slate-200">
          <div className="text-center mb-6">
            <div className="w-16 h-16 bg-teal-50 rounded-full flex items-center justify-center mx-auto mb-4">
              <Hospital className="w-8 h-8 text-teal-600" />
            </div>
            <h1 className="text-xl font-bold text-slate-900">Portal del Paciente</h1>
            <p className="text-slate-500 text-sm mt-1">{brandName}</p>
          </div>

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-600 uppercase tracking-wide mb-1">
                PIN de Seguridad
              </label>
              <input
                type="password"
                maxLength={12}
                value={pin}
                onChange={(e) => {
                  setPin(e.target.value);
                  setPinError(null);
                }}
                placeholder="Ingresa tu PIN"
                className="w-full px-4 py-3 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:ring-2 focus:ring-teal-500 focus:border-transparent outline-none transition text-center tracking-[0.5em] font-mono text-lg"
                autoFocus
                disabled={submitting}
              />
              {pinError && (
                <p className="mt-2 text-xs font-semibold text-red-600 text-center bg-red-50 border border-red-200 rounded-lg py-1.5 px-2">
                  {pinError}
                </p>
              )}
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="w-full bg-teal-600 hover:bg-teal-700 disabled:opacity-60 text-white font-bold py-3 rounded-xl transition shadow-sm flex items-center justify-center gap-2"
            >
              {submitting ? <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" /> : <Lock className="w-4 h-4" aria-hidden="true" />}
              <span>{submitting ? 'Verificando...' : 'Acceder a Resultados'}</span>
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

  const completedRequests: PortalPublicResultItem[] = portalData.results || [];

  return (
    <div className="min-h-screen bg-slate-50 font-sans">
      <header className="bg-white border-b border-slate-200 sticky top-0 z-10 px-4 py-3 flex items-center justify-between shadow-sm">
        <div className="flex items-center gap-2">
          <Hospital className="w-6 h-6 text-teal-600" />
          <h1 className="font-bold text-slate-800 hidden sm:block">Portal de Resultados · {brandName}</h1>
        </div>
        <div className="flex items-center gap-4">
          <div className="text-right">
            <p className="text-sm font-bold text-slate-900 leading-none">{portalData.patient.nombre}</p>
            <p className="text-xs text-slate-500 mt-1">
              Folio: {portalData.patient.folioPrefijo || 'MDC'}-{portalData.patient.folioNumero || portalData.patient.id}
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setPortalData(null);
              setPin('');
            }}
            className="p-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600 transition"
            title="Cerrar sesión"
            aria-label="Cerrar sesión"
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

          {completedRequests.length === 0 ? (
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
                      {req.completedAt && (
                        <p className="text-xs text-slate-500">
                          Publicado el {new Date(req.completedAt).toLocaleDateString()} a las {new Date(req.completedAt).toLocaleTimeString()}
                        </p>
                      )}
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
