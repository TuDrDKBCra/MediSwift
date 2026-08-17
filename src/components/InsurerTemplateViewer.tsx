import { useEffect, useMemo, useState } from 'react';
import type { Patient, Theme } from '../types';
import type { InsurerConfig } from '../types/settings';
import { useInsurerFormats } from '../hooks/useInsurerFormats';
import { PdfViewer } from './PdfViewer';
import {
  findInsurerForPatient,
  formatsWithPdf,
  pickPreferredFormat,
  type TemplateContext,
} from '../utils/insurerMatch';
import { Shield, AlertTriangle } from '../constants/icons';

interface Props {
  patient: Patient;
  theme: Theme;
  context?: TemplateContext;
  title?: string;
  subtitle?: string;
  allowInsurerOverride?: boolean;
  compact?: boolean;
}

export function InsurerTemplateViewer({
  patient,
  theme,
  context = 'any',
  title = 'Plantilla de aseguradora',
  subtitle,
  allowInsurerOverride = true,
  compact = false,
}: Props) {
  const { insurers, loading } = useInsurerFormats(true);
  const matched = useMemo(
    () => findInsurerForPatient(patient.aseguradora, insurers),
    [patient.aseguradora, insurers],
  );

  const [insurerId, setInsurerId] = useState('');
  const [formatId, setFormatId] = useState('');

  const activeInsurer: InsurerConfig | undefined = useMemo(() => {
    if (insurerId) return insurers.find((i) => i.id === insurerId);
    return matched ?? insurers.find((i) => formatsWithPdf(i.formatos).length > 0);
  }, [insurerId, matched, insurers]);

  const pdfFormats = useMemo(
    () => (activeInsurer ? formatsWithPdf(activeInsurer.formatos) : []),
    [activeInsurer],
  );

  const selectedFormat = useMemo(() => {
    if (formatId) return pdfFormats.find((f) => f.id === formatId);
    return pickPreferredFormat(activeInsurer?.formatos ?? [], context);
  }, [formatId, pdfFormats, activeInsurer, context]);

  useEffect(() => {
    if (matched && !insurerId) setInsurerId(matched.id);
  }, [matched, insurerId]);

  useEffect(() => {
    const preferred = pickPreferredFormat(activeInsurer?.formatos ?? [], context);
    if (preferred) setFormatId(preferred.id);
    else setFormatId('');
  }, [activeInsurer?.id, context]);

  if (loading) {
    return <p className={`text-sm ${theme.muted}`}>Cargando plantillas…</p>;
  }

  if (!matched && !allowInsurerOverride) {
    return (
      <div className={`rounded-xl border p-4 ${theme.border} ${theme.panelAlt}`}>
        <div className="flex items-start gap-2">
          <AlertTriangle className="w-5 h-5 text-amber-500 shrink-0" strokeWidth={1.75} />
          <div>
            <p className={`text-sm font-semibold ${theme.text}`}>Sin plantilla para esta aseguradora</p>
            <p className={`text-xs mt-1 ${theme.muted}`}>
              El paciente está registrado como <strong>{patient.aseguradora}</strong>. No hay formato PDF configurado para esta aseguradora.
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={`flex flex-col gap-3 ${compact ? '' : 'h-full'}`}>
      <div className={`rounded-xl border p-3 ${theme.border} ${theme.panelAlt}`}>
        <div className="flex items-center gap-2 mb-2">
          <Shield className="w-4 h-4 text-mdc-blue shrink-0" strokeWidth={1.75} />
          <div>
            <p className={`text-sm font-bold ${theme.text}`}>{title}</p>
            {subtitle && <p className={`text-[11px] ${theme.muted}`}>{subtitle}</p>}
          </div>
        </div>

        <div className={`flex flex-wrap gap-2 text-xs ${theme.text}`}>
          {allowInsurerOverride && (
            <label className="flex flex-col gap-1 min-w-[140px] flex-1">
              <span className={`font-semibold ${theme.muted}`}>Aseguradora</span>
              <select
                value={activeInsurer?.id ?? ''}
                onChange={(e) => {
                  setInsurerId(e.target.value);
                  setFormatId('');
                }}
                className={`px-2 py-1.5 border rounded ${theme.input}`}
              >
                <option value="">— Seleccionar —</option>
                {insurers.map((ins) => (
                  <option key={ins.id} value={ins.id}>
                    {ins.nombre}
                    {ins.id === matched?.id ? ' (paciente)' : ''}
                  </option>
                ))}
              </select>
            </label>
          )}

          {pdfFormats.length > 1 && (
            <label className="flex flex-col gap-1 min-w-[140px] flex-1">
              <span className={`font-semibold ${theme.muted}`}>Formato</span>
              <select
                value={selectedFormat?.id ?? ''}
                onChange={(e) => setFormatId(e.target.value)}
                className={`px-2 py-1.5 border rounded ${theme.input}`}
              >
                {pdfFormats.map((f) => (
                  <option key={f.id} value={f.id}>{f.nombre}</option>
                ))}
              </select>
            </label>
          )}
        </div>

        {matched && activeInsurer?.id === matched.id && (
          <p className={`text-[10px] mt-2 ${theme.muted}`}>
            Plantilla correspondiente a <strong className={theme.text}>{patient.aseguradora}</strong>
            {patient.poliza ? ` · Póliza ${patient.poliza}` : ''}
          </p>
        )}
      </div>

      {selectedFormat?.pdfUrl ? (
        <PdfViewer
          url={selectedFormat.pdfUrl}
          fileName={selectedFormat.pdfFileName ?? `${selectedFormat.nombre}.pdf`}
          theme={theme}
          title={selectedFormat.nombre}
          minHeight={compact ? 360 : 520}
        />
      ) : (
        <div className={`rounded-xl border p-6 text-center ${theme.border} ${theme.panel}`}>
          <AlertTriangle className="w-8 h-8 text-amber-500 mx-auto mb-2" strokeWidth={1.5} />
          <p className={`text-sm font-semibold ${theme.text}`}>PDF no disponible</p>
          <p className={`text-xs mt-1 ${theme.muted}`}>
            {activeInsurer
              ? `No hay plantilla PDF cargada para ${activeInsurer.nombre}. Solicite a administración que suba el formato en Aseguradoras.`
              : 'Seleccione una aseguradora con plantilla PDF configurada.'}
          </p>
        </div>
      )}
    </div>
  );
}