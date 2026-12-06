import { createContext, useContext, useState, useEffect, useCallback, useRef, type ReactNode } from 'react';
import { FileText, Smartphone, Tablet, Edit3, Check, Plus } from 'lucide-react';
import { useDeviceProfile } from '../../hooks/useDeviceProfile';
import { tenantService } from '../../services/tenantService';
import { idbGetSetting, idbSetSetting } from '../../services/persistentSettingsService';
import { saveClinicalDocument, type ClinicalActor } from '../../services/clinicalDocumentsService';
import type {
  ClinicalDocumentOverlay,
  ClinicalDocumentRecord,
  FieldProvenance,
  IntercalatedNote,
} from '../../engine/format-core/types';
import { normalizeInstitutionId } from '../../services/tenantStorage';
import { OverlayPortal } from '../ui/OverlayPortal';
import { useExclusiveOverlay } from '../../hooks/useExclusiveOverlay';
import { useFocusTrap } from '../../hooks/useFocusTrap';

export type LetterMargin = 'compacto' | 'normal' | 'amplio';

interface LetterSheetHostContextValue {
  margin?: LetterMargin;
  onChangeMargin?: (m: LetterMargin) => void;
  hideMarginBar?: boolean;
  forceLetterPreview?: boolean;
}

const LetterSheetHostContext = createContext<LetterSheetHostContextValue | null>(null);

export function LetterSheetHostProvider({
  children,
  margin,
  onChangeMargin,
  hideMarginBar = false,
  forceLetterPreview,
}: LetterSheetHostContextValue & { children: ReactNode }) {
  return (
    <LetterSheetHostContext.Provider
      value={{ margin, onChangeMargin, hideMarginBar, forceLetterPreview }}
    >
      {children}
    </LetterSheetHostContext.Provider>
  );
}

interface Props {
  children: ReactNode;
  id?: string;
  margin?: LetterMargin;
  onChangeMargin?: (m: LetterMargin) => void;
  className?: string;
  showMarginControls?: boolean;
  patientId?: string;
  institutionId?: string;
  docId?: string;
  enableInlineEdit?: boolean;
  actor?: ClinicalActor;
  onSaveFinalEdit?: (
    values: Record<string, unknown>,
    overlay: ClinicalDocumentOverlay,
    provenance: Record<string, FieldProvenance>,
  ) => Promise<void>;
}

const MARGIN_CLASSES: Record<LetterMargin, string> = {
  compacto: 'p-2 sm:p-4 md:p-5',
  normal: 'p-3 sm:p-5 md:p-8',
  amplio: 'p-4 sm:p-8 md:p-11',
};

/**
 * LetterSheetCanvas — Lienzo de Papel Blanco Tamaño Carta Proporcional (NOM-004 / NOM-024)
 * Mantiene estrictamente fondo blanco (#FFFFFF) y texto oscuro (#0F172A) incluso en Modo Oscuro Obsidian.
 */
