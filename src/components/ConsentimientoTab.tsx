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
import { ShieldCheck, Printer, ExternalLink, FileText, CheckCircle, Scissors, FlaskConical, Lock, LogOut, Calendar, User } from '../constants/icons';
import { Syringe, Droplet, PenTool } from 'lucide-react';
import { openClinicalPrintWindow, type ClinicalPrintSection } from '../utils/clinicalPrintViewer';
import { CONSENT_TEMPLATES, type ConsentTemplate } from '../constants/consentTemplates';
import { resolveActivePrintBranding } from '../types/printConfig';
import { syncPatientFinanzas } from '../services/billingEngine';

interface Props {
  patient: Patient;
  theme: Theme;
  readOnly?: boolean;
  profile?: UserProfile | null;
  onSave: (patch: Partial<Patient> & { id: string }) => void;
}

const CONSENT_ICON_MAP: Record<string, typeof FileText> = {
  Syringe,
  Scissors,
  FlaskConical,
  Lock,
  Droplet,
  LogOut,
};

export function ConsentimientoTab({ patient, theme, readOnly, profile, onSave }: Props) {
  const { config } = useAppConfig();
  const [items, setItems] = useState<ConsentimientoInformado[]>([]);
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>('consent_proc');
  const [form, setForm] = useState<ConsentimientoInformado>(() => {
    const base = emptyConsentimiento(
      patient.id,
      config.hospitalDisplayName || resolveActivePrintBranding().name || '',
      profile?.nombre || '',
      profile?.cedulaProfesional,
      profile?.uid,
    );
    const initialTpl = CONSENT_TEMPLATES[0];
    return {
      ...base,
      actoAutorizado: initialTpl.actoAutorizado,
      riesgos: initialTpl.riesgos,
      beneficios: initialTpl.beneficios,
      alternativas: initialTpl.alternativas,
      contingencias: initialTpl.contingencias,
    };
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    return subscribeConsentimientos(patient.id, setItems);
  }, [patient.id]);

  useEffect(() => {
    setForm((prev) => ({
      ...prev,
      patientId: patient.id,
      establecimientoNombre: prev.establecimientoNombre || config.hospitalDisplayName || resolveActivePrintBranding().name || '',
      medicoNombre: profile?.nombre || prev.medicoNombre,
      medicoCedula: profile?.cedulaProfesional || prev.medicoCedula,
      medicoUid: profile?.uid || prev.medicoUid,
      firmanteNombre: prev.firmanteNombre || patient.nombre,
    }));
  }, [patient.id, patient.nombre, profile?.nombre, profile?.cedulaProfesional, profile?.uid, config.hospitalDisplayName]);

  const patch = (partial: Partial<ConsentimientoInformado>) =>
    setForm((p) => ({ ...p, ...partial }));

  const activeTemplate = useMemo(() => {
    return CONSENT_TEMPLATES.find((t) => t.id === selectedTemplateId) || CONSENT_TEMPLATES[0];
  }, [selectedTemplateId]);

  const applyTemplate = (tpl: ConsentTemplate) => {
    setSelectedTemplateId(tpl.id);
    patch({
      actoAutorizado: tpl.actoAutorizado,
      riesgos: tpl.riesgos,
      beneficios: tpl.beneficios,
      alternativas: tpl.alternativas,
      contingencias: tpl.contingencias,
    });
  };

  const loadBlankTemplate = () => {
    patch({
      actoAutorizado: '',
      riesgos: '',
      beneficios: '',
      alternativas: '',
      contingencias: '',
      firmaPaciente: false,
      firmaMedico: false,
    });
  };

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
      openConsentWindow(payload, activeTemplate.documentTitle);
      await saveConsentimiento(payload);
      if (status === 'cerrada') {
        const ev = makeClinicalEvent({
          type: 'consentimiento',
          createdBy: payload.medicoNombre,
          body: `Consentimiento 10.1 (${activeTemplate.label}): ${payload.actoAutorizado.slice(0, 60)}…`,
        });
        const nextEvents = appendClinicalEvent(patient, ev);
        const withEvents: Patient = {
          ...patient,
          eventosClinicos: nextEvents,
        };
        const synced = syncPatientFinanzas(withEvents);
        onSave({
          id: patient.id,
          eventosClinicos: nextEvents,
          finanzas: synced.finanzas,
        });
        const fresh = emptyConsentimiento(
          patient.id,
          config.hospitalDisplayName || resolveActivePrintBranding().name || '',
          profile?.nombre || '',
          profile?.cedulaProfesional,
          profile?.uid,
        );
        setForm({
          ...fresh,
          actoAutorizado: activeTemplate.actoAutorizado,
          riesgos: activeTemplate.riesgos,
          beneficios: activeTemplate.beneficios,
          alternativas: activeTemplate.alternativas,
          contingencias: activeTemplate.contingencias,
        });
      } else {
        setForm(payload);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo guardar el consentimiento');
    } finally {
      setSaving(false);
    }
  };

  const openConsentWindow = (c: ConsentimientoInformado, templateTitle?: string) => {
    const docTitle = templateTitle || activeTemplate.documentTitle || 'CONSENTIMIENTO INFORMADO';
    const sections: ClinicalPrintSection[] = [
      {
        title: '1. ACTO O PROCEDIMIENTO MÉDICO-QUIRÚRGICO AUTORIZADO',
        content: c.actoAutorizado || 'Procedimiento clínico a criterio del médico tratante.',
      },
      {
        title: '2. OBJETIVOS Y BENEFICIOS ESPERADOS',
        content: c.beneficios || 'Recuperación clínica, control de la patología y alivio sintomático.',
      },
      {
        title: '3. RIESGOS INHERENTES Y POSIBLES COMPLICACIONES',
        content: c.riesgos || 'Explicados verbalmente al paciente o familiar responsable.',
      },
    ];

    if (c.alternativas && c.alternativas.trim()) {
      sections.push({
        title: '4. PROCEDIMIENTOS ALTERNATIVOS',
        content: c.alternativas,
      });
    }

    if (c.contingencias && c.contingencias.trim()) {
      sections.push({
        title: '5. PLAN DE ATENCIÓN ANTE CONTINGENCIAS O URGENCIAS',
        content: c.contingencias,
      });
    }

    openClinicalPrintWindow({
      documentTitle: docTitle,
      documentSubtitle: `${c.establecimientoNombre || config.hospitalDisplayName || resolveActivePrintBranding().name || ''} · Folio: ${patient.id}`,
      badge: 'DOCUMENTO MÉDICO',
      patient,
      profile,
      timestamp: c.fechaHora || new Date(),
      authorName: c.medicoNombre || profile?.nombre || 'Médico Tratante',
      authorCedula: c.medicoCedula || profile?.cedulaProfesional || '',
      authorSpecialty: profile?.especialidad || 'Medicina General / Urgencias',
      sections,
      isConsent: true,
      consentDeclaration: activeTemplate.declaracion,
      patientSignatureName: c.firmanteNombre || patient.nombre,
      patientSignatureRole: c.firmanteRol === 'paciente' ? 'Paciente' : c.firmanteRol === 'tutor' ? 'Tutor / Familiar' : 'Representante Legal',
      patientSignatureParentesco: c.parentesco,
      patientSigned: Boolean(c.firmaPaciente),
      physicianSigned: Boolean(c.firmaMedico),
      testigo1: c.testigo1,
      testigo2: c.testigo2,
      autorizaComplicaciones: c.autorizaComplicaciones ?? true,
    });
  };

  return (
    <div className="space-y-4">
      {/* Selector de Plantillas Oficiales */}
      <HisPanel
        title="Formatos de Consentimiento Informado"
        subtitle="Seleccione una plantilla predefinida o capture un consentimiento personalizado."
      >
        <div className="mb-4">
          <div className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400 mb-2">
            Plantillas oficiales disponibles:
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
            {CONSENT_TEMPLATES.map((tpl) => {
              const isSelected = selectedTemplateId === tpl.id;
              const TplIcon = CONSENT_ICON_MAP[tpl.icon] || FileText;
              return (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => applyTemplate(tpl)}
                  className={`p-2.5 rounded-xl border text-left flex flex-col justify-between transition-all duration-150 ${
                    isSelected
                      ? 'bg-blue-50/80 border-blue-600 text-blue-950 dark:bg-blue-950/40 dark:border-blue-500 dark:text-blue-200 shadow-sm ring-1 ring-blue-500'
                      : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1 mb-1.5">
                    <TplIcon className="w-5 h-5 text-slate-600 dark:text-slate-300" />
                    {isSelected && <CheckCircle className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />}
                  </div>
                  <div className="text-xs font-bold leading-tight">{tpl.label}</div>
                  <div className="text-[10px] text-slate-500 dark:text-slate-400 mt-1">{tpl.category}</div>
                </button>
              );
            })}
          </div>
          <div className="mt-2 flex items-center justify-between text-xs">
            <span className="text-slate-600 dark:text-slate-400 italic">
              Plantilla activa: <strong>{activeTemplate.documentTitle}</strong>
            </span>
            <button
              type="button"
              onClick={loadBlankTemplate}
              className="text-xs font-semibold text-slate-600 dark:text-slate-300 hover:underline inline-flex items-center gap-1"
            >
              <FileText className="w-3 h-3" />
              <span>Limpiar / Formato en Blanco</span>
            </button>
          </div>
        </div>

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
            placeholder=""
          />
        </div>

        <div className="mt-3">
          <Input
            label="Acto o Procedimiento Autorizado"
            name="actoAutorizado"
            value={form.actoAutorizado}
            onChange={(e) => patch({ actoAutorizado: e.target.value })}
            theme={theme}
            readOnly={readOnly}
            required
            placeholder=""
          />
        </div>

        <div className="mt-3 space-y-3">
          <TextArea
            label="Objetivos y Beneficios Esperados"
            name="beneficios"
            value={form.beneficios}
            onChange={(e) => patch({ beneficios: e.target.value })}
            theme={theme}
            rows={2}
            readOnly={readOnly}
            placeholder=""
          />
          <TextArea
            label="Riesgos Inherentes y Posibles Complicaciones"
            name="riesgos"
            value={form.riesgos}
            onChange={(e) => patch({ riesgos: e.target.value })}
            theme={theme}
            rows={2}
            readOnly={readOnly}
            placeholder=""
          />
          <TextArea
            label="Procedimientos Alternativos"
            name="alternativas"
            value={form.alternativas}
            onChange={(e) => patch({ alternativas: e.target.value })}
            theme={theme}
            rows={1}
            readOnly={readOnly}
            placeholder=""
          />
          <TextArea
            label="Plan ante Contingencias o Urgencias Intraoperatorias"
            name="contingencias"
            value={form.contingencias}
            onChange={(e) => patch({ contingencias: e.target.value })}
            theme={theme}
            rows={1}
            readOnly={readOnly}
            placeholder=""
          />
        </div>

        <div className="mt-3 grid grid-cols-1 md:grid-cols-3 gap-3">
          <div>
            <label className={`block text-xs font-bold uppercase mb-1 ${theme.muted}`}>Rol firmante</label>
            <select
              value={form.firmanteRol}
              disabled={readOnly}
              onChange={(e) => patch({ firmanteRol: e.target.value as ConsentFirmanteRol })}
              className={`w-full px-3 py-2 border rounded-lg text-sm ${theme.input}`}
            >
              <option value="paciente">Paciente</option>
              <option value="tutor">Tutor / Familiar</option>
              <option value="representante">Representante legal</option>
            </select>
          </div>
          <Input
            label="Nombre del firmante"
            name="firmanteNombre"
            value={form.firmanteNombre}
            onChange={(e) => patch({ firmanteNombre: e.target.value })}
            theme={theme}
            readOnly={readOnly}
            required
          />
          <Input
            label="Parentesco (si no es paciente)"
            name="parentesco"
            value={form.parentesco || ''}
            onChange={(e) => patch({ parentesco: e.target.value })}
            theme={theme}
            readOnly={readOnly}
            placeholder=""
          />
        </div>

        <div className="mt-3 grid grid-cols-1 md:grid-cols-2 gap-3">
          <Input
            label="Testigo 1 (Nombre completo — NOM-004)"
            name="testigo1"
            value={form.testigo1 || ''}
            onChange={(e) => patch({ testigo1: e.target.value })}
            theme={theme}
            readOnly={readOnly}
            placeholder=""
          />
          <Input
            label="Testigo 2 (Nombre completo — NOM-004)"
            name="testigo2"
            value={form.testigo2 || ''}
            onChange={(e) => patch({ testigo2: e.target.value })}
            theme={theme}
            readOnly={readOnly}
            placeholder=""
          />
        </div>

        <div className="mt-4 space-y-2 text-xs">
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={form.autorizaComplicaciones}
              disabled={readOnly}
              onChange={(e) => patch({ autorizaComplicaciones: e.target.checked })}
            />
            <span>Autoriza atención de contingencias / urgencias derivadas del acto</span>
          </label>
          <label className="flex items-center gap-2 cursor-pointer font-semibold text-emerald-800 dark:text-emerald-300">
            <input
              type="checkbox"
              checked={form.firmaPaciente}
              disabled={readOnly}
              onChange={(e) => patch({ firmaPaciente: e.target.checked })}
            />
            <span>El paciente o familiar otorga su consentimiento informado tras haber recibido la explicación</span>
          </label>
          <label className="flex items-center gap-2 cursor-pointer font-semibold text-teal-800 dark:text-teal-300">
            <input
              type="checkbox"
              checked={form.firmaMedico}
              disabled={readOnly}
              onChange={(e) => patch({ firmaMedico: e.target.checked })}
            />
            <span>El médico tratante (con cédula profesional) certifica la explicación del acto</span>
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
            Cerrar y firmar consentimiento
          </button>
          <button
            type="button"
            onClick={() => openConsentWindow(form, activeTemplate.documentTitle)}
            className="his-btn-secondary min-h-[44px] inline-flex items-center gap-1.5 font-bold"
            title="Visualizar e imprimir formato oficial membretado en nueva ventana"
          >
            <Printer className="w-4 h-4 text-blue-600" />
            <span>Imprimir Consentimiento Oficial</span>
          </button>
        </div>
      </HisPanel>

      {/* Lista de Consentimientos Registrados en el Expediente */}
      <HisPanel title="Consentimientos Informados del Expediente" subtitle="Documentos asentados y protegidos. Visualice o imprima cualquier consentimiento emitido.">
        {items.length === 0 ? (
          <p className={`text-sm ${theme.muted}`}>Aún no hay consentimientos registrados en este folio de expediente.</p>
        ) : (
          <ul className="space-y-2">
            {items.map((c) => (
              <li key={c.id} className={`rounded-lg border p-3 text-sm flex flex-wrap items-center justify-between gap-2 ${theme.border}`}>
                <div>
                  <div className="flex items-center gap-2">
                    <span className={`font-semibold ${theme.text}`}>{c.actoAutorizado || 'Consentimiento Clínico'}</span>
                    <span
                      className={
                        c.status === 'cerrada'
                          ? 'text-[10px] font-black uppercase px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                          : 'text-[10px] font-black uppercase px-2 py-0.5 rounded bg-amber-500/15 text-amber-700 dark:text-amber-300'
                      }
                    >
                      {c.status === 'cerrada' ? 'CERRADO Y FIRMADO' : 'BORRADOR'}
                    </span>
                  </div>
                  <p className={`text-xs mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 ${theme.muted}`}>
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="w-3 h-3" />
                      {new Date(c.fechaHora).toLocaleString('es-MX')}
                    </span>
                    <span>·</span>
                    <span className="inline-flex items-center gap-1">
                      <User className="w-3 h-3" />
                      {c.firmanteNombre} ({c.firmanteRol}{c.parentesco ? ` - ${c.parentesco}` : ''})
                    </span>
                    <span>·</span>
                    <span className="inline-flex items-center gap-1">
                      <PenTool className="w-3 h-3" />
                      {c.medicoNombre}
                    </span>
                    {c.medicoCedula ? ` · Céd. ${c.medicoCedula}` : ''}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => openConsentWindow(c)}
                    className="his-btn-secondary text-xs px-3 py-1.5 flex items-center gap-1.5"
                    title="Abrir este consentimiento en formato imprimible en nueva ventana"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    <span>Imprimir</span>
                    <ExternalLink className="w-3 h-3" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </HisPanel>
    </div>
  );
}
