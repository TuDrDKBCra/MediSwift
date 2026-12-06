import { useState, useRef } from 'react';
import type { Patient, Theme } from '../../types';
import type { UserProfile } from '../../types/auth';
import type { AuxiliaryRequest, ImagingInterpretation } from '../../types/auxiliary';
import {
  Activity,
  X,
  Check,
  Printer,
  Sparkles,
  FileText,
} from '../../constants/icons';
import { UserCheck, Layers, AlertCircle } from 'lucide-react';
import { DicomViewer } from '../dicom/DicomViewer';
import { OverlayPortal } from '../ui/OverlayPortal';
import { useExclusiveOverlay } from '../../hooks/useExclusiveOverlay';
import { useFocusTrap } from '../../hooks/useFocusTrap';
import { printInterpretacionImagenologia } from '../../utils/printInterpretacionImagenologia';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  patient: Patient;
  theme: Theme;
  request?: AuxiliaryRequest | null;
  studyName?: string;
  profile?: UserProfile | null;
  onSave: (interpretation: ImagingInterpretation, updatedRequest?: AuxiliaryRequest) => Promise<void> | void;
}

const QUICK_TEMPLATES: { name: string; tecnica: string; hallazgos: string; conclusion: string }[] = [
  {
    name: 'Tórax Normal',
    tecnica: 'Telerradiografía de tórax en proyección posteroanterior (PA) en bipedestación con técnica estándar.',
    hallazgos: 'Campos pulmonares con adecuada expansión y volumen simétrico. Sin evidencia de consolidaciones, infiltrados alveolares ni lesiones focales activas. Trama broncovascular de distribución y calibre normal. Silueta cardiaca y mediastino de morfología y dimensiones conservadas (ICT < 0.50). Ángulos costofrénicos y cardiofrénicos libres. Estructuras óseas de la caja torácica y partes blandas sin alteraciones morfológicas evidentes.',
    conclusion: 'Radiografía de tórax sin evidencia de alteraciones pleuropulmonares ni mediastinales agudas.',
  },
  {
    name: 'Cráneo Normal (TAC)',
    tecnica: 'Tomografía axial computarizada de cráneo simple con cortes milimétricos axiales y reconstrucciones multiplanares.',
    hallazgos: 'Parénquima cerebral y cerebeloso de densidad y morfología conservadas, con adecuada diferenciación entre sustancia gris y blanca. Sistema ventricular de tamaño, configuración y situación normales en la línea media. Cisternas de la base y espacios subaracnoideos de la convexidad de amplitud preservada acorde a la edad. No se identifican colecciones intra ni extraaxiales, ni zonas de edema o sangrado agudo. Estructuras óseas de la bóveda y base de cráneo íntegras.',
    conclusion: 'Estudio tomográfico de encéfalo sin alteraciones patológicas agudas identificables al momento.',
  },
  {
    name: 'Abdomen Normal (USG)',
    tecnica: 'Ultrasonido abdominal superior e integral con transductor convexo multifrecuencia de 3.5 - 5 MHz.',
    hallazgos: 'Hígado de dimensiones, contornos y ecogenicidad habituales, sin lesiones focales sólidas ni quísticas. Vía biliar intra y extrahepática de calibre normal. Vesícula biliar de paredes delgadas y lisas, contenido anecoico sin imágenes litiásicas en su interior. Páncreas y bazo de morfología y ecoestructura homogénea conservada. Ambos riñones de situación, eje y dimensiones normales, con adecuada diferenciación córtico-medular, sin datos de ectasia del sistema colector ni litiasis.',
    conclusion: 'Rastreo ultrasonográfico de abdomen superior dentro de parámetros ecográficos normales.',
  },
  {
    name: 'Óseo / Extremidad Normal',
    tecnica: 'Radiografías simples en proyecciones anteroposterior (AP) y lateral de la región anatómica indicada.',
    hallazgos: 'Estructuras óseas con adecuada densidad mineral y alineación anatómica preservada. No se aprecian líneas de fractura, fisuras ni desplazamientos óseos. Espacios articulares conservados en amplitud y simetría. Partes blandas periarticulares sin aumento de volumen ni presencia de cuerpos extraños radioopacos.',
    conclusion: 'Sin evidencia de lesiones óseas traumáticas agudas ni luxaciones en la región explorada.',
  },
];

