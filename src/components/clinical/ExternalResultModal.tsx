import React, { useState } from 'react';
import { X, Save, FileText, AlertCircle } from 'lucide-react';
import type { Theme } from '../../types';
import { doc, setDoc, serverTimestamp } from 'firebase/firestore';
import { uploadBytes, getDownloadURL, ref } from 'firebase/storage';
import { storage } from '../../lib/firebase';
import { tenantService } from '../../services/tenantService';
import { tenantDatabaseBridge } from '../../services/tenantDatabaseBridge';
import { normalizeInstitutionId } from '../../services/tenantStorage';

interface Props {
  patientId: string;
  patientName: string;
  actorName: string;
  theme: Theme;
  onClose: () => void;
  onSuccess: () => void;
}

export function ExternalResultModal({ patientId, patientName, actorName, theme, onClose, onSuccess }: Props) {
  const [type, setType] = useState<'laboratorio' | 'imagenologia'>('laboratorio');
  const [studyName, setStudyName] = useState('');
  const [params, setParams] = useState<{ name: string; value: string; ref: string }[]>([]);
  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const addParam = () => setParams([...params, { name: '', value: '', ref: '' }]);
  const updateParam = (i: number, field: 'name' | 'value' | 'ref', val: string) => {
    const next = [...params];
    next[i][field] = val;
    setParams(next);
  };
  const removeParam = (i: number) => setParams(params.filter((_, idx) => idx !== i));

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErrorMsg(null);
    try {
      const tenant = tenantService.getActiveTenant();
      const instId = normalizeInstitutionId(tenant.id);
      const targetDb = tenantDatabaseBridge.getFirestoreForTenant(tenant);
      const attachments: { url: string; name: string }[] = [];

      if (file) {
        const isDicomOrZip = /\.(dcm|dicom|zip)$/i.test(file.name);
        const safeName = file.name.replace(/[^\w.\-]+/g, '_');
        const storagePath = isDicomOrZip
          ? tenantDatabaseBridge.getStorageDicomPath(instId, `${patientId}/${Date.now()}_${safeName}`)
          : tenantDatabaseBridge.getStoragePatientPath(
              instId,
              patientId,
              `auxiliares/${Date.now()}_${safeName}`,
            );
        const contentType = isDicomOrZip
          ? /\.zip$/i.test(file.name)
            ? 'application/zip'
            : 'application/dicom'
          : file.type || (/\.pdf$/i.test(file.name) ? 'application/pdf' : 'image/jpeg');
        const fileRef = ref(storage, storagePath);
        await uploadBytes(fileRef, file, { contentType });
        const url = await getDownloadURL(fileRef);
        attachments.push({ url, name: file.name });
      }

      let resultsText = 'Resultados Paramétricos:\n\n';
      params.forEach((p) => {
        if (p.name) resultsText += `- ${p.name}: ${p.value} (Ref: ${p.ref})\n`;
      });
      if (params.length === 0) resultsText = 'Resultado adjunto o sin parámetros discretos.';

      const reqId = crypto.randomUUID();
      const colName = tenantDatabaseBridge.getCollectionNamespace('auxiliary_requests', instId);
      await setDoc(doc(targetDb, colName, reqId), {
        id: reqId,
        tenantId: instId,
        clinicId: instId,
        institutionId: instId,
        patientId,
        patientNombre: patientName,
        type,
        studies: [studyName.trim() || 'Estudio Externo'],
        priority: 'rutina',
        status: 'completado',
        isExternal: true,
        requestedBy: actorName,
        completedBy: actorName,
        requestedAt: new Date().toISOString(),
        completedAt: new Date().toISOString(),
        updatedAt: serverTimestamp(),
        resultsText,
        resultAttachments: attachments,
        notes: 'Capturado externamente desde el expediente.',
      });
      onSuccess();
    } catch (err) {
      console.error('[ExternalResultModal] Error al guardar resultado:', err);
      setErrorMsg(
        err instanceof Error
          ? `No se pudo guardar el resultado: ${err.message}`
          : 'Error al subir o guardar el resultado externo. Verifica el archivo y tus permisos.',
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[999] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in">
      <div className={`rounded-2xl shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto ${theme.panel}`}>
        <div className={`sticky top-0 z-10 flex justify-between items-center p-4 border-b ${theme.border} ${theme.panel}`}>
          <h3 className={`font-bold text-lg flex items-center gap-2 ${theme.text}`}>
            <FileText className="w-5 h-5 text-mdc-teal" />
            Capturar Resultado Externo
          </h3>
          <button type="button" onClick={onClose} className="cursor-pointer">
            <X className={`w-5 h-5 ${theme.muted}`} />
          </button>
        </div>
        <form onSubmit={handleSave} className="p-4 space-y-4">
          {errorMsg && (
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200 text-xs font-semibold flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className={`block text-xs font-bold mb-1 ${theme.muted}`}>Tipo de Estudio</label>
              <select
                value={type}
                onChange={(e) => setType(e.target.value as 'laboratorio' | 'imagenologia')}
                className={`w-full border rounded-lg p-2 text-sm ${theme.panelAlt} ${theme.border} ${theme.text}`}
              >
                <option value="laboratorio">Laboratorio Clínico</option>
                <option value="imagenologia">Imagenología (Rayos X, etc.)</option>
              </select>
            </div>
            <div>
              <label className={`block text-xs font-bold mb-1 ${theme.muted}`}>Nombre del Estudio</label>
              <input
                required
                value={studyName}
                onChange={(e) => setStudyName(e.target.value)}
                placeholder="Ej. Biometría hemática o Rx Tórax PA"
                className={`w-full border rounded-lg p-2 text-sm ${theme.panelAlt} ${theme.border} ${theme.text}`}
              />
            </div>
          </div>

          <div>
            <div className="flex justify-between items-center mb-2">
              <label className={`text-xs font-bold ${theme.muted}`}>Valores Paramétricos</label>
              <button
                type="button"
                onClick={addParam}
                className="text-xs font-bold text-mdc-blue dark:text-sky-400 cursor-pointer"
              >
                + Añadir Valor
              </button>
            </div>
            {params.map((p, i) => (
              <div key={i} className="flex gap-2 mb-2 items-center">
                <input
                  placeholder="Parámetro (ej. Glucosa)"
                  value={p.name}
                  onChange={(e) => updateParam(i, 'name', e.target.value)}
                  className={`flex-1 border rounded-lg p-2 text-sm ${theme.panelAlt} ${theme.border} ${theme.text}`}
                />
                <input
                  placeholder="Valor"
                  value={p.value}
                  onChange={(e) => updateParam(i, 'value', e.target.value)}
                  className={`w-24 border rounded-lg p-2 text-sm ${theme.panelAlt} ${theme.border} ${theme.text}`}
                />
                <input
                  placeholder="Referencia"
                  value={p.ref}
                  onChange={(e) => updateParam(i, 'ref', e.target.value)}
                  className={`w-32 border rounded-lg p-2 text-sm hidden md:block ${theme.panelAlt} ${theme.border} ${theme.text}`}
                />
                <button
                  type="button"
                  onClick={() => removeParam(i)}
                  className="text-red-500 hover:text-red-700 p-1 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            ))}
            {params.length === 0 && (
              <p className={`text-xs italic ${theme.muted}`}>
                Sin valores específicos. Puedes adjuntar solo el PDF o imagen.
              </p>
            )}
          </div>

          <div>
            <label className={`block text-xs font-bold mb-1 ${theme.muted}`}>
              Adjuntar Archivo (PDF, Imagen o DICOM/ZIP)
            </label>
            <input
              type="file"
              accept=".pdf,image/*,.dcm,.dicom,.zip"
              onChange={(e) => setFile(e.target.files?.[0] || null)}
              className={`w-full text-sm ${theme.text}`}
            />
          </div>

          <div className="pt-4 flex justify-end gap-2 border-t mt-4 border-slate-200 dark:border-slate-700">
            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              className={`px-4 py-2 rounded-lg font-bold text-sm ${theme.muted} hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer`}
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-4 py-2 rounded-lg bg-mdc-teal hover:bg-teal-600 text-white font-bold text-sm flex items-center gap-2 cursor-pointer"
            >
              {loading ? (
                'Guardando...'
              ) : (
                <>
                  <Save className="w-4 h-4" /> Guardar Resultado
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
