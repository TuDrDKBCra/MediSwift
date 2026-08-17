import type { Patient } from '../types';
import { ExternalLink, FileText } from '../constants/icons';

interface Props {
  patient: Patient;
  compact?: boolean;
}

function ScanLink({
  label,
  scan,
}: {
  label: string;
  scan?: Patient['identificacionScan'];
}) {
  if (!scan?.url) return null;
  const isImage = scan.contentType?.startsWith('image/');

  return (
    <a
      href={scan.url}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex items-center gap-1.5 text-xs font-semibold text-mdc-blue hover:underline"
      title={scan.fileName}
    >
      {isImage ? (
        <img src={scan.url} alt="" className="w-8 h-8 rounded object-cover border border-slate-300" />
      ) : (
        <FileText className="w-4 h-4 shrink-0" strokeWidth={1.75} />
      )}
      <span>{label}</span>
      <ExternalLink className="w-3 h-3 opacity-70" strokeWidth={1.75} />
    </a>
  );
}

export function PatientScanLinks({ patient, compact }: Props) {
  const hasId = !!patient.identificacionScan?.url;
  const hasPase = !!patient.paseMedicoScan?.url;
  if (!hasId && !hasPase) return null;

  return (
    <div className={`flex flex-wrap gap-3 ${compact ? 'pt-2' : 'mt-2'}`}>
      <ScanLink label="Identificación" scan={patient.identificacionScan} />
      <ScanLink label="Pase médico" scan={patient.paseMedicoScan} />
    </div>
  );
}