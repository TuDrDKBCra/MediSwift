import { useState } from 'react';
import type { FC, FormEvent } from 'react';
import type { Theme, Patient } from '../types';
import { Input, Select } from './forms';
import { ASEGURADORAS } from '../constants/catalogs';
import { logoUrl } from '../assets/brand';
import { getReceptionTimeNow } from '../utils/datetime';

interface Props {
  onClose: () => void;
  onAddPatient: (patient: Patient) => void;
  theme: Theme;
}

const generatePatientId = () => {
  const now = new Date();
  const date = now.toISOString().slice(0, 10).replace(/-/g, '');
  const time = now.toTimeString().slice(0, 5).replace(':', '');
  const random = Math.floor(Math.random() * 900 + 100);
  return `MC-${date}-${time}-${random}`;
};

export const ReceptionModal: FC<Props> = ({ onClose, onAddPatient, theme }) => {
  const [nombre, setNombre] = useState('');
  const [edad, setEdad] = useState('');
  const [aseguradora, setAseguradora] = useState('Particular');
  const [prioridad, setPrioridad] = useState<Patient['prioridad']>('Verde');
  const [poliza, setPoliza] = useState('');
  const [siniestro, setSiniestro] = useState('');
  const [mecanismo, setMecanismo] = useState('');

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!nombre.trim()) return;

    const horaRecepcion = getReceptionTimeNow();
    onAddPatient({
      id: generatePatientId(),
      nombre: nombre.trim(),
      fechaIngreso: new Date().toISOString(),
      horaRecepcion,
      prioridad,
      estado: 'Espera Triage',
      aseguradora,
      edad: parseInt(edad, 10) || 0,
      poliza: poliza.trim() || undefined,
      siniestro: siniestro.trim() || undefined,
      mecanismo: mecanismo.trim() || undefined,
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 bg-mdc-navy/50 flex items-center justify-center z-50 p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="reception-title"
    >
      <div
        className={`p-6 lg:p-8 rounded-2xl border max-w-xl w-full max-h-[90vh] overflow-y-auto ${theme.panel}`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-4 mb-6">
          <img src={logoUrl} alt="" className="h-12" aria-hidden />
          <div>
            <h2 id="reception-title" className={`text-xl font-black ${theme.text}`}>Recepción — Nuevo Ingreso</h2>
            <p className={`text-sm ${theme.muted}`}>Registro de paciente en urgencias</p>
          </div>
        </div>

        <div className={`mb-4 px-4 py-3 rounded-lg border flex items-center gap-3 ${theme.panelAlt}`}>
          <svg className="w-5 h-5 text-mdc-gold shrink-0" fill="currentColor" viewBox="0 0 20 20" aria-hidden>
            <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm1-12a1 1 0 10-2 0v4a1 1 0 00.293.707l2.828 2.829a1 1 0 101.415-1.415L11 9.586V6z" clipRule="evenodd" />
          </svg>
          <div>
            <div className={`text-xs font-bold uppercase ${theme.muted}`}>Hora de registro en recepción</div>
            <div className="text-lg font-black text-mdc-gold">{getReceptionTimeNow()}</div>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <Input
            label="Nombre completo"
            name="nombre"
            value={nombre}
            onChange={(e) => setNombre(e.target.value)}
            theme={theme}
            required
            placeholder="Apellidos y nombre"
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Edad"
              name="edad"
              type="number"
              value={edad}
              onChange={(e) => setEdad(e.target.value)}
              theme={theme}
              placeholder="Años"
            />
            <div>
              <label htmlFor="prioridad" className={`block text-sm font-semibold ${theme.muted}`}>
                Prioridad Triage
              </label>
              <select
                id="prioridad"
                value={prioridad}
                onChange={(e) => setPrioridad(e.target.value as Patient['prioridad'])}
                className={`mt-1.5 block w-full rounded-lg border min-h-[44px] px-3 focus:ring-2 focus:ring-mdc-blue ${theme.input}`}
              >
                <option value="Rojo">Rojo — Urgente</option>
                <option value="Amarillo">Amarillo — Moderado</option>
                <option value="Verde">Verde — Leve</option>
              </select>
            </div>
          </div>

          <Select
            label="Aseguradora"
            name="aseguradora"
            value={aseguradora}
            onChange={(e) => setAseguradora(e.target.value)}
            theme={theme}
            options={ASEGURADORAS}
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input label="Póliza" name="poliza" value={poliza} onChange={(e) => setPoliza(e.target.value)} theme={theme} />
            <Input label="Siniestro" name="siniestro" value={siniestro} onChange={(e) => setSiniestro(e.target.value)} theme={theme} />
          </div>

          <Input
            label="Mecanismo de lesión"
            name="mecanismo"
            value={mecanismo}
            onChange={(e) => setMecanismo(e.target.value)}
            theme={theme}
            placeholder="Ej. Colisión frontal, caída…"
          />

          <div className={`flex justify-end gap-3 pt-4 border-t ${theme.border}`}>
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2.5 rounded-lg text-sm font-bold text-slate-600 hover:bg-slate-100 min-h-[44px]"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={!nombre.trim()}
              className={`${theme.accent} px-6 py-2.5 rounded-lg text-sm font-bold disabled:opacity-50 min-h-[44px]`}
            >
              Registrar Paciente
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};