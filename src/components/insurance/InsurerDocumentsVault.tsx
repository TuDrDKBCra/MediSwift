import { useState, useRef, useEffect } from 'react';
import { FOCUS_RING } from './engine/focus';
import type { Patient, Theme } from '../../types';
import { Folder, Upload, FileText, Trash2, Download, Plus, X, CheckCircle2 } from '../../constants/icons';

interface Props {
  patient: Patient;
  theme: Theme;
}

export interface VaultDoc {
  id: string;
  name: string;
  category: 'carta_garantia' | 'ampliacion' | 'aviso_accidente' | 'credencial_poliza';
  date: string;
  size?: string;
  url: string;
}

const CATEGORY_META: Record<
  VaultDoc['category'],
  { label: string; badgeBg: string; badgeText: string; border: string }
> = {
  carta_garantia: {
    label: 'Carta de Garantía',
    badgeBg: 'bg-emerald-500/10 dark:bg-emerald-950/40',
    badgeText: 'text-emerald-700 dark:text-emerald-300',
    border: 'border-emerald-500/30',
  },
  ampliacion: {
    label: 'Ampliación de Cobertura',
    badgeBg: 'bg-blue-500/10 dark:bg-blue-950/40',
    badgeText: 'text-blue-700 dark:text-blue-300',
    border: 'border-blue-500/30',
  },
  aviso_accidente: {
    label: 'Aviso de Accidente/Siniestro',
    badgeBg: 'bg-amber-500/10 dark:bg-amber-950/40',
    badgeText: 'text-amber-700 dark:text-amber-300',
    border: 'border-amber-500/30',
  },
  credencial_poliza: {
    label: 'Credencial / Póliza',
    badgeBg: 'bg-purple-500/10 dark:bg-purple-950/40',
    badgeText: 'text-purple-700 dark:text-purple-300',
    border: 'border-purple-500/30',
  },
};

