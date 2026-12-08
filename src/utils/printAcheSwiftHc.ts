import type { Patient } from '../types';
import type { UserProfile } from '../types/auth';
import type { NotaMedicaNom004 } from '../types/nom004';
import { escapeHtml } from './print';
import { ageLabel } from './patientAge';
import { clinicalNameParts } from './pdfFormHelpers';
import {
  firstClinicalText,
  firstNonEmpty,
  parseNotaHydratedFromPatient,
  mergePatientSignos,
} from './hydrateAcheSwiftSheet';
import {
  ACHE_NATIVE_SHEET_EXTRA_CSS,
  asEntitySignatureBox,
  asFooter,
  asHeader,
  formatPrintVital,
  openAsDocWin,
  sanitizePrintFolio,
} from './printOfficialClinical';
import { clinicalInstitutionService } from '../services/clinicalInstitutionService';
import { resolveClinicalDoctor } from './resolveClinicalDoctor';
import { resolvePatientInsurerForFileName } from './clinicalFileName';
import {
  resolveActivePrintBranding,
  buildConfigurableWatermarkHtml,
  buildConfigurableTopMarginHtml,
} from '../types/printConfig';

const HC_NOM004_INSURER_EXTRA_NAMES = [
  'n_siniestro',
  'n_poliza',
  'n_reporte',
  'n_inciso',
  'fecha_ocurrido',
  'cinematica',
  'plan_tipo',
  'padecimiento_informe',
  'causa_atencion_chubb',
  'tipo_padecimiento',
  'referido',
  'relacionado_otro',
  'relacionado_otro_cual',
  'cpt',
  'complicaciones',
  'incapacidad_tipo',
  'incapacidad_inicio',
  'incapacidad_termino',
  'terapias_inicio',
  'clave_afiliacion',
  'derechohabiente',
  'causa_atencion',
  'familiar_responsable',
  'familiar_telefono',
  'referido_unidad',
];

/**
 * Imprime la hoja nativa (.as-doc) igual que vistaPreviaHC de AcheSwift:
 * clona el documento en pantalla con sus estilos dentro del motor único openAsDocWin.
 * Omite cualquier campo exclusivo de aseguradora para cumplir estrictamente NOM-004-SSA3-2012.
 */
