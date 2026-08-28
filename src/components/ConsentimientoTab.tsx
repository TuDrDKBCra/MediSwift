import { useEffect, useMemo, useState } from 'react';
import type { Patient, Theme } from '../types';
import type { UserProfile } from '../types/auth';
import { HisPanel } from './ui/HisPanel';
import { Input, TextArea } from './forms';
import {
  emptyConsentimiento,
  type ConsentimientoInformado,
  type ConsentFirmanteRol,
} from '../types/clinicalNote';
import {
  saveConsentimiento,
  subscribeConsentimientos,
} from '../services/clinicalNotesService';
import { makeClinicalEvent, appendClinicalEvent } from '../utils/clinicalEvents';
import { useAppConfig } from '../hooks/useAppConfig';
import { ShieldCheck } from '../constants/icons';

interface Props {
  patient: Patient;
  theme: Theme;
  readOnly?: boolean;
  profile?: UserProfile | null;
  onSave: (patch: Partial<Patient> & { id: string }) => void;
}

export function ConsentimientoTab({ patient, theme, readOnly, profile, onSave }: Props) {
  const { config } = useAppConfig();
  const [items, setItems] = useState<ConsentimientoInformado[]>([]);
  const [form, setForm] = useState<ConsentimientoInformado>(() =>
    emptyConsentimiento(
      patient.id,
      config.hospitalDisplayName,
      profile?.nombre || '',
      profile?.cedulaProfesional,
      profile?.uid,
    ),
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    return subscribeConsentimientos(patient.id, setItems);
  }, [patient.id]);

  useEffect(() => {
    setForm((prev) => ({
      ...prev,
      patientId: patient.id,
      establecimientoNombre: prev.establecimientoNombre || config.hospitalDisplayName,
      medicoNombre: profile?.nombre || prev.medicoNombre,
      medicoCedula: profile?.cedulaProfesional || prev.medicoCedula,
      medicoUid: profile?.uid || prev.medicoUid,
      firmanteNombre: prev.firmanteNombre || patient.nombre,
    }));
  }, [patient.id, patient.nombre, profile?.nombre, profile?.cedulaProfesional, profile?.uid, config.hospitalDisplayName]);

  const patch = (partial: Partial<ConsentimientoInformado>) =>
    setForm((p) => ({ ...p, ...partial }));

  const canClose = useMemo(() => {
    return (
      form.actoAutorizado.trim().length > 3 &&
      form.riesgos.trim().length > 3 &&
      form.beneficios.trim().length > 3 &&
      form.firmanteNombre.trim().length > 2 &&
      form.medicoNombre.trim().length > 2 &&
      form.firmaPaciente &&
      form.firmaMedico
    );
  }, [form]);

  const persist = async (status: ConsentimientoInformado['status']) => {
    if (readOnly) return;
    setSaving(true);
    setError(null);
    try {
      const payload: ConsentimientoInformado = {
        ...form,
        status,
        fechaHora: form.fechaHora || new Date().toISOString(),
        medicoNombre: profile?.nombre || form.medicoNombre,
        medicoCedula: profile?.cedulaProfesional || form.medicoCedula,
        medicoUid: profile?.uid || form.medicoUid,
      };
      await saveConsentimiento(payload);
      if (status === 'cerrada') {
        const ev = makeClinicalEvent({
          type: 'consentimiento',
          createdBy: payload.medicoNombre,
          body: `Consentimiento 10.1: ${payload.actoAutorizado}`,
        });
        onSave({
          id: patient.id,
          eventosClinicos: appendClinicalEvent(patient, ev),
        });
        setForm(
          emptyConsentimiento(
            patient.id,
            config.hospitalDisplayName,
            profile?.nombre || '',
            profile?.cedulaProfesional,
            profile?.uid,
          ),
        );
      } else {
        setForm(payload);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo guardar el consentimiento');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <HisPanel
        title="Consentimiento informado"
        subtitle="NOM-004-SSA3-2012 numeral 10.1 — un documento por acto o procedimiento. No reutilizar el de ingreso."
      >
        {error && <p className="text-sm text-red-600 mb-3">{error}</p>}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <Input
            label="Establecimiento"
            name="establecimientoNombre"
            value={form.establecimientoNombre}
            onChange={(e) => patch({ establecimientoNombre: e.target.value })}
            theme={theme}
            readOnly={readOnly}
            required
          />
          <Input
            label="CLUES (si existe)"
            name="clues"
            value={form.clues || ''}
            onChange={(e) => patch({ clues: e.target.value })}
            theme={theme}
            readOnly={readOnly}
            placeholder="Opcional"
          />
        </div>
        <div className="mt-3">
          <Input
            label="Acto autorizado"
            name="actoAutorizado"
            value={form.actoAutorizado}
            onChange={(e) => patch({ actoAutorizado: e.target.value })}
            theme={theme}
            readOnly={readOnly}
            required
            placeholder="Ej. sutura de herida, endoscopia, cirugía menor…"
          />
        </div>
        <div className="mt-3 space-y-3">
          <TextArea
            label="Riesgos"
            name="riesgos"
            value={form.riesgos}
            onChange={(e) => patch({ riesgos: e.target.value })}
            theme={theme}
            readOnly={readOnly}
            rows={3}
          />
          <TextArea
            label="Beneficios"
            name="beneficios"
            value={form.beneficios}
            onChange={(e) => patch({ beneficios: e.target.value })}
            theme={theme}
            readOnly={readOnly}
            rows={2}
          />
          <TextArea
            label="Alternativas"
            name="alternativas"
            value={form.alternativas}
            onChange={(e) => patch({ alternativas: e.target.value })}
            theme={theme}
            readOnly={readOnly}
            rows={2}
          />
          <TextArea
            label="Contingencias / complicaciones"
            name="contingencias"
            value={form.contingencias}
            onChange={(e) => patch({ contingencias: e.target.value })}
            theme={theme}
            readOnly={readOnly}
            rows={2}
          />
        </div>
        <label className={`mt-3 flex items-center gap-2 text-sm ${theme.text}`}>
          <input
            type="checkbox"
            checked={form.autorizaComplicaciones}
            disabled={readOnly}
            onChange={(e) => patch({ autorizaComplicaciones: e.target.checked })}
          />
          Autoriza la atención de complicaciones derivadas del acto
        </label>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mt-3">
          <div>
            <label className={`block text-sm font-semibold ${theme.muted}`}>Quién firma</label>
            <select
              className={`mt-1.5 block w-full rounded-lg border min-h-[44px] px-3 ${theme.input}`}
              value={form.firmanteRol}
              disabled={readOnly}
              onChange={(e) => patch({ firmanteRol: e.target.value as ConsentFirmanteRol })}
            >
              <option value="paciente">Paciente</option>
              <option value="tutor">Tutor</option>
              <option value="representante">Representante legal</option>
            </select>
          </div>
          <Input
            label="Nombre de quien autoriza"
            name="firmanteNombre"
            value={form.firmanteNombre}
            onChange={(e) => patch({ firmanteNombre: e.target.value })}
            theme={theme}
            readOnly={readOnly}
            required
          />
          {form.firmanteRol !== 'paciente' && (
            <Input
              label="Parentesco"
              name="parentesco"
              value={form.parentesco || ''}
              onChange={(e) => patch({ parentesco: e.target.value })}
              theme={theme}
              readOnly={readOnly}
            />
          )}
          <Input
            label="Testigo 1"
            name="testigo1"
            value={form.testigo1 || ''}
            onChange={(e) => patch({ testigo1: e.target.value })}
            theme={theme}
            readOnly={readOnly}
          />
          <Input
            label="Testigo 2"
            name="testigo2"
            value={form.testigo2 || ''}
            onChange={(e) => patch({ testigo2: e.target.value })}
            theme={theme}
            readOnly={readOnly}
          />
        </div>
        <div className={`mt-4 text-sm ${theme.muted}`}>
          Médico: <strong className={theme.text}>{form.medicoNombre || '—'}</strong>
          {form.medicoCedula ? ` · Céd. ${form.medicoCedula}` : ''}
        </div>
        <div className="mt-3 flex flex-col gap-2">
          <label className={`flex items-center gap-2 text-sm ${theme.text}`}>
            <input
              type="checkbox"
              checked={form.firmaPaciente}
              disabled={readOnly}
              onChange={(e) => patch({ firmaPaciente: e.target.checked })}
            />
            El paciente o representante firmó este acto
          </label>
          <label className={`flex items-center gap-2 text-sm ${theme.text}`}>
            <input
              type="checkbox"
              checked={form.firmaMedico}
              disabled={readOnly}
              onChange={(e) => patch({ firmaMedico: e.target.checked })}
            />
            El médico firmante (cédula de sesión) certifica la explicación del acto
          </label>
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          <button
            type="button"
            disabled={readOnly || saving}
            onClick={() => void persist('borrador')}
            className="his-btn-secondary min-h-[44px]"
          >
            Guardar borrador
          </button>
          <button
            type="button"
            disabled={readOnly || saving || !canClose}
            onClick={() => void persist('cerrada')}
            className="his-btn-primary min-h-[44px] inline-flex items-center gap-2"
            title={!canClose ? 'Complete acto, riesgos, beneficios, firmas y nombres' : undefined}
          >
            <ShieldCheck className="w-4 h-4" />
            Cerrar y firmar (10.1)
          </button>
        </div>
      </HisPanel>

      <HisPanel title="Consentimientos del expediente" subtitle="Cerrados = inmutables. Un renglón por acto.">
        {items.length === 0 ? (
          <p className={`text-sm ${theme.muted}`}>Aún no hay consentimientos en este folio.</p>
        ) : (
          <ul className="space-y-2">
            {items.map((c) => (
              <li key={c.id} className={`rounded-lg border px-3 py-2 text-sm ${theme.border}`}>
                <div className="flex justify-between gap-2">
                  <span className={`font-semibold ${theme.text}`}>{c.actoAutorizado || 'Sin acto'}</span>
                  <span
                    className={
                      c.status === 'cerrada'
                        ? 'text-[10px] font-black uppercase text-emerald-700'
                        : 'text-[10px] font-black uppercase text-amber-700'
                    }
                  >
                    {c.status}
                  </span>
                </div>
                <p className={theme.muted}>
                  {new Date(c.fechaHora).toLocaleString('es-MX')} · {c.firmanteNombre} ({c.firmanteRol}) ·{' '}
                  {c.medicoNombre}
                  {c.medicoCedula ? ` · Céd. ${c.medicoCedula}` : ''}
                </p>
              </li>
            ))}
          </ul>
        )}
      </HisPanel>
    </div>
  );
}