export function LetterSheetCanvas({
  children,
  id = 'print-area',
  margin: controlledMargin,
  onChangeMargin,
  className = '',
  showMarginControls = true,
  patientId,
  institutionId,
  docId = 'documento_clinico',
  enableInlineEdit = false,
  actor,
  onSaveFinalEdit,
}: Props) {
  const hostCtx = useContext(LetterSheetHostContext);
  const device = useDeviceProfile();
  const [internalMargin, setInternalMargin] = useState<LetterMargin>(() => {
    try {
      const tid = tenantService.getActiveTenant().id;
      const scoped = localStorage.getItem(`mediswift_letter_margin:${tid}`) as LetterMargin;
      if (scoped) return scoped;
      return (localStorage.getItem('mediswift_letter_margin') as LetterMargin) || 'normal';
    } catch {
      return 'normal';
    }
  });

  const [isEditingInline, setIsEditingInline] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [intercalatedNotes, setIntercalatedNotes] = useState<IntercalatedNote[]>([]);
  const [noteModalOpen, setNoteModalOpen] = useState(false);
  const [noteDraftText, setNoteDraftText] = useState('');
  const noteModalRef = useRef<HTMLDivElement>(null);

  const closeNoteModal = useCallback(() => setNoteModalOpen(false), []);
  useExclusiveOverlay('letter-sheet-note-modal', noteModalOpen, closeNoteModal);
  useFocusTrap(noteModalOpen, noteModalRef, { onEscape: closeNoteModal });

  useEffect(() => {
    let active = true;
    const tid = tenantService.getActiveTenant().id;
    void idbGetSetting<LetterMargin>(`mediswift_letter_margin:${tid}`).then((val) => {
      if (active && val && (val === 'compacto' || val === 'normal' || val === 'amplio')) {
        setInternalMargin(val);
      }
    });

    const handleTenantSwitch = () => {
      const newTid = tenantService.getActiveTenant().id;
      const scoped = (localStorage.getItem(`mediswift_letter_margin:${newTid}`) as LetterMargin) || 'normal';
      setInternalMargin(scoped);
      void idbGetSetting<LetterMargin>(`mediswift_letter_margin:${newTid}`).then((val) => {
        if (val && (val === 'compacto' || val === 'normal' || val === 'amplio')) {
          setInternalMargin(val);
        }
      });
    };

    window.addEventListener('mediswift_tenant_changed', handleTenantSwitch);
    return () => {
      active = false;
      window.removeEventListener('mediswift_tenant_changed', handleTenantSwitch);
    };
  }, []);

  const [internalForceLetterPreview, setInternalForceLetterPreview] = useState(false);
  const forceLetterPreview = hostCtx?.forceLetterPreview ?? internalForceLetterPreview;
  const isTouchAdaptive =
    (device.isMobile || (device.isTablet && device.orientation === 'portrait')) && !forceLetterPreview;
  const activeMargin = controlledMargin || hostCtx?.margin || internalMargin;
  const shouldShowMarginBar = showMarginControls && !hostCtx?.hideMarginBar;

  const handleMarginChange = (m: LetterMargin) => {
    if (onChangeMargin) {
      onChangeMargin(m);
    } else if (hostCtx?.onChangeMargin) {
      hostCtx.onChangeMargin(m);
    } else {
      setInternalMargin(m);
      try {
        const tid = tenantService.getActiveTenant().id;
        localStorage.setItem(`mediswift_letter_margin:${tid}`, m);
        localStorage.setItem('mediswift_letter_margin', m);
        void idbSetSetting(`mediswift_letter_margin:${tid}`, m);
      } catch {
        // Ignorar errores de persistencia local
      }
    }
  };

  const toggleInlineEdit = useCallback(async () => {
    const sheetEl = document.getElementById(id);
    if (!sheetEl) return;

    if (isEditingInline) {
      setIsSaving(true);
      try {
        const nowIso = new Date().toISOString();
        const collectedValues: Record<string, unknown> = {};
        const collectedProvenance: Record<string, FieldProvenance> = {};

        const fkNodes = sheetEl.querySelectorAll<HTMLElement>('[data-fk], .editable-clinical-data');
        fkNodes.forEach((node) => {
          const fk = node.getAttribute('data-fk') || node.getAttribute('data-field-key') || node.id;
          if (!fk) return;
          if (
            node instanceof HTMLInputElement ||
            node instanceof HTMLTextAreaElement ||
            node instanceof HTMLSelectElement
          ) {
            const val =
              node instanceof HTMLInputElement && node.type === 'checkbox'
                ? node.checked
                : (node.value || '').trim();
            collectedValues[fk] = val;
          } else {
            const childControl = node.querySelector<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>(
              'input, textarea, select',
            );
            if (childControl) {
              const val =
                childControl instanceof HTMLInputElement && childControl.type === 'checkbox'
                  ? childControl.checked
                  : (childControl.value || '').trim();
              collectedValues[fk] = val;
            } else {
              const textVal = (node.innerText || node.textContent || '').trim();
              if (textVal || !(fk in collectedValues)) {
                collectedValues[fk] = textVal;
              }
            }
          }
          collectedProvenance[fk] = {
            src: 'final_edit',
            at: nowIso,
            byUid: actor?.uid,
            byName: actor?.name,
            reason: 'Edición post-llenado en lienzo clínico LetterSheetCanvas',
          };
        });

        const blockEdits: NonNullable<ClinicalDocumentOverlay['blockEdits']> = {};
        const sectionOrder: string[] = [];
        sheetEl.querySelectorAll<HTMLElement>('.as-sec[data-block]').forEach((s) => {
          const bid = s.getAttribute('data-block');
          if (bid) sectionOrder.push(bid);
        });

        sheetEl.querySelectorAll<HTMLElement>('.as-block-body[data-block]').forEach((b) => {
          const bid = b.getAttribute('data-block');
          if (bid) {
            blockEdits[bid] = [
              {
                fieldId: bid,
                action: 'replace',
                text: (b.innerText || '').trim(),
                at: nowIso,
                byUid: actor?.uid || '',
                byName: actor?.name || 'Médico Editor',
              },
            ];
          }
        });

        const overlayData: ClinicalDocumentOverlay = {
          blockEdits,
          intercalatedNotes,
          sectionOrder,
          marginPreset: activeMargin === 'compacto' ? 'compact' : 'normal',
        };

        if (patientId) {
          const effectiveInstId = normalizeInstitutionId(institutionId || tenantService.getActiveTenant().id);
          const effectiveActor: ClinicalActor = actor || {
            uid: 'editor',
            name: 'Médico en Turno',
          };
          const docRecord: ClinicalDocumentRecord = {
            id: docId,
            patientId,
            institutionId: effectiveInstId,
            formatId: docId.split('_')[0] || 'historia_clinica',
            schemaVersion: 1,
            resolvedSchemaHash: '',
            values: collectedValues,
            provenance: collectedProvenance,
            overlay: overlayData,
            status: 'final',
            createdAt: nowIso,
            updatedAt: nowIso,
            createdByUid: effectiveActor.uid,
            createdByName: effectiveActor.name,
          };

          await saveClinicalDocument(effectiveInstId, patientId, docRecord, effectiveActor, {
            reason: 'Edición final en lienzo LetterSheetCanvas',
          });
        }

        if (onSaveFinalEdit) {
          await onSaveFinalEdit(collectedValues, overlayData, collectedProvenance);
        }

        setSaveSuccess(true);
        setTimeout(() => setSaveSuccess(false), 3500);
      } catch (err) {
        console.error('[LetterSheetCanvas] Error guardando edición final:', err);
      } finally {
        setIsSaving(false);
        setIsEditingInline(false);
        sheetEl
          .querySelectorAll<HTMLElement>('[data-fk], .editable-clinical-data, .as-block-body[data-block]')
          .forEach((node) => {
            if (node.getAttribute('data-canvas-editable') === '1') {
              node.contentEditable = 'false';
              node.removeAttribute('data-canvas-editable');
            }
          });
      }
    } else {
      setIsEditingInline(true);
      sheetEl
        .querySelectorAll<HTMLElement>('[data-fk], .editable-clinical-data, .as-block-body[data-block]')
        .forEach((node) => {
          const isFormControl =
            node instanceof HTMLInputElement ||
            node instanceof HTMLTextAreaElement ||
            node instanceof HTMLSelectElement;
          const containsFormControl = Boolean(node.querySelector('input, textarea, select'));
          if (!isFormControl && !containsFormControl) {
            node.contentEditable = 'true';
            node.setAttribute('data-canvas-editable', '1');
          }
        });
    }
  }, [id, isEditingInline, intercalatedNotes, activeMargin, patientId, institutionId, docId, actor, onSaveFinalEdit]);

  const addIntercalatedNote = useCallback(() => {
    setNoteDraftText('');
    setNoteModalOpen(true);
  }, []);

  const confirmAddIntercalatedNote = useCallback(() => {
    const clean = noteDraftText.trim();
    if (!clean) return;
    const newNote: IntercalatedNote = {
      id: `note_${Date.now()}`,
      afterFieldId: 'general',
      text: clean,
      authorUid: actor?.uid || '',
      authorName: actor?.name || 'Médico en Turno',
      createdAt: new Date().toISOString(),
    };
    setIntercalatedNotes((prev) => [...prev, newNote]);
    setNoteModalOpen(false);
    setNoteDraftText('');
  }, [actor, noteDraftText]);

  return (
    <div className="w-full flex flex-col items-center">
      {shouldShowMarginBar && (
        <div className="w-full max-w-6xl xl:max-w-7xl mb-2 flex flex-wrap items-center justify-between gap-2 px-3 py-1.5 bg-[var(--ms-surface)] border border-[var(--ms-border)] rounded-xl text-xs print:hidden">
          <div className="flex items-center gap-2 font-medium text-[var(--ms-text)]">
            <FileText className="w-3.5 h-3.5 text-[var(--ms-primary)] dark:text-sky-300" aria-hidden />
            <span>Hoja Clínica Blanca</span>
            {(device.isMobile || device.isTablet) && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium bg-[var(--ms-brand-soft)] text-[var(--ms-primary)] dark:bg-sky-500/20 dark:text-sky-200">
                {device.isMobile ? (
                  <>
                    <Smartphone className="w-3 h-3" aria-hidden />
                    <span>Adaptada a Móvil</span>
                  </>
                ) : (
                  <>
                    <Tablet className="w-3 h-3" aria-hidden />
                    <span>Adaptada a Tablet</span>
                  </>
                )}
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            {enableInlineEdit && (
              <>
                <button
                  type="button"
                  onClick={toggleInlineEdit}
                  disabled={isSaving}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-xs font-medium transition min-h-[44px] lg:min-h-[30px] cursor-pointer ${
                    isEditingInline
                      ? 'bg-emerald-700 hover:bg-emerald-800 text-white'
                      : 'bg-[var(--ms-bg-canvas)] text-[var(--ms-text)] border border-[var(--ms-border)] hover:bg-[var(--ms-surface-alt)]'
                  }`}
                >
                  {isEditingInline ? (
                    <>
                      <Check className="w-3.5 h-3.5" aria-hidden />
                      <span>{isSaving ? 'Guardando...' : 'Guardar'}</span>
                    </>
                  ) : (
                    <>
                      <Edit3 className="w-3.5 h-3.5" aria-hidden />
                      <span>Desbloquear y Editar</span>
                    </>
                  )}
                </button>

                {isEditingInline && (
                  <button
                    type="button"
                    onClick={addIntercalatedNote}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-xs font-medium bg-amber-500/12 text-amber-800 dark:text-amber-200 border border-amber-500/30 transition hover:bg-amber-500/20 min-h-[44px] lg:min-h-[30px] cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" aria-hidden />
                    <span>Nota aclaratoria</span>
                  </button>
                )}
              </>
            )}

            {(device.isMobile || (device.isTablet && device.orientation === 'portrait')) && (
              <button
                type="button"
                onClick={() => setInternalForceLetterPreview((v) => !v)}
                className="px-2.5 py-1 rounded-xl text-xs font-medium transition bg-[var(--ms-bg-canvas)] text-[var(--ms-text)] border border-[var(--ms-border)] min-h-[44px] lg:min-h-[30px] cursor-pointer"
              >
                {forceLetterPreview ? 'Volver a Captura Táctil' : 'Ver Hoja Carta'}
              </button>
            )}

            <span className="text-[11px] text-[var(--ms-muted)] mr-1 hidden sm:inline">Margen:</span>
            <div className="inline-flex p-0.5 rounded-full bg-[var(--ms-surface-alt)] border border-[var(--ms-border)]">
              {(['compacto', 'normal', 'amplio'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => handleMarginChange(m)}
                  className={`px-2.5 py-0.5 rounded-full text-[11px] font-medium transition capitalize min-h-[44px] lg:min-h-[26px] cursor-pointer ${
                    activeMargin === m
                      ? 'bg-[var(--ms-primary)] text-[var(--ms-on-primary)] dark:bg-[var(--ms-primary-dark)] dark:text-[var(--ms-on-primary-dark)] font-semibold'
                      : 'text-[var(--ms-muted)] hover:text-[var(--ms-text)]'
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {saveSuccess && (
        <div className="w-full max-w-6xl xl:max-w-7xl mb-2 px-3 py-1.5 bg-emerald-500/12 border border-emerald-500/30 text-emerald-800 dark:text-emerald-200 rounded-xl text-xs font-medium">
          Guardado.
        </div>
      )}

      {/* Hoja de papel blanco virtual — santuario blanco inviolable */}
      <div className="relative w-full max-w-6xl xl:max-w-7xl min-w-0 flex flex-col items-center">
        <div
          id={id}
          data-block="letter_sheet_canvas"
          className={`hc-sheet relative w-full max-w-full min-w-0 overflow-x-auto bg-white text-slate-900 shadow-lg rounded-md border border-slate-200 dark:border-white/15 transition-all ${
            isTouchAdaptive ? 'hc-touch-adaptive p-3 sm:p-5' : MARGIN_CLASSES[activeMargin]
          } ${className} ${isEditingInline ? 'editing-active' : ''}`}
          style={{
            minHeight: 'auto',
            backgroundColor: '#ffffff',
            color: '#0f172a',
          }}
        >
          {children}

          {intercalatedNotes.map((note) => (
            <div
              key={note.id}
              data-block={`intercalated_note_${note.id}`}
              className="my-3 p-2.5 bg-amber-50/80 border-l-4 border-amber-500 rounded text-xs text-amber-950 font-sans shadow-xs"
            >
              <div className="flex items-center justify-between font-semibold text-[10px] text-amber-800 uppercase tracking-wide mb-1">
                <span>Nota aclaratoria</span>
                <span>{note.createdAt.slice(0, 16).replace('T', ' ')}</span>
              </div>
              <div className="text-slate-800 whitespace-pre-wrap">{note.text}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Modal in-app para nota aclaratoria */}
      <OverlayPortal open={noteModalOpen}>
        <div
          className="fixed inset-0 z-[130] flex items-center justify-center bg-black/50 backdrop-blur-[1px] p-4 print:hidden"
          onClick={closeNoteModal}
          role="dialog"
          aria-modal="true"
          aria-labelledby="letter-note-modal-title"
        >
          <div
            ref={noteModalRef}
            tabIndex={-1}
            className="w-full max-w-md rounded-2xl border border-[var(--ms-border)] bg-[var(--ms-surface)] text-[var(--ms-text)] p-5 shadow-2xl space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 id="letter-note-modal-title" className="text-sm font-semibold text-[var(--ms-text)]">
              Agregar nota aclaratoria
            </h3>
            <textarea
              rows={3}
              value={noteDraftText}
              onChange={(e) => setNoteDraftText(e.target.value)}
              placeholder="Redacte la aclaración clínica a anexar al documento…"
              autoFocus
              className="w-full rounded-xl border border-[var(--ms-border)] bg-[var(--ms-bg-canvas)] px-3 py-2 text-xs text-[var(--ms-text)] placeholder:text-[var(--ms-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--ms-primary)]"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={closeNoteModal}
                className="his-btn-secondary !py-1.5 !px-3.5 !text-xs !min-h-[44px] lg:!min-h-[36px]"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={confirmAddIntercalatedNote}
                disabled={!noteDraftText.trim()}
                className="his-btn-primary !py-1.5 !px-3.5 !text-xs !min-h-[44px] lg:!min-h-[36px] disabled:opacity-50"
              >
                Agregar nota
              </button>
            </div>
          </div>
        </div>
      </OverlayPortal>
    </div>
  );
}