export function printNativeAcheSwiftSheet(opts?: {
  rootId?: string;
  title?: string;
  folio?: string;
  patient?: Patient | null;
  aseguradora?: string;
  patientNombre?: string;
  fecha?: string | number | Date;
  docType?: string;
}): boolean {
  if (typeof document === 'undefined') return false;
  const rootId = opts?.rootId || 'print-area';
  const root = document.getElementById(rootId);
  const src = (root?.querySelector('.as-doc') as HTMLElement | null) || root;
  if (!src) return false;

  const liveExpSel = src.querySelector('select[name="expediente"]') as HTMLSelectElement | null;
  const liveSelectVal = liveExpSel ? String(liveExpSel.value || '').trim() : '';
  const resolvedAseg = resolvePatientInsurerForFileName(
    opts?.patient,
    liveSelectVal ? { expediente: liveSelectVal } : undefined,
    opts?.aseguradora,
  );

  const clone = src.cloneNode(true) as HTMLElement;
  clone.removeAttribute('hidden');
  const copyControl = (origList: NodeListOf<HTMLElement>, cloneList: NodeListOf<HTMLElement>) => {
    origList.forEach((orig, i) => {
      const dest = cloneList[i];
      if (!dest) return;
      if (orig instanceof HTMLTextAreaElement && dest instanceof HTMLTextAreaElement) {
        dest.value = orig.value;
        dest.defaultValue = orig.value;
        dest.textContent = orig.value;
        const h = orig.scrollHeight || 40;
        dest.style.height = `${Math.max(h, 40)}px`;
        dest.style.minHeight = `${Math.max(h, 40)}px`;
        dest.style.maxHeight = 'none';
        dest.style.overflow = 'visible';
        dest.style.whiteSpace = 'pre-wrap';
      } else if (orig instanceof HTMLInputElement && dest instanceof HTMLInputElement) {
        if (orig.type === 'checkbox' || orig.type === 'radio') {
          dest.checked = orig.checked;
          if (orig.checked) dest.setAttribute('checked', 'checked');
          else dest.removeAttribute('checked');
        } else {
          dest.value = orig.value;
          dest.defaultValue = orig.value;
          if (orig.value) dest.setAttribute('value', orig.value);
          else dest.removeAttribute('value');
        }
      }
    });
  };
  copyControl(src.querySelectorAll('textarea'), clone.querySelectorAll('textarea'));
  copyControl(src.querySelectorAll('input'), clone.querySelectorAll('input'));

  // Copiar selects ANTES de podar elementos para mantener alineación 1:1 de índices
  const srcSelects = src.querySelectorAll('select');
  const cloneSelects = clone.querySelectorAll('select');
  srcSelects.forEach((orig, i) => {
    const dest = cloneSelects[i];
    if (!dest) return;
    dest.value = orig.value;
    Array.from(dest.options).forEach((opt) => {
      opt.selected = opt.value === orig.value;
      if (opt.selected) opt.setAttribute('selected', 'selected');
      else opt.removeAttribute('selected');
    });
  });

  // Limpieza de elementos interactivos y bloques exclusivos de aseguradora (NOM-004-SSA3-2012)
  const unwantedSelectors = [
    '.no-print',
    '.no-print-dx',
    '.ache-rx-bar-quick',
    '.arb-search-box',
    '.arb-quick-input',
    '.arb-dropdown',
    '.arb-btn-drawer',
    '#ache_posology_modal',
    '#ache_farmacia_drawer',
    '#cie_search',
    '#cie_lista',
    '#cie_status',
    '#cie_tags',
    '#btn_cie10',
    '#btn_cie11',
    '#btn_cie11_oms',
    '#btn_ef_normal',
    '.ne-autofill-btn',
    '.med-firmante-select',
    '.med-firmante-wrap',
    '[name="med_firmante_id"]',
    '.prefill-banner',
    '.prefill-hint',
    '.skip-link',
    '.doc-context-bar',
    '.rx-cell-actions',
    '.rx-row-del',
    '#aseg_extra',
    '#qualitas_extra',
    '#chubb_extra',
    '#pemex_extra',
    '[data-insurer-extra]',
    '[name^="aseg_dyn_"]',
    'button:not(.keep-print)',
  ];
  clone.querySelectorAll(unwantedSelectors.join(', ')).forEach((el) => el.remove());

  HC_NOM004_INSURER_EXTRA_NAMES.forEach((fieldName) => {
    clone.querySelectorAll(`[name="${fieldName}"]`).forEach((ctrl) => {
      const fieldBox = ctrl.closest('.as-field, .field');
      if (fieldBox) fieldBox.remove();
      else ctrl.remove();
    });
  });

  // En impresión NOM-004, Expediente / Aseguradora muestra únicamente N° Expediente (folio limpio)
  const cleanFolioText = (opts?.folio || '').trim() || '—';
  clone.querySelectorAll('select[name="expediente"]').forEach((sel) => {
    const fieldBox = sel.closest('.as-field, .field');
    if (fieldBox) {
      const lbl = fieldBox.querySelector('label');
      if (lbl) lbl.textContent = 'N° Expediente';
      const existingPrint = fieldBox.querySelector('.as-select-print') as HTMLElement | null;
      if (existingPrint) {
        existingPrint.textContent = cleanFolioText;
        existingPrint.classList.remove('hidden');
        existingPrint.style.display = 'block';
        sel.remove();
        return;
      }
    }
    const replacement = document.createElement('div');
    replacement.className = 'as-val print-val';
    replacement.textContent = cleanFolioText;
    replacement.style.cssText = 'min-height:18px; padding:2px 4px; font-size:inherit; color:#111; line-height:1.2; word-break:break-word; border:none; background:transparent;';
    sel.parentNode?.replaceChild(replacement, sel);
  });

  // Reemplazar selects restantes por divs con el texto exacto de la opción seleccionada (sin flecha de dropdown)
  // EVITAR DUPLICADOS: Si en el contenedor ya existe .as-select-print, actualizar su valor y remover el select.
  clone.querySelectorAll('select').forEach((dest) => {
    const selectedOpt = dest.options[dest.selectedIndex];
    const text = (selectedOpt ? selectedOpt.text : dest.value) || '';

    const parent = dest.parentElement;
    const existingPrint = parent?.querySelector('.as-select-print') as HTMLElement | null;
    if (existingPrint) {
      existingPrint.textContent = text || '\u00A0';
      existingPrint.classList.remove('hidden');
      existingPrint.style.display = 'block';
      dest.remove();
    } else {
      const replacement = document.createElement('div');
      replacement.className = dest.className ? `${dest.className} print-val` : 'as-val print-val';
      replacement.textContent = text || '\u00A0';
      replacement.style.cssText = 'min-height:18px; padding:2px 4px; font-size:inherit; color:#111; line-height:1.2; word-break:break-word; border:none; background:transparent;';
      dest.parentNode?.replaceChild(replacement, dest);
    }
  });

  // Garantizar que ningún .as-field conserve duplicados accidentales de valor
  clone.querySelectorAll('.as-field').forEach((field) => {
    const valNodes = field.querySelectorAll('.as-select-print, .print-val');
    if (valNodes.length > 1) {
      for (let i = 1; i < valNodes.length; i++) {
        valNodes[i].remove();
      }
    }
  });

  clone.querySelectorAll('input, textarea, select, button').forEach((el) => {
    el.setAttribute('readonly', 'readonly');
    if (el instanceof HTMLInputElement || el instanceof HTMLSelectElement || el instanceof HTMLTextAreaElement) {
      el.disabled = true;
    }
    if (el instanceof HTMLButtonElement) el.style.display = 'none';
  });

  const title = opts?.title || 'Historia Clínica';
  const b = resolveActivePrintBranding();
  const topSpacer = buildConfigurableTopMarginHtml(b);
  const watermark = buildConfigurableWatermarkHtml(b);
  const logoHideRule =
    b.isPreprinted || !b.showLogo
      ? '\n  .as-header img, .header .logo-box, .as-header-logo img { display:none !important; }'
      : '';

  const opened = openAsDocWin(title, `${watermark}${topSpacer}${clone.outerHTML}`, {
    patientId: opts?.patient?.id,
    patientNombre: opts?.patientNombre || opts?.patient?.nombre,
    patient: opts?.patient,
    aseguradora: resolvedAseg,
    fecha: opts?.fecha,
    docType: opts?.docType || 'historia_clinica',
    enableInlineEdit: false,
    rehydrateFormControls: true,
    extraCss: `${ACHE_NATIVE_SHEET_EXTRA_CSS}${logoHideRule}`,
    width: 940,
    height: 1100,
  });
  return Boolean(opened);
}

