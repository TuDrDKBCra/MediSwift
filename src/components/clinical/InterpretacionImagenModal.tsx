import { useState, useEffect } from 'react';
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
  theme,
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

  useEffect(() => {
    if (!isOpen) return;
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
      const defaultName = profile?.nombre
        ? `Dr(a). ${profile.nombre}`
        : '';
      setRadiologoNombre(defaultName);
      setRadiologoCedula(profile?.cedulaProfesional || '');
      setRadiologoEspecialidad(profile?.especialidad || '');
    }
  }, [isOpen, request, defaultStudy, profile]);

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

  const handleSaveOnly = async () => {
    if (!validateInterpretation()) return;
    setIsSaving(true);
    try {
      const interp = buildInterpretationObject();
      await onSave(interp, request || undefined);
      onClose();
    } catch (err) {
      console.error('Error guardando interpretación radiológica:', err);
      setValidationError(
        err instanceof Error
          ? `No se pudo guardar la interpretación: ${err.message}`
          : 'No se pudo guardar la interpretación radiológica.',
      );
    } finally {
      setIsSaving(false);
    }
  };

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

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="w-full max-w-4xl max-h-[92vh] flex flex-col rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden">
        {/* Cabecera del Modal */}
        <div className="px-6 py-4 bg-[#0B2F64] text-white flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-white/10 text-cyan-300">
              <Activity className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-black tracking-tight">Interpretación Radiológica Oficial</h2>
              <p className="text-xs text-cyan-200/80">
                {patient.nombre} · {patient.folioNumero || patient.id.slice(0, 8)}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl text-white/70 hover:text-white hover:bg-white/10 transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Contenido con Scroll */}
        <div className="p-6 space-y-5 overflow-y-auto flex-1">
          {validationError && (
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200 text-xs font-semibold flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-600 dark:text-rose-400" />
              <span>{validationError}</span>
            </div>
          )}

          {/* Plantillas Rápidas y Visor PACS */}
          <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] font-black uppercase text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                Plantillas Radiológicas Rápidas
              </span>
              <button
                type="button"
                onClick={() => setIsPacsOpen(true)}
                className="px-3 py-1.5 rounded-xl bg-[#0B2F64] hover:bg-blue-900 text-cyan-300 border border-cyan-800 text-xs font-bold transition shadow-xs cursor-pointer flex items-center gap-1.5"
                title="Abrir estación diagnóstica PACS con cotejo comparativo de atlas e IA"
              >
                <Layers className="w-3.5 h-3.5 text-cyan-400" />
                <span>Visor PACS Comparativo con Atlas</span>
              </button>
            </div>
            <div className="flex flex-wrap gap-2">
              {QUICK_TEMPLATES.map((tpl) => (
                <button
                  key={tpl.name}
                  type="button"
                  onClick={() => applyTemplate(tpl)}
                  className="px-3 py-1.5 rounded-xl bg-white dark:bg-slate-800 hover:bg-cyan-50 dark:hover:bg-cyan-950/40 text-slate-700 dark:text-slate-200 hover:text-cyan-700 dark:hover:text-cyan-300 border border-slate-300 dark:border-slate-700 text-xs font-bold transition shadow-xs cursor-pointer flex items-center gap-1"
                >
                  <span>{tpl.name}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Estudio */}
            <div>
              <label className={`block text-xs font-black uppercase mb-1.5 ${theme.text}`}>
                Estudio Realizado
              </label>
              <input
                type="text"
                value={estudio}
                onChange={(e) => setEstudio(e.target.value)}
                placeholder="Ej. Radiografía de Tórax PA"
                className="w-full p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white placeholder:text-slate-400 font-bold text-xs"
              />
            </div>

            {/* Técnica */}
            <div>
              <label className={`block text-xs font-black uppercase mb-1.5 ${theme.text}`}>
                Técnica / Proyecciones
              </label>
              <input
                type="text"
                value={tecnica}
                onChange={(e) => setTecnica(e.target.value)}
                placeholder="Ej. Proyección PA en bipedestación con técnica estándar"
                className="w-full p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white placeholder:text-slate-400 font-medium text-xs"
              />
            </div>
          </div>

          {/* Hallazgos Radiológicos */}
          <div>
            <label className={`block text-xs font-black uppercase mb-1.5 ${theme.text} flex items-center justify-between`}>
              <span>Hallazgos Radiológicos</span>
              <span className={`text-[11px] font-normal ${theme.muted}`}>Descripción anatómica detallada</span>
            </label>
            <textarea
              rows={6}
              value={hallazgos}
              onChange={(e) => {
                setHallazgos(e.target.value);
                if (validationError) setValidationError(null);
              }}
              placeholder="Describe los hallazgos anatómicos, densidad, lesiones focales y estructuras evaluadas..."
              className="w-full p-3.5 rounded-2xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white placeholder:text-slate-400 font-normal text-xs leading-relaxed focus:ring-2 focus:ring-cyan-500 outline-none"
            />
          </div>

          {/* Conclusión / Impresión Diagnóstica */}
          <div>
            <label className={`block text-xs font-black uppercase mb-1.5 text-blue-700 dark:text-cyan-400 flex items-center gap-1.5`}>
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
              className="w-full p-3 rounded-xl border border-blue-200 dark:border-blue-800/80 bg-blue-50/50 dark:bg-blue-950/20 font-bold text-xs text-blue-950 dark:text-blue-100 placeholder:text-slate-400 focus:ring-2 focus:ring-blue-500 outline-none"
            />
          </div>

          {/* Datos del Médico Radiólogo */}
          <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/40 space-y-3">
            <span className="text-xs font-black uppercase text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
              <UserCheck className="w-4 h-4 text-teal-600" />
              Médico Radiólogo que Emite y Firma
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div>
                <label className={`block font-bold mb-1 ${theme.text}`}>Nombre del Radiólogo</label>
                <input
                  type="text"
                  value={radiologoNombre}
                  onChange={(e) => setRadiologoNombre(e.target.value)}
                  placeholder="Dr(a). Nombre completo"
                  className="w-full p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white placeholder:text-slate-400 font-bold"
                />
              </div>
              <div>
                <label className={`block font-bold mb-1 ${theme.text}`}>Cédula Profesional</label>
                <input
                  type="text"
                  value={radiologoCedula}
                  onChange={(e) => setRadiologoCedula(e.target.value)}
                  placeholder="Número de cédula"
                  className="w-full p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white placeholder:text-slate-400 font-bold"
                />
              </div>
              <div>
                <label className={`block font-bold mb-1 ${theme.text}`}>Especialidad / Céd. Esp.</label>
                <input
                  type="text"
                  value={radiologoEspecialidad}
                  onChange={(e) => setRadiologoEspecialidad(e.target.value)}
                  placeholder="Radiología e Imagen"
                  className="w-full p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white placeholder:text-slate-400 font-medium"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Barra de Acciones */}
        <div className="px-6 py-4 bg-slate-50 dark:bg-slate-800/90 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <button
            type="button"
            onClick={onClose}
            disabled={isSaving}
            className="px-4 py-2.5 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
          >
            Cerrar
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleSaveOnly}
              disabled={isSaving}
              className="px-4 py-2.5 rounded-xl bg-slate-200 dark:bg-slate-700 hover:bg-slate-300 dark:hover:bg-slate-600 text-slate-900 dark:text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer shadow-xs"
            >
              <Check className="w-4 h-4" />
              <span>Guardar</span>
            </button>

            <button
              type="button"
              onClick={handleSaveAndPrint}
              disabled={isSaving}
              className="px-5 py-2.5 rounded-xl bg-[#0B2F64] hover:bg-blue-900 active:bg-blue-950 text-white font-black text-xs flex items-center gap-2 cursor-pointer shadow-md"
            >
              <Printer className="w-4 h-4 text-cyan-300" />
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
  );
}
