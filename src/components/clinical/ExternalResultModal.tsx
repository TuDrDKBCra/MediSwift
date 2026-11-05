import React, { useState } from 'react';
import { X, Upload, Save, FileText } from 'lucide-react';
import type { Theme } from '../../types';
import { doc, setDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { uploadBytes, getDownloadURL, ref } from 'firebase/storage';
import { storage } from '../../lib/firebase';
import { tenantService } from '../../services/tenantService';
import { tenantDatabaseBridge } from '../../services/tenantDatabaseBridge';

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
  const [params, setParams] = useState<{name: string; value: string; ref: string}[]>([]);
  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);

  const addParam = () => setParams([...params, { name: '', value: '', ref: '' }]);
  const updateParam = (i: number, field: 'name'|'value'|'ref', val: string) => {
    const next = [...params];
    next[i][field] = val;
    setParams(next);
  };
  const removeParam = (i: number) => setParams(params.filter((_, idx) => idx !== i));

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      let attachments: { url: string; name: string }[] = [];
      if (file) {
        const fileRef = ref(storage, `patients/${patientId}/external_labs/${Date.now()}_${file.name}`);
        await uploadBytes(fileRef, file);
        const url = await getDownloadURL(fileRef);
        attachments.push({ url, name: file.name });
      }

      let resultsText = 'Resultados Paramétricos:\n\n';
      params.forEach(p => {
        if (p.name) resultsText += `- ${p.name}: ${p.value} (Ref: ${p.ref})\n`;
      });
      if (params.length === 0) resultsText = 'Resultado adjunto o sin parámetros discretos.';

      const reqId = crypto.randomUUID();
      const tenant = tenantService.getActiveTenant();
      const colName = tenantDatabaseBridge.getCollectionNamespace('auxiliary_requests', tenant);
      await setDoc(doc(db, colName, reqId), {
        tenantId: tenant.id,
        clinicId: tenant.id,
        patientId,
        patientNombre: patientName,
        type,
        studies: [studyName || 'Estudio Externo'],
        priority: 'rutina',
        status: 'completado',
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
      console.error(err);
      console.error('Error al guardar el resultado.');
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
          <button onClick={onClose}><X className={`w-5 h-5 ${theme.muted}`} /></button>
        </div>
        <form onSubmit={handleSave} className="p-4 space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className={`block text-xs font-bold mb-1 ${theme.muted}`}>Tipo de Estudio</label>
              <select value={type} onChange={e => setType(e.target.value as any)} className={`w-full border rounded-lg p-2 text-sm ${theme.panelAlt} ${theme.border} ${theme.text}`}>
                <option value="laboratorio">Laboratorio Clínico</option>
                <option value="imagenologia">Imagenología (Rayos X, etc)</option>
              </select>
            </div>
            <div>
              <label className={`block text-xs font-bold mb-1 ${theme.muted}`}>Nombre del Estudio</label>
              <input required value={studyName} onChange={e => setStudyName(e.target.value)} placeholder="Nombre del estudio o análisis" className={`w-full border rounded-lg p-2 text-sm ${theme.panelAlt} ${theme.border} ${theme.text}`} />
            </div>
          </div>

          <div>
            <div className="flex justify-between items-center mb-2">
              <label className={`text-xs font-bold ${theme.muted}`}>Valores Paramétricos</label>
              <button type="button" onClick={addParam} className="text-xs font-bold text-mdc-blue">+ Añadir Valor</button>
            </div>
            {params.map((p, i) => (
              <div key={i} className="flex gap-2 mb-2 items-center">
                <input placeholder="Nombre del parámetro analítico" value={p.name} onChange={e => updateParam(i, 'name', e.target.value)} className={`flex-1 border rounded-lg p-2 text-sm ${theme.panelAlt} ${theme.border} ${theme.text}`} />
                <input placeholder="Resultado" value={p.value} onChange={e => updateParam(i, 'value', e.target.value)} className={`w-24 border rounded-lg p-2 text-sm ${theme.panelAlt} ${theme.border} ${theme.text}`} />
                <input placeholder="Referencia" value={p.ref} onChange={e => updateParam(i, 'ref', e.target.value)} className={`w-32 border rounded-lg p-2 text-sm hidden md:block ${theme.panelAlt} ${theme.border} ${theme.text}`} />
                <button type="button" onClick={() => removeParam(i)} className="text-red-500 hover:text-red-700 p-1"><X className="w-4 h-4"/></button>
              </div>
            ))}
            {params.length === 0 && <p className={`text-xs italic ${theme.muted}`}>Sin valores específicos. Puedes adjuntar solo el PDF.</p>}
          </div>

          <div>
            <label className={`block text-xs font-bold mb-1 ${theme.muted}`}>Adjuntar Archivo (PDF, Imagen)</label>
            <input type="file" accept=".pdf,image/*" onChange={e => setFile(e.target.files?.[0] || null)} className={`w-full text-sm ${theme.text}`} />
          </div>

          <div className="pt-4 flex justify-end gap-2 border-t mt-4 border-slate-200 dark:border-slate-700">
            <button type="button" onClick={onClose} disabled={loading} className={`px-4 py-2 rounded-lg font-bold text-sm ${theme.muted} hover:bg-slate-100 dark:hover:bg-slate-800`}>Cancelar</button>
            <button type="submit" disabled={loading} className="px-4 py-2 rounded-lg bg-mdc-teal hover:bg-teal-600 text-white font-bold text-sm flex items-center gap-2">
              {loading ? 'Guardando...' : <><Save className="w-4 h-4"/> Guardar Resultado</>}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