function renderField(label: string, value?: unknown, full = false): string {
  const v = value != null && String(value).trim() ? String(value) : '—';
  return `<div class="as-field${full ? ' as-span-full' : ''}"><label>${escapeHtml(label)}</label><div class="val">${escapeHtml(v)}</div></div>`;
}

function renderRowSys(
  label: string,
  items: { key: string; label: string }[],
  dataRecord: Record<string, unknown>,
  detailText?: string,
): string {
  const checkSpans = items.map((item) => {
    const isChecked = Boolean(dataRecord[item.key] || dataRecord[item.key.toLowerCase()]);
    const mark = isChecked
      ? '<span style="display:inline-flex;align-items:center;justify-content:center;width:10px;height:10px;border:1px solid var(--as-accent, #1F4E79);background:var(--as-accent, #1F4E79);color:#fff;font-size:8px;line-height:1;font-weight:700;">x</span>'
      : '<span style="display:inline-block;width:10px;height:10px;border:1px solid #64748b;background:#fff;"></span>';
    const activeStyle = isChecked ? 'font-weight:700;color:var(--as-accent, #1F4E79);' : 'color:#555;';
    return `<span style="display:inline-flex;align-items:center;gap:3px;${activeStyle} margin-right:8px;">${mark} ${escapeHtml(item.label)}</span>`;
  }).join('');

  const detail = detailText && detailText.trim() ? detailText.trim() : 'No referido';

  return `
  <div class="row-sys">
    <div class="lab">${escapeHtml(label)}</div>
    <div class="cont">
      <div class="checks">${checkSpans}</div>
      <div class="detail">${escapeHtml(detail)}</div>
    </div>
  </div>`;
}

/**
 * Genera y abre en nueva ventana la Historia Clínica institucional
 * manteniendo exactamente la estructura de 14 secciones de Ache-Swift (doc_hc)
 * dentro del motor único de impresión (openAsDocWin).
 */
