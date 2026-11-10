import React, { useState, useEffect, useRef } from 'react';
import { Lightbulb, Pin } from 'lucide-react';
import { useHospitalDoctors } from '../../hooks/useHospitalDoctors';
import { getActiveAseguradoras, addActiveAseguradora } from '../../constants/catalogs';
import './HistoriaClinicaAcheSwift.css';

export interface AcheSwiftFormProps {
  data: Record<string, string>;
  onChange: (key: string, value: string) => void;
}

export const HistoriaClinicaAcheSwift: React.FC<AcheSwiftFormProps> = ({ data, onChange }) => {
  const { doctors } = useHospitalDoctors();
  const [localData, setLocalData] = useState<Record<string, string>>(data);
  const [aseguradorasList, setAseguradorasList] = useState<string[]>(getActiveAseguradoras);
  const debounceTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isTyping = useRef(false);
  const pendingChanges = useRef<Record<string, string>>({});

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
  return (
    <div className="ache-swift-theme">
<div id="doc_hc" className="doc-panel">
  
  <div className="header">
    <div className="logo-box"><img src="data:image/png;base64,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" alt="Logo Médica de la Ciudad" style={{ height: '90px', width: 'auto' }} /></div>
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
      <div style={{ fontSize: '10px', color: '#64748b', marginBottom: '8px', lineHeight: '1.35' }}>Por defecto: médico en sesión. Puede elegir otro del catálogo (Configuración → Médicos firmantes).</div>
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



