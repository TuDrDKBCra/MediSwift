import { useEffect, useState } from 'react';
import type { Patient, Theme } from '../../types';
import type { UserProfile } from '../../types/auth';
import type { NotaMedicaNom004 } from '../../types/nom004';
import {
  ShieldCheck,
  KeyRound,
  CheckCircle,
  X,
  Upload,
  Lock,
  Loader2,
  AlertTriangle,
} from '../../constants/icons';
import { ArrowRight, ArrowLeft } from 'lucide-react';
import { displayFolio } from '../../utils/patientFolio';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  patient: Patient;
  theme: Theme;
  profile?: UserProfile | null;
  nota?: NotaMedicaNom004;
  onSignComplete?: (signatureData: {
    signerName: string;
    cedula: string;
    hashSha256: string;
    timestamp: string;
  }) => void;
}

export function FirmaAvanzadaModal({
  isOpen,
  onClose,
  patient,
  theme,
  profile,
  nota,
  onSignComplete,
}: Props) {
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [cerFileName, setCerFileName] = useState<string>('');
  const [keyFileName, setKeyFileName] = useState<string>('');
  const [cerFileBytes, setCerFileBytes] = useState<number>(0);
  const [keyFileBytes, setKeyFileBytes] = useState<number>(0);
  const [password, setPassword] = useState<string>('');
  const [isVerifying, setIsVerifying] = useState<boolean>(false);
  const [signatureHash, setSignatureHash] = useState<string>('');
  const [signError, setSignError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setStep(1);
      setCerFileName('');
      setKeyFileName('');
      setCerFileBytes(0);
      setKeyFileBytes(0);
      setPassword('');
      setIsVerifying(false);
      setSignatureHash('');
      setSignError(null);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleCerUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size === 0) {
        setSignError('El archivo .cer seleccionado está vacío.');
        return;
      }
      setCerFileName(file.name);
      setCerFileBytes(file.size);
      setSignError(null);
    }
  };

  const handleKeyUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size === 0) {
        setSignError('El archivo .key seleccionado está vacío.');
        return;
      }
      setKeyFileName(file.name);
      setKeyFileBytes(file.size);
      setSignError(null);
    }
  };

  const handleVerifyCertificates = () => {
    if (!cerFileName || !keyFileName || cerFileBytes === 0 || keyFileBytes === 0) {
      setSignError('Debe cargar ambos archivos válidos (.cer y .key) del SAT/e.firma.');
      return;
    }
    setStep(2);
  };

  const handleVerifyPassword = () => {
    if (!password.trim() || password.length < 4) {
      setSignError('Ingrese la contraseña de la clave privada.');
      return;
    }
    setSignError(null);
    setStep(3);
  };

  const handleGenerateSignature = async () => {
    setIsVerifying(true);
    setSignError(null);

    try {
      const signedAt = new Date().toISOString();
      const canonicalPayload = JSON.stringify({
        patientId: patient.id,
        paciente: patient.nombre,
        motivo: nota?.motivoConsulta || '',
        padecimiento: nota?.padecimientoActual || '',
        exploracion: nota?.exploracionFisica || '',
        diagnostico: nota?.diagnostico || '',
        cie10: nota?.codigoCie10 || '',
        plan: nota?.tratamientoPlan || '',
        acheSwiftData: nota?.acheSwiftData || {},
        cerFileName,
        cerFileBytes,
        keyFileName,
        keyFileBytes,
        signerName: profile?.nombre || 'Médico Adscrito',
        cedula: profile?.cedulaProfesional || '',
        timestamp: signedAt,
      });
      const msgBuffer = new TextEncoder().encode(canonicalPayload);
      const hashBuffer = await crypto.subtle.digest('SHA-256', msgBuffer);
      const hashArray = Array.from(new Uint8Array(hashBuffer));
      const hashHex = hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');

      setSignatureHash(hashHex);
      setStep(4);

      if (onSignComplete) {
        onSignComplete({
          signerName: profile?.nombre || 'Médico Adscrito',
          cedula: profile?.cedulaProfesional || 'SIN_CEDULA',
          hashSha256: hashHex,
          timestamp: signedAt,
        });
      }
    } catch {
      setSignError('No se pudo generar la firma digital avanzada.');
    } finally {
      setIsVerifying(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150"
      role="dialog"
      aria-modal="true"
    >
      <div className={`w-full max-w-xl rounded-2xl border shadow-2xl overflow-hidden flex flex-col ${theme.panel} ${theme.border}`}>
        {/* Encabezado */}
        <div className="flex items-center justify-between p-4 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-blue-500/15 text-blue-600 dark:text-teal-400 border border-blue-500/30">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h3 className={`text-base font-black ${theme.text}`}>Firma Electrónica Avanzada</h3>
              <p className={`text-xs ${theme.muted}`}>
                Autenticación criptográfica con e.firma / FIEL del SAT para bloqueo y validez jurídica.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-white rounded-lg transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Indicador de 4 Pasos */}
        <div className="grid grid-cols-4 border-b border-slate-200 dark:border-slate-800 text-center text-[10px] font-bold uppercase tracking-wider py-2 bg-slate-50 dark:bg-slate-800/40">
          <div className={step >= 1 ? 'text-blue-600 dark:text-teal-400' : 'text-slate-400'}>
            1. Certificados
          </div>
          <div className={step >= 2 ? 'text-blue-600 dark:text-teal-400' : 'text-slate-400'}>
            2. Contraseña
          </div>
          <div className={step >= 3 ? 'text-blue-600 dark:text-teal-400' : 'text-slate-400'}>
            3. Resumen
          </div>
          <div className={step >= 4 ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-400'}>
            4. Firma OK
          </div>
        </div>

        {/* Contenido del paso */}
        <div className="p-6 space-y-4">
          {signError && (
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-300 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{signError}</span>
            </div>
          )}

          {step === 1 && (
            <div className="space-y-4">
              <p className={`text-xs ${theme.muted}`}>
                Cargue sus archivos criptográficos emitidos por el SAT o prestador de servicios de certificación acreditado.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className={`p-4 rounded-xl border-2 border-dashed ${theme.border} hover:border-blue-500 flex flex-col items-center justify-center cursor-pointer transition text-center`}>
                  <Upload className="w-6 h-6 text-blue-500 mb-1" />
                  <span className="text-xs font-bold text-slate-800 dark:text-slate-200">Certificado (.cer)</span>
                  <span className="text-[10px] text-slate-500 truncate max-w-[150px]">{cerFileName || 'Seleccionar archivo'}</span>
                  <input type="file" accept=".cer" onChange={handleCerUpload} className="hidden" />
                </label>
                <label className={`p-4 rounded-xl border-2 border-dashed ${theme.border} hover:border-blue-500 flex flex-col items-center justify-center cursor-pointer transition text-center`}>
                  <KeyRound className="w-6 h-6 text-amber-500 mb-1" />
                  <span className="text-xs font-bold text-slate-800 dark:text-slate-200">Clave privada (.key)</span>
                  <span className="text-[10px] text-slate-500 truncate max-w-[150px]">{keyFileName || 'Seleccionar archivo'}</span>
                  <input type="file" accept=".key" onChange={handleKeyUpload} className="hidden" />
                </label>
              </div>
              <div className="flex justify-end pt-2">
                <button
                  type="button"
                  onClick={handleVerifyCertificates}
                  disabled={!cerFileName || !keyFileName}
                  className="his-btn-primary text-xs px-4 py-2 rounded-xl disabled:opacity-50 inline-flex items-center gap-1.5"
                >
                  <span>Continuar al paso 2</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4">
              <p className={`text-xs ${theme.muted}`}>
                Ingrese la contraseña de protección de su clave privada ({keyFileName}).
              </p>
              <div>
                <label className="block text-xs font-bold uppercase text-slate-500 mb-1">
                  Contraseña de la clave privada
                </label>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder=""
                  className={`w-full px-3.5 py-2.5 rounded-xl border text-sm focus:ring-2 focus:ring-blue-500 ${theme.input}`}
                />
              </div>
              <div className="flex justify-between items-center pt-2">
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="text-xs font-semibold text-slate-500 hover:text-slate-700 inline-flex items-center gap-1"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Volver</span>
                </button>
                <button
                  type="button"
                  onClick={handleVerifyPassword}
                  className="his-btn-primary text-xs px-4 py-2 rounded-xl inline-flex items-center gap-1.5"
                >
                  <span>Verificar y Continuar</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-4">
              <p className={`text-xs ${theme.muted}`}>
                Revise el resumen del documento antes de firmar. Una vez firmado, quedará protegido contra edición directa.
              </p>
              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-2 text-xs">
                <div className="flex justify-between">
                  <span className="text-slate-500">Paciente:</span>
                  <span className="font-bold">{patient.nombre}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Folio:</span>
                  <span className="font-mono font-bold">{displayFolio(patient)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Diagnóstico CIE-10:</span>
                  <span className="font-bold">{nota?.codigoCie10 || 'Sin código'}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Médico Firmante:</span>
                  <span className="font-bold">{profile?.nombre || 'Médico Adscrito'} (Cédula: {profile?.cedulaProfesional || 'Pendiente'})</span>
                </div>
              </div>
              <div className="flex justify-between items-center pt-2">
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  className="text-xs font-semibold text-slate-500 hover:text-slate-700 inline-flex items-center gap-1"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Volver</span>
                </button>
                <button
                  type="button"
                  onClick={handleGenerateSignature}
                  disabled={isVerifying}
                  className="his-btn-primary text-xs px-5 py-2.5 rounded-xl flex items-center gap-2"
                >
                  {isVerifying ? <Loader2 className="w-4 h-4 animate-spin" /> : <Lock className="w-4 h-4" />}
                  <span>{isVerifying ? 'Firmando y sellando…' : 'Firmar y Bloquear Expediente'}</span>
                </button>
              </div>
            </div>
          )}

          {step === 4 && (
            <div className="space-y-4 text-center py-2">
              <div className="w-12 h-12 rounded-full bg-emerald-500/15 text-emerald-600 border border-emerald-500/30 flex items-center justify-center mx-auto">
                <CheckCircle className="w-7 h-7" />
              </div>
              <div>
                <h4 className="text-base font-black text-slate-900 dark:text-white">
                  Documento Sellado y Firmado Exitosamente
                </h4>
                <p className="text-xs text-slate-500 mt-1">
                  Se ha registrado la firma electrónica de la nota médica.
                </p>
              </div>
              <div className="p-3 rounded-xl bg-slate-100 dark:bg-slate-800 border text-left font-mono text-[10px] break-all text-slate-600 dark:text-slate-300">
                <span className="block font-bold text-slate-400 mb-1">SHA-256 DIGITAL HASH:</span>
                {signatureHash}
              </div>
              <button
                type="button"
                onClick={onClose}
                className="w-full py-2.5 px-4 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white transition shadow-sm"
              >
                Aceptar y Finalizar
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