export function printAcheSwiftHistoriaClinica(
  patient: Patient,
  notaIn?: NotaMedicaNom004,
  profile?: UserProfile | null,
): void {
  const nota = notaIn || parseNotaHydratedFromPatient(
    patient,
    typeof patient.notaMedica === 'string' ? patient.notaMedica : '',
  );

  const acheData: Record<string, unknown> = {
    ...((patient.acheSwift?.data as Record<string, unknown>) || {}),
    ...((nota.acheSwiftData || {}) as Record<string, unknown>),
  };
  const names = clinicalNameParts(patient);
  const sv = mergePatientSignos(patient, nota, 'ms');
  const soma = nota.somatometria || {};

  const apellidoPaterno = firstNonEmpty(acheData.apellido_paterno, names.apellidoPaterno);
  const apellidoMaterno = firstNonEmpty(acheData.apellido_materno, names.apellidoMaterno);
  const nombres = firstNonEmpty(acheData.nombres, names.nombres);
  const edad = ageLabel(patient) || firstNonEmpty(acheData.edad) || (patient.edad ? `${patient.edad} años` : '—');
  const genero = patient.sexo === 'M' ? 'Masculino' : patient.sexo === 'F' ? 'Femenino' : firstNonEmpty(patient.sexo, acheData.genero) || '—';
  const curp = firstNonEmpty(patient.curp, acheData.curp) || '—';
  const folioClinico = sanitizePrintFolio(patient);
  const fechaHc = firstNonEmpty(patient.fechaIngreso, acheData.fecha_hc) || new Date().toISOString().split('T')[0];
  const fnac = firstNonEmpty(patient.fechaNacimiento, acheData.fnac) || '—';
  const telefono = firstNonEmpty(patient.telefono, acheData.tel) || '—';
  const direccion = firstNonEmpty(patient.direccion, acheData.direccion) || '—';
  const alergias = firstNonEmpty(nota.alergias, acheData.alergias_lista, acheData.app_alergias, acheData.alergias, patient.alergias) || 'No referido';
  const motivoPrint = firstClinicalText(patient, nota.motivoConsulta, acheData.motivo, patient.mecanismo);
  const padecimientoPrint = firstNonEmpty(nota.padecimientoActual, acheData.padecimiento, acheData.padecimientoActual);

  const peso = firstNonEmpty(soma.peso, acheData.peso, sv.peso);
  const talla = firstNonEmpty(soma.talla, acheData.talla, sv.talla);
  const imc = firstNonEmpty(soma.imc, acheData.imc);
  const pa = firstNonEmpty(sv.ta, acheData.pa);
  const fc = firstNonEmpty(sv.fc, acheData.fc);
  const fr = firstNonEmpty(sv.fr, acheData.fr);
  const temp = firstNonEmpty(sv.temp, acheData.temp);
  const sato2 = firstNonEmpty(sv.satO2, acheData.sato2);

  // Médico tratante resuelto fielmente según documento guardado / paciente / catálogo
  const docFirmante = resolveClinicalDoctor({
    patient,
    nota,
    acheData,
    profile,
  });
  const medNombre = docFirmante.nombre;
  const medCedula = docFirmante.cedula;
  const medEspecialidad = docFirmante.especialidad;
  const medUniversidad = docFirmante.universidad;
  const medFecha = docFirmante.fecha;

  const exploracionCapturada = String(acheData.ef_bloque_unico ?? '').trim();

  const isMasculino = genero.toLowerCase().startsWith('m');
  const b = resolveActivePrintBranding();
  const activeInst = clinicalInstitutionService.getActiveInstitution();
  const instName = firstNonEmpty(acheData.med_estab, b.name, activeInst.name);
  const instAddress = firstNonEmpty(acheData.med_dom, b.address, activeInst.address);
  const instClues = firstNonEmpty(acheData.med_clues, b.clues, activeInst.clues);

  const docBody = `
    ${asHeader('HISTORIA CLÍNICA')}

    <!-- 1. FICHA DE IDENTIFICACIÓN -->
    <div class="as-sec" data-block="identificacion_paciente">1. FICHA DE IDENTIFICACIÓN</div>
    <div class="as-grid as-g3" data-block="identificacion_paciente">
      ${renderField('Apellido paterno', apellidoPaterno)}
      ${renderField('Apellido materno', apellidoMaterno)}
      ${renderField('Nombre(s)', nombres)}
      ${renderField('N° Expediente', folioClinico)}
      ${renderField('Fecha HC', fechaHc)}
      ${renderField('Fecha nacimiento', fnac)}
      ${renderField('Edad', edad)}
      ${renderField('CURP / ID Paciente', curp)}
      ${renderField('Alergias (lista)', alergias)}
    </div>
    <div class="as-grid as-g3" data-block="identificacion_paciente">
      ${renderField('Género', genero)}
      ${renderField('Teléfono', telefono)}
      ${renderField('Dirección', direccion, true)}
      ${renderField('Correo', (acheData.correo as string) || '—')}
      ${renderField('Grupo étnico', (acheData.etnico as string) || '—')}
      ${renderField('Lugar de origen', (acheData.origen as string) || '—')}
      ${renderField('Ocupación', patient.ocupacion || (acheData.ocupacion as string) || '—')}
      ${renderField('Estado civil', patient.estadoCivil || (acheData.ecivil as string) || '—')}
      ${renderField('Religión', (acheData.religion as string) || '—')}
      ${renderField('Escolaridad', (acheData.escolaridad as string) || '—')}
      ${renderField('Hemotipo', patient.grupoSanguineo || (acheData.hemotipo as string) || '—')}
      ${renderField('Fuente de información', (acheData.fuente as string) || '—')}
      ${renderField('Servicio / Cuarto', patient.camaLabel || patient.habitacion || (acheData.servicio as string) || '—', true)}
    </div>

    <!-- 2. MOTIVO DE CONSULTA -->
    <div class="as-sec" data-block="motivo_consulta">2. MOTIVO DE CONSULTA</div>
    <div class="as-grid" data-block="motivo_consulta">
      ${renderField('Motivo principal', motivoPrint, true)}
    </div>

    <!-- 3. PADECIMIENTO ACTUAL -->
    <div class="as-sec" data-block="padecimiento_actual">3. PADECIMIENTO ACTUAL (Principio y Evolución)</div>
    <div class="as-grid" data-block="padecimiento_actual">
      ${renderField('Descripción del padecimiento actual', padecimientoPrint, true)}
    </div>

    <!-- 4. ANTECEDENTES HEREDOFAMILIARES -->
    <div class="as-sec" data-block="ahf">4. ANTECEDENTES HEREDOFAMILIARES</div>
    <div class="as-grid as-g3" data-block="ahf">
      ${renderField('Diabetes mellitus', (acheData.ahf_dm as string) || 'No referido')}
      ${renderField('Hipertensión arterial', (acheData.ahf_hta as string) || 'No referido')}
      ${renderField('Cardiopatías', (acheData.ahf_cardio as string) || 'No referido')}
      ${renderField('Tiroidopatías', (acheData.ahf_tiroides as string) || 'No referido')}
      ${renderField('Cáncer', (acheData.ahf_ca as string) || 'No referido')}
      ${renderField('Nefropatías', (acheData.ahf_nefro as string) || 'No referido')}
      ${renderField('Enf. mentales / psiquiátricas', (acheData.ahf_mental as string) || 'No referido')}
      ${renderField('Tuberculosis', (acheData.ahf_tb as string) || 'No referido')}
      ${renderField('Asma / Alergias', (acheData.ahf_asma as string) || 'No referido')}
      ${renderField('Otros (especificar)', (acheData.ahf_otros as string) || nota.antecedentesHeredofamiliares || 'No referido', true)}
    </div>

    <!-- 5. ANTECEDENTES PERSONALES NO PATOLÓGICOS -->
    <div class="as-sec" data-block="apnp">5. ANTECEDENTES PERSONALES NO PATOLÓGICOS</div>
    <div class="as-grid as-g2" data-block="apnp">
      ${renderField('Hábitos higiénicos', (acheData.apnp_higiene as string) || 'No referido')}
      ${renderField('Alimentación adecuada', (acheData.apnp_alim as string) || 'No referido')}
      ${renderField('Baño diario', (acheData.apnp_bano as string) || 'No referido')}
      ${renderField('Lavado dental diario', (acheData.apnp_dientes as string) || 'No referido')}
      ${renderField('Cambio de ropa diario', (acheData.apnp_ropa as string) || 'No referido')}
      ${renderField('Vivienda (tipo / servicios)', (acheData.apnp_vivienda as string) || 'No referido')}
      ${renderField('N° habitantes / hacinamiento', (acheData.apnp_hab as string) || 'No referido')}
      ${renderField('Zona (urbana / rural / marginada)', (acheData.apnp_zona as string) || 'No referido')}
      ${renderField('Tabaquismo (cig/día · años · ex)', (acheData.apnp_tabaco as string) || 'No referido')}
      ${renderField('Alcoholismo (tipo · frec. · cant.)', (acheData.apnp_alcohol as string) || 'No referido')}
      ${renderField('Drogas / sustancias psicoactivas', (acheData.apnp_drogas as string) || 'No referido')}
      ${renderField('Otros hábitos / observaciones', (acheData.apnp_otros as string) || nota.antecedentesPersonalesNoPatologicos || 'No referido')}
    </div>

    <!-- 6. ANTECEDENTES PERSONALES PATOLÓGICOS -->
    <div class="as-sec" data-block="app">6. ANTECEDENTES PERSONALES PATOLÓGICOS</div>
    <div class="as-grid as-g2" data-block="app">
      ${renderField('Cirugías previas', (acheData.app_cirugias as string) || 'No referido')}
      ${renderField('Hospitalizaciones', (acheData.app_hosp as string) || 'No referido')}
      ${renderField('Diabetes mellitus', (acheData.app_dm as string) || 'No referido')}
      ${renderField('Hipertensión arterial', (acheData.app_hta as string) || 'No referido')}
      ${renderField('Tiroidopatías', (acheData.app_tiroides as string) || 'No referido')}
      ${renderField('Cáncer', (acheData.app_ca as string) || 'No referido')}
      ${renderField('Alergias (meds / alimentos / otras)', firstNonEmpty(acheData.app_alergias, alergias) || 'No referido')}
      ${renderField('Traumatismos / fracturas', (acheData.app_trauma as string) || 'No referido')}
      ${renderField('Transfusiones', (acheData.app_transf as string) || 'No referido')}
      ${renderField('Enf. infectocontagiosas', (acheData.app_infec as string) || 'No referido')}
      ${renderField('Medicamentos actuales', (acheData.app_meds as string) || 'No referido', true)}
      ${renderField('Otros (especificar)', (acheData.app_otros as string) || nota.antecedentesPersonalesPatologicos || 'No referido', true)}
    </div>

    <!-- 7. GINECO-OBSTÉTRICOS -->
    <div class="as-sec" data-block="gineco">
      7. ANTECEDENTES GINECO-OBSTÉTRICOS
      ${isMasculino ? '<span style="font-size:9px;font-weight:400;margin-left:8px;background:rgba(255,255,255,0.2);color:#fff;padding:1px 6px;border-radius:3px;">No aplica · paciente masculino</span>' : ''}
    </div>
    ${isMasculino ? `
    <div class="as-grid" data-block="gineco">
      ${renderField('Observación', 'No aplica por ser paciente masculino', true)}
    </div>` : `
    <div class="as-grid as-g4" data-block="gineco">
      ${renderField('Menarca', (acheData.go_menarca as string) || '—')}
      ${renderField('Ciclos / Ritmo', (acheData.go_ciclos as string) || '—')}
      ${renderField('FUM', (acheData.go_fum as string) || '—')}
      ${renderField('IVSA', (acheData.go_ivsa as string) || '—')}
      ${renderField('Gestas (G)', (acheData.go_g as string) || '—')}
      ${renderField('Partos (P)', (acheData.go_p as string) || '—')}
      ${renderField('Cesáreas (C)', (acheData.go_c as string) || '—')}
      ${renderField('Abortos (A)', (acheData.go_a as string) || '—')}
      ${renderField('Ectópicos', (acheData.go_ect as string) || '—')}
      ${renderField('# Parejas', (acheData.go_parejas as string) || '—')}
      ${renderField('MAC', (acheData.go_mac as string) || '—')}
      ${renderField('Menopausia', (acheData.go_meno as string) || '—')}
      ${renderField('Últ. Papanicolau', (acheData.go_pap as string) || '—')}
      ${renderField('Resultado Pap', (acheData.go_pap_res as string) || '—')}
      ${renderField('Embarazo actual', (acheData.go_emb as string) || '—')}
      ${renderField('FPP', (acheData.go_fpp as string) || '—')}
      ${renderField('Otros / Observaciones', (acheData.go_otros as string) || nota.antecedentesGinecoObstetricos || '—', true)}
    </div>`}

    <!-- 8. INTERROGATORIO POR APARATOS Y SISTEMAS -->
    <div class="as-sec" data-block="aparatos_sistemas">8. INTERROGATORIO POR APARATOS Y SISTEMAS</div>

    ${renderRowSys('DIGESTIVO', [
      { key: 'dig_dolor', label: 'Dolor' }, { key: 'dig_naus', label: 'Náuseas' }, { key: 'dig_vom', label: 'Vómito' },
      { key: 'dig_diar', label: 'Diarrea' }, { key: 'dig_estr', label: 'Estreñimiento' }, { key: 'dig_agr', label: 'Agruras' },
      { key: 'dig_dist', label: 'Distensión' }, { key: 'dig_mel', label: 'Melena' }, { key: 'dig_hem', label: 'Hematemesis' },
    ], acheData, (acheData.dig_det as string) || nota.interrogatorioAparatosSistemas)}

    ${renderRowSys('RESPIRATORIO', [
      { key: 'resp_tos', label: 'Tos' }, { key: 'resp_disn', label: 'Disnea' }, { key: 'resp_dolor', label: 'Dolor torácico' },
      { key: 'resp_exp', label: 'Expectoración' }, { key: 'resp_hem', label: 'Hemoptisis' }, { key: 'resp_sib', label: 'Sibilancias' },
    ], acheData, (acheData.resp_det as string))}

    ${renderRowSys('CARDIOVASCULAR', [
      { key: 'cv_palp', label: 'Palpitaciones' }, { key: 'cv_dolor', label: 'Dolor precordial' }, { key: 'cv_disn', label: 'Disnea esfuerzo' },
      { key: 'cv_edema', label: 'Edema' }, { key: 'cv_sinc', label: 'Síncope' }, { key: 'cv_clau', label: 'Claudicación' },
    ], acheData, (acheData.cv_det as string))}

    ${renderRowSys('GENITOURINARIO', [
      { key: 'gu_disu', label: 'Disuria' }, { key: 'gu_pola', label: 'Polaquiuria' }, { key: 'gu_hem', label: 'Hematúria' },
      { key: 'gu_sec', label: 'Secreción' }, { key: 'gu_inc', label: 'Incontinencia' }, { key: 'gu_lumb', label: 'Dolor lumbar' },
      { key: 'gu_disp', label: 'Dispareunia' },
    ], acheData, (acheData.gu_det as string))}

    ${renderRowSys('SISTEMA NERVIOSO', [
      { key: 'sn_cef', label: 'Cefalea' }, { key: 'sn_mar', label: 'Mareo' }, { key: 'sn_ver', label: 'Vértigo' },
      { key: 'sn_conv', label: 'Convulsiones' }, { key: 'sn_par', label: 'Parestesias' }, { key: 'sn_deb', label: 'Debilidad' },
      { key: 'sn_vis', label: 'Alt. visión/audición/olfato' },
    ], acheData, (acheData.sn_det as string))}

    ${renderRowSys('MÚSCULO-ESQ.', [
      { key: 'me_mia', label: 'Mialgias' }, { key: 'me_art', label: 'Artralgias' }, { key: 'me_rig', label: 'Rigidez' },
      { key: 'me_lim', label: 'Limitación mov' }, { key: 'me_con', label: 'Contractura' }, { key: 'me_dol', label: 'Dolor lumbar/cervical' },
    ], acheData, (acheData.me_det as string))}

    ${renderRowSys('ENDÓCRINO / MET.', [
      { key: 'en_poliu', label: 'Poliuria' }, { key: 'en_polid', label: 'Polidipsia' }, { key: 'en_polif', label: 'Polifagia' },
      { key: 'en_peso', label: 'Pérdida/ganancia peso' }, { key: 'en_temp', label: 'Intol. calor/frío' },
    ], acheData, (acheData.en_det as string))}

    ${renderRowSys('PIEL Y ANEXOS', [
      { key: 'piel_pru', label: 'Prurito' }, { key: 'piel_eru', label: 'Erupciones' }, { key: 'piel_ulc', label: 'Úlceras' },
      { key: 'piel_col', label: 'Cambio coloración' }, { key: 'piel_cab', label: 'Caída cabello' },
    ], acheData, (acheData.piel_det as string))}

    ${renderRowSys('HEMATOLÓGICO', [
      { key: 'hem_sang', label: 'Sangrado fácil' }, { key: 'hem_equ', label: 'Equimosis' }, { key: 'hem_pet', label: 'Petequias' },
      { key: 'hem_ade', label: 'Adenopatías' },
    ], acheData, (acheData.hem_det as string))}

    <!-- 9. EXPLORACIÓN FÍSICA -->
    <div class="as-sec" data-block="exploracion_fisica">9. EXPLORACIÓN FÍSICA</div>
    <div class="as-sub">SIGNOS VITALES Y SOMATOMETRÍA</div>
    <div class="as-grid as-g8" data-block="signos_vitales">
      ${renderField('Peso', formatPrintVital(peso, 'kg'))}
      ${renderField('Talla', formatPrintVital(talla, 'cm'))}
      ${renderField('IMC', formatPrintVital(imc, 'kg/m²'))}
      ${renderField('PA', formatPrintVital(pa, 'mmHg'))}
      ${renderField('FC', formatPrintVital(fc, 'lpm'))}
      ${renderField('FR', formatPrintVital(fr, 'rpm'))}
      ${renderField('Temp', formatPrintVital(temp, '°C'))}
      ${renderField('SatO₂', formatPrintVital(sato2, '%'))}
    </div>
    <div class="as-grid" data-block="exploracion_fisica">
      ${exploracionCapturada
        ? renderField('Exploración física', exploracionCapturada, true)
        : `
      ${renderField('Habitus exterior (edad aparente, marcha, actitud, orientación x3, Glasgow)', acheData.habitus, true)}
      ${renderField('Piel y anexos', acheData.ef_piel, true)}
      ${renderField('Cabeza y cuello', acheData.ef_cabeza, true)}
      ${renderField('Tórax / Pulmones', acheData.ef_torax, true)}
      ${renderField('Cardiovascular', acheData.ef_cv, true)}
      ${renderField('Abdomen', acheData.ef_abd, true)}
      ${renderField('Genitales', acheData.ef_gen, true)}
      ${renderField('Extremidades', acheData.ef_ext, true)}
      ${renderField('Neurológico', acheData.ef_neuro, true)}
      ${renderField('Columna / Músculo-esquelético', firstNonEmpty(acheData.ef_columna, nota.exploracionFisica), true)}
        `}
    </div>

    <!-- 10. ESTUDIOS -->
    <div class="as-sec" data-block="estudios">10. RESULTADOS DE ESTUDIOS DE LABORATORIO, GABINETE Y OTROS</div>
    <div class="as-grid" data-block="estudios">
      ${renderField('Estudios auxiliares', firstNonEmpty(nota.estudiosAuxiliares, acheData.estudios), true)}
    </div>

    <!-- 11. DIAGNÓSTICOS -->
    <div class="as-sec" data-block="diagnostico">11. DIAGNÓSTICOS O PROBLEMAS CLÍNICOS</div>
    <div class="as-grid" data-block="diagnostico">
      ${renderField('Diagnóstico(s) CIE-10 / Problemas clínicos', firstNonEmpty(nota.diagnostico, acheData.dx, patient.diagnostico), true)}
      ${nota.codigoCie10 ? renderField('Código CIE-10', nota.codigoCie10, true) : ''}
    </div>

    <!-- 12. PRONÓSTICO -->
    <div class="as-sec" data-block="pronostico">12. PRONÓSTICO</div>
    <div class="prognostico-box" data-block="pronostico">
      <div class="prognostico-opts">
        <span><b>Pronóstico:</b></span>
        <span class="badge-prio" style="background:var(--as-accent-soft);color:var(--as-accent-ink);border:1px solid var(--as-accent-border);">
          ${escapeHtml(firstNonEmpty(nota.pronostico, acheData.pronostico) || '—')}
        </span>
      </div>
      <div style="font-size:10px;color:#475569;margin-top:2px;">
        <b>Fundamento:</b> ${escapeHtml(firstNonEmpty(acheData.pronostico_fund) || '—')}
      </div>
    </div>

    <!-- 13. PLAN DE MANEJO -->
    <div class="as-sec" data-block="plan_manejo">13. PLAN DE MANEJO E INDICACIÓN TERAPÉUTICA</div>
    <div class="as-grid" data-block="plan_manejo">
      ${renderField('Plan de manejo', firstNonEmpty(nota.tratamientoPlan, acheData.plan, acheData.plan_tratamiento), true)}
    </div>

    <!-- 14. MÉDICO TRATANTE Y ESTABLECIMIENTO -->
    <div class="as-sec" data-block="medico_establecimiento">14. MÉDICO TRATANTE Y ESTABLECIMIENTO</div>
    ${asEntitySignatureBox({
      medNombre,
      medCedula,
      medUniversidad,
      medEspecialidad,
      medFecha,
      estabOverride: instName,
      domOverride: instAddress,
      cluesOverride: instClues,
    })}

    <!-- Pie Oficial -->
    ${asFooter()}
  `;

  openAsDocWin(`Historia Clínica — ${patient.nombre || 'Paciente'}`, docBody, {
    patientId: patient.id,
    patientNombre: patient.nombre,
    patient,
    aseguradora: resolvePatientInsurerForFileName(patient, nota),
    fecha: patient.fechaAtencion || patient.fechaIngreso || patient.fecha,
    docType: 'historia_clinica',
    width: 940,
    height: 1100,
  });
}
