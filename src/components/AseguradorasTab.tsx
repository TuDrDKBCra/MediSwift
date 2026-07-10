import { useState } from 'react';
import type { Patient, Theme } from '../types';
import { HisPanel } from './ui/HisPanel';
import { ASEGURADORAS_CON_FORMATOS, TEMPLATES_FOLDER } from '../constants/aseguradoras';
import { Shield, FileText, Printer, ExternalLink } from '../constants/icons';
import { printClinicalDocument } from '../utils/print';
import { logoUrl } from '../assets/brand';

interface Props {
  patient: Patient;
  theme: Theme;
  readOnly?: boolean;
}

export function AseguradorasTab({ patient, theme }: Props) {
  const [selected, setSelected] = useState<string>(ASEGURADORAS_CON_FORMATOS[0].id);

  const insurer = ASEGURADORAS_CON_FORMATOS.find((a) => a.id === selected)!;

  const printInformeGenerico = () => {
    const html = `
      <div class="section"><div class="section-title">Aseguradora: ${insurer.nombre}</div></div>
      <div class="section"><div class="section-title">Paciente</div>
        <div class="grid">
          <div class="field"><span class="label">Nombre:</span><span class="value">${patient.nombre}</span></div>
          <div class="field"><span class="label">Folio:</span><span class="value folio">${patient.id}</span></div>
          <div class="field"><span class="label">Edad:</span><span class="value">${patient.edad} años</span></div>
          <div class="field"><span class="label">Póliza:</span><span class="value">${patient.poliza || '—'}</span></div>
          <div class="field"><span class="label">Siniestro:</span><span class="value">${patient.siniestro || '—'}</span></div>
          <div class="field"><span class="label">Aseguradora registro:</span><span class="value">${patient.aseguradora}</span></div>
        </div>
      </div>
      <div class="section"><div class="section-title">Nota médica</div><div class="notes">${typeof patient.notaMedica === 'string' ? patient.notaMedica : 'Sin registrar'}</div></div>
      <div class="section"><div class="section-title">Signos vitales</div>
        <div class="grid">
          <div class="field"><span class="label">T/A:</span><span class="value">${patient.signosVitales?.ta || '—'}</span></div>
          <div class="field"><span class="label">FC:</span><span class="value">${patient.signosVitales?.fc || '—'}</span></div>
          <div class="field"><span class="label">FR:</span><span class="value">${patient.signosVitales?.fr || '—'}</span></div>
        </div>
      </div>`;
    printClinicalDocument(`Informe ${insurer.nombre} — ${patient.nombre}`, html, logoUrl);
  };

  return (
    <div className="max-w-4xl space-y-4">
      <HisPanel title="Formatos de aseguradoras" subtitle="Informes médicos y autorizaciones por compañía">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mb-5">
          {ASEGURADORAS_CON_FORMATOS.map((a) => (
            <button
              key={a.id}
              type="button"
              onClick={() => setSelected(a.id)}
              className={`p-3 rounded-lg border text-left text-sm transition ${
                selected === a.id ? 'border-mdc-blue bg-blue-50 dark:bg-slate-700' : `${theme.panel} hover:border-mdc-teal`
              }`}
            >
              <Shield className="w-4 h-4 text-mdc-blue mb-1" strokeWidth={1.75} />
              <div className="font-bold">{a.nombre}</div>
            </button>
          ))}
        </div>

        <h3 className={`font-bold mb-2 ${theme.text}`}>Formatos disponibles — {insurer.nombre}</h3>
        <ul className="space-y-2 mb-5">
          {insurer.formatos.map((f) => (
            <li key={f} className={`flex items-center gap-2 text-sm p-2 rounded border ${theme.border}`}>
              <FileText className="w-4 h-4 text-mdc-teal shrink-0" strokeWidth={1.75} />
              <span className="flex-1">{f}</span>
              <span className="text-[10px] text-amber-600 font-bold">Plantilla pendiente</span>
            </li>
          ))}
        </ul>

        <div className={`p-4 rounded-lg border ${theme.panelAlt} text-sm space-y-2`}>
          <p className="font-bold flex items-center gap-2">
            <ExternalLink className="w-4 h-4" />
            Cómo adjuntar formatos oficiales
          </p>
          <ol className={`list-decimal list-inside space-y-1 ${theme.muted}`}>
            <li>Copia PDF/Word a: <code className="text-xs bg-slate-200 dark:bg-slate-700 px-1 rounded">public/{TEMPLATES_FOLDER}/{insurer.id}/</code></li>
            <li>O arrastra el archivo a este chat de Cursor</li>
            <li>O indica la ruta en OneDrive (ej. HMC DrJFSF/CHUBB/)</li>
          </ol>
          <p className={`text-xs ${theme.muted}`}>
            Ver instrucciones completas en: public/templates/aseguradoras/COMO-ADJUNTAR-FORMATOS.txt
          </p>
        </div>

        <button type="button" onClick={printInformeGenerico} className="his-btn-print mt-4">
          <Printer className="w-4 h-4" strokeWidth={1.75} />
          Imprimir informe genérico ({insurer.nombre})
        </button>
      </HisPanel>
    </div>
  );
}