export function InsurerDocumentsVault({ patient, theme }: Props) {
  // Sin documentos de demostración: la bandeja arranca vacía y los adjuntos viven solo en esta sesión.
  const [docs, setDocs] = useState<VaultDoc[]>([]);

  const [showAttachModal, setShowAttachModal] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<VaultDoc['category']>('carta_garantia');
  const [feedback, setFeedback] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const feedbackTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const blobUrls = useRef<Set<string>>(new Set());

  const showFeedback = (msg: string, ms: number) => {
    if (feedbackTimer.current) clearTimeout(feedbackTimer.current);
    setFeedback(msg);
    feedbackTimer.current = setTimeout(() => setFeedback(null), ms);
  };

  // Libera los blob: temporales y el temporizador al desmontar (p. ej. al cambiar de paciente).
  useEffect(() => {
    const urls = blobUrls.current;
    return () => {
      if (feedbackTimer.current) clearTimeout(feedbackTimer.current);
      urls.forEach((u) => URL.revokeObjectURL(u));
      urls.clear();
    };
  }, []);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const formattedSize =
      file.size > 1024 * 1024
        ? `${(file.size / (1024 * 1024)).toFixed(1)} MB`
        : `${Math.max(1, Math.round(file.size / 1024))} KB`;

    const blobUrl = URL.createObjectURL(file);
    blobUrls.current.add(blobUrl);
    const newDoc: VaultDoc = {
      id: `doc-${Date.now()}`,
      name: file.name,
      category: selectedCategory,
      date: `${new Date().toLocaleDateString('es-MX')} ${new Date().toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' })}`,
      size: formattedSize,
      url: blobUrl,
    };

    setDocs((prev) => [newDoc, ...prev]);
    setShowAttachModal(false);
    showFeedback(`Adjuntado solo en esta sesión; no se guarda en el expediente: "${file.name}".`, 8000);

    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleDeleteDoc = (id: string, name: string) => {
    if (confirm(`¿Desea eliminar el documento adjunto "${name}"?`)) {
      setDocs((prev) => {
        const gone = prev.find((d) => d.id === id);
        if (gone && blobUrls.current.delete(gone.url)) URL.revokeObjectURL(gone.url);
        return prev.filter((d) => d.id !== id);
      });
      showFeedback('Documento quitado de esta sesión.', 4000);
    }
  };

  return (
    <div className={`p-4 sm:p-5 rounded-2xl border ${theme.panel} ${theme.border} space-y-4`}>
      <input
        ref={fileInputRef}
        type="file"
        accept=".pdf,.png,.jpg,.jpeg,.docx,.xlsx"
        className="hidden"
        onChange={handleFileChange}
      />

      <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-3 border-slate-200 dark:border-slate-800">
        <div className="flex items-center gap-2">
          <div className="p-2 rounded-xl bg-teal-500/15 text-teal-600 dark:text-teal-400">
            <Folder className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
              Bandeja Digital de Cartas Garantía y Pólizas
            </h3>
            <p className={`text-xs ${theme.muted}`}>
              Adjuntos temporales del folio {patient.id} ({patient.aseguradora || 'Particular'}): solo en esta sesión, no se guardan en el expediente
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setShowAttachModal(true)}
          className={`inline-flex items-center justify-center gap-1.5 min-h-[44px] min-w-[44px] w-full sm:w-auto px-4 py-2 rounded-xl bg-mdc-blue hover:bg-blue-700 text-white font-bold text-xs shadow-xs transition ${FOCUS_RING}`}
          title="Adjuntar un archivo (solo en esta sesión)"
        >
          <Upload className="w-3.5 h-3.5 shrink-0" />
          <span>Adjuntar Carta / Póliza</span>
        </button>
      </div>

      {/* La región role="status" existe siempre para que el lector de pantalla anuncie el texto al aparecer. */}
      <div role="status" data-testid="vault-status">
        {feedback && (
          <div className="p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-500/30 text-emerald-800 dark:text-emerald-200 text-xs font-semibold flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" aria-hidden="true" />
            <span>{feedback}</span>
          </div>
        )}
      </div>

      {/* Modal / Diálogo para Seleccionar Categoría y Archivo */}
      {showAttachModal && (
        <div className="p-4 rounded-xl border border-mdc-blue/30 bg-blue-50/50 dark:bg-slate-800/80 space-y-3 animate-in fade-in">
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-black uppercase tracking-wider text-mdc-blue dark:text-sky-300 flex items-center gap-1.5">
              <Plus className="w-4 h-4" />
              <span>Adjuntar Nuevo Documento Oficial</span>
            </h4>
            <button
              type="button"
              onClick={() => setShowAttachModal(false)}
              aria-label="Cerrar adjuntar documento"
              className={`inline-flex items-center justify-center min-h-[44px] min-w-[44px] rounded-lg text-slate-500 hover:text-slate-700 dark:hover:text-slate-200 ${FOCUS_RING}`}
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
            <div>
              <label htmlFor="vault-doc-category" className="text-[11px] font-bold text-slate-600 dark:text-slate-300 block mb-1">
                Tipo o Categoría del Documento
              </label>
              <select
                id="vault-doc-category"
                value={selectedCategory}
                onChange={(e) => setSelectedCategory(e.target.value as VaultDoc['category'])}
                className={`w-full min-h-[44px] p-2 rounded-lg border text-xs font-semibold ${theme.input} ${FOCUS_RING}`}
              >
                <option value="carta_garantia">Carta de Garantía Inicial</option>
                <option value="ampliacion">Ampliación de Cobertura / Días</option>
                <option value="aviso_accidente">Aviso de Accidente / Declaración</option>
                <option value="credencial_poliza">Credencial / Carátula de Póliza</option>
              </select>
            </div>

            <div>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className={`w-full min-h-[44px] py-2 px-3 text-xs font-bold flex items-center justify-center gap-2 bg-mdc-blue hover:bg-blue-700 text-white rounded-lg shadow-xs transition ${FOCUS_RING}`}
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Seleccionar Archivo (PDF, Imagen, DOCX)</span>
              </button>
            </div>
          </div>
          <p className="text-[11px] text-slate-600 dark:text-slate-300">
            Formatos admitidos: PDF, JPG, PNG, DOCX hasta 25MB. El archivo se conserva solo en esta sesión; no se guarda en el expediente.
          </p>
        </div>
      )}

      {docs.length === 0 ? (
        <div className={`p-6 text-center rounded-xl border border-dashed ${theme.border}`}>
          <Folder className="w-8 h-8 mx-auto text-slate-400 mb-2 opacity-50" />
          <p className={`text-xs font-bold ${theme.muted}`}>No hay documentos adjuntos en esta sesión</p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
            Presione "Adjuntar Carta / Póliza" para registrar cartas de garantía o formatos autorizados.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {docs.map((doc) => {
            const meta = CATEGORY_META[doc.category] || CATEGORY_META.carta_garantia;
            return (
              <div
                key={doc.id}
                className="p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/50 flex items-center justify-between gap-3 shadow-xs hover:border-slate-300 transition"
              >
                <div className="flex items-center gap-2.5 min-w-0 flex-1">
                  <div className="p-2 rounded-lg bg-blue-500/10 text-mdc-blue shrink-0">
                    <FileText className="w-5 h-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-bold text-slate-900 dark:text-white truncate" title={doc.name}>
                      {doc.name}
                    </p>
                    <p className="text-[11px] text-slate-600 dark:text-slate-300 flex items-center gap-1.5 flex-wrap">
                      <span>{doc.date}</span>
                      {doc.size && <span>· {doc.size}</span>}
                    </p>
                    <div className="mt-1">
                      <span
                        className={`text-[11px] font-bold px-1.5 py-0.5 rounded border ${meta.badgeBg} ${meta.badgeText} ${meta.border}`}
                      >
                        {meta.label}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  {doc.url !== '#' && (
                    <a
                      href={doc.url}
                      download={doc.name}
                      target="_blank"
                      rel="noreferrer"
                      className={`inline-flex items-center justify-center min-h-[44px] min-w-[44px] text-slate-600 hover:text-mdc-blue hover:bg-blue-500/10 rounded-lg transition ${FOCUS_RING}`}
                      title="Descargar o ver archivo"
                      aria-label={`Descargar o ver ${doc.name}`}
                    >
                      <Download className="w-3.5 h-3.5" />
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={() => handleDeleteDoc(doc.id, doc.name)}
                    className={`inline-flex items-center justify-center min-h-[44px] min-w-[44px] text-red-600 hover:text-red-700 hover:bg-red-500/10 rounded-lg transition ${FOCUS_RING}`}
                    title="Eliminar documento adjunto"
                    aria-label={`Eliminar ${doc.name}`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