export function InterpretacionImagenModal({
  isOpen,
  onClose,
  patient,
  request,
  studyName: initialStudyName,
  profile,
  onSave,
}: Props) {
  const defaultStudy =
    initialStudyName ||
    request?.interpretacion?.estudio ||
    request?.studies?.[0] ||
    'Radiografía de Tórax PA';

  const [estudio, setEstudio] = useState(defaultStudy);
  const [tecnica, setTecnica] = useState('');
  const [hallazgos, setHallazgos] = useState('');
  const [conclusion, setConclusion] = useState('');
  const [radiologoNombre, setRadiologoNombre] = useState('');
  const [radiologoCedula, setRadiologoCedula] = useState('');
  const [radiologoEspecialidad, setRadiologoEspecialidad] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [isPacsOpen, setIsPacsOpen] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);
  const dialogRef = useRef<HTMLDivElement>(null);

  useExclusiveOverlay('interpretacion-imagen-modal', isOpen, onClose);
  useFocusTrap(isOpen && !isPacsOpen, dialogRef, {
    onEscape: () => {
      if (!isPacsOpen) onClose();
    },
  });

  const syncKey = isOpen ? `${request?.id || ''}|${defaultStudy}|${profile?.nombre || ''}` : 'closed';
  const [prevSyncKey, setPrevSyncKey] = useState<string>('closed');
  if (prevSyncKey !== syncKey) {
    setPrevSyncKey(syncKey);
    if (isOpen) {
      setValidationError(null);
      setIsPacsOpen(false);
      if (request?.interpretacion) {
        setEstudio(request.interpretacion.estudio || defaultStudy);
        setTecnica(request.interpretacion.tecnica || '');
        setHallazgos(request.interpretacion.hallazgos || '');
        setConclusion(request.interpretacion.conclusion || '');
        setRadiologoNombre(request.interpretacion.radiologoNombre || '');
        setRadiologoCedula(request.interpretacion.radiologoCedula || '');
        setRadiologoEspecialidad(request.interpretacion.radiologoEspecialidad || '');
      } else {
        setEstudio(defaultStudy);
        setTecnica('');
        setHallazgos(request?.resultsText || '');
        setConclusion('');
        const defaultName = profile?.nombre ? `Dr(a). ${profile.nombre}` : '';
        setRadiologoNombre(defaultName);
        setRadiologoCedula(profile?.cedulaProfesional || '');
        setRadiologoEspecialidad(profile?.especialidad || '');
      }
    }
  }

  if (!isOpen) return null;

  const applyTemplate = (tpl: typeof QUICK_TEMPLATES[0]) => {
    setTecnica(tpl.tecnica);
    setHallazgos(tpl.hallazgos);
    setConclusion(tpl.conclusion);
    setValidationError(null);
  };

  const validateInterpretation = (): boolean => {
    if (!hallazgos.trim() && !conclusion.trim()) {
      setValidationError(
        'Captura al menos los hallazgos radiológicos o la conclusión diagnóstica antes de guardar o imprimir.',
      );
      return false;
    }
    setValidationError(null);
    return true;
  };

  const buildInterpretationObject = (): ImagingInterpretation => ({
    estudio: estudio.trim() || 'Estudio de Imagenología',
    tecnica: tecnica.trim(),
    hallazgos: hallazgos.trim(),
    conclusion: conclusion.trim(),
    radiologoNombre: radiologoNombre.trim(),
    radiologoCedula: radiologoCedula.trim(),
    radiologoEspecialidad: radiologoEspecialidad.trim(),
    fechaInterpretacion: new Date().toISOString(),
  });

  const handleSaveAndPrint = async () => {
    if (!validateInterpretation()) return;
    setIsSaving(true);
    try {
      const interp = buildInterpretationObject();
      await onSave(interp, request || undefined);
      printInterpretacionImagenologia({
        patient,
        request: request || undefined,
        interpretation: interp,
        studyName: interp.estudio,
        physicianName: request?.requestedBy || '—',
        isExternal: request?.isExternal,
        externalLabName: request?.externalInstitution,
      });
      onClose();
    } catch (err) {
      console.error('Error procesando reporte radiológico:', err);
      setValidationError(
        err instanceof Error
          ? `No se pudo procesar el reporte: ${err.message}`
          : 'No se pudo guardar e imprimir el reporte radiológico.',
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleSaveOnly = () => handleSaveAndPrint();

  return (
    <OverlayPortal open={isOpen}>
      <div
        className="fixed inset-0 z-[120] flex items-center justify-center p-3 sm:p-5 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200"
        onMouseDown={(e) => {
          if (e.target === e.currentTarget && !isPacsOpen && !isSaving) {
            onClose();
          }
        }}
      >
        <div
          ref={dialogRef}
          role="dialog"
          aria-modal="true"
          aria-labelledby="interp-modal-title"
          tabIndex={-1}
          style={{
            backgroundColor: 'var(--ms-surface)',
            borderColor: 'var(--ms-border)',
            color: 'var(--ms-text)',
          }}
          className="w-full max-w-4xl max-h-[92vh] flex flex-col rounded-2xl border shadow-2xl overflow-hidden outline-none"
        >
          {/* Cabecera del Modal */}
          <div
            style={{
              backgroundColor: 'var(--ms-surface-alt)',
              borderColor: 'var(--ms-border)',
            }}
            className="px-5 py-3.5 border-b flex items-center justify-between gap-3 shrink-0"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div
                style={{
                  backgroundColor: 'var(--ms-brand-soft)',
                  color: 'var(--ms-primary)',
                }}
                className="p-2 rounded-xl shrink-0"
              >
                <Activity className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h2
                  id="interp-modal-title"
                  className="text-base font-semibold tracking-tight truncate"
                  style={{ color: 'var(--ms-text)' }}
                >
                  Interpretación Radiológica Oficial
                </h2>
                <p
                  className="text-xs truncate tabular-nums"
                  style={{ color: 'var(--ms-muted)' }}
                >
                  {patient.nombre} · {patient.folioNumero || patient.id.slice(0, 8)}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar modal de interpretación"
              className="p-2 min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center hover:bg-slate-200/60 dark:hover:bg-white/10 transition cursor-pointer focus-visible:outline-none focus-visible:ring-2"
              style={{ color: 'var(--ms-muted)' }}
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Contenido con Scroll */}
          <div className="p-5 sm:p-6 space-y-5 overflow-y-auto flex-1">
            {validationError && (
              <div
                role="alert"
                className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200 text-sm font-medium flex items-center gap-2"
              >
                <AlertCircle className="w-4 h-4 shrink-0 text-rose-600 dark:text-rose-400" />
                <span>{validationError}</span>
              </div>
            )}

            {/* Plantillas Rápidas y Visor PACS */}
            <div
              style={{
                backgroundColor: 'var(--ms-surface-alt)',
                borderColor: 'var(--ms-border)',
              }}
              className="p-3.5 rounded-2xl border space-y-2.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span
                  className="text-xs font-semibold uppercase tracking-wider flex items-center gap-1.5"
                  style={{ color: 'var(--ms-muted)' }}
                >
                  <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                  Plantillas Radiológicas Rápidas
                </span>
                <button
                  type="button"
                  onClick={() => setIsPacsOpen(true)}
                  className="his-btn-secondary px-3.5 py-2 min-h-[44px] text-sm font-semibold cursor-pointer flex items-center gap-2 focus-visible:outline-none focus-visible:ring-2"
                  title="Abrir estación diagnóstica PACS con cotejo comparativo de atlas e IA"
                >
                  <Layers className="w-4 h-4 text-sky-600 dark:text-sky-400" />
                  <span>Abrir Visor PACS</span>
                </button>
              </div>
              <div className="flex flex-wrap gap-2">
                {QUICK_TEMPLATES.map((tpl) => (
                  <button
                    key={tpl.name}
                    type="button"
                    onClick={() => applyTemplate(tpl)}
                    style={{
                      backgroundColor: 'var(--ms-surface)',
                      borderColor: 'var(--ms-border)',
                      color: 'var(--ms-text)',
                    }}
                    className="px-3.5 py-2 min-h-[44px] rounded-xl border hover:opacity-90 text-sm font-medium transition cursor-pointer flex items-center gap-1 focus-visible:outline-none focus-visible:ring-2"
                  >
                    <span>{tpl.name}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Estudio */}
              <div>
                <label className="block text-xs font-semibold uppercase mb-1.5" style={{ color: 'var(--ms-text)' }}>
                  Estudio Realizado
                </label>
                <input
                  type="text"
                  value={estudio}
                  onChange={(e) => setEstudio(e.target.value)}
                  placeholder="Ej. Radiografía de Tórax PA"
                  style={{
                    backgroundColor: 'var(--ms-surface)',
                    borderColor: 'var(--ms-border)',
                    color: 'var(--ms-text)',
                  }}
                  className="w-full min-h-[44px] px-3 py-2 rounded-xl border text-sm font-medium focus-visible:outline-none focus-visible:ring-2"
                />
              </div>

              {/* Técnica */}
              <div>
                <label className="block text-xs font-semibold uppercase mb-1.5" style={{ color: 'var(--ms-text)' }}>
                  Técnica / Proyecciones
                </label>
                <input
                  type="text"
                  value={tecnica}
                  onChange={(e) => setTecnica(e.target.value)}
                  placeholder="Ej. Proyección PA en bipedestación con técnica estándar"
                  style={{
                    backgroundColor: 'var(--ms-surface)',
                    borderColor: 'var(--ms-border)',
                    color: 'var(--ms-text)',
                  }}
                  className="w-full min-h-[44px] px-3 py-2 rounded-xl border text-sm font-normal focus-visible:outline-none focus-visible:ring-2"
                />
              </div>
            </div>

            {/* Hallazgos Radiológicos */}
            <div>
              <label
                className="flex items-center justify-between text-xs font-semibold uppercase mb-1.5"
                style={{ color: 'var(--ms-text)' }}
              >
                <span>Hallazgos Radiológicos</span>
                <span className="text-xs font-normal normal-case" style={{ color: 'var(--ms-muted)' }}>
                  Descripción anatómica detallada
                </span>
              </label>
              <textarea
                rows={6}
                value={hallazgos}
                onChange={(e) => {
                  setHallazgos(e.target.value);
                  if (validationError) setValidationError(null);
                }}
                placeholder="Describe los hallazgos anatómicos, densidad, lesiones focales y estructuras evaluadas..."
                style={{
                  backgroundColor: 'var(--ms-surface)',
                  borderColor: 'var(--ms-border)',
                  color: 'var(--ms-text)',
                }}
                className="w-full p-3.5 rounded-xl border font-normal text-sm leading-relaxed focus-visible:outline-none focus-visible:ring-2"
              />
            </div>

            {/* Conclusión / Impresión Diagnóstica */}
            <div>
              <label className="flex items-center gap-1.5 text-xs font-semibold uppercase mb-1.5 text-sky-700 dark:text-sky-400">
                <FileText className="w-4 h-4" />
                <span>Conclusión / Impresión Diagnóstica</span>
              </label>
              <textarea
                rows={3}
                value={conclusion}
                onChange={(e) => {
                  setConclusion(e.target.value);
                  if (validationError) setValidationError(null);
                }}
                placeholder="Conclusión radiológica e impresión diagnóstica..."
                style={{
                  backgroundColor: 'var(--ms-surface-alt)',
                  borderColor: 'var(--ms-border)',
                  color: 'var(--ms-text)',
                }}
                className="w-full p-3 rounded-xl border font-medium text-sm leading-relaxed focus-visible:outline-none focus-visible:ring-2"
              />
            </div>

            {/* Datos del Médico Radiólogo */}
            <div
              style={{
                backgroundColor: 'var(--ms-surface-alt)',
                borderColor: 'var(--ms-border)',
              }}
              className="p-4 rounded-2xl border space-y-3"
            >
              <span
                className="text-xs font-semibold uppercase flex items-center gap-1.5"
                style={{ color: 'var(--ms-text)' }}
              >
                <UserCheck className="w-4 h-4 text-teal-600 dark:text-teal-400" />
                Médico Radiólogo que Emite y Firma
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm">
                <div>
                  <label className="block text-xs font-medium mb-1" style={{ color: 'var(--ms-muted)' }}>
                    Nombre del Radiólogo
                  </label>
                  <input
                    type="text"
                    value={radiologoNombre}
                    onChange={(e) => setRadiologoNombre(e.target.value)}
                    placeholder="Dr(a). Nombre completo"
                    style={{
                      backgroundColor: 'var(--ms-surface)',
                      borderColor: 'var(--ms-border)',
                      color: 'var(--ms-text)',
                    }}
                    className="w-full min-h-[44px] px-3 py-2 rounded-xl border text-sm font-medium focus-visible:outline-none focus-visible:ring-2"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1" style={{ color: 'var(--ms-muted)' }}>
                    Cédula Profesional
                  </label>
                  <input
                    type="text"
                    value={radiologoCedula}
                    onChange={(e) => setRadiologoCedula(e.target.value)}
                    placeholder="Número de cédula"
                    style={{
                      backgroundColor: 'var(--ms-surface)',
                      borderColor: 'var(--ms-border)',
                      color: 'var(--ms-text)',
                    }}
                    className="w-full min-h-[44px] px-3 py-2 rounded-xl border text-sm font-medium tabular-nums focus-visible:outline-none focus-visible:ring-2"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1" style={{ color: 'var(--ms-muted)' }}>
                    Especialidad / Céd. Esp.
                  </label>
                  <input
                    type="text"
                    value={radiologoEspecialidad}
                    onChange={(e) => setRadiologoEspecialidad(e.target.value)}
                    placeholder="Radiología e Imagen"
                    style={{
                      backgroundColor: 'var(--ms-surface)',
                      borderColor: 'var(--ms-border)',
                      color: 'var(--ms-text)',
                    }}
                    className="w-full min-h-[44px] px-3 py-2 rounded-xl border text-sm font-normal focus-visible:outline-none focus-visible:ring-2"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Barra de Acciones */}
          <div
            style={{
              backgroundColor: 'var(--ms-surface-alt)',
              borderColor: 'var(--ms-border)',
            }}
            className="px-5 py-3.5 border-t flex flex-wrap items-center justify-between gap-3 shrink-0"
          >
            <button
              type="button"
              onClick={onClose}
              disabled={isSaving}
              className="his-btn-secondary px-4 py-2 min-h-[44px] text-sm cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Cerrar
            </button>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleSaveOnly}
                disabled={isSaving}
                className="his-btn-secondary px-4 py-2 min-h-[44px] text-sm flex items-center gap-1.5 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <Check className="w-4 h-4" />
                <span>Guardar</span>
              </button>

              <button
                type="button"
                onClick={handleSaveAndPrint}
                disabled={isSaving}
                className="his-btn-primary px-5 py-2 min-h-[44px] text-sm flex items-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <Printer className="w-4 h-4" />
                <span>Guardar e Imprimir</span>
              </button>
            </div>
          </div>
        </div>

        {isPacsOpen && (
          <DicomViewer
            url={request?.resultAttachments?.[0]?.url}
            title={estudio}
            patient={patient}
            onClose={() => setIsPacsOpen(false)}
            onTransferReport={({ hallazgos: h, conclusion: c }) => {
              if (h) {
                setHallazgos((prev) => (prev.trim() ? `${prev.trim()}\n\n${h}` : h));
              }
              if (c) {
                setConclusion(c);
              }
            }}
          />
        )}
      </div>
    </OverlayPortal>
  );
}
