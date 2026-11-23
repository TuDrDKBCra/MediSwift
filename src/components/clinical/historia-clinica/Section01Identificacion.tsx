import React, { useState, useEffect, useMemo } from 'react';
import type { BaseSectionProps } from './types';
import { AcheField } from './AcheField';
import {
  getAcheSwiftInsurerCatalog,
  resolveSelectInsurerOptions,
  type CanonicalInsurerEntry,
} from '../../../constants/catalogs';
import { registerNewInsurerInDatabase } from '../../../utils/insurerFormatOps';
import { Settings, X, ArrowRight } from 'lucide-react';

export const Section01Identificacion: React.FC<BaseSectionProps> = ({
  data,
  onChangeField,
  readOnly,
  printPreviewMode,
}) => {
  const [insurerCatalog, setInsurerCatalog] = useState<CanonicalInsurerEntry[]>(() => getAcheSwiftInsurerCatalog());
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [newInsurerName, setNewInsurerName] = useState('');
  const [isSavingInsurer, setIsSavingInsurer] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  useEffect(() => {
    const handler = () => {
      setInsurerCatalog(getAcheSwiftInsurerCatalog());
    };
    window.addEventListener('mediswift_aseguradoras_changed', handler);
    return () => window.removeEventListener('mediswift_aseguradoras_changed', handler);
  }, []);

  const resolvedInsurerSelect = useMemo(() => {
    const resolved = resolveSelectInsurerOptions(data.expediente || 'particular', insurerCatalog, 'id');
    return {
      value: resolved.value,
      options: [{ label: '— Seleccione tipo de atención —', value: '' }, ...resolved.options],
    };
  }, [insurerCatalog, data.expediente]);

  const insurerOptions = resolvedInsurerSelect.options;

  const handleSaveNewInsurer = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newInsurerName.trim();
    if (!trimmed) {
      setSaveError('Escriba el nombre de la aseguradora o convenio');
      return;
    }
    setIsSavingInsurer(true);
    setSaveError(null);
    try {
      await registerNewInsurerInDatabase(trimmed);
      const nextCatalog = getAcheSwiftInsurerCatalog();
      setInsurerCatalog(nextCatalog);
      const nextResolved = resolveSelectInsurerOptions(trimmed, nextCatalog, 'id');
      onChangeField('expediente', nextResolved.value || trimmed);
      setNewInsurerName('');
      setIsAddModalOpen(false);
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Error al registrar la aseguradora');
    } finally {
      setIsSavingInsurer(false);
    }
  };

  const handleNavigateToSettings = () => {
    setIsAddModalOpen(false);
    window.dispatchEvent(
      new CustomEvent('mediswift:navigate', {
        detail: { section: 'aseguradoras', segurosTab: 'plantillas' },
      })
    );
  };

  const expLower = (resolvedInsurerSelect.value || data.expediente || '').toLowerCase();
  const showAsegExtra =
    Boolean(expLower) &&
    expLower !== 'consulta_privada' &&
    expLower !== 'consultas privadas' &&
    expLower !== 'particular' &&
    !expLower.includes('sin seguro');

  const isQualitas = expLower.includes('qualitas') || expLower.includes('quálitas');
  const isChubb = expLower.includes('chubb');
  const isPemex = expLower.includes('pemex') || expLower.includes('amhi');

  return (
    <div className="as-section-group" id="sec-identificacion">
      <div className="as-sec">1. FICHA DE IDENTIFICACIÓN</div>

      <div className="as-grid as-g3">
        <AcheField
          label="Apellido paterno"
          name="apellido_paterno"
          value={data.apellido_paterno}
          onChange={(v) => onChangeField('apellido_paterno', v)}
          placeholder=""
          autoComplete="family-name"
          readOnly={readOnly}
          printPreviewMode={printPreviewMode}
        />
        <AcheField
          label="Apellido materno"
          name="apellido_materno"
          value={data.apellido_materno}
          onChange={(v) => onChangeField('apellido_materno', v)}
          placeholder=""
          readOnly={readOnly}
          printPreviewMode={printPreviewMode}
        />
        <AcheField
          label="Nombre(s)"
          name="nombres"
          value={data.nombres}
          onChange={(v) => onChangeField('nombres', v)}
          placeholder=""
          autoComplete="given-name"
          readOnly={readOnly}
          printPreviewMode={printPreviewMode}
        />

        <AcheField
          label={
            <div className="flex justify-between items-center w-full">
              <span>Expediente / Aseguradora</span>
              {!readOnly && !printPreviewMode && (
                <div className="flex items-center gap-1 font-normal">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setIsAddModalOpen(true);
                    }}
                    className="px-1.5 py-0.5 rounded bg-sky-100 hover:bg-sky-200 text-sky-800 text-[10px] font-medium transition-colors cursor-pointer border border-sky-300"
                    title="Registrar una nueva aseguradora o convenio en la base de datos"
                  >
                    + Agregar
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleNavigateToSettings();
                    }}
                    className="px-1.5 py-0.5 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 text-[10px] transition-colors cursor-pointer border border-slate-300 inline-flex items-center gap-1"
                    title="Ir al módulo administrativo de aseguradoras y formatos oficiales"
                  >
                    <Settings className="w-2.5 h-2.5 text-slate-600" />
                    <span>Gestionar</span>
                  </button>
                </div>
              )}
            </div>
          }
          name="expediente"
          type="select"
          value={resolvedInsurerSelect.value || 'particular'}
          onChange={(v) => onChangeField('expediente', v)}
          options={insurerOptions}
          readOnly={readOnly}
          printPreviewMode={printPreviewMode}
        />

        {/* Modal de Alta Rápida de Aseguradora */}
        {isAddModalOpen && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
            onClick={() => setIsAddModalOpen(false)}
          >
            <div
              className="bg-white rounded-lg shadow-xl max-w-md w-full p-5 border border-slate-200 text-left font-sans"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between pb-3 border-b border-slate-200">
                <h3 className="text-base font-bold text-slate-900">
                  Registrar Nueva Aseguradora
                </h3>
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  className="text-slate-400 hover:text-slate-600 p-1 rounded-md"
                  title="Cerrar"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleSaveNewInsurer} className="mt-4 space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Nombre oficial de la aseguradora o convenio:
                  </label>
                  <input
                    type="text"
                    value={newInsurerName}
                    onChange={(e) => setNewInsurerName(e.target.value)}
                    placeholder=""
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-sky-500"
                    autoFocus
                  />
                  <p className="mt-1 text-[11px] text-slate-500">
                    Se registrará en la base de datos oficial y quedará disponible para todos los expedientes e informes.
                  </p>
                  {saveError && (
                    <p className="mt-1 text-xs text-red-600 font-medium">{saveError}</p>
                  )}
                </div>

                <div className="flex items-center justify-between pt-3 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={handleNavigateToSettings}
                    className="text-xs text-sky-600 hover:text-sky-800 underline inline-flex items-center gap-1"
                  >
                    <span>Ir al panel de plantillas y formatos</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setIsAddModalOpen(false)}
                      className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md"
                    >
                      Cancelar
                    </button>
                    <button
                      type="submit"
                      disabled={isSavingInsurer || !newInsurerName.trim()}
                      className="px-3 py-1.5 text-xs font-semibold text-white bg-sky-600 hover:bg-sky-700 disabled:opacity-50 rounded-md shadow-sm"
                    >
                      {isSavingInsurer ? 'Guardando...' : 'Guardar y Seleccionar'}
                    </button>
                  </div>
                </div>
              </form>
            </div>
          </div>
        )}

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
          placeholder=""
          title="Se calcula con la fecha de nacimiento"
          readOnly={readOnly}
          printPreviewMode={printPreviewMode}
        />

        <AcheField
          label="CURP / ID paciente"
          name="curp"
          value={data.curp}
          onChange={(v) => onChangeField('curp', v.toUpperCase())}
          placeholder=""
          style={{ textTransform: 'uppercase' }}
          readOnly={readOnly}
          printPreviewMode={printPreviewMode}
        />

        <AcheField
          label="Alergias (lista)"
          name="alergias_lista"
          value={data.alergias_lista}
          onChange={(v) => onChangeField('alergias_lista', v)}
          placeholder=""
          title="Separar con punto y coma"
          readOnly={readOnly}
          printPreviewMode={printPreviewMode}
        />
      </div>

      <input type="hidden" name="nombre" id="nombre_completo" value={data.nombre || ''} />

      {/* Bloque Condicional de Aseguradoras (oculto en Particular incluso en vista previa si no tiene datos) */}
      {(showAsegExtra ||
        (printPreviewMode &&
          Boolean(
            data.n_siniestro ||
              data.n_poliza ||
              data.n_reporte ||
              data.n_inciso ||
              data.fecha_ocurrido ||
              data.padecimiento_informe,
          ))) && (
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
              label="Padecimiento actual"
              name="padecimiento_informe"
              type="textarea"
              minRows={3}
              value={data.padecimiento_informe}
              onChange={(v) => onChangeField('padecimiento_informe', v)}
              placeholder=""
              readOnly={readOnly}
              printPreviewMode={printPreviewMode}
            />
          </div>

          {/* Sub-bloque CHUBB */}
          {(isChubb ||
            (printPreviewMode &&
              (data.causa_atencion_chubb ||
                data.tipo_padecimiento ||
                data.referido ||
                data.cie10 ||
                data.relacionado_otro ||
                data.relacionado_otro_cual ||
                data.cpt ||
                data.complicaciones ||
                data.incapacidad_tipo ||
                data.incapacidad_inicio ||
                data.incapacidad_termino ||
                data.terapias_inicio))) && (
            <div className="as-grid as-g3 border-t-0" id="chubb_extra">
              <AcheField
                label="Causa de atención"
                name="causa_atencion_chubb"
                type="select"
                value={data.causa_atencion_chubb || ''}
                onChange={(v) => onChangeField('causa_atencion_chubb', v)}
                options={[
                  { label: '—', value: '' },
                  { label: 'Embarazo', value: 'embarazo' },
                  { label: 'Enfermedad', value: 'enfermedad' },
                  { label: 'Accidente', value: 'accidente' },
                ]}
                readOnly={readOnly}
                printPreviewMode={printPreviewMode}
              />
              <AcheField
                label="Tipo de padecimiento"
                name="tipo_padecimiento"
                type="select"
                value={data.tipo_padecimiento || ''}
                onChange={(v) => onChangeField('tipo_padecimiento', v)}
                options={[
                  { label: '—', value: '' },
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
                placeholder=""
                readOnly={readOnly}
                printPreviewMode={printPreviewMode}
              />
              <AcheField
                label="Relacionado con otro padecimiento"
                name="relacionado_otro"
                type="select"
                value={data.relacionado_otro || ''}
                onChange={(v) => onChangeField('relacionado_otro', v)}
                options={[
                  { label: '—', value: '' },
                  { label: 'No', value: 'No' },
                  { label: 'Sí', value: 'si' },
                ]}
                readOnly={readOnly}
                printPreviewMode={printPreviewMode}
              />
              <AcheField
                label="Cuál padecimiento (si relaciona)"
                name="relacionado_otro_cual"
                value={data.relacionado_otro_cual}
                onChange={(v) => onChangeField('relacionado_otro_cual', v)}
                placeholder=""
                readOnly={readOnly}
                printPreviewMode={printPreviewMode}
              />
              <AcheField
                label="Código CPT-4"
                name="cpt"
                value={data.cpt}
                onChange={(v) => onChangeField('cpt', v)}
                placeholder=""
                readOnly={readOnly}
                printPreviewMode={printPreviewMode}
              />
              <AcheField
                label="Complicaciones"
                name="complicaciones"
                value={data.complicaciones}
                onChange={(v) => onChangeField('complicaciones', v)}
                placeholder=""
                readOnly={readOnly}
                printPreviewMode={printPreviewMode}
              />
              <AcheField
                label="Incapacidad"
                name="incapacidad_tipo"
                type="select"
                value={data.incapacidad_tipo || ''}
                onChange={(v) => onChangeField('incapacidad_tipo', v)}
                options={[
                  { label: '—', value: '' },
                  { label: 'Temporal', value: 'temporal' },
                  { label: 'Permanente', value: 'permanente' },
                ]}
                readOnly={readOnly}
                printPreviewMode={printPreviewMode}
              />
              <AcheField
                label="Inicio incapacidad"
                name="incapacidad_inicio"
                type="date"
                value={data.incapacidad_inicio}
                onChange={(v) => onChangeField('incapacidad_inicio', v)}
                readOnly={readOnly}
                printPreviewMode={printPreviewMode}
              />
              <AcheField
                label="Término incapacidad"
                name="incapacidad_termino"
                type="date"
                value={data.incapacidad_termino}
                onChange={(v) => onChangeField('incapacidad_termino', v)}
                readOnly={readOnly}
                printPreviewMode={printPreviewMode}
              />
              <AcheField
                label="Inicio terapias rehabilitación"
                name="terapias_inicio"
                type="date"
                value={data.terapias_inicio}
                onChange={(v) => onChangeField('terapias_inicio', v)}
                readOnly={readOnly}
                printPreviewMode={printPreviewMode}
              />
            </div>
          )}

          {/* Sub-bloque PEMEX / AMHI */}
          {(isPemex ||
            (printPreviewMode &&
              (data.clave_afiliacion ||
                data.derechohabiente ||
                data.causa_atencion ||
                data.familiar_responsable ||
                data.familiar_telefono ||
                data.referido_unidad))) && (
            <div className="as-grid as-g3 border-t-0" id="pemex_extra">
              <AcheField
                label="Clave de Afiliación"
                name="clave_afiliacion"
                value={data.clave_afiliacion}
                onChange={(v) => onChangeField('clave_afiliacion', v)}
                readOnly={readOnly}
                printPreviewMode={printPreviewMode}
              />
              <AcheField
                label="Derechohabiente"
                name="derechohabiente"
                type="select"
                value={data.derechohabiente || ''}
                onChange={(v) => onChangeField('derechohabiente', v)}
                options={[
                  { label: '—', value: '' },
                  { label: 'Titular', value: 'titular' },
                  { label: 'Cónyuge', value: 'conyuge' },
                  { label: 'Hijos', value: 'hijos' },
                  { label: 'Padres', value: 'padres' },
                ]}
                readOnly={readOnly}
                printPreviewMode={printPreviewMode}
              />
              <AcheField
                label="Causa de atención"
                name="causa_atencion"
                type="select"
                value={data.causa_atencion || ''}
                onChange={(v) => onChangeField('causa_atencion', v)}
                options={[
                  { label: '—', value: '' },
                  { label: 'Tx Médico', value: 'tx_medico' },
                  { label: 'Cirugía Programada', value: 'cirugia_programada' },
                  { label: 'Cirugía Urgencia', value: 'cirugia_urgencia' },
                  { label: 'Ambulancia', value: 'ambulancia' },
                  { label: 'Oxígeno', value: 'oxigeno' },
                  { label: 'Accidente', value: 'accidente' },
                ]}
                readOnly={readOnly}
                printPreviewMode={printPreviewMode}
              />
              <AcheField
                label="Familiar Responsable"
                name="familiar_responsable"
                value={data.familiar_responsable}
                onChange={(v) => onChangeField('familiar_responsable', v)}
                readOnly={readOnly}
                printPreviewMode={printPreviewMode}
              />
              <AcheField
                label="Teléfono Familiar"
                name="familiar_telefono"
                value={data.familiar_telefono}
                onChange={(v) => onChangeField('familiar_telefono', v)}
                readOnly={readOnly}
                printPreviewMode={printPreviewMode}
              />
              <AcheField
                label="Referido por (Médico/Unidad)"
                name="referido_unidad"
                value={data.referido_unidad}
                onChange={(v) => onChangeField('referido_unidad', v)}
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
          value={data.genero && data.genero !== '—' ? data.genero : ''}
          onChange={(v) => onChangeField('genero', v)}
          options={[
            { label: '—', value: '' },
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
          className="md:col-span-2"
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
          placeholder=""
          readOnly={readOnly}
          printPreviewMode={printPreviewMode}
        />
        <AcheField
          label="Servicio / Cuarto"
          name="servicio"
          value={data.servicio}
          onChange={(v) => onChangeField('servicio', v)}
          placeholder=""
          readOnly={readOnly}
          printPreviewMode={printPreviewMode}
        />
      </div>
    </div>
  );
};
