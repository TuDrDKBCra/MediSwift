import { useState, useEffect, useCallback, type ReactNode } from 'react';
import { FileText, Smartphone, Tablet, Edit3, Check, Plus, Scissors } from 'lucide-react';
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

export type LetterMargin = 'compacto' | 'normal' | 'amplio';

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
  compacto: 'p-2 sm:p-4 md:p-5',   // ~8mm - 12mm
  normal: 'p-3 sm:p-5 md:p-8',     // ~12mm - 20mm
  amplio: 'p-4 sm:p-8 md:p-11',    // ~15mm - 25mm
};

/**
 * LetterSheetCanvas — Lienzo de Papel Blanco Tamaño Carta Proporcional (NOM-004 / NOM-024)
 * Soporta edición selectiva post-llenado sobre nodos [data-fk] y bloques [data-block],
 * inserción de notas clínicas intercaladas, saltos de página y ajuste de márgenes,
 * conectándolo transaccionalmente a clinicalDocumentsService.ts sin pérdida de datos.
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

  // Rehidratar desde IndexedDB y reaccionar al cambio de sede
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

  const [forceLetterPreview, setForceLetterPreview] = useState(false);
  const isTouchAdaptive = (device.isMobile || (device.isTablet && device.orientation === 'portrait')) && !forceLetterPreview;
  const activeMargin = controlledMargin || internalMargin;

  const handleMarginChange = (m: LetterMargin) => {
    if (onChangeMargin) {
      onChangeMargin(m);
    } else {
      setInternalMargin(m);
      try {
        const tid = tenantService.getActiveTenant().id;
        localStorage.setItem(`mediswift_letter_margin:${tid}`, m);
        localStorage.setItem('mediswift_letter_margin', m);
        void idbSetSetting(`mediswift_letter_margin:${tid}`, m);
      } catch {}
    }
  };

  // Alternar modo de edición inline sobre [data-fk] y [data-block]
  const toggleInlineEdit = useCallback(async () => {
    const sheetEl = document.getElementById(id);
    if (!sheetEl) return;

    if (isEditingInline) {
      // Guardar y Finalizar
      setIsSaving(true);
      try {
        const nowIso = new Date().toISOString();
        const collectedValues: Record<string, unknown> = {};
        const collectedProvenance: Record<string, FieldProvenance> = {};

        const fkNodes = sheetEl.querySelectorAll<HTMLElement>('[data-fk], .editable-clinical-data');
        fkNodes.forEach((node) => {
          const fk = node.getAttribute('data-fk') || node.getAttribute('data-field-key') || node.id;
          if (!fk) return;
          // Proteger contra sobreescritura con innerText vacío en controles de formulario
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
            // Si el nodo contenedor envuelve un input/textarea/select, leer del control hijo en vez de label+innerText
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

        // Recolectar bloques y orden
        const blockEdits: Record<string, any[]> = {};
        const sectionOrder: string[] = [];
        sheetEl.querySelectorAll<HTMLElement>('.as-sec[data-block]').forEach((s) => {
          const bid = s.getAttribute('data-block');
          if (bid) sectionOrder.push(bid);
        });

        sheetEl.querySelectorAll<HTMLElement>('.as-block-body[data-block]').forEach((b) => {
          const bid = b.getAttribute('data-block');
          if (bid) {
            blockEdits[bid] = [{
              fieldId: bid,
              action: 'replace',
              text: (b.innerText || '').trim(),
              at: nowIso,
              byUid: actor?.uid || '',
              byName: actor?.name || 'Médico Editor',
            }];
          }
        });

        const overlayData: ClinicalDocumentOverlay = {
          blockEdits,
          intercalatedNotes,
          sectionOrder,
          marginPreset: activeMargin === 'compacto' ? 'compact' : activeMargin === 'amplio' ? 'normal' : 'normal',
        };

        // Si hay patientId e institutionId, persistir en Firestore mediante clinicalDocumentsService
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
        sheetEl.querySelectorAll<HTMLElement>('[data-fk], .editable-clinical-data, .as-block-body[data-block]').forEach((node) => {
          if (node.getAttribute('data-canvas-editable') === '1') {
            node.contentEditable = 'false';
            node.removeAttribute('data-canvas-editable');
          }
        });
      }
    } else {
      // Activar edición solo sobre nodos de texto estático (nunca sobre inputs/wrappers de formulario React)
      setIsEditingInline(true);
      sheetEl.querySelectorAll<HTMLElement>('[data-fk], .editable-clinical-data, .as-block-body[data-block]').forEach((node) => {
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

  // Insertar Nota Aclaratoria (modal in-app sin prompt nativo)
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
      {/* Barra de control de márgenes, adaptación táctil y edición de post-llenado */}
      {showMarginControls && (
        <div className="w-full max-w-6xl xl:max-w-7xl mb-2 flex flex-wrap items-center justify-between gap-2 px-2.5 py-1.5 bg-slate-200/80 dark:bg-slate-800/80 rounded-lg text-xs print:hidden">
          <div className="flex items-center gap-2 font-medium text-slate-700 dark:text-slate-300">
            <FileText className="w-3.5 h-3.5 text-[#1F4E79] dark:text-blue-400" />
            <span>Hoja Clínica Blanca</span>
            {(device.isMobile || device.isTablet) && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-mdc-blue/15 text-mdc-blue dark:bg-teal-500/20 dark:text-teal-300">
                {device.isMobile ? (
                  <>
                    <Smartphone className="w-3 h-3" />
                    <span>Adaptada a Móvil</span>
                  </>
                ) : (
                  <>
                    <Tablet className="w-3 h-3" />
                    <span>Adaptada a Tablet</span>
                  </>
                )}
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            {enableInlineEdit && (
              <>
                <button
                  type="button"
                  onClick={toggleInlineEdit}
                  disabled={isSaving}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-bold transition shadow-2xs ${
                    isEditingInline
                      ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                      : 'bg-white dark:bg-slate-900 text-sky-700 dark:text-sky-300 border border-sky-300 dark:border-sky-700 hover:bg-sky-50 dark:hover:bg-sky-950/40'
                  }`}
                >
                  {isEditingInline ? (
                    <>
                      <Check className="w-3 h-3" />
                      <span>{isSaving ? 'Guardando...' : 'Guardar'}</span>
                    </>
                  ) : (
                    <>
                      <Edit3 className="w-3 h-3" />
                      <span>Desbloquear y Editar</span>
                    </>
                  )}
                </button>

                {isEditingInline && (
                  <button
                    type="button"
                    onClick={addIntercalatedNote}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-bold bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-200 border border-amber-300 dark:border-amber-700 transition hover:bg-amber-100"
                  >
                    <Plus className="w-3 h-3" />
                    <span>+ Nota aclaratoria</span>
                  </button>
                )}
              </>
            )}

            {(device.isMobile || (device.isTablet && device.orientation === 'portrait')) && (
              <button
                type="button"
                onClick={() => setForceLetterPreview((v) => !v)}
                className="px-2.5 py-1 rounded-md text-[11px] font-bold transition bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700 shadow-2xs"
              >
                {forceLetterPreview ? 'Volver a Captura Táctil' : 'Ver Hoja Carta'}
              </button>
            )}
            <span className="text-[11px] text-slate-500 mr-1 hidden sm:inline">Margen:</span>
            {(['compacto', 'normal', 'amplio'] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => handleMarginChange(m)}
                className={`px-2 py-0.5 rounded text-[11px] font-bold transition capitalize ${
                  activeMargin === m
                    ? 'bg-mdc-blue text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-300 dark:hover:bg-slate-700'
                }`}
              >
                {m}
              </button>
            ))}
          </div>
        </div>
      )}

      {saveSuccess && (
        <div className="w-full max-w-6xl xl:max-w-7xl mb-2 px-3 py-1.5 bg-emerald-100 dark:bg-emerald-950/60 border border-emerald-400 dark:border-emerald-700 text-emerald-800 dark:text-emerald-200 rounded text-xs font-semibold">
          Guardado.
        </div>
      )}

      {/* Hoja de papel blanco virtual con sombra */}
      <div className="relative w-full max-w-6xl xl:max-w-7xl min-w-0 flex flex-col items-center">
        <div
          id={id}
          data-block="letter_sheet_canvas"
          className={`hc-sheet relative w-full max-w-full min-w-0 overflow-x-auto bg-white text-slate-900 shadow-xl rounded-md border border-slate-300 dark:border-slate-700 transition-all ${
            isTouchAdaptive ? 'hc-touch-adaptive p-3 sm:p-5' : MARGIN_CLASSES[activeMargin]
          } ${className} ${isEditingInline ? 'editing-active' : ''}`}
          style={{
            minHeight: 'auto',
          }}
        >
          {children}

          {/* Renderizado reactivo de notas intercaladas dinámicas */}
          {intercalatedNotes.map((note) => (
            <div
              key={note.id}
              data-block={`intercalated_note_${note.id}`}
              className="my-3 p-2.5 bg-amber-50/80 border-l-4 border-amber-500 rounded text-xs text-amber-950 font-sans shadow-xs"
            >
              <div className="flex items-center justify-between font-bold text-[10px] text-amber-800 uppercase tracking-wide mb-1">
                <span>Nota aclaratoria</span>
                <span>{note.createdAt.slice(0, 16).replace('T', ' ')}</span>
              </div>
              <div className="text-slate-800 whitespace-pre-wrap">{note.text}</div>
            </div>
          ))}
        </div>
      </div>
      {/* Modal in-app para nota aclaratoria */}
      {noteModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 print:hidden"
          onClick={() => setNoteModalOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-4 shadow-xl space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              Agregar nota aclaratoria
            </h3>
            <textarea
              rows={3}
              value={noteDraftText}
              onChange={(e) => setNoteDraftText(e.target.value)}
              placeholder="Redacte la aclaración clínica a anexar al documento..."
              autoFocus
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setNoteModalOpen(false)}
                className="px-3 py-1.5 rounded-md text-xs font-semibold border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={confirmAddIntercalatedNote}
                disabled={!noteDraftText.trim()}
                className="px-3 py-1.5 rounded-md text-xs font-semibold bg-[#0B2F64] text-white hover:bg-[#1F4E79] disabled:opacity-50"
              >
                Agregar nota
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
