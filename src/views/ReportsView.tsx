import type { Patient, Theme } from '../types';
import { HisPanel } from '../components/ui/HisPanel';
import { PatientHistoryView } from './PatientHistoryView';
import { BarChart3 } from '../constants/icons';

interface Props {
  patients: Patient[];
  theme: Theme;
  onSelectPatient: (id: string) => void;
}

export function ReportsView({ patients, theme, onSelectPatient }: Props) {
  const byEstado = patients.reduce<Record<string, number>>((acc, p) => {
    acc[p.estado] = (acc[p.estado] ?? 0) + 1;
    return acc;
  }, {});

  const byPrioridad = patients.reduce<Record<string, number>>((acc, p) => {
    acc[p.prioridad] = (acc[p.prioridad] ?? 0) + 1;
    return acc;
  }, {});

  return (
    <div className="max-w-5xl space-y-6">
      <PatientHistoryView patients={patients} theme={theme} onSelect={onSelectPatient} />

      <HisPanel title="Reportes operativos" subtitle="Indicadores de urgencias — tiempo real">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div>
            <h3 className={`font-bold text-sm uppercase mb-3 flex items-center gap-2 ${theme.text}`}>
              <BarChart3 className="w-4 h-4" strokeWidth={1.75} /> Por estado
            </h3>
            {Object.entries(byEstado).map(([k, v]) => (
              <div key={k} className={`flex justify-between py-2 border-b ${theme.border}`}>
                <span>{k}</span>
                <span className="font-bold text-mdc-blue">{v}</span>
              </div>
            ))}
          </div>
          <div>
            <h3 className={`font-bold text-sm uppercase mb-3 ${theme.text}`}>Por triage</h3>
            {Object.entries(byPrioridad).map(([k, v]) => (
              <div key={k} className={`flex justify-between py-2 border-b ${theme.border}`}>
                <span>{k}</span>
                <span className="font-bold">{v}</span>
              </div>
            ))}
          </div>
        </div>
      </HisPanel>
    </div>
  );
}