import { useState } from 'react';
import type { Theme } from '../types';
import { Download, ExternalLink, FileText } from '../constants/icons';
import { openUrlPreview } from '../utils/filePreview';

interface Props {
  url: string;
  fileName?: string;
  theme: Theme;
  title?: string;
  minHeight?: number;
}

export function PdfViewer({ url, fileName, theme, title, minHeight = 480 }: Props) {
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);

  return (
    <div className={`rounded-xl border overflow-hidden flex flex-col ${theme.border} ${theme.panel}`}>
      <div className={`flex items-center justify-between gap-2 px-3 py-2 border-b ${theme.border} ${theme.panelAlt}`}>
        <div className="flex items-center gap-2 min-w-0">
          <FileText className="w-4 h-4 text-mdc-teal shrink-0" strokeWidth={1.75} />
          <span className={`text-xs font-semibold truncate ${theme.text}`}>
            {title ?? fileName ?? 'Plantilla PDF'}
          </span>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <a
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            className="p-1.5 rounded hover:bg-slate-200 dark:hover:bg-slate-700 text-mdc-blue dark:text-mdc-teal"
            title="Abrir en nueva pestaña"
            aria-label="Abrir PDF en nueva pestaña"
          >
            <ExternalLink className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
          </a>
          <button
            type="button"
            className="p-1.5 rounded hover:bg-slate-200 dark:hover:bg-slate-700 text-mdc-blue dark:text-mdc-teal"
            title="Vista previa y descargar"
            aria-label="Vista previa y descargar PDF"
            onClick={() => {
              const name = fileName || url.split('/').pop()?.split('?')[0] || 'documento.pdf';
              openUrlPreview(url, name, title || name).catch((e) => {
                console.error(e);
                console.error('No se pudo abrir la vista previa del PDF.');
              });
            }}
          >
            <Download className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
          </button>
        </div>
      </div>

      <div className="relative flex-1 bg-slate-100 dark:bg-slate-900" style={{ minHeight }}>
        {!loaded && !failed && (
          <div className={`absolute inset-0 flex items-center justify-center text-sm ${theme.muted}`}>
            Cargando PDF…
          </div>
        )}
        {failed ? (
          <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center">
            <p className={`text-sm ${theme.muted} mb-3`}>No se pudo mostrar el PDF en el visor integrado.</p>
            <a href={url} target="_blank" rel="noopener noreferrer" className="his-btn-secondary text-xs">
              <ExternalLink className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
              Abrir PDF en nueva pestaña
            </a>
          </div>
        ) : (
          <iframe
            src={`${url}#toolbar=1&navpanes=0`}
            title={title ?? fileName ?? 'Visor PDF'}
            className="w-full h-full border-0"
            style={{ minHeight }}
            onLoad={() => setLoaded(true)}
            onError={() => setFailed(true)}
          />
        )}
      </div>
    </div>
  );
}