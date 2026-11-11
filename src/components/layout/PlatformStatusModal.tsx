import type { Theme } from '../../types';
import { X, CheckCircle, Clock, AlertTriangle, ShieldCheck, Download } from '../../constants/icons';

interface Props {
  isOpen: boolean;
  theme: Theme;
  onClose: () => void;
}

export function PlatformStatusModal({ isOpen, theme, onClose }: Props) {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/70 backdrop-blur-sm animate-in fade-in duration-200"
      role="dialog"
      aria-modal="true"
      aria-labelledby="status-modal-title"
    >
      <div className={`w-full max-w-4xl rounded-3xl border shadow-2xl overflow-hidden flex flex-col max-h-[90vh] ${theme.panel}`}>
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/80">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-2xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h2 id="status-modal-title" className="text-base sm:text-lg font-black text-slate-900 dark:text-white">
                Estado Operativo & Fases de Optimización Continua
              </h2>
              <p className={`text-xs ${theme.muted}`}>
                Transparencia institucional para Dirección General, Jefaturas y Administración
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition"
            aria-label="Cerrar ventana"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Contenido en 2 Columnas */}
        <div className="p-6 overflow-y-auto space-y-6 flex-1">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Columna 1: Listo en Producción */}
            <div className="p-5 rounded-2xl border border-emerald-300 dark:border-emerald-800/60 bg-emerald-50/40 dark:bg-emerald-950/20 space-y-4">
              <div className="flex items-center gap-2 text-emerald-800 dark:text-emerald-300 font-black text-sm">
                <CheckCircle className="w-5 h-5 text-emerald-600" />
                <span>100% Funcional y Desplegado en la Nube</span>
              </div>
              <ul className="space-y-3 text-xs text-slate-700 dark:text-slate-200">
                <li className="flex items-start gap-2">
                  <CheckCircle className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                  <div>
                    <strong>Triage Manchester Digital:</strong> Clasificación inmediata (Rojo, Amarillo, Verde), cálculo de tiempos meta y alertas de reanimación en sala.
                  </div>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                  <div>
                    <strong>Motor Clínico:</strong> Expediente clínico digital, auditoría automática en vivo (0-100%) y síntesis estructurada SOAP.
                  </div>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                  <div>
                    <strong>Catálogo Oficial CIE-10 (10,982 códigos):</strong> Búsqueda predictiva ultrarrápida por código o descripción nosológica.
                  </div>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                  <div>
                    <strong>Aseguradoras & Formatos de Siniestro:</strong> Plantillas oficiales para Quálitas, Chubb y formatos de gastos médicos mayores.
                  </div>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                  <div>
                    <strong>Farmacia Central con Control FIFO:</strong> Semáforo de caducidades a 30/60 días y alertas de stock mínimo para evitar pérdidas.
                  </div>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                  <div>
                    <strong>Suite de Inteligencia Hospitalaria:</strong> Dashboards multidimensionales con exportador de libros de Excel multi-hoja (.xlsx) y CSV.
                  </div>
                </li>
              </ul>
            </div>

            {/* Columna 2: Fases en Desarrollo y Optimización */}
            <div className="p-5 rounded-2xl border border-amber-300 dark:border-amber-800/60 bg-amber-50/40 dark:bg-amber-950/20 space-y-4">
              <div className="flex items-center gap-2 text-amber-800 dark:text-amber-300 font-black text-sm">
                <Clock className="w-5 h-5 text-amber-600" />
                <span>En Proceso de Optimización & Próximas Fases</span>
              </div>
              <ul className="space-y-3 text-xs text-slate-700 dark:text-slate-300">
                <li className="flex items-start gap-2">
                  <Clock className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
                  <div>
                    <strong>Timbrado CFDI 4.0 Directo con PAC:</strong> Actualmente el sistema exporta el desglose contable listo para el sistema de facturación del hospital; la emisión directa de XML/PDF con timbrado SAT se encuentra en fase de pruebas con el PAC.
                  </div>
                </li>
                <li className="flex items-start gap-2">
                  <Clock className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
                  <div>
                    <strong>Firma Electrónica Avanzada (FIEL / e.firma):</strong> Homologación de certificados digitales de médicos tratantes para validación jurídica sin necesidad de firma manuscrita.
                  </div>
                </li>
                <li className="flex items-start gap-2">
                  <Clock className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
                  <div>
                    <strong>Lector Biométrico en Admisión:</strong> Identificación digital instantánea de pacientes recurrentes mediante huella dactilar.
                  </div>
                </li>
                <li className="flex items-start gap-2">
                  <Clock className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
                  <div>
                    <strong>Sincronización Offline PWA Extendida:</strong> Respaldo local indexado para contingencias de red eléctrica o internet prolongadas mayores a 24 horas.
                  </div>
                </li>
              </ul>
            </div>
          </div>

          {/* Tarjeta de Garantía de Continuidad Operativa */}
          <div className="p-4 rounded-2xl bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800/60 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <AlertTriangle className="w-5 h-5 text-blue-600 dark:text-blue-400 shrink-0" />
              <p className="text-xs text-blue-900 dark:text-blue-200">
                <strong>Garantía de Estabilidad:</strong> La base operativa asistencial (urgencias, expediente clínico, farmacia y aseguradoras) opera de manera autónoma y segura en la nube de Google Firebase con alta disponibilidad 99.9%.
              </p>
            </div>
            <a
              href="/docs/Presentacion_Ejecutiva_MediSwift_Hospital.pptx"
              download
              className="shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-mdc-blue hover:bg-mdc-blue-dark text-white font-bold text-xs shadow transition"
            >
              <Download className="w-3.5 h-3.5" />
              <span>PPTX</span>
            </a>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-3 border-t border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/60 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs transition"
          >
            Entendido
          </button>
        </div>
      </div>
    </div>
  );
}
