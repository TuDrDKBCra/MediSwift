import React, { useState, useEffect, useMemo } from 'react';
import type { BaseSectionProps } from './types';
import { AcheField } from './AcheField';
import {
  findCanonicalInsurerEntry,
  getAcheSwiftInsurerCatalog,
  getInsurerDisplayLabel,
  resolveSelectInsurerOptions,
  updateInsurerDisplayName,
  type CanonicalInsurerEntry,
} from '../../../constants/catalogs';
import { registerNewInsurerInDatabase } from '../../../utils/insurerFormatOps';
import {
  resolveInsurerExtraFieldsAsync,
  resolveInsurerExtraFieldsSync,
  type InsurerExtraFieldDef,
} from '../../../utils/insurerExtraFields';
import { Pencil, Settings, X, ArrowRight } from 'lucide-react';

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
  const [isRenameModalOpen, setIsRenameModalOpen] = useState(false);
  const [renameDrafts, setRenameDrafts] = useState<Record<string, string>>({});
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameError, setRenameError] = useState<string | null>(null);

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
    setIsRenameModalOpen(false);
    window.dispatchEvent(
      new CustomEvent('mediswift:navigate', {
        detail: { section: 'aseguradoras', segurosTab: 'plantillas' },
      })
    );
  };

  const handleOpenRenameModal = () => {
    const drafts: Record<string, string> = {};
    insurerCatalog.forEach((entry) => {
      drafts[entry.id] = getInsurerDisplayLabel(entry);
    });
    setRenameDrafts(drafts);
    setRenameError(null);
    setIsRenameModalOpen(true);
  };

  const handleSaveRenameRow = async (entryId: string) => {
    const nextLabel = (renameDrafts[entryId] || '').trim();
    if (!nextLabel) {
      setRenameError('El nombre de la aseguradora no puede estar vacío.');
      return;
    }
    setRenamingId(entryId);
    setRenameError(null);
    try {
      const updated = await updateInsurerDisplayName(entryId, nextLabel);
      setInsurerCatalog(updated);
    } catch (err) {
      setRenameError(err instanceof Error ? err.message : 'Error al actualizar el nombre');
    } finally {
      setRenamingId(null);
    }
  };

  const selectedInsurerId = resolvedInsurerSelect.value || data.expediente || '';
  const selectedInsurerEntry = useMemo(
    () => findCanonicalInsurerEntry(selectedInsurerId, insurerCatalog),
    [selectedInsurerId, insurerCatalog],
  );

  const [extraFields, setExtraFields] = useState<InsurerExtraFieldDef[]>(() =>
    resolveInsurerExtraFieldsSync({
      insurerIdOrName: selectedInsurerId,
      insurerEntry: selectedInsurerEntry,
    }),
  );

  useEffect(() => {
    setExtraFields(
      resolveInsurerExtraFieldsSync({
        insurerIdOrName: selectedInsurerId,
        insurerEntry: selectedInsurerEntry,
      }),
    );
    if (printPreviewMode || !selectedInsurerId) return;
    let cancelled = false;
    void resolveInsurerExtraFieldsAsync({
      insurerIdOrName: selectedInsurerId,
      insurerEntry: selectedInsurerEntry,
    }).then((resolved) => {
      if (!cancelled) setExtraFields(resolved);
    });
    return () => {
      cancelled = true;
    };
  }, [selectedInsurerId, selectedInsurerEntry, printPreviewMode]);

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

        {printPreviewMode ? (
          <AcheField
            label="N° Expediente"
            name="folio_print"
            value="—"
            onChange={() => {}}
            readOnly
            printPreviewMode
          />
        ) : (
          <AcheField
            label={
              <div className="flex justify-between items-center w-full">
                <span>Expediente / Aseguradora</span>
                {!readOnly && (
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
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleOpenRenameModal();
                      }}
                      className="px-1.5 py-0.5 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 text-[10px] transition-colors cursor-pointer border border-slate-300 inline-flex items-center gap-1"
                      title="Modificar cómo aparecen los nombres de las aseguradoras dentro de las Historias Clínicas"
                    >
                      <Pencil className="w-2.5 h-2.5 text-slate-600" />
                      <span>Nombres</span>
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
        )}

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

        {/* Modal de Edición de Nombres de Aseguradoras en HC */}
        {isRenameModalOpen && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
            onClick={() => setIsRenameModalOpen(false)}
          >
            <div
              className="bg-white rounded-lg shadow-xl max-w-lg w-full p-5 border border-slate-200 text-left font-sans max-h-[85vh] flex flex-col"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between pb-3 border-b border-slate-200">
                <h3 className="text-base font-bold text-slate-900">
                  Nombres de Aseguradoras en Historia Clínica
                </h3>
                <button
                  type="button"
                  onClick={() => setIsRenameModalOpen(false)}
                  className="text-slate-400 hover:text-slate-600 p-1 rounded-md"
                  title="Cerrar"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <p className="mt-2 text-xs text-slate-600">
                Edite cómo aparecerá cada aseguradora o convenio dentro de la Historia Clínica y en el formato de guardado.
              </p>
              {renameError && (
                <p className="mt-2 text-xs text-red-600 font-semibold">{renameError}</p>
              )}
              <div className="mt-3 space-y-2 overflow-y-auto pr-1 flex-1">
                {insurerCatalog.map((entry) => {
                  const currentLabel = getInsurerDisplayLabel(entry);
                  const draftVal = renameDrafts[entry.id] ?? currentLabel;
                  const changed = draftVal.trim() !== currentLabel;
                  return (
                    <div key={entry.id} className="flex items-center gap-2 p-2 rounded-md border border-slate-200 bg-slate-50">
                      <div className="flex-1 min-w-0">
                        <div className="text-[10px] text-slate-500 truncate">{entry.nombre || entry.id}</div>
                        <input
                          type="text"
                          value={draftVal}
                          onChange={(e) => setRenameDrafts((prev) => ({ ...prev, [entry.id]: e.target.value }))}
                          className="mt-0.5 w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500"
                          aria-label={`Nombre en HC para ${currentLabel}`}
                        />
                      </div>
                      <button
                        type="button"
                        disabled={!changed || !draftVal.trim() || renamingId === entry.id}
                        onClick={() => void handleSaveRenameRow(entry.id)}
                        className="px-3 py-1.5 text-xs font-semibold text-white bg-sky-600 hover:bg-sky-700 disabled:opacity-40 rounded-md shrink-0"
                      >
                        {renamingId === entry.id ? 'Guardando...' : 'Guardar'}
                      </button>
                    </div>
                  );
                })}
              </div>
              <div className="flex justify-end pt-3 mt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsRenameModalOpen(false)}
                  className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md"
                >
                  Cerrar
                </button>
              </div>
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

      {/* Campos adicionales del formato de aseguradora asignado (solo captura; omitidos en impresión NOM-004) */}
      {!printPreviewMode && extraFields.length > 0 && (
        <div id="aseg_extra" className="no-print border-t-0" data-insurer-extra="true">
          <div className="as-sub no-print">
            Campos adicionales del formato de aseguradora (no se imprimen en la Historia Clínica)
          </div>
          <div className="as-grid as-g3 border-t-0" id="aseg_extra_grid">
            {extraFields.map((field) => (
              <AcheField
                key={field.name}
                label={field.label}
                name={field.name}
                type={field.type}
                options={field.options}
                value={String(data[field.name] ?? '')}
                onChange={(v) => onChangeField(field.name, v)}
                readOnly={readOnly}
                printPreviewMode={false}
              />
            ))}
          </div>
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
