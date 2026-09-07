import { useState } from 'react';
import type { Patient } from '../../types';
import type { UserProfile } from '../../types/auth';
import type { NotaMedicaNom004 } from '../../types/nom004';
import {
  Shield,
  Printer,
  X,
} from '../../constants/icons';
import { PdfExportService } from '../../services/PdfExportService';

interface Props {
  patient: Patient;
  nota: NotaMedicaNom004;
  profile?: UserProfile | null;
  onClose?: () => void;
  selectedAseguradora?: string;
  onSelectAseguradora?: (aseg: string) => void;
}

export function SplitInsuranceLiveViewer({
  patient,
  nota,
  profile,
  onClose,
  selectedAseguradora = 'qualitas',
  onSelectAseguradora,
}: Props) {
  const [activeAseg, setActiveAseg] = useState<string>(selectedAseguradora || 'qualitas');

  const handleAsegChange = (aseg: string) => {
    setActiveAseg(aseg);
    onSelectAseguradora?.(aseg);
  };

  const isQualitas = activeAseg.toLowerCase().includes('qualitas') || activeAseg === 'qualitas';
  const isChubb = activeAseg.toLowerCase().includes('chubb') || activeAseg === 'chubb';

  // Cálculos y mapeos en vivo sincronizados con la HC y paciente
  const nombreCompleto =
    patient.nombre ||
    [nota.demograficos?.nombres, nota.demograficos?.apellidoPaterno, nota.demograficos?.apellidoMaterno]
      .filter(Boolean)
      .join(' ') ||
    'PACIENTE NO REGISTRADO';

  const nSiniestro = String(nota.siniestro?.nSiniestro || patient.aseguradoraSiniestro || patient.siniestro || '—');
  const nPoliza = String(nota.siniestro?.nPoliza || patient.aseguradoraPoliza || patient.poliza || '—');
  const nReporte = String(nota.siniestro?.nReporte || patient.aseguradoraReporte || patient.reporte || '—');
  const nInciso = String(nota.siniestro?.nInciso || '—');
  const fechaOcurrido = String(nota.siniestro?.fechaOcurrido || '—');
  const cinematica = String(nota.siniestro?.cinematica || 'Colisión / Trauma menor');
  const planTipo = String(nota.siniestro?.planTipo || 'Médico');

  const diagnosticoTexto =
    nota.diagnostico ||
    (typeof patient.diagnostico === 'string' ? patient.diagnostico : '') ||
    'Diagnóstico en estudio';

  const cie10Codigo = nota.codigoCie10 || '—';

  const resumenClinico =
    nota.padecimientoActual ||
    (typeof patient.notaMedica === 'string' ? patient.notaMedica : '') ||
    'Sin descripción del padecimiento actual.';

  const antecedentesTexto =
    nota.antecedentesPersonalesPatologicos ||
    nota.antecedentesHeredofamiliares ||
    'Interrogados y negados.';

  const planTexto = nota.tratamientoPlan || 'Reposo relativo y control por consulta.';

  const handleExportPdf = async () => {
    const pWithHc: Patient = {
      ...patient,
      historiaClinicaNom004: nota,
    };
    if (isQualitas) {
      await PdfExportService.generateAndOpenPdf(pWithHc, 'qualitas', profile);
    } else if (isChubb) {
      await PdfExportService.generateAndOpenPdf(pWithHc, 'chubb', profile);
    } else {
      await PdfExportService.generateAndOpenPdf(pWithHc, 'qualitas', profile);
    }
  };

  return (
    <div className="flex flex-col h-full bg-slate-100 dark:bg-slate-900 border-l border-slate-300 dark:border-slate-800 shadow-xl overflow-hidden">
      {/* Barra superior de control de la Aseguradora en Vivo */}
      <div className="shrink-0 flex items-center justify-between px-3 py-2 bg-[#0B2F64] text-white border-b border-blue-900">
        <div className="flex items-center gap-2 min-w-0">
          <Shield className="w-4 h-4 text-cyan-400 shrink-0" />
          <div className="min-w-0">
            <h3 className="text-xs font-black uppercase tracking-wider truncate flex items-center gap-1.5">
              <span>Informe Aseguradora en Vivo</span>
              <span className="text-[10px] bg-cyan-400/20 text-cyan-300 font-normal px-1.5 py-0.2 rounded border border-cyan-400/30">
                Live 1:1
              </span>
            </h3>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <select
            value={activeAseg}
            onChange={(e) => handleAsegChange(e.target.value)}
            className="bg-blue-950/90 text-cyan-200 border border-cyan-700/60 rounded px-2 py-1 text-xs font-bold focus:outline-none"
            aria-label="Seleccionar Aseguradora"
          >
            <option value="qualitas">Quálitas Compañía de Seguros</option>
            <option value="chubb">CHUBB Seguros México</option>
            <option value="inbursa">Seguros Inbursa</option>
            <option value="gnp">GNP Seguros</option>
            <option value="mapfre">MAPFRE México</option>
            <option value="axa">AXA Seguros</option>
          </select>

          <button
            type="button"
            onClick={handleExportPdf}
            className="px-2.5 py-1 rounded bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-black text-xs flex items-center gap-1 transition shadow-xs"
            title="Generar PDF Oficial con 42 campos autollenados"
          >
            <Printer className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Exportar PDF</span>
          </button>

          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="p-1 text-slate-300 hover:text-white rounded hover:bg-white/10 transition ml-1"
              title="Cerrar pantalla dividida"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Contenedor con Scroll de la Hoja Oficial Simulada de la Aseguradora */}
      <div className="flex-1 overflow-y-auto p-2 sm:p-4 bg-slate-200/90 dark:bg-slate-950/80">
        <div className="max-w-[760px] mx-auto bg-white text-slate-900 shadow-xl rounded-sm border border-slate-300 p-4 sm:p-6 text-[11px] leading-tight space-y-3 font-sans">
          {/* Cabecera del Formato Oficial */}
          <div className="border-b-2 border-slate-800 pb-2 flex items-center justify-between">
            <div>
              <div className="text-sm font-black tracking-tight uppercase text-slate-900">
                {isQualitas ? 'QUÁLITAS COMPAÑÍA DE SEGUROS, S.A. DE C.V.' : isChubb ? 'CHUBB SEGUROS MÉXICO, S.A.' : `${activeAseg.toUpperCase()} SEGUROS`}
              </div>
              <div className="text-[10px] text-slate-500 font-bold uppercase">
                INFORME MÉDICO DE ATENCIÓN INICIAL / COMPLEMENTARIO
              </div>
            </div>
            <div className="text-right text-[10px] font-mono text-slate-600">
              <div>Lugar: Mexicali, B.C.</div>
              <div>Fecha: {new Date().toLocaleDateString('es-MX')}</div>
            </div>
          </div>

          {/* Bloque de Identificación del Siniestro */}
          <div className="bg-slate-50 border border-slate-300 p-2 rounded-sm space-y-1.5">
            <div className="text-[10px] font-black uppercase text-slate-700 tracking-wider">
              1. DATOS DE LA PÓLIZA Y SINIESTRO
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <div>
                <span className="text-[9px] text-slate-500 uppercase block font-bold">N° Siniestro</span>
                <span className="font-mono font-bold text-blue-900">{nSiniestro}</span>
              </div>
              <div>
                <span className="text-[9px] text-slate-500 uppercase block font-bold">N° Póliza</span>
                <span className="font-mono font-bold text-blue-900">{nPoliza}</span>
              </div>
              <div>
                <span className="text-[9px] text-slate-500 uppercase block font-bold">N° Reporte</span>
                <span className="font-mono font-bold text-blue-900">{nReporte}</span>
              </div>
              <div>
                <span className="text-[9px] text-slate-500 uppercase block font-bold">Inciso</span>
                <span className="font-mono font-bold text-blue-900">{nInciso}</span>
              </div>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 pt-1 border-t border-slate-200">
              <div>
                <span className="text-[9px] text-slate-500 uppercase block font-bold">Fecha Ocurrencia</span>
                <span className="font-semibold text-slate-800">{fechaOcurrido}</span>
              </div>
              <div>
                <span className="text-[9px] text-slate-500 uppercase block font-bold">Cinemática</span>
                <span className="font-semibold text-slate-800">{cinematica}</span>
              </div>
              <div>
                <span className="text-[9px] text-slate-500 uppercase block font-bold">Tipo de Plan</span>
                <span className="font-semibold text-slate-800">{planTipo}</span>
              </div>
            </div>
          </div>

          {/* Bloque del Paciente */}
          <div className="bg-slate-50 border border-slate-300 p-2 rounded-sm space-y-1.5">
            <div className="text-[10px] font-black uppercase text-slate-700 tracking-wider">
              2. DATOS DEL LESIONADO / PACIENTE
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <div className="sm:col-span-2">
                <span className="text-[9px] text-slate-500 uppercase block font-bold">Nombre Completo</span>
                <span className="font-bold text-slate-900 uppercase">{nombreCompleto}</span>
              </div>
              <div>
                <span className="text-[9px] text-slate-500 uppercase block font-bold">Edad / Sexo</span>
                <span className="font-semibold text-slate-800">
                  {patient.edad ? `${patient.edad} años` : '—'} · {patient.sexo || '—'}
                </span>
              </div>
            </div>
          </div>

          {/* Bloque Médico / Padecimiento */}
          <div className="border border-slate-300 p-2 rounded-sm space-y-2">
            <div>
              <span className="text-[10px] font-black uppercase text-slate-700 block">
                3. RESUMEN CLÍNICO / ANTECEDENTES Y EVOLUCIÓN
              </span>
              <p className="text-[10.5px] text-slate-800 bg-slate-50/70 p-2 border border-slate-200 rounded-sm mt-1 whitespace-pre-wrap">
                {resumenClinico}
              </p>
            </div>

            <div>
              <span className="text-[10px] font-black uppercase text-slate-700 block">
                4. ANTECEDENTES DE IMPORTANCIA
              </span>
              <p className="text-[10px] text-slate-700 bg-slate-50/70 p-1.5 border border-slate-200 rounded-sm mt-0.5">
                {antecedentesTexto}
              </p>
            </div>

            <div>
              <span className="text-[10px] font-black uppercase text-slate-700 block">
                5. IMPRESIÓN DIAGNÓSTICA (CIE-10)
              </span>
              <div className="flex items-baseline gap-2 bg-blue-50/50 p-2 border border-blue-200 rounded-sm mt-0.5">
                <span className="font-mono font-bold text-blue-900 text-xs">{cie10Codigo}</span>
                <span className="font-bold text-slate-900">{diagnosticoTexto}</span>
              </div>
            </div>

            <div>
              <span className="text-[10px] font-black uppercase text-slate-700 block">
                6. PLAN DE TRATAMIENTO E INDICACIONES
              </span>
              <p className="text-[10.5px] text-slate-800 bg-slate-50/70 p-2 border border-slate-200 rounded-sm mt-1 whitespace-pre-wrap">
                {planTexto}
              </p>
            </div>
          </div>

          {/* Bloque de Médico Tratante y Cierre */}
          <div className="border border-slate-300 p-2 rounded-sm flex items-center justify-between text-[10px]">
            <div>
              <div className="font-black text-slate-900 uppercase">{profile?.nombre || 'Médico Tratante'}</div>
              <div className="text-slate-600">
                Cédula Prof.: <span className="font-mono font-bold">{profile?.cedulaProfesional || '—'}</span> · Especialidad: {profile?.especialidad || 'Medicina General'}
              </div>
              <div className="text-slate-500">Hospital Médica de la Ciudad · Mexicali, B.C.</div>
            </div>
            <div className="text-right border-t border-slate-400 pt-1 w-44">
              <span className="text-[9px] text-slate-500 uppercase block font-semibold">Firma y Sello del Médico</span>
              <div className="h-6" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
