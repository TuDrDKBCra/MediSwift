import React, { useMemo, useCallback, useId } from 'react';
import { AutoExpandTextarea } from '../common/AutoExpandTextarea';
import type {
  FieldProvenanceSource,
  FormatResolvedSchema,
  MasterSchemaField,
} from '../../engine/format-core/types';
import {
  expandClinicalMacros,
  normalizeBloodPressure,
} from '../../engine/format-core/runtimeEngine';

export interface AcheFieldProps {
  label?: React.ReactNode;
  name?: string;
  fieldKey?: string;
  value: unknown;
  onChange?: (val: string) => void;
  onFieldChange?: (fieldKey: string, val: unknown, src?: FieldProvenanceSource) => void;
  fieldDef?: MasterSchemaField;
  schema?: FormatResolvedSchema;
  provenanceSource?: FieldProvenanceSource;
  type?: 'text' | 'date' | 'tel' | 'email' | 'select' | 'textarea' | 'datetime-local' | 'search' | 'number';
  inputMode?: 'none' | 'text' | 'tel' | 'url' | 'email' | 'numeric' | 'decimal' | 'search';
  options?: Array<{ label: string; value: string }>;
  placeholder?: string;
  rows?: number;
  minRows?: number;
  maxRows?: number;
  readOnly?: boolean;
  isLocked?: boolean;
  full?: boolean;
  suffix?: string;
  suffixUnit?: string;
  title?: string;
  autoComplete?: string;
  style?: React.CSSProperties;
  className?: string;
  printPreviewMode?: boolean;
  enableMedicalSuggestions?: boolean;
  children?: React.ReactNode;
  id?: string;
  sectionId?: string;
}

