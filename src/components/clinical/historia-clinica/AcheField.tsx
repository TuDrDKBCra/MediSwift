import React from 'react';
import { AutoExpandTextarea } from '../../common/AutoExpandTextarea';

export interface AcheFieldProps {
  label: React.ReactNode;
  name?: string;
  value: string | number | undefined | null;
  onChange?: (val: string) => void;
  type?: 'text' | 'date' | 'tel' | 'email' | 'select' | 'textarea' | 'datetime-local' | 'search';
  inputMode?: 'none' | 'text' | 'tel' | 'url' | 'email' | 'numeric' | 'decimal' | 'search';
  options?: Array<{ label: string; value: string }>;
  placeholder?: string;
  rows?: number;
  minRows?: number;
  maxRows?: number;
  readOnly?: boolean;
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
}

export const AcheField: React.FC<AcheFieldProps> = ({
  label,
  name,
  value,
  onChange,
  type = 'text',
  inputMode,
  options,
  placeholder,
  rows = 1,
  minRows = 1,
  maxRows,
  readOnly = false,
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
}) => {
  const displayVal = value != null ? String(value) : '';
  const effSuffix = suffixUnit || suffix;

  // Render en Modo Previsualización de Impresión
  if (printPreviewMode) {
    let previewText = displayVal;
    if (type === 'select' && options && options.length > 0) {
      const match = options.find((opt) => opt.value === displayVal);
      if (match) previewText = match.label;
    }

    return (
      <div className={`as-field ${full ? 'as-full' : ''} ${className}`} style={style} id={id}>
        {label && <label>{label}</label>}
        {children ? (
          <div className="as-val">{children}</div>
        ) : effSuffix ? (
          <div className="as-sv-wrap">
            <span className="as-val">{previewText || '—'}</span>
            <span className="as-sv-suffix">{effSuffix}</span>
          </div>
        ) : type === 'textarea' ? (
          <div className="as-val as-val-multiline">
            {previewText || '\u00A0'}
          </div>
        ) : (
          <div className="as-val">
            {previewText || '\u00A0'}
          </div>
        )}
      </div>
    );
  }

  // Render en Modo Edición
  return (
    <div className={`as-field ${full ? 'as-full' : ''} ${className}`} style={style} id={id}>
      {label && <label>{label}</label>}
      {children ? (
        children
      ) : type === 'textarea' ? (
        <AutoExpandTextarea
          name={name}
          value={displayVal}
          onChange={(e) => onChange?.(e.target.value)}
          minRows={minRows || rows || 1}
          maxRows={maxRows}
          placeholder={placeholder}
          readOnly={readOnly}
          title={title}
          enableMedicalSuggestions={enableMedicalSuggestions}
          className="as-val"
        />
      ) : type === 'select' ? (
        <>
          <select
            name={name}
            value={displayVal}
            onChange={(e) => onChange?.(e.target.value)}
            disabled={readOnly}
            title={title}
            className="as-val as-select-screen"
          >
            {options?.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
          <div className="as-val as-select-print hidden">
            {options?.find((opt) => opt.value === displayVal)?.label || displayVal || '\u00A0'}
          </div>
        </>
      ) : effSuffix ? (
        <div className="as-sv-wrap">
          <input
            type={type}
            inputMode={inputMode}
            name={name}
            value={displayVal}
            onChange={(e) => onChange?.(e.target.value)}
            placeholder={placeholder}
            readOnly={readOnly}
            title={title}
            autoComplete={autoComplete}
            className="as-val"
          />
          <span className="as-sv-suffix">{effSuffix}</span>
        </div>
      ) : (
        <input
          type={type}
          inputMode={inputMode}
          name={name}
          value={displayVal}
          onChange={(e) => onChange?.(e.target.value)}
          placeholder={placeholder}
          readOnly={readOnly}
          title={title}
          autoComplete={autoComplete}
          className="as-val"
        />
      )}
    </div>
  );
};
