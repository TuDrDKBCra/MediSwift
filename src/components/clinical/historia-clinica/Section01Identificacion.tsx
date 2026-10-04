import React from 'react';
import type { BaseSectionProps } from './types';
import { AcheField } from './AcheField';

export const Section01Identificacion: React.FC<BaseSectionProps> = ({
  data,
  onChangeField,
  readOnly,
  printPreviewMode,
}) => {
  const showAsegExtra =
    Boolean(data.expediente) &&
    data.expediente !== 'consulta_privada' &&
    data.expediente !== 'particular' &&
    data.expediente !== '';

  const isQualitas = data.expediente === 'qualitas';
  const isChubb = data.expediente === 'chubb';

  return (
    <div className="as-section-group" id="sec-identificacion">
      <div className="as-sec">1. FICHA DE IDENTIFICACIÓN</div>

      <div className="as-grid as-g3">
        <AcheField
          label="Apellido paterno"
          name="apellido_paterno"
          value={data.apellido_paterno}
          onChange={(v) => onChangeField('apellido_paterno', v)}
          placeholder="Apellido paterno"
          autoComplete="family-name"
          readOnly={readOnly}
          printPreviewMode={printPreviewMode}
        />
        <AcheField
          label="Apellido materno"
          name="apellido_materno"
          value={data.apellido_materno}
          onChange={(v) => onChangeField('apellido_materno', v)}
          placeholder="Apellido materno"
          readOnly={readOnly}
          printPreviewMode={printPreviewMode}
        />
        <AcheField
          label="Nombre(s)"
          name="nombres"
          value={data.nombres}
          onChange={(v) => onChangeField('nombres', v)}
          placeholder="Nombre(s)"
          autoComplete="given-name"
          readOnly={readOnly}
          printPreviewMode={printPreviewMode}
        />

        <AcheField
          label={
            <div className="flex justify-between items-center w-full">
              <span>Expediente / Aseguradora</span>
            </div>
          }
          name="expediente"
          type="select"
          value={data.expediente || 'particular'}
          onChange={(v) => onChangeField('expediente', v)}
          options={[
            { label: '— Seleccione tipo de atención —', value: '' },
            { label: 'Consulta privada', value: 'consulta_privada' },
            { label: 'Particular', value: 'particular' },
            { label: 'Quálitas', value: 'qualitas' },
            { label: 'CHUBB', value: 'chubb' },
            { label: 'GNP Seguros', value: 'gnp' },
            { label: 'AXA Seguros', value: 'axa' },
            { label: 'Mapfre', value: 'mapfre' },
            { label: 'Seguros Monterrey', value: 'monterrey' },
            { label: 'Inbursa', value: 'inbursa' },
            { label: 'Bupa', value: 'bupa' },
            { label: 'MetLife', value: 'metlife' },
            { label: 'Zurich', value: 'zurich' },
            { label: 'Allianz', value: 'allianz' },
          ]}
          readOnly={readOnly}
          printPreviewMode={printPreviewMode}
        />

        <AcheField
          label="Fecha HC"
          name="fecha_hc"
          type="date"
          value={data.fecha_hc}
          onChange={(v) => onChangeField('fecha_hc', v)}
          readOnly={readOnly}
          printPreviewMode={printPreviewMode}
        />

        <AcheField
          label="Fecha nacimiento"
          name="fnac"
          type="date"
          value={data.fnac}
          onChange={(v) => onChangeField('fnac', v)}
          title="Si se indica, la edad se calcula sola"
          readOnly={readOnly}
          printPreviewMode={printPreviewMode}
        />

        <AcheField
          label="Edad"
          name="edad"
          value={data.edad}
          onChange={(v) => onChangeField('edad', v)}
          placeholder="Auto si hay F. nac. · o escriba aquí"
          title="Se calcula con la fecha de nacimiento"
          readOnly={readOnly}
          printPreviewMode={printPreviewMode}
        />

        <AcheField
          label="CURP / ID paciente"
          name="curp"
          value={data.curp}
          onChange={(v) => onChangeField('curp', v.toUpperCase())}
          placeholder="CURP u otro identificador"
          style={{ textTransform: 'uppercase' }}
          readOnly={readOnly}
          printPreviewMode={printPreviewMode}
        />

        <AcheField
          label="Alergias (lista)"
          name="alergias_lista"
          value={data.alergias_lista}
          onChange={(v) => onChangeField('alergias_lista', v)}
          placeholder="Ej. Penicilina; AINES"
          title="Separar con punto y coma"
          readOnly={readOnly}
          printPreviewMode={printPreviewMode}
        />
      </div>

      <input type="hidden" name="nombre" id="nombre_completo" value={data.nombre || ''} />

      {/* Bloque Condicional de Aseguradoras */}
      {(showAsegExtra || printPreviewMode) && (
        <div id="aseg_extra" className="border-t-0">
          <div className="as-grid as-g3 border-t-0">
            <AcheField
              label="N° Siniestro"
              name="n_siniestro"
              value={data.n_siniestro}
              onChange={(v) => onChangeField('n_siniestro', v)}
              readOnly={readOnly}
              printPreviewMode={printPreviewMode}
            />
            <AcheField
              label="N° Póliza"
              name="n_poliza"
              value={data.n_poliza}
              onChange={(v) => onChangeField('n_poliza', v)}
              readOnly={readOnly}
              printPreviewMode={printPreviewMode}
            />
            <AcheField
              label="N° Reporte"
              name="n_reporte"
              value={data.n_reporte}
              onChange={(v) => onChangeField('n_reporte', v)}
              readOnly={readOnly}
              printPreviewMode={printPreviewMode}
            />
            <AcheField
              label="N° Inciso"
              name="n_inciso"
              value={data.n_inciso}
              onChange={(v) => onChangeField('n_inciso', v)}
              readOnly={readOnly}
              printPreviewMode={printPreviewMode}
            />
            <AcheField
              label="Fecha ocurrido siniestro"
              name="fecha_ocurrido"
              type="date"
              value={data.fecha_ocurrido}
              onChange={(v) => onChangeField('fecha_ocurrido', v)}
              readOnly={readOnly}
              printPreviewMode={printPreviewMode}
            />
          </div>

          {/* Sub-bloque Quálitas */}
          {(isQualitas || (printPreviewMode && (data.cinematica || data.plan_tipo))) && (
            <div className="as-grid as-g2 border-t-0" id="qualitas_extra">
              <AcheField
                label="Cinemática de trauma"
                name="cinematica"
                type="select"
                value={data.cinematica || ''}
                onChange={(v) => onChangeField('cinematica', v)}
                options={[
                  { label: '—', value: '' },
                  { label: 'Colisión', value: 'colision' },
                  { label: 'Atropello', value: 'atropello' },
                  { label: 'Volcadura', value: 'volcadura' },
                  { label: 'Caída', value: 'caida' },
                  { label: 'Robo con violencia', value: 'robo' },
                  { label: 'Otro', value: 'otro' },
                ]}
                readOnly={readOnly}
                printPreviewMode={printPreviewMode}
              />
              <AcheField
                label="Tipo plan de manejo"
                name="plan_tipo"
                type="select"
                value={data.plan_tipo || 'medico'}
                onChange={(v) => onChangeField('plan_tipo', v)}
                options={[
                  { label: 'Médico', value: 'medico' },
                  { label: 'Hospitalario', value: 'hospitalario' },
                  { label: 'Quirúrgico', value: 'quirurgico' },
                ]}
                readOnly={readOnly}
                printPreviewMode={printPreviewMode}
              />
            </div>
          )}

          <div className="as-grid border-t-0">
            <AcheField
              full
              label="Padecimiento actual (informe → se copia a la historia clínica)"
              name="padecimiento_informe"
              type="textarea"
              minRows={3}
              value={data.padecimiento_informe}
              onChange={(v) => onChangeField('padecimiento_informe', v)}
              placeholder="Describa el padecimiento en el informe; se guarda también en la HC."
              readOnly={readOnly}
              printPreviewMode={printPreviewMode}
            />
          </div>

          {/* Sub-bloque CHUBB */}
          {(isChubb || (printPreviewMode && (data.tipo_padecimiento || data.referido || data.cie10))) && (
            <div className="as-grid as-g2 border-t-0" id="chubb_extra">
              <AcheField
                label="Tipo de padecimiento"
                name="tipo_padecimiento"
                type="select"
                value={data.tipo_padecimiento || 'agudo'}
                onChange={(v) => onChangeField('tipo_padecimiento', v)}
                options={[
                  { label: 'Agudo', value: 'agudo' },
                  { label: 'Crónico', value: 'cronico' },
                  { label: 'Adquirido', value: 'adquirido' },
                  { label: 'Congénito', value: 'congenito' },
                ]}
                readOnly={readOnly}
                printPreviewMode={printPreviewMode}
              />
              <AcheField
                label="Referido por otro médico"
                name="referido"
                value={data.referido}
                onChange={(v) => onChangeField('referido', v)}
                readOnly={readOnly}
                printPreviewMode={printPreviewMode}
              />
              <AcheField
                label="Código CIE-10"
                name="cie10"
                value={data.cie10}
                onChange={(v) => onChangeField('cie10', v)}
                placeholder="Ej. M54.2"
                readOnly={readOnly}
                printPreviewMode={printPreviewMode}
              />
              <AcheField
                label="Relacionado con otro padecimiento"
                name="relacionado_otro"
                type="select"
                value={data.relacionado_otro || 'No'}
                onChange={(v) => onChangeField('relacionado_otro', v)}
                options={[
                  { label: 'No', value: 'No' },
                  { label: 'Sí', value: 'si' },
                ]}
                readOnly={readOnly}
                printPreviewMode={printPreviewMode}
              />
            </div>
          )}
        </div>
      )}

      {/* Rejilla Demográfica y de Contacto */}
      <div className="as-grid as-g3 border-t-0">
        <AcheField
          label="Género"
          name="genero"
          type="select"
          value={data.genero || '—'}
          onChange={(v) => onChangeField('genero', v)}
          options={[
            { label: '—', value: '—' },
            { label: 'Femenino', value: 'Femenino' },
            { label: 'Masculino', value: 'Masculino' },
            { label: 'Otro', value: 'Otro' },
          ]}
          readOnly={readOnly}
          printPreviewMode={printPreviewMode}
        />
        <AcheField
          label="Teléfono"
          name="tel"
          type="tel"
          value={data.tel}
          onChange={(v) => onChangeField('tel', v)}
          readOnly={readOnly}
          printPreviewMode={printPreviewMode}
        />
        <AcheField
          label="Dirección"
          name="direccion"
          value={data.direccion}
          onChange={(v) => onChangeField('direccion', v)}
          style={{ gridColumn: 'span 2' }}
          readOnly={readOnly}
          printPreviewMode={printPreviewMode}
        />
        <AcheField
          label="Correo"
          name="correo"
          type="email"
          value={data.correo}
          onChange={(v) => onChangeField('correo', v)}
          readOnly={readOnly}
          printPreviewMode={printPreviewMode}
        />
        <AcheField
          label="Grupo étnico"
          name="etnico"
          value={data.etnico}
          onChange={(v) => onChangeField('etnico', v)}
          readOnly={readOnly}
          printPreviewMode={printPreviewMode}
        />
        <AcheField
          label="Lugar de origen"
          name="origen"
          value={data.origen}
          onChange={(v) => onChangeField('origen', v)}
          readOnly={readOnly}
          printPreviewMode={printPreviewMode}
        />
        <AcheField
          label="Ocupación"
          name="ocupacion"
          value={data.ocupacion}
          onChange={(v) => onChangeField('ocupacion', v)}
          readOnly={readOnly}
          printPreviewMode={printPreviewMode}
        />
        <AcheField
          label="Estado civil"
          name="ecivil"
          value={data.ecivil}
          onChange={(v) => onChangeField('ecivil', v)}
          readOnly={readOnly}
          printPreviewMode={printPreviewMode}
        />
        <AcheField
          label="Religión"
          name="religion"
          value={data.religion}
          onChange={(v) => onChangeField('religion', v)}
          readOnly={readOnly}
          printPreviewMode={printPreviewMode}
        />
        <AcheField
          label="Escolaridad"
          name="escolaridad"
          value={data.escolaridad}
          onChange={(v) => onChangeField('escolaridad', v)}
          readOnly={readOnly}
          printPreviewMode={printPreviewMode}
        />
        <AcheField
          label="Hemotipo"
          name="hemotipo"
          value={data.hemotipo}
          onChange={(v) => onChangeField('hemotipo', v)}
          readOnly={readOnly}
          printPreviewMode={printPreviewMode}
        />
        <AcheField
          label="Fuente de información"
          name="fuente"
          value={data.fuente}
          onChange={(v) => onChangeField('fuente', v)}
          placeholder="Directa / Familiar / ..."
          readOnly={readOnly}
          printPreviewMode={printPreviewMode}
        />
        <AcheField
          label="Servicio / Cuarto"
          name="servicio"
          value={data.servicio}
          onChange={(v) => onChangeField('servicio', v)}
          placeholder="Urgencias / Consulta / ..."
          readOnly={readOnly}
          printPreviewMode={printPreviewMode}
        />
      </div>
    </div>
  );
};
