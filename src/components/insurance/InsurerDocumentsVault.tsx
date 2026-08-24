import { useState } from 'react';
import type { Patient, Theme } from '../../types';
import { Folder, Upload, FileText } from '../../constants/icons';

interface Props {
  patient: Patient;
  theme: Theme;
}

interface VaultDoc {
  id: string;
  name: string;
  category: 'carta_garantia' | 'ampliacion' | 'aviso_accidente' | 'credencial_poliza';
  date: string;
  url: string;
}

export function InsurerDocumentsVault({ patient, theme }: Props) {
  const [docs] = useState<VaultDoc[]>([
    {
      id: 'doc-1',
      name: 'Carta_Garantia_Inicial_Qualitas.pdf',
      category: 'carta_garantia',
      date: new Date().toLocaleDateString('es-MX'),
      url: '#',
    },
  ]);

  return (
    <div className={`p-4 sm:p-5 rounded-2xl border ${theme.panel} ${theme.border} space-y-4`}>
      <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-3 border-slate-200 dark:border-slate-800">
        <div className="flex items-center gap-2">
          <div className="p-2 rounded-xl bg-teal-500/15 text-teal-600 dark:text-teal-400">
            <Folder className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
              Bandeja Digital de Cartas Garantía y Pólizas
            </h3>
            <p className={`text-xs ${theme.muted}`}>Repositorio documental adjunto al folio {patient.id}</p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => alert('Función para adjuntar carta de garantía o aviso de siniestro activada.')}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-mdc-blue hover:bg-mdc-blue-dark text-white font-bold text-xs shadow-xs transition"
        >
          <Upload className="w-3.5 h-3.5" />
          <span>Adjuntar Carta / Póliza</span>
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {docs.map((doc) => (
          <div
            key={doc.id}
            className="p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/50 flex items-center justify-between gap-3"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <FileText className="w-5 h-5 text-mdc-blue shrink-0" />
              <div className="min-w-0">
                <p className="text-xs font-bold text-slate-900 dark:text-white truncate">{doc.name}</p>
                <p className="text-[10px] text-slate-500">{doc.date} · Carta de Garantía</p>
              </div>
            </div>
            <span className="text-[10px] font-bold text-emerald-600 px-2 py-0.5 rounded bg-emerald-500/10 border border-emerald-500/20">
              Vigente
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
