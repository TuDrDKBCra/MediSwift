import { FileUp, FolderOpen, BookOpen, Layers, CheckCircle2 } from 'lucide-react';
import type { DicomMetadata, DicomSlice } from './DicomViewer';

interface PacsStudyTabProps {
  metadata: DicomMetadata | null;
  decoderUsed: 'native_dicom' | 'image' | null;
  slices: DicomSlice[];
  currentSliceIndex: number;
  hasPatientStudy: boolean;
  isDidacticSample: boolean;
  windowWidth: number;
  windowCenter: number;
  onSelectSlice: (idx: number) => void;
  onTriggerLoadFile: () => void;
  onTriggerLoadFolder: () => void;
  onLoadDidacticSample: () => void;
  onOpenVisor: () => void;
}

const FOCUS_BTN =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 disabled:opacity-50 disabled:cursor-not-allowed';

/** Pestaña de metadatos DICOM y navegación por cortes de la serie cargada. */
export function PacsStudyTab({
  metadata,
  decoderUsed,
  slices,
  currentSliceIndex,
  hasPatientStudy,
  isDidacticSample,
  windowWidth,
  windowCenter,
  onSelectSlice,
  onTriggerLoadFile,
  onTriggerLoadFolder,
  onLoadDidacticSample,
  onOpenVisor,
}: PacsStudyTabProps) {
  const metadataRows: { label: string; value: string }[] = [
    { label: 'Paciente', value: metadata?.patientName || 'Sin estudio cargado' },
    { label: 'ID / Folio DICOM', value: metadata?.patientId || '—' },
    { label: 'Modalidad', value: metadata?.modality || '—' },
    { label: 'Descripción', value: metadata?.studyDescription || '—' },
    { label: 'Fecha de estudio', value: metadata?.studyDate || '—' },
    { label: 'Institución', value: metadata?.institutionName || '—' },
    {
      label: 'Dimensiones de matriz',
      value: metadata?.columns && metadata?.rows ? `${metadata.columns} × ${metadata.rows} px` : '—',
    },
    {
      label: 'Profundidad de bit',
      value: metadata?.bitsAllocated ? `${metadata.bitsAllocated} bits` : '8 bits / Estándar',
    },
    {
      label: 'Ventana activa (WW / WC)',
      value: `${Math.round(windowWidth)} / ${Math.round(windowCenter)}`,
    },
    {
      label: 'Espaciado de píxel',
      value: metadata?.pixelSpacing
        ? `${metadata.pixelSpacing[0].toFixed(3)} × ${metadata.pixelSpacing[1].toFixed(3)} mm`
        : 'Sin calibración DICOM',
    },
    {
      label: 'Motor decodificador',
      value:
        decoderUsed === 'native_dicom'
          ? 'DICOM Nativo 16-bit'
          : decoderUsed === 'image'
            ? 'Imagen Médica Estándar'
            : 'Pendiente',
    },
    {
      label: 'Total de cortes',
      value: slices.length > 0 ? String(slices.length) : hasPatientStudy ? '1 imagen' : '0',
    },
  ];

  return (
    <div className="flex-1 overflow-y-auto bg-[#090D16] p-4 sm:p-6">
      <div className="max-w-5xl mx-auto space-y-5">
        {/* Cabecera y acciones de carga */}
        <div className="rounded-2xl bg-[#111827] border border-white/10 p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-white">
              Metadatos del Estudio y Serie Multicorte
            </h2>
            <p className="text-sm text-slate-400 mt-0.5">
              {isDidacticSample
                ? 'Mostrando muestra didáctica de referencia sin datos del paciente.'
                : hasPatientStudy
                  ? 'Información técnica extraída del encabezado DICOM e imagen activa.'
                  : 'Carga un archivo DICOM (.dcm), una carpeta de TC/RM o una muestra didáctica.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onTriggerLoadFile}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[44px] rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-sm font-medium transition cursor-pointer ${FOCUS_BTN}`}
            >
              <FileUp className="w-4 h-4 shrink-0" />
              <span>Cargar Placa / Serie</span>
            </button>

            <button
              type="button"
              onClick={onTriggerLoadFolder}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[44px] rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-slate-200 text-sm font-medium transition cursor-pointer ${FOCUS_BTN}`}
            >
              <FolderOpen className="w-4 h-4 text-amber-400 shrink-0" />
              <span>Carpeta TC</span>
            </button>

            <button
              type="button"
              onClick={onLoadDidacticSample}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[44px] rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-slate-200 text-sm font-medium transition cursor-pointer ${FOCUS_BTN}`}
            >
              <BookOpen className="w-4 h-4 text-sky-400 shrink-0" />
              <span>Muestra didáctica</span>
            </button>

            <button
              type="button"
              onClick={onOpenVisor}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[44px] rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-white text-sm font-medium transition cursor-pointer ${FOCUS_BTN}`}
            >
              <Layers className="w-4 h-4 text-sky-300 shrink-0" />
              <span>Ir al Visor</span>
            </button>
          </div>
        </div>

        {/* Tabla de metadatos DICOM */}
        <section
          aria-label="Metadatos DICOM"
          className="rounded-2xl bg-[#111827] border border-white/10 p-4 sm:p-5 space-y-3"
        >
          <h3 className="text-sm font-semibold text-slate-200">
            Encabezado Técnico del Estudio
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {metadataRows.map((row) => (
              <div
                key={row.label}
                className="rounded-xl bg-[#090D16] border border-white/10 p-3 space-y-0.5"
              >
                <div className="text-xs font-medium text-slate-400">{row.label}</div>
                <div className="text-sm font-semibold text-slate-100 tabular-nums break-words">
                  {row.value}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Lista de cortes cuando es serie multicorte */}
        <section
          aria-label="Cortes disponibles"
          className="rounded-2xl bg-[#111827] border border-white/10 p-4 sm:p-5 space-y-3"
        >
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-slate-200">
              Cortes Cargados ({slices.length})
            </h3>
            <span className="text-xs text-slate-400">
              Selecciona un corte para abrirlo en el visor
            </span>
          </div>

          {slices.length === 0 ? (
            <div className="rounded-xl bg-[#090D16] border border-white/10 p-6 text-center text-sm text-slate-400">
              {hasPatientStudy
                ? 'El estudio actual corresponde a una placa única (sin serie multicorte).'
                : 'Aún no se han decodificado cortes DICOM en esta sesión.'}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 max-h-[420px] overflow-y-auto pr-1">
              {slices.map((slice, idx) => {
                const isCurrent = idx === currentSliceIndex;
                return (
                  <button
                    key={slice.sopInstanceUid || `${slice.sliceIndex}-${idx}`}
                    type="button"
                    onClick={() => {
                      onSelectSlice(idx);
                      onOpenVisor();
                    }}
                    className={`flex items-center justify-between gap-3 px-3.5 py-2.5 min-h-[44px] rounded-xl border text-left transition cursor-pointer ${FOCUS_BTN} ${
                      isCurrent
                        ? 'bg-sky-500/20 border-sky-400/40 text-white'
                        : 'bg-[#090D16] hover:bg-white/10 border-white/10 text-slate-200'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-semibold tabular-nums">
                        Corte {idx + 1}
                        {slice.instanceNumber !== undefined ? ` · Inst. #${slice.instanceNumber}` : ''}
                      </div>
                      <div className="text-xs text-slate-400 tabular-nums">
                        {slice.cols} × {slice.rows} px
                        {slice.sliceLocation !== undefined
                          ? ` · Loc ${slice.sliceLocation.toFixed(1)} mm`
                          : ''}
                      </div>
                    </div>
                    {isCurrent && (
                      <CheckCircle2 className="w-4 h-4 text-sky-400 shrink-0" />
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