export const AcheField: React.FC<AcheFieldProps> = ({
  label,
  name,
  fieldKey,
  value,
  onChange,
  onFieldChange,
  fieldDef,
  schema,
  provenanceSource,
  type = 'text',
  inputMode,
  options,
  placeholder,
  rows = 1,
  minRows = 1,
  maxRows,
  readOnly = false,
  isLocked = false,
  full = false,
  suffix,
  suffixUnit,
  title,
  autoComplete,
  style,
  className = '',
  printPreviewMode = false,
  enableMedicalSuggestions = false,
  children,
  id,
  sectionId,
}) => {
  // Clave canónica del campo (fk)
  const effKey = fieldKey || name || id || '';
  const reactAutoId = useId();
  const controlId = id ? `${id}-ctrl` : `as-${String(effKey || 'field').replace(/[^a-zA-Z0-9_-]/g, '_')}-${reactAutoId}`;

  // Búsqueda en el esquema resuelto de format-core si no se suministró fieldDef directo
  const resolvedFieldDef = useMemo(() => {
    if (fieldDef) return fieldDef;
    if (schema && effKey && Array.isArray(schema.fields)) {
      return schema.fields.find((f) => f.id === effKey);
    }
    return undefined;
  }, [fieldDef, schema, effKey]);

  // Valores derivados del esquema
  const effLabel = label !== undefined ? label : resolvedFieldDef?.label;
  const effPlaceholder = placeholder !== undefined ? placeholder : resolvedFieldDef?.placeholder;
  const effSuffix = suffixUnit || suffix || resolvedFieldDef?.unit;
  const rawOptions = options || resolvedFieldDef?.options;
  const effOptions = useMemo(() => {
    if (!rawOptions || !Array.isArray(rawOptions)) return undefined;
    return rawOptions.map((opt) => {
      if (typeof opt === 'string') {
        return { label: opt, value: opt };
      }
      return opt;
    });
  }, [rawOptions]);
  const effReadOnly = readOnly || isLocked;

  const displayVal = value != null ? String(value) : '';

  // Despacho de cambios con procedencia explícita y macros clínicos
  const handleInputChange = useCallback(
    (rawVal: string, explicitSrc?: FieldProvenanceSource) => {
      let finalVal = rawVal;
      let src: FieldProvenanceSource = explicitSrc || provenanceSource || 'input';

      // Expansión automática de macros clínicos si el texto contiene prefijo '.'
      if (rawVal && rawVal.includes('.')) {
        const macroRes = expandClinicalMacros(rawVal);
        if (macroRes.hasExpanded) {
          finalVal = macroRes.expandedText;
          src = 'macro';
        }
      }

      onChange?.(finalVal);
      if (onFieldChange && effKey) {
        onFieldChange(effKey, finalVal, src);
      }
    },
    [onChange, onFieldChange, effKey, provenanceSource],
  );

  // Normalización clínica al perder el foco (blur)
  const handleBlur = useCallback(() => {
    if (effKey === 'pa' || effKey === 'presion_arterial' || effKey === 'ta') {
      const normalized = normalizeBloodPressure(displayVal);
      if (normalized && normalized !== displayVal) {
        onChange?.(normalized);
        if (onFieldChange && effKey) {
          onFieldChange(effKey, normalized, 'binding');
        }
      }
    }
  }, [effKey, displayVal, onChange, onFieldChange]);

  // Render en Modo Previsualización de Impresión
  if (printPreviewMode) {
    let previewText = displayVal;
    if (type === 'select' && effOptions && effOptions.length > 0) {
      const match = effOptions.find((opt) => opt.value === displayVal);
      if (match) previewText = match.label;
    }

    return (
      <div
        className={`as-field ${full ? 'as-full' : ''} ${className}`}
        style={style}
        id={id}
        data-fk={effKey || undefined}
        data-block={sectionId || undefined}
      >
        {effLabel && <label>{effLabel}</label>}
        {children ? (
          <div className="as-val" data-fk={effKey || undefined}>
            {children}
          </div>
        ) : effSuffix ? (
          <div className="as-sv-wrap">
            <span className="as-val" data-fk={effKey || undefined}>
              {previewText || '—'}
            </span>
            <span className="as-sv-suffix">{effSuffix}</span>
          </div>
        ) : type === 'textarea' ? (
          <div className="as-val as-val-multiline" data-fk={effKey || undefined}>
            {previewText || '\u00A0'}
          </div>
        ) : (
          <div className="as-val" data-fk={effKey || undefined}>
            {previewText || '\u00A0'}
          </div>
        )}
      </div>
    );
  }

  // Render en Modo Edición
  return (
    <div
      className={`as-field ${full ? 'as-full' : ''} ${className}`}
      style={style}
      id={id}
      data-fk={effKey || undefined}
      data-block={sectionId || undefined}
    >
      {effLabel && <label htmlFor={controlId}>{effLabel}</label>}
      {children ? (
        children
      ) : type === 'textarea' ? (
        <AutoExpandTextarea
          id={controlId}
          name={name || effKey}
          value={displayVal}
          onChange={(e) => handleInputChange(e.target.value)}
          onBlur={handleBlur}
          minRows={minRows || rows || 1}
          maxRows={maxRows}
          placeholder={effPlaceholder}
          readOnly={effReadOnly}
          title={title}
          aria-label={!effLabel ? (title || effPlaceholder || effKey || undefined) : undefined}
          enableMedicalSuggestions={enableMedicalSuggestions}
          className="as-val"
          data-fk={effKey || undefined}
        />
      ) : type === 'select' ? (
        <>
          <select
            id={controlId}
            name={name || effKey}
            value={displayVal}
            onChange={(e) => handleInputChange(e.target.value)}
            onBlur={handleBlur}
            disabled={effReadOnly}
            title={title}
            aria-label={!effLabel ? (title || effPlaceholder || effKey || undefined) : undefined}
            className="as-val as-select-screen"
            data-fk={effKey || undefined}
          >
            {effOptions?.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
          <div className="as-val as-select-print hidden" data-fk={effKey || undefined}>
            {effOptions?.find((opt) => opt.value === displayVal)?.label || displayVal || '\u00A0'}
          </div>
        </>
      ) : effSuffix ? (
        <div className="as-sv-wrap">
          <input
            id={controlId}
            type={type}
            inputMode={inputMode}
            name={name || effKey}
            value={displayVal}
            onChange={(e) => handleInputChange(e.target.value)}
            onBlur={handleBlur}
            placeholder={effPlaceholder}
            readOnly={effReadOnly}
            title={title}
            aria-label={!effLabel ? (title || effPlaceholder || effKey || undefined) : undefined}
            autoComplete={autoComplete}
            className="as-val"
            data-fk={effKey || undefined}
          />
          <span className="as-sv-suffix">{effSuffix}</span>
        </div>
      ) : (
        <input
          id={controlId}
          type={type}
          inputMode={inputMode}
          name={name || effKey}
          value={displayVal}
          onChange={(e) => handleInputChange(e.target.value)}
          onBlur={handleBlur}
          placeholder={effPlaceholder}
          readOnly={effReadOnly}
          title={title}
          aria-label={!effLabel ? (title || effPlaceholder || effKey || undefined) : undefined}
          autoComplete={autoComplete}
          className="as-val"
          data-fk={effKey || undefined}
        />
      )}
    </div>
  );
};
