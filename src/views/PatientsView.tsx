import type { Patient, Theme } from '../types';
import { HisPanel } from '../components/ui/HisPanel';
import { formatBirthDate, formatReceptionDateTime } from '../utils/datetime';
import { ageLabel } from '../utils/patientAge';
import { prioridadStyles } from '../theme/hospitalTheme';
import { Users } from '../constants/icons';

interface Props {
  patients: Patient[];
  theme: Theme;
  onSelect: (id: string) => void;
}

export function PatientsView({ patients, theme, onSelect }: Props) {
  return (
    <HisPanel title="Directorio de pacientes" subtitle={`${patients.length} registros activos`}>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className={`text-left text-[10px] uppercase ${theme.muted} border-b ${theme.border}`}>
              <th className="py-2">Folio</th>
              <th className="py-2">Nombre</th>
              <th className="py-2">Edad</th>
              <th className="py-2">Nacimiento</th>
              <th className="py-2">Hora recepción</th>
              <th className="py-2">Triage</th>
              <th className="py-2">Estado</th>
              <th className="py-2">Aseguradora</th>
            </tr>
          </thead>
          <tbody>
            {patients.map((p) => {
              const { hora, fecha } = formatReceptionDateTime(p.fechaIngreso, p.horaRecepcion);
              return (
                <tr
                  key={p.id}
                  onClick={() => onSelect(p.id)}
                  className={`border-b ${theme.border} cursor-pointer hover:bg-blue-50 dark:hover:bg-slate-700`}
                >
                  <td className="py-2.5 font-mono text-mdc-blue text-xs">{p.id}</td>
                  <td className="py-2.5 font-semibold">{p.nombre}</td>
                  <td className="py-2.5">{ageLabel(p)}</td>
                  <td className="py-2.5 text-xs">{formatBirthDate(p.fechaNacimiento)}</td>
                  <td className="py-2.5">
                    <span className="font-bold text-mdc-gold">{hora}</span>
                    <span className={`text-xs block ${theme.muted}`}>{fecha}</span>
                  </td>
                  <td className="py-2.5">
                    <span className={`px-2 py-0.5 rounded text-xs font-bold ${prioridadStyles[p.prioridad]}`}>{p.prioridad}</span>
                  </td>
                  <td className="py-2.5">{p.estado}</td>
                  <td className="py-2.5">{p.aseguradora}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {patients.length === 0 && (
          <p className={`text-center py-8 ${theme.muted}`}>
            <Users className="w-10 h-10 mx-auto mb-2 opacity-30" />
            Sin pacientes registrados
          </p>
        )}
      </div>
    </HisPanel>
  );
}