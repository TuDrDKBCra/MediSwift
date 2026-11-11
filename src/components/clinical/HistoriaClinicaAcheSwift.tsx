import React, { useState, useEffect, useRef } from 'react';
import { Lightbulb, Pin } from 'lucide-react';
import { useHospitalDoctors } from '../../hooks/useHospitalDoctors';
import { getActiveAseguradoras, addActiveAseguradora } from '../../constants/catalogs';
import {
  clinicalInstitutionService,
  INSTITUTION_CHANGED_EVENT,
  type ClinicalInstitution,
} from '../../services/clinicalInstitutionService';
import { tenantService } from '../../services/tenantService';
import {
  isCustomHospitalLogoUrl,
  normalizeSwiftTenantId,
  resolveInitialSessionTenantId,
} from '../../utils/bootBrandingSync';
import './HistoriaClinicaAcheSwift.css';

export interface AcheSwiftFormProps {
  data: Record<string, string>;
  onChange: (key: string, value: string) => void;
}

export const HistoriaClinicaAcheSwift: React.FC<AcheSwiftFormProps> = ({ data, onChange }) => {
  const { doctors } = useHospitalDoctors();
  const [institution, setInstitution] = useState<ClinicalInstitution>(() =>
    clinicalInstitutionService.getActiveInstitution(),
  );
  const [localData, setLocalData] = useState<Record<string, string>>(data);
  const [aseguradorasList, setAseguradorasList] = useState<string[]>(getActiveAseguradoras);
  const debounceTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isTyping = useRef(false);
  const pendingChanges = useRef<Record<string, string>>({});

  useEffect(() => {
    const onInstUpdate = () => setInstitution(clinicalInstitutionService.getActiveInstitution());
    window.addEventListener(INSTITUTION_CHANGED_EVENT, onInstUpdate);
    window.addEventListener('mediswift_tenant_changed', onInstUpdate);
    window.addEventListener('mediswift_branding_updated', onInstUpdate);
    return () => {
      window.removeEventListener(INSTITUTION_CHANGED_EVENT, onInstUpdate);
      window.removeEventListener('mediswift_tenant_changed', onInstUpdate);
      window.removeEventListener('mediswift_branding_updated', onInstUpdate);
    };
  }, []);

  useEffect(() => {
    const handler = () => setAseguradorasList(getActiveAseguradoras());
    window.addEventListener('mediswift_aseguradoras_changed', handler);
    return () => window.removeEventListener('mediswift_aseguradoras_changed', handler);
  }, []);

  useEffect(() => {
    if (!isTyping.current) {
      setLocalData(data);
    }
  }, [data]);

  const handleLocalChange = (key: string, val: any) => {
    isTyping.current = true;
    setLocalData(prev => ({ ...prev, [key]: val }));
    pendingChanges.current[key] = val;
    if (debounceTimer.current) clearTimeout(debounceTimer.current);
    debounceTimer.current = setTimeout(() => {
      isTyping.current = false;
      const changes = { ...pendingChanges.current };
      pendingChanges.current = {};
      Object.entries(changes).forEach(([k, v]) => onChange(k, v));
    }, 400);
  };

  const activeTenantId = normalizeSwiftTenantId(
    tenantService.getActiveTenant()?.id || institution?.id || resolveInitialSessionTenantId(),
  );
  const activeLogo = isCustomHospitalLogoUrl(institution?.logoUrl)
    ? institution.logoUrl
    : activeTenantId === 'mediswift-flagship'
      ? '/logo-mediswift.png'
      : '';

  return (
    <div className="ache-swift-theme">
<div id="doc_hc" className="doc-panel">
  
  <div className="header">
    <div className="logo-box" style={{ minHeight: '90px' }}>{activeLogo ? <img src={activeLogo} alt={institution?.name || 'Logotipo institucional'} style={{ height: '90px', width: 'auto' }} /> : null}</div>
    <h2>HISTORIA CLÍNICA</h2>
  </div>


  
<div className="sec">1. FICHA DE IDENTIFICACIÓN</div>
  <div className="grid g3">
    <div className="field">
      <label>Apellido paterno</label>
      <input name="apellido_paterno" type="text" placeholder="" autoComplete="family-name"  value={localData.apellido_paterno || ''} onChange={e => handleLocalChange('apellido_paterno', e.target.value)} />
    </div>
    <div className="field">
      <label>Apellido materno</label>
      <input name="apellido_materno" type="text" placeholder=""  value={localData.apellido_materno || ''} onChange={e => handleLocalChange('apellido_materno', e.target.value)} />
    </div>
    <div className="field">
      <label>Nombre(s)</label>
      <input name="nombres" type="text" placeholder="" autoComplete="given-name"  value={localData.nombres || ''} onChange={e => handleLocalChange('nombres', e.target.value)} />
    </div>
    <div className="field">
      <label style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '3px' }}>
        <span>Expediente / Aseguradora</span>
        <div style={{ display: 'flex', gap: '4px' }}>
          <button
            type="button"
            onClick={() => {
              const nueva = prompt('Nombre de la nueva aseguradora o convenio:');
              if (nueva && nueva.trim()) {
                const clean = nueva.trim();
                addActiveAseguradora(clean);
                handleLocalChange('expediente', clean);
              }
            }}
            style={{ fontSize: '9.5px', padding: '1px 6px', background: '#dcfce7', color: '#15803d', border: '1px solid #bbf7d0', borderRadius: '4px', cursor: 'pointer', fontWeight: '700' }}
            title="Agregar nueva aseguradora o convenio a la lista"
          >
            + Agregar
          </button>
        </div>
      </label>
      <select
        name="expediente"
        id="sel_aseg"
        value={localData.expediente || ''}
        onChange={e => {
          if (e.target.value === '__nueva__') {
            const nueva = prompt('Nombre de la nueva aseguradora o convenio:');
            if (nueva && nueva.trim()) {
              const clean = nueva.trim();
              addActiveAseguradora(clean);
              handleLocalChange('expediente', clean);
            }
            return;
          }
          handleLocalChange('expediente', e.target.value);
        }}
      >
        <option value="">— Seleccione tipo de atención —</option>
        {aseguradorasList.map((a) => (
          <option key={a} value={a}>
            {a}
          </option>
        ))}
        <option value="__nueva__">+ Agregar otra aseguradora / convenio…</option>
      </select>
    </div>
    <div className="field">
      <label>Fecha HC</label>
      <input name="fecha_hc" type="date"  value={localData.fecha_hc || ''} onChange={e => handleLocalChange('fecha_hc', e.target.value)} />
    </div>
    <div className="field">
      <label>Fecha nacimiento</label>
      <input name="fnac" type="date" title="Si se indica, la edad se calcula sola"  value={localData.fnac || ''} onChange={e => handleLocalChange('fnac', e.target.value)} />
    </div>
    <div className="field">
      <label>Edad</label>
      <input name="edad" type="text" placeholder="" title="Se calcula con la fecha de nacimiento; si no hay fecha, puede editarla"  value={localData.edad || ''} onChange={e => handleLocalChange('edad', e.target.value)} />
    </div>
    <div className="field">
      <label>CURP / ID paciente</label>
      <input name="curp" type="text" placeholder="" autoComplete="off" style={{ textTransform: 'uppercase' }}  value={localData.curp || ''} onChange={e => handleLocalChange('curp', e.target.value)} />
    </div>
    <div className="field">
      <label>Alergias (lista)</label>
      <input name="alergias_lista" type="text" placeholder="" title="Separar con punto y coma"  value={localData.alergias_lista || ''} onChange={e => handleLocalChange('alergias_lista', e.target.value)} />
    </div>
  </div>
  
  <input type="hidden" name="nombre" id="nombre_completo" defaultValue="" />

  {(() => {
    const exp = (localData.expediente || '').toLowerCase();
    const isParticular = !exp || exp === 'particular' || exp === 'consulta privada' || exp === 'consultas privadas' || exp === 'consulta_privada' || exp.includes('sin seguro');
    const isQualitas = exp.includes('qualitas');
    const isChubb = exp.includes('chubb');
    const isPemex = exp.includes('pemex') || exp.includes('amhi');
    return (
      <div id="aseg_extra" style={{ display: isParticular ? 'none' : 'block', marginTop: '6px' }}>
        <div className="grid g3">
          <div className="field"><label>N° Siniestro</label><input name="n_siniestro" type="text" value={localData.n_siniestro || ''} onChange={e => handleLocalChange('n_siniestro', e.target.value)} /></div>
          <div className="field"><label>N° Póliza</label><input name="n_poliza" type="text" value={localData.n_poliza || ''} onChange={e => handleLocalChange('n_poliza', e.target.value)} /></div>
          <div className="field"><label>N° Reporte</label><input name="n_reporte" type="text" value={localData.n_reporte || ''} onChange={e => handleLocalChange('n_reporte', e.target.value)} /></div>
          <div className="field"><label>N° Inciso</label><input name="n_inciso" type="text" value={localData.n_inciso || ''} onChange={e => handleLocalChange('n_inciso', e.target.value)} /></div>
          <div className="field"><label>Fecha ocurrido siniestro</label><input name="fecha_ocurrido" type="date" value={localData.fecha_ocurrido || ''} onChange={e => handleLocalChange('fecha_ocurrido', e.target.value)} /></div>
        </div>
        <div className="grid g2" id="qualitas_extra" style={{ display: isQualitas ? 'grid' : 'none' }}>
          <div className="field"><label>Cinemática de trauma</label>
            <select name="cinematica" value={localData.cinematica || ''} onChange={e => handleLocalChange('cinematica', e.target.value)}>
              <option value="">—</option>
              <option value="colision">Colisión</option>
              <option value="atropello">Atropello</option>
              <option value="volcadura">Volcadura</option>
              <option value="caida">Caída</option>
              <option value="robo">Robo con violencia</option>
              <option value="otro">Otro</option>
            </select>
          </div>
          <div className="field"><label>Tipo plan de manejo</label>
            <select name="plan_tipo" value={localData.plan_tipo || ''} onChange={e => handleLocalChange('plan_tipo', e.target.value)}>
              <option value="medico">Médico</option>
              <option value="hospitalario">Hospitalario</option>
              <option value="quirurgico">Quirúrgico</option>
            </select>
          </div>
        </div>
        <div className="grid g3" id="chubb_extra" style={{ display: isChubb ? 'grid' : 'none', marginTop: '6px' }}>
          <div className="field"><label>Causa de atención</label>
            <select name="causa_atencion_chubb" value={localData.causa_atencion_chubb || ''} onChange={e => handleLocalChange('causa_atencion_chubb', e.target.value)}>
              <option value="">—</option>
              <option value="embarazo">Embarazo</option>
              <option value="enfermedad">Enfermedad</option>
              <option value="accidente">Accidente</option>
            </select>
          </div>
          <div className="field"><label>Tipo de padecimiento</label>
            <select name="tipo_padecimiento" value={localData.tipo_padecimiento || ''} onChange={e => handleLocalChange('tipo_padecimiento', e.target.value)}>
              <option value="">—</option>
              <option value="agudo">Agudo</option>
              <option value="cronico">Crónico</option>
              <option value="adquirido">Adquirido</option>
              <option value="congenito">Congénito</option>
            </select>
          </div>
          <div className="field"><label>Referido por otro médico</label><input name="referido" type="text" value={localData.referido || ''} onChange={e => handleLocalChange('referido', e.target.value)} /></div>
          <div className="field"><label>Código CIE-10</label><input name="cie10" type="text" placeholder="" value={localData.cie10 || ''} onChange={e => handleLocalChange('cie10', e.target.value)} /></div>
          <div className="field"><label>Relacionado con otro padecimiento</label>
            <select name="relacionado_otro" value={localData.relacionado_otro || ''} onChange={e => handleLocalChange('relacionado_otro', e.target.value)}>
              <option value="">—</option>
              <option value="No">No</option>
              <option value="si">Sí</option>
            </select>
          </div>
          <div className="field"><label>Cuál padecimiento (si relaciona)</label><input name="relacionado_otro_cual" type="text" value={localData.relacionado_otro_cual || ''} onChange={e => handleLocalChange('relacionado_otro_cual', e.target.value)} /></div>
          <div className="field"><label>Código CPT-4</label><input name="cpt" type="text" value={localData.cpt || ''} onChange={e => handleLocalChange('cpt', e.target.value)} /></div>
          <div className="field"><label>Complicaciones</label><input name="complicaciones" type="text" value={localData.complicaciones || ''} onChange={e => handleLocalChange('complicaciones', e.target.value)} /></div>
          <div className="field"><label>Incapacidad</label>
            <select name="incapacidad_tipo" value={localData.incapacidad_tipo || ''} onChange={e => handleLocalChange('incapacidad_tipo', e.target.value)}>
              <option value="">—</option>
              <option value="temporal">Temporal</option>
              <option value="permanente">Permanente</option>
            </select>
          </div>
          <div className="field"><label>Inicio incapacidad</label><input name="incapacidad_inicio" type="date" value={localData.incapacidad_inicio || ''} onChange={e => handleLocalChange('incapacidad_inicio', e.target.value)} /></div>
          <div className="field"><label>Término incapacidad</label><input name="incapacidad_termino" type="date" value={localData.incapacidad_termino || ''} onChange={e => handleLocalChange('incapacidad_termino', e.target.value)} /></div>
          <div className="field"><label>Inicio terapias rehabilitación</label><input name="terapias_inicio" type="date" value={localData.terapias_inicio || ''} onChange={e => handleLocalChange('terapias_inicio', e.target.value)} /></div>
        </div>
        <div className="grid g3" id="pemex_extra" style={{ display: isPemex ? 'grid' : 'none', marginTop: '6px' }}>
          <div className="field"><label>Clave de Afiliación</label><input name="clave_afiliacion" type="text" placeholder="" value={localData.clave_afiliacion || ''} onChange={e => handleLocalChange('clave_afiliacion', e.target.value)} /></div>
          <div className="field"><label>Derechohabiente</label>
            <select name="derechohabiente" value={localData.derechohabiente || ''} onChange={e => handleLocalChange('derechohabiente', e.target.value)}>
              <option value="titular">Titular</option>
              <option value="conyuge">Cónyuge</option>
              <option value="hijos">Hijos</option>
              <option value="padres">Padres</option>
            </select>
          </div>
          <div className="field"><label>Causa de atención</label>
            <select name="causa_atencion" value={localData.causa_atencion || ''} onChange={e => handleLocalChange('causa_atencion', e.target.value)}>
              <option value="tx_medico">Tx Médico</option>
              <option value="cirugia_programada">Cirugía Programada</option>
              <option value="cirugia_urgencia">Cirugía Urgencia</option>
              <option value="ambulancia">Ambulancia</option>
              <option value="oxigeno">Oxígeno</option>
              <option value="accidente">Accidente</option>
            </select>
          </div>
          <div className="field"><label>Familiar Responsable</label><input name="familiar_responsable" type="text" placeholder="" value={localData.familiar_responsable || ''} onChange={e => handleLocalChange('familiar_responsable', e.target.value)} /></div>
          <div className="field"><label>Teléfono Familiar</label><input name="familiar_telefono" type="text" placeholder="" value={localData.familiar_telefono || ''} onChange={e => handleLocalChange('familiar_telefono', e.target.value)} /></div>
          <div className="field"><label>Referido por (Médico/Unidad)</label><input name="referido_unidad" type="text" placeholder="" value={localData.referido_unidad || ''} onChange={e => handleLocalChange('referido_unidad', e.target.value)} /></div>
        </div>

      </div>
    );
  })()}

  <div className="grid g3" style={{ marginTop: '4px' }}>

    <div className="field">
      <label>Género</label>
      <select name="genero" value={localData.genero || ''} onChange={e => handleLocalChange('genero', e.target.value)}><option >—</option><option>Femenino</option><option>Masculino</option><option>Otro</option></select>
    </div>
    <div className="field">
      <label>Teléfono</label>
      <input name="tel" type="tel"  value={localData.tel || ''} onChange={e => handleLocalChange('tel', e.target.value)} />
    </div>
    <div className="field" style={{ gridColumn: 'span 2' }}>
      <label>Dirección</label>
      <input name="direccion" type="text"  value={localData.direccion || ''} onChange={e => handleLocalChange('direccion', e.target.value)} />
    </div>
    <div className="field">
      <label>Correo</label>
      <input name="correo" type="email"  value={localData.correo || ''} onChange={e => handleLocalChange('correo', e.target.value)} />
    </div>
    <div className="field">
      <label>Grupo étnico</label>
      <input name="etnico" type="text" placeholder=""  value={localData.etnico || ''} onChange={e => handleLocalChange('etnico', e.target.value)} />
    </div>
    <div className="field">
      <label>Lugar de origen</label>
      <input name="origen" type="text"  value={localData.origen || ''} onChange={e => handleLocalChange('origen', e.target.value)} />
    </div>
    <div className="field">
      <label>Ocupación</label>
      <input name="ocupacion" type="text"  value={localData.ocupacion || ''} onChange={e => handleLocalChange('ocupacion', e.target.value)} />
    </div>
    <div className="field">
      <label>Estado civil</label>
      <input name="ecivil" type="text"  value={localData.ecivil || ''} onChange={e => handleLocalChange('ecivil', e.target.value)} />
    </div>
    <div className="field">
      <label>Religión</label>
      <input name="religion" type="text"  value={localData.religion || ''} onChange={e => handleLocalChange('religion', e.target.value)} />
    </div>
    <div className="field">
      <label>Escolaridad</label>
      <input name="escolaridad" type="text"  value={localData.escolaridad || ''} onChange={e => handleLocalChange('escolaridad', e.target.value)} />
    </div>
    <div className="field">
      <label>Hemotipo</label>
      <input name="hemotipo" type="text"  value={localData.hemotipo || ''} onChange={e => handleLocalChange('hemotipo', e.target.value)} />
    </div>
    <div className="field">
      <label>Fuente de información</label>
      <input name="fuente" type="text" placeholder=""  value={localData.fuente || ''} onChange={e => handleLocalChange('fuente', e.target.value)} />
    </div>
    <div className="field">
      <label>Servicio / Cuarto</label>
      <input name="servicio" type="text" placeholder=""  value={localData.servicio || ''} onChange={e => handleLocalChange('servicio', e.target.value)} />
    </div>
  </div>

  
  <div className="sec">2. MOTIVO DE CONSULTA</div>
  <div className="grid">
    <div className="field full">
      <label>Motivo principal</label>
      <textarea name="motivo" rows={1} value={localData.motivo || ''} onChange={e => handleLocalChange('motivo', e.target.value)} />
    </div>
  </div>

  
  <div className="sec">3. PADECIMIENTO ACTUAL (Principio y Evolución)</div>
  <div className="sub">Incluir: inicio, evolución cronológica, características, tratamientos previos (convencionales / alternativos / tradicionales)</div>
  <div className="grid">
    <div className="field full">
      <label>Descripción del padecimiento actual</label>
      <textarea name="padecimiento" rows={1} value={localData.padecimiento || ''} onChange={e => handleLocalChange('padecimiento', e.target.value)} />
    </div>
  </div>

  
  <div className="sec">4. ANTECEDENTES HEREDOFAMILIARES</div>
  <div className="grid g3">
    <div className="field"><label>Diabetes mellitus</label><input name="ahf_dm" type="text" placeholder=""  value={localData.ahf_dm || ''} onChange={e => handleLocalChange('ahf_dm', e.target.value)} /></div>
    <div className="field"><label>Hipertensión arterial</label><input name="ahf_hta" type="text"  value={localData.ahf_hta || ''} onChange={e => handleLocalChange('ahf_hta', e.target.value)} /></div>
    <div className="field"><label>Cardiopatías</label><input name="ahf_cardio" type="text"  value={localData.ahf_cardio || ''} onChange={e => handleLocalChange('ahf_cardio', e.target.value)} /></div>
    <div className="field"><label>Tiroidopatías</label><input name="ahf_tiroides" type="text"  value={localData.ahf_tiroides || ''} onChange={e => handleLocalChange('ahf_tiroides', e.target.value)} /></div>
    <div className="field"><label>Cáncer</label><input name="ahf_ca" type="text"  value={localData.ahf_ca || ''} onChange={e => handleLocalChange('ahf_ca', e.target.value)} /></div>
    <div className="field"><label>Nefropatías</label><input name="ahf_nefro" type="text"  value={localData.ahf_nefro || ''} onChange={e => handleLocalChange('ahf_nefro', e.target.value)} /></div>
    <div className="field"><label>Enf. mentales / psiquiátricas</label><input name="ahf_mental" type="text"  value={localData.ahf_mental || ''} onChange={e => handleLocalChange('ahf_mental', e.target.value)} /></div>
    <div className="field"><label>Tuberculosis</label><input name="ahf_tb" type="text"  value={localData.ahf_tb || ''} onChange={e => handleLocalChange('ahf_tb', e.target.value)} /></div>
    <div className="field"><label>Asma / Alergias</label><input name="ahf_asma" type="text"  value={localData.ahf_asma || ''} onChange={e => handleLocalChange('ahf_asma', e.target.value)} /></div>
    <div className="field full"><label>Otros (especificar)</label><input name="ahf_otros" type="text"  value={localData.ahf_otros || ''} onChange={e => handleLocalChange('ahf_otros', e.target.value)} /></div>
  </div>

  
  <div className="sec">5. ANTECEDENTES PERSONALES NO PATOLÓGICOS</div>
  <div className="grid g2">
    <div className="field"><label>Hábitos higiénicos</label><input name="apnp_higiene" type="text"  value={localData.apnp_higiene || ''} onChange={e => handleLocalChange('apnp_higiene', e.target.value)} /></div>
    <div className="field"><label>Alimentación adecuada</label><input name="apnp_alim" type="text"  value={localData.apnp_alim || ''} onChange={e => handleLocalChange('apnp_alim', e.target.value)} /></div>
    <div className="field"><label>Baño diario</label><input name="apnp_bano" type="text" placeholder=""  value={localData.apnp_bano || ''} onChange={e => handleLocalChange('apnp_bano', e.target.value)} /></div>
    <div className="field"><label>Lavado dental diario</label><input name="apnp_dientes" type="text"  value={localData.apnp_dientes || ''} onChange={e => handleLocalChange('apnp_dientes', e.target.value)} /></div>
    <div className="field"><label>Cambio de ropa diario</label><input name="apnp_ropa" type="text"  value={localData.apnp_ropa || ''} onChange={e => handleLocalChange('apnp_ropa', e.target.value)} /></div>
    <div className="field"><label>Vivienda (tipo / servicios)</label><input name="apnp_vivienda" type="text"  value={localData.apnp_vivienda || ''} onChange={e => handleLocalChange('apnp_vivienda', e.target.value)} /></div>
    <div className="field"><label>N° habitantes / hacinamiento</label><input name="apnp_hab" type="text"  value={localData.apnp_hab || ''} onChange={e => handleLocalChange('apnp_hab', e.target.value)} /></div>
    <div className="field"><label>Zona (urbana / rural / marginada)</label><input name="apnp_zona" type="text"  value={localData.apnp_zona || ''} onChange={e => handleLocalChange('apnp_zona', e.target.value)} /></div>
    <div className="field"><label>Tabaquismo (cig/día · años · ex)</label><input name="apnp_tabaco" type="text"  value={localData.apnp_tabaco || ''} onChange={e => handleLocalChange('apnp_tabaco', e.target.value)} /></div>
    <div className="field"><label>Alcoholismo (tipo · frec. · cant.)</label><input name="apnp_alcohol" type="text"  value={localData.apnp_alcohol || ''} onChange={e => handleLocalChange('apnp_alcohol', e.target.value)} /></div>
    <div className="field"><label>Drogas / sustancias psicoactivas</label><input name="apnp_drogas" type="text"  value={localData.apnp_drogas || ''} onChange={e => handleLocalChange('apnp_drogas', e.target.value)} /></div>
    <div className="field"><label>Otros hábitos / observaciones</label><input name="apnp_otros" type="text"  value={localData.apnp_otros || ''} onChange={e => handleLocalChange('apnp_otros', e.target.value)} /></div>
  </div>

  
  <div className="sec">6. ANTECEDENTES PERSONALES PATOLÓGICOS</div>
  <div className="grid g2">
    <div className="field"><label>Cirugías previas</label><input name="app_cirugias" type="text" placeholder=""  value={localData.app_cirugias || ''} onChange={e => handleLocalChange('app_cirugias', e.target.value)} /></div>
    <div className="field"><label>Hospitalizaciones</label><input name="app_hosp" type="text"  value={localData.app_hosp || ''} onChange={e => handleLocalChange('app_hosp', e.target.value)} /></div>
    <div className="field"><label>Diabetes mellitus</label><input name="app_dm" type="text"  value={localData.app_dm || ''} onChange={e => handleLocalChange('app_dm', e.target.value)} /></div>
    <div className="field"><label>Hipertensión arterial</label><input name="app_hta" type="text"  value={localData.app_hta || ''} onChange={e => handleLocalChange('app_hta', e.target.value)} /></div>
    <div className="field"><label>Tiroidopatías</label><input name="app_tiroides" type="text"  value={localData.app_tiroides || ''} onChange={e => handleLocalChange('app_tiroides', e.target.value)} /></div>
    <div className="field"><label>Cáncer</label><input name="app_ca" type="text"  value={localData.app_ca || ''} onChange={e => handleLocalChange('app_ca', e.target.value)} /></div>
    <div className="field"><label>Alergias (meds / alimentos / otras)</label><input name="app_alergias" type="text"  value={localData.app_alergias || ''} onChange={e => handleLocalChange('app_alergias', e.target.value)} /></div>
    <div className="field"><label>Traumatismos / fracturas</label><input name="app_trauma" type="text"  value={localData.app_trauma || ''} onChange={e => handleLocalChange('app_trauma', e.target.value)} /></div>
    <div className="field"><label>Transfusiones</label><input name="app_transf" type="text"  value={localData.app_transf || ''} onChange={e => handleLocalChange('app_transf', e.target.value)} /></div>
    <div className="field"><label>Enf. infectocontagiosas</label><input name="app_infec" type="text"  value={localData.app_infec || ''} onChange={e => handleLocalChange('app_infec', e.target.value)} /></div>
    <div className="field full"><label>Medicamentos actuales</label><input name="app_meds" type="text"  value={localData.app_meds || ''} onChange={e => handleLocalChange('app_meds', e.target.value)} /></div>
    <div className="field full"><label>Otros (especificar)</label><input name="app_otros" type="text"  value={localData.app_otros || ''} onChange={e => handleLocalChange('app_otros', e.target.value)} /></div>
  </div>

  
  <div id="sec_go_block" className="go-section-block" data-go-section="1">
  <div className="sec">7. ANTECEDENTES GINECO-OBSTÉTRICOS <span id="go_na_badge" className="go-na-badge" hidden>No aplica · paciente masculino</span></div>
  <div className="sub" id="go_section_hint">Completar en pacientes femeninas o cuando sea clínicamente relevante</div>
  <div className="grid g4" id="go_fields_grid">
    <div className="field"><label>Menarca</label><input name="go_menarca" type="text"  value={localData.go_menarca || ''} onChange={e => handleLocalChange('go_menarca', e.target.value)} /></div>
    <div className="field"><label>Ciclos / Ritmo</label><input name="go_ciclos" type="text"  value={localData.go_ciclos || ''} onChange={e => handleLocalChange('go_ciclos', e.target.value)} /></div>
    <div className="field"><label>FUM</label><input name="go_fum" type="text"  value={localData.go_fum || ''} onChange={e => handleLocalChange('go_fum', e.target.value)} /></div>
    <div className="field"><label>IVSA</label><input name="go_ivsa" type="text"  value={localData.go_ivsa || ''} onChange={e => handleLocalChange('go_ivsa', e.target.value)} /></div>
    <div className="field"><label>Gestas (G)</label><input name="go_g" type="text"  value={localData.go_g || ''} onChange={e => handleLocalChange('go_g', e.target.value)} /></div>
    <div className="field"><label>Partos (P)</label><input name="go_p" type="text"  value={localData.go_p || ''} onChange={e => handleLocalChange('go_p', e.target.value)} /></div>
    <div className="field"><label>Cesáreas (C)</label><input name="go_c" type="text"  value={localData.go_c || ''} onChange={e => handleLocalChange('go_c', e.target.value)} /></div>
    <div className="field"><label>Abortos (A)</label><input name="go_a" type="text"  value={localData.go_a || ''} onChange={e => handleLocalChange('go_a', e.target.value)} /></div>
    <div className="field"><label>Ectópicos</label><input name="go_ect" type="text"  value={localData.go_ect || ''} onChange={e => handleLocalChange('go_ect', e.target.value)} /></div>
    <div className="field"><label># Parejas</label><input name="go_parejas" type="text"  value={localData.go_parejas || ''} onChange={e => handleLocalChange('go_parejas', e.target.value)} /></div>
    <div className="field"><label>MAC</label><input name="go_mac" type="text"  value={localData.go_mac || ''} onChange={e => handleLocalChange('go_mac', e.target.value)} /></div>
    <div className="field"><label>Menopausia</label><input name="go_meno" type="text"  value={localData.go_meno || ''} onChange={e => handleLocalChange('go_meno', e.target.value)} /></div>
    <div className="field"><label>Últ. Papanicolau</label><input name="go_pap" type="text"  value={localData.go_pap || ''} onChange={e => handleLocalChange('go_pap', e.target.value)} /></div>
    <div className="field"><label>Resultado Pap</label><input name="go_pap_res" type="text"  value={localData.go_pap_res || ''} onChange={e => handleLocalChange('go_pap_res', e.target.value)} /></div>
    <div className="field"><label>Embarazo actual</label><input name="go_emb" type="text"  value={localData.go_emb || ''} onChange={e => handleLocalChange('go_emb', e.target.value)} /></div>
    <div className="field"><label>FPP</label><input name="go_fpp" type="text"  value={localData.go_fpp || ''} onChange={e => handleLocalChange('go_fpp', e.target.value)} /></div>
    <div className="field full"><label>Otros / Observaciones</label><input name="go_otros" type="text"  value={localData.go_otros || ''} onChange={e => handleLocalChange('go_otros', e.target.value)} /></div>
  </div>
  </div>

  
  <div className="sec">8. INTERROGATORIO POR APARATOS Y SISTEMAS</div>
  <div className="sub">Marque lo positivo. Si todo negativo escriba NEGADO y detalle lo positivo.</div>

  <div className="row-sys">
    <div className="lab">DIGESTIVO</div>
    <div className="cont">
      <div className="checks">
        <label><input type="checkbox" name="dig_dolor"  checked={!!localData.dig_dolor} onChange={e => handleLocalChange('dig_dolor', e.target.checked)} /> Dolor</label>
        <label><input type="checkbox" name="dig_naus"  checked={!!localData.dig_naus} onChange={e => handleLocalChange('dig_naus', e.target.checked)} /> Náuseas</label>
        <label><input type="checkbox" name="dig_vom"  checked={!!localData.dig_vom} onChange={e => handleLocalChange('dig_vom', e.target.checked)} /> Vómito</label>
        <label><input type="checkbox" name="dig_diar"  checked={!!localData.dig_diar} onChange={e => handleLocalChange('dig_diar', e.target.checked)} /> Diarrea</label>
        <label><input type="checkbox" name="dig_estr"  checked={!!localData.dig_estr} onChange={e => handleLocalChange('dig_estr', e.target.checked)} /> Estreñimiento</label>
        <label><input type="checkbox" name="dig_agr"  checked={!!localData.dig_agr} onChange={e => handleLocalChange('dig_agr', e.target.checked)} /> Agruras</label>
        <label><input type="checkbox" name="dig_dist"  checked={!!localData.dig_dist} onChange={e => handleLocalChange('dig_dist', e.target.checked)} /> Distensión</label>
        <label><input type="checkbox" name="dig_mel"  checked={!!localData.dig_mel} onChange={e => handleLocalChange('dig_mel', e.target.checked)} /> Melena</label>
        <label><input type="checkbox" name="dig_hem"  checked={!!localData.dig_hem} onChange={e => handleLocalChange('dig_hem', e.target.checked)} /> Hematemesis</label>
      </div>
      <textarea name="dig_det" placeholder="" value={localData.dig_det || ''} onChange={e => handleLocalChange('dig_det', e.target.value)} />
    </div>
  </div>
  <div className="row-sys">
    <div className="lab">RESPIRATORIO</div>
    <div className="cont">
      <div className="checks">
        <label><input type="checkbox" name="resp_tos"  checked={!!localData.resp_tos} onChange={e => handleLocalChange('resp_tos', e.target.checked)} /> Tos</label>
        <label><input type="checkbox" name="resp_disn"  checked={!!localData.resp_disn} onChange={e => handleLocalChange('resp_disn', e.target.checked)} /> Disnea</label>
        <label><input type="checkbox" name="resp_dolor"  checked={!!localData.resp_dolor} onChange={e => handleLocalChange('resp_dolor', e.target.checked)} /> Dolor torácico</label>
        <label><input type="checkbox" name="resp_exp"  checked={!!localData.resp_exp} onChange={e => handleLocalChange('resp_exp', e.target.checked)} /> Expectoración</label>
        <label><input type="checkbox" name="resp_hem"  checked={!!localData.resp_hem} onChange={e => handleLocalChange('resp_hem', e.target.checked)} /> Hemoptisis</label>
        <label><input type="checkbox" name="resp_sib"  checked={!!localData.resp_sib} onChange={e => handleLocalChange('resp_sib', e.target.checked)} /> Sibilancias</label>
      </div>
      <textarea name="resp_det" placeholder="" value={localData.resp_det || ''} onChange={e => handleLocalChange('resp_det', e.target.value)} />
    </div>
  </div>
  <div className="row-sys">
    <div className="lab">CARDIOVASCULAR</div>
    <div className="cont">
      <div className="checks">
        <label><input type="checkbox" name="cv_palp"  checked={!!localData.cv_palp} onChange={e => handleLocalChange('cv_palp', e.target.checked)} /> Palpitaciones</label>
        <label><input type="checkbox" name="cv_dolor"  checked={!!localData.cv_dolor} onChange={e => handleLocalChange('cv_dolor', e.target.checked)} /> Dolor precordial</label>
        <label><input type="checkbox" name="cv_disn"  checked={!!localData.cv_disn} onChange={e => handleLocalChange('cv_disn', e.target.checked)} /> Disnea esfuerzo</label>
        <label><input type="checkbox" name="cv_edema"  checked={!!localData.cv_edema} onChange={e => handleLocalChange('cv_edema', e.target.checked)} /> Edema</label>
        <label><input type="checkbox" name="cv_sinc"  checked={!!localData.cv_sinc} onChange={e => handleLocalChange('cv_sinc', e.target.checked)} /> Síncope</label>
        <label><input type="checkbox" name="cv_clau"  checked={!!localData.cv_clau} onChange={e => handleLocalChange('cv_clau', e.target.checked)} /> Claudicación</label>
      </div>
      <textarea name="cv_det" placeholder="" value={localData.cv_det || ''} onChange={e => handleLocalChange('cv_det', e.target.value)} />
    </div>
  </div>
  <div className="row-sys">
    <div className="lab">GENITOURINARIO</div>
    <div className="cont">
      <div className="checks">
        <label><input type="checkbox" name="gu_disu"  checked={!!localData.gu_disu} onChange={e => handleLocalChange('gu_disu', e.target.checked)} /> Disuria</label>
        <label><input type="checkbox" name="gu_pola"  checked={!!localData.gu_pola} onChange={e => handleLocalChange('gu_pola', e.target.checked)} /> Polaquiuria</label>
        <label><input type="checkbox" name="gu_hem"  checked={!!localData.gu_hem} onChange={e => handleLocalChange('gu_hem', e.target.checked)} /> Hematúria</label>
        <label><input type="checkbox" name="gu_sec"  checked={!!localData.gu_sec} onChange={e => handleLocalChange('gu_sec', e.target.checked)} /> Secreción</label>
        <label><input type="checkbox" name="gu_inc"  checked={!!localData.gu_inc} onChange={e => handleLocalChange('gu_inc', e.target.checked)} /> Incontinencia</label>
        <label><input type="checkbox" name="gu_lumb"  checked={!!localData.gu_lumb} onChange={e => handleLocalChange('gu_lumb', e.target.checked)} /> Dolor lumbar</label>
        <label><input type="checkbox" name="gu_disp"  checked={!!localData.gu_disp} onChange={e => handleLocalChange('gu_disp', e.target.checked)} /> Dispareunia</label>
      </div>
      <textarea name="gu_det" placeholder="" value={localData.gu_det || ''} onChange={e => handleLocalChange('gu_det', e.target.value)} />
    </div>
  </div>
  <div className="row-sys">
    <div className="lab">SISTEMA NERVIOSO</div>
    <div className="cont">
      <div className="checks">
        <label><input type="checkbox" name="sn_cef"  checked={!!localData.sn_cef} onChange={e => handleLocalChange('sn_cef', e.target.checked)} /> Cefalea</label>
        <label><input type="checkbox" name="sn_mar"  checked={!!localData.sn_mar} onChange={e => handleLocalChange('sn_mar', e.target.checked)} /> Mareo</label>
        <label><input type="checkbox" name="sn_ver"  checked={!!localData.sn_ver} onChange={e => handleLocalChange('sn_ver', e.target.checked)} /> Vértigo</label>
        <label><input type="checkbox" name="sn_conv"  checked={!!localData.sn_conv} onChange={e => handleLocalChange('sn_conv', e.target.checked)} /> Convulsiones</label>
        <label><input type="checkbox" name="sn_par"  checked={!!localData.sn_par} onChange={e => handleLocalChange('sn_par', e.target.checked)} /> Parestesias</label>
        <label><input type="checkbox" name="sn_deb"  checked={!!localData.sn_deb} onChange={e => handleLocalChange('sn_deb', e.target.checked)} /> Debilidad</label>
        <label><input type="checkbox" name="sn_vis"  checked={!!localData.sn_vis} onChange={e => handleLocalChange('sn_vis', e.target.checked)} /> Alt. visión/audición/olfato</label>
      </div>
      <textarea name="sn_det" placeholder="" value={localData.sn_det || ''} onChange={e => handleLocalChange('sn_det', e.target.value)} />
    </div>
  </div>
  <div className="row-sys">
    <div className="lab">MÚSCULO-ESQUELÉTICO</div>
    <div className="cont">
      <div className="checks">
        <label><input type="checkbox" name="me_mia"  checked={!!localData.me_mia} onChange={e => handleLocalChange('me_mia', e.target.checked)} /> Mialgias</label>
        <label><input type="checkbox" name="me_art"  checked={!!localData.me_art} onChange={e => handleLocalChange('me_art', e.target.checked)} /> Artralgias</label>
        <label><input type="checkbox" name="me_rig"  checked={!!localData.me_rig} onChange={e => handleLocalChange('me_rig', e.target.checked)} /> Rigidez</label>
        <label><input type="checkbox" name="me_lim"  checked={!!localData.me_lim} onChange={e => handleLocalChange('me_lim', e.target.checked)} /> Limitación mov</label>
        <label><input type="checkbox" name="me_con"  checked={!!localData.me_con} onChange={e => handleLocalChange('me_con', e.target.checked)} /> Contractura</label>
        <label><input type="checkbox" name="me_dol"  checked={!!localData.me_dol} onChange={e => handleLocalChange('me_dol', e.target.checked)} /> Dolor cervical/dorsal/lumbar</label>
      </div>
      <textarea name="me_det" placeholder="" value={localData.me_det || ''} onChange={e => handleLocalChange('me_det', e.target.value)} />
    </div>
  </div>
  <div className="row-sys">
    <div className="lab">ENDÓCRINO / METAB.</div>
    <div className="cont">
      <div className="checks">
        <label><input type="checkbox" name="en_poliu"  checked={!!localData.en_poliu} onChange={e => handleLocalChange('en_poliu', e.target.checked)} /> Poliuria</label>
        <label><input type="checkbox" name="en_polid"  checked={!!localData.en_polid} onChange={e => handleLocalChange('en_polid', e.target.checked)} /> Polidipsia</label>
        <label><input type="checkbox" name="en_polif"  checked={!!localData.en_polif} onChange={e => handleLocalChange('en_polif', e.target.checked)} /> Polifagia</label>
        <label><input type="checkbox" name="en_peso"  checked={!!localData.en_peso} onChange={e => handleLocalChange('en_peso', e.target.checked)} /> Pérdida/ganancia peso</label>
        <label><input type="checkbox" name="en_temp"  checked={!!localData.en_temp} onChange={e => handleLocalChange('en_temp', e.target.checked)} /> Intol. calor/frío</label>
      </div>
      <textarea name="en_det" placeholder="" value={localData.en_det || ''} onChange={e => handleLocalChange('en_det', e.target.value)} />
    </div>
  </div>
  <div className="row-sys">
    <div className="lab">PIEL Y ANEXOS</div>
    <div className="cont">
      <div className="checks">
        <label><input type="checkbox" name="piel_pru"  checked={!!localData.piel_pru} onChange={e => handleLocalChange('piel_pru', e.target.checked)} /> Prurito</label>
        <label><input type="checkbox" name="piel_eru"  checked={!!localData.piel_eru} onChange={e => handleLocalChange('piel_eru', e.target.checked)} /> Erupciones</label>
        <label><input type="checkbox" name="piel_ulc"  checked={!!localData.piel_ulc} onChange={e => handleLocalChange('piel_ulc', e.target.checked)} /> Úlceras</label>
        <label><input type="checkbox" name="piel_col"  checked={!!localData.piel_col} onChange={e => handleLocalChange('piel_col', e.target.checked)} /> Cambio coloración</label>
        <label><input type="checkbox" name="piel_cab"  checked={!!localData.piel_cab} onChange={e => handleLocalChange('piel_cab', e.target.checked)} /> Caída cabello</label>
      </div>
      <textarea name="piel_det" placeholder="" value={localData.piel_det || ''} onChange={e => handleLocalChange('piel_det', e.target.value)} />
    </div>
  </div>
  <div className="row-sys">
    <div className="lab">HEMATOLÓGICO</div>
    <div className="cont">
      <div className="checks">
        <label><input type="checkbox" name="hem_sang"  checked={!!localData.hem_sang} onChange={e => handleLocalChange('hem_sang', e.target.checked)} /> Sangrado fácil</label>
        <label><input type="checkbox" name="hem_equ"  checked={!!localData.hem_equ} onChange={e => handleLocalChange('hem_equ', e.target.checked)} /> Equimosis</label>
        <label><input type="checkbox" name="hem_pet"  checked={!!localData.hem_pet} onChange={e => handleLocalChange('hem_pet', e.target.checked)} /> Petequias</label>
        <label><input type="checkbox" name="hem_ade"  checked={!!localData.hem_ade} onChange={e => handleLocalChange('hem_ade', e.target.checked)} /> Adenopatías</label>
      </div>
      <textarea name="hem_det" placeholder="" value={localData.hem_det || ''} onChange={e => handleLocalChange('hem_det', e.target.value)} />
    </div>
  </div>

  
  <div className="sec">9. EXPLORACIÓN FÍSICA</div>
  <div className="sub">SIGNOS VITALES Y SOMATOMETRÍA</div>
  <div className="grid g4">
    <div className="field"><label>Peso (kg)</label><div className="sv-field-wrap"><input name="peso" type="text" inputMode="decimal" placeholder=""  value={localData.peso || ''} onChange={e => handleLocalChange('peso', e.target.value)} /><span className="sv-unit-suffix">kg</span></div></div>
    <div className="field"><label>Talla (cm)</label><div className="sv-field-wrap"><input name="talla" type="text" inputMode="decimal" placeholder=""  value={localData.talla || ''} onChange={e => handleLocalChange('talla', e.target.value)} /><span className="sv-unit-suffix">cm</span></div></div>
    <div className="field"><label>IMC</label><div className="sv-field-wrap"><input name="imc" type="text" placeholder="" readOnly tabIndex={-1} style={{ background: '#eef2f7', cursor: 'default' }} title="Calculado automáticamente: peso (kg) ÷ talla² (m)"  value={localData.imc || ''} onChange={e => handleLocalChange('imc', e.target.value)} /><span className="sv-unit-suffix">kg/m²</span></div></div>
    <div className="field"><label>PA (mmHg)</label><div className="sv-field-wrap"><input name="pa" type="text" placeholder=""  value={localData.pa || ''} onChange={e => handleLocalChange('pa', e.target.value)} /><span className="sv-unit-suffix">mmHg</span></div></div>
    <div className="field"><label>FC (lpm)</label><div className="sv-field-wrap"><input name="fc" type="text" placeholder=""  value={localData.fc || ''} onChange={e => handleLocalChange('fc', e.target.value)} /><span className="sv-unit-suffix">lpm</span></div></div>
    <div className="field"><label>FR (rpm)</label><div className="sv-field-wrap"><input name="fr" type="text" placeholder=""  value={localData.fr || ''} onChange={e => handleLocalChange('fr', e.target.value)} /><span className="sv-unit-suffix">rpm</span></div></div>
    <div className="field"><label>Temp (°C)</label><div className="sv-field-wrap"><input name="temp" type="text" placeholder=""  value={localData.temp || ''} onChange={e => handleLocalChange('temp', e.target.value)} /><span className="sv-unit-suffix">°C</span></div></div>
    <div className="field"><label>SatO₂ (%)</label><div className="sv-field-wrap"><input name="sato2" type="text" placeholder=""  value={localData.sato2 || ''} onChange={e => handleLocalChange('sato2', e.target.value)} /><span className="sv-unit-suffix">%</span></div></div>
  </div>
  <div className="grid">
    <div className="field full"><label>Habitus exterior (edad aparente, marcha, actitud, cooperador, orientación ×3, Glasgow, estado general)</label><textarea name="habitus" rows={1} value={localData.habitus || ''} onChange={e => handleLocalChange('habitus', e.target.value)} /></div>
    <div className="field full"><label>Piel y anexos</label><textarea name="ef_piel" rows={1} value={localData.ef_piel || ''} onChange={e => handleLocalChange('ef_piel', e.target.value)} /></div>
    <div className="field full"><label>Cabeza y cuello</label><textarea name="ef_cabeza" rows={1} value={localData.ef_cabeza || ''} onChange={e => handleLocalChange('ef_cabeza', e.target.value)} /></div>
    <div className="field full"><label>Tórax / Pulmones</label><textarea name="ef_torax" rows={1} value={localData.ef_torax || ''} onChange={e => handleLocalChange('ef_torax', e.target.value)} /></div>
    <div className="field full"><label>Cardiovascular</label><textarea name="ef_cv" rows={1} value={localData.ef_cv || ''} onChange={e => handleLocalChange('ef_cv', e.target.value)} /></div>
    <div className="field full"><label>Abdomen</label><textarea name="ef_abd" rows={1} value={localData.ef_abd || ''} onChange={e => handleLocalChange('ef_abd', e.target.value)} /></div>
    <div className="field full"><label>Genitales</label><textarea name="ef_gen" rows={1} value={localData.ef_gen || ''} onChange={e => handleLocalChange('ef_gen', e.target.value)} /></div>
    <div className="field full"><label>Extremidades</label><textarea name="ef_ext" rows={1} value={localData.ef_ext || ''} onChange={e => handleLocalChange('ef_ext', e.target.value)} /></div>
    <div className="field full"><label>Neurológico</label><textarea name="ef_neuro" rows={1} value={localData.ef_neuro || ''} onChange={e => handleLocalChange('ef_neuro', e.target.value)} /></div>
    <div className="field full"><label>Columna / Músculo-esquelético</label><textarea name="ef_columna" rows={1} value={localData.ef_columna || ''} onChange={e => handleLocalChange('ef_columna', e.target.value)} /></div>
  </div>

  
  <div className="sec">10. RESULTADOS DE ESTUDIOS DE LABORATORIO, GABINETE Y OTROS</div>
  <div className="sub">Incluir estudios previos y actuales (fechas y hallazgos relevantes)</div>
  <div className="grid">
    <div className="field full"><label>Estudios</label><textarea name="estudios" rows={1} value={localData.estudios || ''} onChange={e => handleLocalChange('estudios', e.target.value)} /></div>
  </div>

    
  <div className="sec">11. DIAGNÓSTICOS O PROBLEMAS CLÍNICOS</div>
  <div className="grid">
    <div className="field full">
      <div className="no-print-dx" style={{ background: '#f8fafc', border: '1px solid #cbd5e1', borderRadius: '8px', padding: '10px', marginBottom: '8px' }}>
        <label style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap', marginBottom: '6px' }}>
          <span style={{ fontWeight: '700', color: '#1e3a8a', fontSize: '12px' }}>DIRECTORIO Y BUSCADOR COMPLETO CIE-10 / CIE-11</span>
          <span style={{ display: 'inline-flex', border: '1px solid #1F4E79', borderRadius: '6px', overflow: 'hidden', marginLeft: 'auto' }}>
            <button type="button" id="btn_cie10" style={{ padding: '4px 12px', border: 'none', cursor: 'pointer', fontWeight: '700', background: '#1F4E79', color: '#fff' }}>CIE-10</button>
            <button type="button" id="btn_cie11" style={{ padding: '4px 12px', border: 'none', cursor: 'pointer', fontWeight: '700', background: '#eee', color: '#333' }}>CIE-11</button>
          </span>
          <span id="cie_status" style={{ fontWeight: '600', color: '#64748b', textTransform: 'none', letterSpacing: '0', fontSize: '11px' }}></span>
        </label>
        <div style={{ display: 'flex', gap: '8px', alignItems: 'flex-start', flexWrap: 'wrap' }}>
          <div style={{ flex: '1', minWidth: '220px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <input type="search" id="cie_search" placeholder="" style={{ width: '100%', background: '#fff', border: '1px solid #cbd5e1', padding: '8px 10px', borderRadius: '6px', fontSize: '12px', boxSizing: 'border-box' }} />
            <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', alignItems: 'center' }}>
              <button type="button" style={{ padding: '6px 12px', background: '#1F4E79', color: '#fff', border: 'none', borderRadius: '6px', cursor: 'pointer', fontWeight: '700', fontSize: '12px' }}>Agregar seleccionado</button>
              <button type="button" style={{ padding: '6px 10px', background: '#0f766e', color: '#fff', border: 'none', borderRadius: '6px', cursor: 'pointer', fontWeight: '600', fontSize: '11px' }} title="Recargar catálogo completo CIE-10 en español">Actualizar catálogo ES</button>
              <button type="button" id="btn_cie11_oms" style={{ padding: '6px 10px', background: '#1565c0', color: '#fff', border: 'none', borderRadius: '6px', cursor: 'pointer', fontWeight: '600', fontSize: '11px', display: 'none' }}>Buscar CIE-11 (OMS, español)</button>
            </div>
            <div style={{ fontSize: '10px', color: '#64748b', display: 'flex', alignItems: 'center', gap: '4px' }}>
              <Lightbulb style={{ width: '12px', height: '12px', color: '#eab308', flexShrink: 0 }} />
              <i>Catálogo en <b>español</b>. Se ordena por sus diagnósticos más usados y el contexto clínico. CIE-11: pestaña OMS en español.</i>
            </div>
          </div>
          <select id="cie_lista" size={8} style={{ flex: '2', minWidth: '280px', padding: '6px', border: '1px solid #cbd5e1', borderRadius: '6px', background: '#fff', maxHeight: '220px', fontSize: '12px' }}></select>
        </div>
        <div id="cie_tags" style={{ marginTop: '8px', display: 'flex', flexWrap: 'wrap', gap: '4px' }}></div>
      </div>
      <div className="field full"><label>Diagnóstico(s) seleccionados</label><textarea name="dx" id="dx_textarea" rows={1} placeholder="" value={localData.dx || ''} onChange={e => handleLocalChange('dx', e.target.value)} /></div>
    </div>
  </div>


  <div className="sec">12. PRONÓSTICO</div>
  <div className="prognostico-box">
    <div className="label-title">Pronóstico</div>
    <div className="prognostico-opts">
      <label><input type="radio" name="pronostico" value="Bueno"  checked={localData.pronostico === 'Bueno'} onChange={() => handleLocalChange('pronostico', 'Bueno')} /> Bueno</label>
      <label><input type="radio" name="pronostico" value="Regular"  checked={localData.pronostico === 'Regular'} onChange={() => handleLocalChange('pronostico', 'Regular')} /> Regular</label>
      <label><input type="radio" name="pronostico" value="Malo"  checked={localData.pronostico === 'Malo'} onChange={() => handleLocalChange('pronostico', 'Malo')} /> Malo</label>
      <label><input type="radio" name="pronostico" value="Reservado"  checked={localData.pronostico === 'Reservado'} onChange={() => handleLocalChange('pronostico', 'Reservado')} /> Reservado</label>
      <label><input type="radio" name="pronostico" value="Grave"  checked={localData.pronostico === 'Grave'} onChange={() => handleLocalChange('pronostico', 'Grave')} /> Grave</label>
      <label><input type="radio" name="pronostico" value="Otro"  checked={localData.pronostico === 'Otro'} onChange={() => handleLocalChange('pronostico', 'Otro')} /> Otro</label>
    </div>
    <input name="pronostico_fund" type="text" placeholder="" style={{ background: '#fff', border: '1px solid #bcd', padding: '6px 8px', width: '100%', borderRadius: '4px', boxSizing: 'border-box' }}  value={localData.pronostico_fund || ''} onChange={e => handleLocalChange('pronostico_fund', e.target.value)} />
  </div>

  
  <div className="sec">13. PLAN DE MANEJO E INDICACIÓN TERAPÉUTICA</div>
  <div className="sub">Farmacológico + no farmacológico + interconsultas + estudios + recomendaciones + cita de control</div>
  <div className="grid">
    <div className="field full"><label>Plan de manejo</label><textarea name="plan" rows={1} value={localData.plan || ''} onChange={e => handleLocalChange('plan', e.target.value)} /></div>
  </div>

  
  <div className="sec">14. MÉDICO TRATANTE</div>
  <div className="prefill-hint" style={{ padding: '4px 8px', display: 'flex', alignItems: 'center', gap: '4px' }}>
    <Pin style={{ width: '12px', height: '12px', flexShrink: 0 }} />
    <span>Usa "Seleccionar campos" en la barra superior para marcar cualquier campo del formulario y guardarlo como prellenado</span>
  </div>
  <div className="firma-box">
    <div>
      <h4>DATOS DEL MÉDICO</h4>
      <label style={{ fontSize: '10px', fontWeight: '800', color: '#1e3a8a' }}>Médico / Médica que firma</label>
      <select
        name="med_firmante_id"
        className="med-firmante-select"
        style={{ width: '100%', padding: '8px 10px', border: '1.5px solid #93c5fd', borderRadius: '8px', fontSize: '12.5px', fontWeight: '700', background: '#f0f9ff', color: '#0f172a', marginBottom: '4px', boxSizing: 'border-box' }}
        value={localData.med_firmante_id || ''}
        onChange={(e) => {
          const id = e.target.value;
          handleLocalChange('med_firmante_id', id);
          const doc = doctors.find((d) => d.id === id);
          if (doc) {
            handleLocalChange('med_nombre', doc.nombre);
            if (doc.cedula) handleLocalChange('med_cedula', doc.cedula);
            if (doc.caracter) handleLocalChange('med_caracter', doc.caracter);
            if (doc.universidad) handleLocalChange('med_universidad', doc.universidad);
          }
        }}
      >
        <option value="">— Seleccione médico firmante —</option>
        {doctors.map((d) => (
          <option key={d.id} value={d.id}>
            {d.nombre}{d.cedula ? ` · Céd. ${d.cedula}` : ''}{d.caracter ? ` (${d.caracter})` : ''}
          </option>
        ))}
      </select>
      <div style={{ fontSize: '10px', color: '#64748b', marginBottom: '8px', lineHeight: '1.35' }}>Por defecto: médico en sesión. Puede elegir otro del catálogo (Configuración &gt; Médicos firmantes).</div>
      <label style={{ fontSize: '10px', fontWeight: '700' }}>Nombre completo</label>
      <input name="med_nombre" type="text" placeholder=""  value={localData.med_nombre || ''} onChange={e => handleLocalChange('med_nombre', e.target.value)} />
      <label style={{ fontSize: '10px', fontWeight: '700' }}>Cédula profesional</label>
      <input name="med_cedula" type="text" placeholder=""  value={localData.med_cedula || ''} onChange={e => handleLocalChange('med_cedula', e.target.value)} />
      <label style={{ fontSize: '10px', fontWeight: '700' }}>Universidad de egreso (opcional)</label>
      <input name="med_universidad" type="text" placeholder=""  value={localData.med_universidad || ''} onChange={e => handleLocalChange('med_universidad', e.target.value)} />
      <label style={{ fontSize: '10px', fontWeight: '700' }}>Carácter</label>
      <input name="med_caracter" type="text"   value={localData.med_caracter || ''} onChange={e => handleLocalChange('med_caracter', e.target.value)} />
      <label style={{ fontSize: '10px', fontWeight: '700' }}>Firma</label>
      <input name="med_firma" type="text" placeholder=""  value={localData.med_firma || ''} onChange={e => handleLocalChange('med_firma', e.target.value)} />
    </div>
    <div>
      <h4>DATOS DEL ESTABLECIMIENTO</h4>
      <label style={{ fontSize: '10px', fontWeight: '700' }}>Fecha y hora de elaboración</label>
      <input name="med_fecha" type="datetime-local"  value={localData.med_fecha || ''} onChange={e => handleLocalChange('med_fecha', e.target.value)} />
      <label style={{ fontSize: '10px', fontWeight: '700' }}>Establecimiento / Consultorio</label>
      <input name="med_estab" type="text"  value={localData.med_estab || ''} onChange={e => handleLocalChange('med_estab', e.target.value)} />
      <label style={{ fontSize: '10px', fontWeight: '700' }}>Domicilio del establecimiento</label>
      <input name="med_dom" type="text"  value={localData.med_dom || ''} onChange={e => handleLocalChange('med_dom', e.target.value)} />
      <label style={{ fontSize: '10px', fontWeight: '700' }}>Sello (si aplica)</label>
      <input name="med_sello" type="text" placeholder=""  value={localData.med_sello || ''} onChange={e => handleLocalChange('med_sello', e.target.value)} />
    </div>
  </div>


  <div className="doc-footer-static" style={{ marginTop: '18px', paddingTop: '10px', borderTop: '1.5px solid #1F4E79', textAlign: 'center', fontSize: '11px', color: '#555' }}>
    <div style={{ fontWeight: '700', marginBottom: '2px', textTransform: 'uppercase' }}>{localData.med_estab || 'MediSwift Clinical Platform'}</div>
    {localData.med_dom ? <div style={{ fontSize: '10px', color: '#64748b' }}>{localData.med_dom}</div> : null}
  </div>

</div>



    </div>
  );
};



