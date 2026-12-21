import { useRef, useState } from 'react';
import type { Theme } from '../types';
import type { FormatTemplate } from '../types/settings';
import type { PdfFieldBinding } from '../utils/informeHcMap';
import { HisPanel } from '../components/ui/HisPanel';
import { useInsurerFormats } from '../hooks/useInsurerFormats';
import { PdfFormFieldEditor } from '../components/insurance/PdfFormFieldEditor';
import { InsuranceTemplateAdminView } from '../components/insurance/InsuranceTemplateAdminView';
import { InsurerEnginePanel } from '../components/insurance/engine/InsurerEnginePanel';
import { Shield, Plus, Upload, Download, Trash2, Pencil, FileText, Settings2 } from '../constants/icons';
import { Check } from 'lucide-react';
import { getBlob, ref as storageRef } from 'firebase/storage';
import { storage } from '../lib/firebase';
import { FOCUS_RING } from '../components/insurance/engine/focus';

interface Props {
  theme: Theme;
  onNotify: (text: string, type?: 'success' | 'error') => void;
}

export function AseguradorasAdminView({ theme, onNotify }: Props) {
  const {
    insurers,
    loading,
    addInsurer,
    removeInsurer,
    renameInsurer,
    updateFormatName,
    addFormat,
    removeFormat,
    removeFormatFile,
    uploadTemplate,
    uploadPdfBytes,
  } = useInsurerFormats(true);
  const [selectedId, setSelectedId] = useState<string>('');
  const [newFormatName, setNewFormatName] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editingInsurerId, setEditingInsurerId] = useState<string | null>(null);
  const [editingInsurerName, setEditingInsurerName] = useState('');
  const [uploading, setUploading] = useState<string | null>(null);
  const [isAddingInsurer, setIsAddingInsurer] = useState(false);
  const [newInsurerName, setNewInsurerName] = useState('');
  const [newInsurerFormat, setNewInsurerFormat] = useState('Informe médico');
  const [creatingInsurer, setCreatingInsurer] = useState(false);
  const pdfRef = useRef<HTMLInputElement>(null);
  const docxRef = useRef<HTMLInputElement>(null);
  const hcRef = useRef<HTMLInputElement>(null);
  const [uploadTarget, setUploadTarget] = useState<{ insurerId: string; formatId: string; kind: 'pdf' | 'docx' | 'hc' } | null>(null);
  const [editor, setEditor] = useState<{
    format: FormatTemplate;
    bytes: Uint8Array;
    map: PdfFieldBinding[];
  } | null>(null);
  const [savingMap, setSavingMap] = useState(false);
  const [subTab, setSubTab] = useState<'formats' | 'dynamic' | 'engine'>('formats');

  const selected = insurers.find((i) => i.id === (selectedId || insurers[0]?.id)) ?? insurers[0];

  const handleUpload = async (file: File | undefined) => {
    if (!file || !uploadTarget || !selected) return;
    const ext = uploadTarget.kind === 'pdf' ? '.pdf' : '.docx';
    if (!file.name.toLowerCase().endsWith(ext)) {
      onNotify(`Seleccione un archivo ${uploadTarget.kind === 'pdf' ? 'PDF' : 'Word (.docx)'}`, 'error');
      return;
    }
    const key = `${uploadTarget.formatId}-${uploadTarget.kind}`;
    setUploading(key);
    try {
      await uploadTemplate(selected.id, uploadTarget.formatId, file, uploadTarget.kind);
      onNotify(`Plantilla ${uploadTarget.kind.toUpperCase()} cargada`);
      if (uploadTarget.kind === 'pdf') {
        const buf = new Uint8Array(await file.arrayBuffer());
        const fmt =
          selected.formatos.find((f) => f.id === uploadTarget.formatId) ||
          ({ id: uploadTarget.formatId, nombre: file.name } as FormatTemplate);
        setEditor({
          format: { ...fmt, pdfFileName: file.name },
          bytes: buf,
          map: (fmt.fieldMap || []) as PdfFieldBinding[],
        });
      }
    } catch {
      onNotify('Error al subir el archivo. Verifique Firebase Storage.', 'error');
    } finally {
      setUploading(null);
      setUploadTarget(null);
      if (pdfRef.current) pdfRef.current.value = '';
      if (docxRef.current) docxRef.current.value = '';
      if (hcRef.current) hcRef.current.value = '';
    }
  };

  const triggerUpload = (formatId: string, kind: 'pdf' | 'docx' | 'hc') => {
    if (!selected) return;
    setUploadTarget({ insurerId: selected.id, formatId, kind });
    if (kind === 'pdf') pdfRef.current?.click();
    else if (kind === 'docx') docxRef.current?.click();
    else hcRef.current?.click();
  };

  return (
    <div className="max-w-5xl space-y-6">
      {/* Selector Unificado de Gestión de Plantillas */}
      <div className="grid grid-cols-3 sm:flex sm:flex-wrap items-stretch gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
        <button
          type="button"
          onClick={() => setSubTab('formats')}
          aria-pressed={subTab === 'formats'}
          className={`${FOCUS_RING} flex items-center justify-center gap-1 sm:gap-2 px-2 sm:px-4 py-2.5 min-h-[44px] rounded-xl text-xs font-bold transition shadow-xs ${
            subTab === 'formats'
              ? 'bg-mdc-blue text-white shadow-sm'
              : `${theme.panel} ${theme.text} hover:bg-slate-100 dark:hover:bg-slate-800 border ${theme.border}`
          }`}
        >
          <FileText className={`w-4 h-4 ${subTab === 'formats' ? 'text-emerald-300' : 'text-emerald-600 dark:text-emerald-400'}`} aria-hidden="true" />
          <span className="sm:hidden" aria-hidden="true">Formatos</span>
          <span className="sr-only sm:not-sr-only">Aseguradoras y Formatos Oficiales</span>
          {subTab === 'formats' ? <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" /> : null}
        </button>
        <button
          type="button"
          onClick={() => setSubTab('dynamic')}
          aria-pressed={subTab === 'dynamic'}
          className={`${FOCUS_RING} flex items-center justify-center gap-1 sm:gap-2 px-2 sm:px-4 py-2.5 min-h-[44px] rounded-xl text-xs font-bold transition shadow-xs ${
            subTab === 'dynamic'
              ? 'bg-mdc-blue text-white shadow-sm'
              : `${theme.panel} ${theme.text} hover:bg-slate-100 dark:hover:bg-slate-800 border ${theme.border}`
          }`}
        >
          <Settings2 className={`w-4 h-4 ${subTab === 'dynamic' ? 'text-cyan-300' : 'text-cyan-700 dark:text-cyan-400'}`} aria-hidden="true" />
          <span className="sm:hidden" aria-hidden="true">Editor</span>
          <span className="sr-only sm:not-sr-only">Editor de Plantillas y Mapeos Dinámicos</span>
          {subTab === 'dynamic' ? <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" /> : null}
        </button>
        <button
          type="button"
          onClick={() => setSubTab('engine')}
          aria-pressed={subTab === 'engine'}
          className={`${FOCUS_RING} flex items-center justify-center gap-1 sm:gap-2 px-2 sm:px-4 py-2.5 min-h-[44px] rounded-xl text-xs font-bold transition shadow-xs ${
            subTab === 'engine'
              ? 'bg-mdc-blue text-white shadow-sm'
              : `${theme.panel} ${theme.text} hover:bg-slate-100 dark:hover:bg-slate-800 border ${theme.border}`
          }`}
        >
          <Shield className={`w-4 h-4 ${subTab === 'engine' ? 'text-amber-300' : 'text-amber-700 dark:text-amber-400'}`} aria-hidden="true" />
          <span className="sm:hidden" aria-hidden="true">Motor</span>
          <span className="sr-only sm:not-sr-only">Motor de Plantillas y Mapeo</span>
          {subTab === 'engine' ? <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" /> : null}
        </button>
      </div>

      {subTab === 'engine' && <InsurerEnginePanel theme={theme} onNotify={onNotify} />}

      {subTab === 'dynamic' && (
        <InsuranceTemplateAdminView theme={theme} onNotify={onNotify} />
      )}

      {subTab === 'formats' && (
        <>
          <input
            ref={pdfRef}
            type="file"
            accept=".pdf,application/pdf"
            className="hidden"
            onChange={(e) => handleUpload(e.target.files?.[0])}
          />
          <input
            ref={docxRef}
            type="file"
            accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
            className="hidden"
            onChange={(e) => handleUpload(e.target.files?.[0])}
          />
          <input
            ref={hcRef}
            type="file"
            accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
            className="hidden"
            onChange={(e) => handleUpload(e.target.files?.[0])}
          />

          <HisPanel
            title="Administración de plantillas (Seguros)"
            subtitle="Agregue formatos con el nombre que usted elija. Puede quitar el PDF o el Word de cada formato por separado."
          >
        {loading ? (
          <p className={theme.muted}>Cargando configuración…</p>
        ) : (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <span className={`text-xs font-bold uppercase tracking-wide ${theme.muted}`}>
                Catálogo de Aseguradoras y Convenios
              </span>
              <button
                type="button"
                onClick={() => setIsAddingInsurer((v) => !v)}
                className="his-btn-secondary text-xs flex items-center gap-1.5"
              >
                <Plus className="w-3.5 h-3.5" />
                {isAddingInsurer ? 'Cancelar' : 'Nueva aseguradora o convenio'}
              </button>
            </div>

            {isAddingInsurer && (
              <div className={`p-4 rounded-xl border mb-5 ${theme.panelAlt} space-y-3`}>
                <h4 className="text-xs font-bold uppercase tracking-wider text-mdc-blue">
                  Registrar nueva aseguradora o convenio
                </h4>
                <div className="grid sm:grid-cols-2 gap-2">
                  <label className="block">
                    <span className={`text-[11px] font-bold uppercase block mb-1 ${theme.muted}`}>Nombre de la aseguradora o convenio *</span>
                    <input
                      value={newInsurerName}
                      onChange={(e) => setNewInsurerName(e.target.value)}
                      placeholder=""
                      className={`w-full px-3 py-2 rounded-lg border text-sm ${theme.input}`}
                      aria-label="Nombre de la nueva aseguradora"
                    />
                  </label>
                  <label className="block">
                    <span className={`text-[11px] font-bold uppercase block mb-1 ${theme.muted}`}>Nombre del formato inicial</span>
                    <input
                      value={newInsurerFormat}
                      onChange={(e) => setNewInsurerFormat(e.target.value)}
                      placeholder=""
                      className={`w-full px-3 py-2 rounded-lg border text-sm ${theme.input}`}
                      aria-label="Nombre del formato inicial"
                    />
                  </label>
                </div>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setIsAddingInsurer(false);
                      setNewInsurerName('');
                    }}
                    className="his-btn-secondary text-xs"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    disabled={!newInsurerName.trim() || creatingInsurer}
                    onClick={async () => {
                      setCreatingInsurer(true);
                      try {
                        await addInsurer(newInsurerName, newInsurerFormat);
                        onNotify(`Aseguradora "${newInsurerName.trim()}" agregada`);
                        setNewInsurerName('');
                        setIsAddingInsurer(false);
                      } catch (err: unknown) {
                        const msg = err instanceof Error ? err.message : 'Error al agregar';
                        onNotify(msg, 'error');
                      } finally {
                        setCreatingInsurer(false);
                      }
                    }}
                    className="his-btn-primary text-xs"
                  >
                    {creatingInsurer ? 'Guardando…' : 'Crear aseguradora / convenio'}
                  </button>
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mb-5">
              {insurers.map((a) => (
                <button
                  key={a.id}
                  type="button"
                  onClick={() => setSelectedId(a.id)}
                  aria-pressed={selected?.id === a.id}
                  className={`${FOCUS_RING} p-3 rounded-lg border text-left text-sm transition min-h-[44px] ${
                    selected?.id === a.id ? 'border-mdc-blue border-2 bg-blue-50 dark:bg-slate-700' : `${theme.panel} hover:border-mdc-teal`
                  }`}
                >
                  <Shield className="w-4 h-4 text-mdc-blue mb-1" strokeWidth={1.75} aria-hidden="true" />
                  <div className="font-bold flex items-center gap-1.5">{selected?.id === a.id ? <Check className="w-3.5 h-3.5 text-mdc-blue shrink-0" aria-hidden="true" /> : null}<span>{a.nombre}</span></div>
                  <div className={`text-[10px] ${theme.muted}`}>{a.formatos.length} formatos</div>
                </button>
              ))}
            </div>

            {selected && (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                  {editingInsurerId === selected.id ? (
                    <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[260px]">
                      <input
                        value={editingInsurerName}
                        onChange={(e) => setEditingInsurerName(e.target.value)}
                        className={`flex-1 min-w-[180px] px-2.5 py-1.5 border rounded-lg text-sm font-semibold ${theme.input}`}
                        aria-label="Nombre de la aseguradora en Historia Clínica"
                      />
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await renameInsurer(selected.id, editingInsurerName);
                            setEditingInsurerId(null);
                            onNotify('Nombre en Historia Clínica actualizado');
                          } catch (err: unknown) {
                            onNotify(err instanceof Error ? err.message : 'Error al renombrar', 'error');
                          }
                        }}
                        className="his-btn-primary text-xs"
                      >
                        Guardar
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingInsurerId(null)}
                        className="his-btn-secondary text-xs"
                      >
                        Cancelar
                      </button>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2">
                      <h3 className={`font-bold ${theme.text}`}>Formatos — {selected.nombre}</h3>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingInsurerId(selected.id);
                          setEditingInsurerName(selected.nombre);
                        }}
                        className="text-xs font-semibold text-sky-700 hover:text-sky-900 hover:bg-sky-50 dark:text-sky-300 dark:hover:bg-sky-950/40 px-2 py-1 rounded border border-sky-200 dark:border-sky-800 inline-flex items-center gap-1 transition"
                        title="Modificar cómo aparece el nombre de esta aseguradora dentro de las Historias Clínicas"
                      >
                        <Pencil className="w-3 h-3" />
                        <span>Editar nombre en HC</span>
                      </button>
                    </div>
                  )}
                  {selected && (
                    <div className="flex items-center gap-2">
                      {('qualitas' === selected.id.toLowerCase() || 'chubb' === selected.id.toLowerCase()) && (
                        <span className="text-[11px] font-semibold text-sky-600 bg-sky-50 dark:bg-sky-950/40 px-2 py-0.5 rounded border border-sky-200 dark:border-sky-800">
                          Plantilla oficial protegida
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={async () => {
                          const isFactoryProtected = 'qualitas' === selected.id.toLowerCase() || 'chubb' === selected.id.toLowerCase();
                          if (isFactoryProtected) {
                            alert(`La aseguradora "${selected.nombre}" cuenta con plantilla oficial de fábrica. Para proteger sus coordenadas milimétricas, puedes desactivarla en el panel del motor de aseguradoras sin borrarla.`);
                            return;
                          }
                          if (!confirm(`¿Eliminar la aseguradora "${selected.nombre}" del catálogo?`)) return;
                          try {
                            await removeInsurer(selected.id);
                            onNotify(`Aseguradora "${selected.nombre}" eliminada`);
                          } catch (err: unknown) {
                            const msg = err instanceof Error ? err.message : 'Error al eliminar';
                            onNotify(msg, 'error');
                          }
                        }}
                        className="text-xs font-semibold text-rose-600 hover:text-rose-700 hover:bg-rose-50 dark:hover:bg-rose-950/40 px-2.5 py-1 rounded border border-rose-200 dark:border-rose-800 flex items-center gap-1 transition"
                        title="Eliminar aseguradora del catálogo"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        Eliminar aseguradora
                      </button>
                    </div>
                  )}
                </div>

                <div className="flex flex-col sm:flex-row gap-2 mb-4">
                  <input
                    placeholder=""
                    value={newFormatName}
                    onChange={(e) => setNewFormatName(e.target.value)}
                    className={`flex-1 px-3 py-2 border rounded min-h-[44px] ${theme.input}`}
                    aria-label="Escriba el nombre del nuevo formato"
                  />
                  <button
                    type="button"
                    disabled={!newFormatName.trim()}
                    onClick={async () => {
                      try {
                        await addFormat(selected.id, newFormatName);
                        setNewFormatName('');
                        onNotify('Formato agregado');
                      } catch {
                        onNotify('No se pudo agregar el formato', 'error');
                      }
                    }}
                    className="his-btn-secondary shrink-0"
                  >
                    <Plus className="w-4 h-4" strokeWidth={2} />
                    Agregar
                  </button>
                </div>

                <ul className="space-y-3">
                  {selected.formatos.map((f) => (
                    <li key={f.id} className={`p-4 rounded-lg border ${theme.border}`}>
                      <div className="flex flex-wrap items-center gap-2 mb-3">
                        <FileText className="w-4 h-4 text-mdc-teal shrink-0" strokeWidth={1.75} />
                        {editingId === f.id ? (
                          <>
                            <input
                              value={editName}
                              onChange={(e) => setEditName(e.target.value)}
                              className={`flex-1 min-w-[180px] px-2 py-1 border rounded text-sm ${theme.input}`}
                            />
                            <button
                              type="button"
                              className="text-xs font-bold text-mdc-blue"
                              onClick={async () => {
                                try {
                                  await updateFormatName(selected.id, f.id, editName);
                                  setEditingId(null);
                                  onNotify('Nombre actualizado');
                                } catch {
                                  onNotify('Error al guardar', 'error');
                                }
                              }}
                            >
                              Guardar
                            </button>
                          </>
                        ) : (
                          <>
                            <span className="font-semibold flex-1">{f.nombre}</span>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingId(f.id);
                                setEditName(f.nombre);
                              }}
                              className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-700"
                              title="Editar nombre"
                            >
                              <Pencil className="w-3.5 h-3.5" strokeWidth={1.75} />
                            </button>
                            <button
                              type="button"
                              onClick={async () => {
                                if (!confirm(`¿Eliminar el formato "${f.nombre}"?`)) return;
                                try {
                                  await removeFormat(selected.id, f.id);
                                  onNotify('Formato eliminado');
                                } catch {
                                  onNotify('No se pudo eliminar', 'error');
                                }
                              }}
                              className="p-1 rounded text-red-500 hover:bg-red-50 dark:hover:bg-red-950/40 transition"
                              title="Eliminar formato"
                            >
                              <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                            </button>
                          </>
                        )}
                      </div>

                      <div className="grid sm:grid-cols-3 gap-3">
                        <div className={`p-3 rounded border ${theme.panelAlt}`}>
                          <p className="text-xs font-bold uppercase tracking-wide mb-2">Formato PDF</p>
                          {f.pdfUrl ? (
                            <a
                              href={f.pdfUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-sm text-mdc-blue flex items-center gap-1 mb-2"
                            >
                              <Download className="w-3.5 h-3.5" strokeWidth={1.75} />
                              {f.pdfFileName ?? 'plantilla.pdf'}
                            </a>
                          ) : (
                            <p className={`text-xs mb-2 ${theme.muted}`}>Sin archivo PDF</p>
                          )}
                          <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            disabled={uploading === `${f.id}-pdf`}
                            onClick={() => triggerUpload(f.id, 'pdf')}
                            className="his-btn-secondary text-xs"
                          >
                            <Upload className="w-3.5 h-3.5" strokeWidth={1.75} />
                            {uploading === `${f.id}-pdf` ? 'Subiendo…' : f.pdfUrl ? 'Reemplazar PDF' : 'Adjuntar PDF'}
                          </button>
                          {f.pdfUrl && (
                            <button
                              type="button"
                              className="his-btn-secondary text-xs"
                              onClick={async () => {
                                try {
                                  let buf: Uint8Array;
                                  if (f.pdfStoragePath) {
                                    const blob = await getBlob(storageRef(storage, f.pdfStoragePath));
                                    buf = new Uint8Array(await blob.arrayBuffer());
                                  } else {
                                    const res = await fetch(f.pdfUrl!);
                                    buf = new Uint8Array(await res.arrayBuffer());
                                  }
                                  setEditor({
                                    format: f,
                                    bytes: buf,
                                    map: (f.fieldMap || []) as PdfFieldBinding[],
                                  });
                                } catch {
                                  onNotify('No se pudo abrir el PDF para mapear campos', 'error');
                                }
                              }}
                            >
                              <Settings2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                              Campos y HC
                            </button>
                          )}
                          {f.pdfUrl && (
                            <button
                              type="button"
                              className="text-xs font-bold text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 px-2 py-1.5 rounded min-h-[36px] flex items-center gap-1"
                              onClick={async () => {
                                if (!confirm(`¿Quitar el PDF de "${f.nombre}"?`)) return;
                                try {
                                  await removeFormatFile(selected.id, f.id, 'pdf');
                                  onNotify('PDF eliminado');
                                } catch {
                                  onNotify('No se pudo quitar el PDF', 'error');
                                }
                              }}
                            >
                              <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                              Quitar PDF
                            </button>
                          )}
                          </div>
                        </div>

                        <div className={`p-3 rounded border ${theme.panelAlt}`}>
                          <p className="text-xs font-bold uppercase tracking-wide mb-2">Formato Word (.docx)</p>
                          {f.docxUrl ? (
                            <a
                              href={f.docxUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-sm text-mdc-blue flex items-center gap-1 mb-2"
                            >
                              <Download className="w-3.5 h-3.5" strokeWidth={1.75} />
                              {f.docxFileName ?? 'plantilla.docx'}
                            </a>
                          ) : (
                            <p className={`text-xs mb-2 ${theme.muted}`}>Sin archivo Word</p>
                          )}
                          <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            disabled={uploading === `${f.id}-docx`}
                            onClick={() => triggerUpload(f.id, 'docx')}
                            className="his-btn-secondary text-xs"
                          >
                            <Upload className="w-3.5 h-3.5" strokeWidth={1.75} />
                            {uploading === `${f.id}-docx` ? 'Subiendo…' : f.docxUrl ? 'Reemplazar Word' : 'Adjuntar Word'}
                          </button>
                          {f.docxUrl && (
                            <button
                              type="button"
                              className="text-xs font-bold text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 px-2 py-1.5 rounded min-h-[36px] flex items-center gap-1"
                              onClick={async () => {
                                if (!confirm(`¿Quitar el Word de "${f.nombre}"?`)) return;
                                try {
                                  await removeFormatFile(selected.id, f.id, 'docx');
                                  onNotify('Word eliminado');
                                } catch {
                                  onNotify('No se pudo quitar el Word', 'error');
                                }
                              }}
                            >
                              <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                              Quitar Word
                            </button>
                          )}
                          </div>
                        </div>

                        <div className={`p-3 rounded border ${theme.panelAlt}`}>
                          <p className="text-xs font-bold uppercase tracking-wide mb-2">Historia Clínica (.docx)</p>
                          {f.hcUrl ? (
                            <a
                              href={f.hcUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-sm text-mdc-blue flex items-center gap-1 mb-2"
                            >
                              <Download className="w-3.5 h-3.5" strokeWidth={1.75} />
                              {f.hcFileName ?? 'historia.docx'}
                            </a>
                          ) : (
                            <p className={`text-xs mb-2 ${theme.muted}`}>Sin archivo HC</p>
                          )}
                          <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            disabled={uploading === `${f.id}-hc`}
                            onClick={() => triggerUpload(f.id, 'hc')}
                            className="his-btn-secondary text-xs"
                          >
                            <Upload className="w-3.5 h-3.5" strokeWidth={1.75} />
                            {uploading === `${f.id}-hc` ? 'Subiendo…' : f.hcUrl ? 'Reemplazar HC' : 'Adjuntar HC'}
                          </button>
                          {f.hcUrl && (
                            <button
                              type="button"
                              className="text-xs font-bold text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 px-2 py-1.5 rounded min-h-[36px] flex items-center gap-1"
                              onClick={async () => {
                                if (!confirm(`¿Quitar la Historia Clínica de "${f.nombre}"?`)) return;
                                try {
                                  await removeFormatFile(selected.id, f.id, 'hc');
                                  onNotify('HC eliminada');
                                } catch {
                                  onNotify('No se pudo quitar la HC', 'error');
                                }
                              }}
                            >
                              <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                              Quitar HC
                            </button>
                          )}
                          </div>
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </>
        )}
      </HisPanel>
        </>
      )}

      {editor && selected && (
        <PdfFormFieldEditor
          theme={theme}
          format={editor.format}
          pdfBytes={editor.bytes}
          fieldMap={editor.map}
          saving={savingMap}
          onChangeBytes={(bytes) => setEditor((e) => (e ? { ...e, bytes } : e))}
          onChangeMap={(map) => setEditor((e) => (e ? { ...e, map } : e))}
          onClose={() => setEditor(null)}
          onSave={async () => {
            setSavingMap(true);
            try {
              await uploadPdfBytes(
                selected.id,
                editor.format.id,
                editor.bytes,
                editor.format.pdfFileName || 'plantilla.pdf',
                { fieldMap: editor.map },
              );
              onNotify('Mapa de campos y PDF guardados');
              setEditor(null);
            } catch {
              onNotify('No se pudo guardar el mapa de campos', 'error');
            } finally {
              setSavingMap(false);
            }
          }}
        />
      )}
    </div>
  );
}