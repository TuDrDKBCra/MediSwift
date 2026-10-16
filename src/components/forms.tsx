import type { ChangeEvent } from 'react';
import type { Theme } from '../types';

interface InputProps {
  label: string;
  name: string;
  value?: string | number | null;
  onChange: (e: ChangeEvent<HTMLInputElement>) => void;
  theme: Theme;
  required?: boolean;
  type?: string;
  inputMode?: 'none' | 'text' | 'decimal' | 'numeric' | 'tel' | 'search' | 'email' | 'url';
  placeholder?: string;
  readOnly?: boolean;
}

export const Input = ({
  label,
  name,
  value,
  onChange,
  theme,
  required,
  type = 'text',
  inputMode,
  placeholder,
  readOnly,
}: InputProps) => (
  <div>
    <label htmlFor={name} className={`block text-sm font-semibold ${theme.muted}`}>
      {label}
      {required && <span className="text-red-500 ml-0.5" aria-hidden>*</span>}
    </label>
    <input
      id={name}
      type={type}
      inputMode={inputMode}
      name={name}
      value={value ?? ''}
      onChange={onChange}
      required={required}
      placeholder={placeholder}
      readOnly={readOnly}
      disabled={readOnly}
      className={`mt-1.5 block w-full rounded-lg border shadow-sm sm:text-sm min-h-[44px] px-3 focus:ring-2 focus:ring-mdc-blue focus:border-mdc-blue ${theme.input} ${readOnly ? 'opacity-80 cursor-default' : ''}`}
    />
  </div>
);

interface TextAreaProps {
  label: string;
  name: string;
  value?: string | null;
  onChange: (e: ChangeEvent<HTMLTextAreaElement>) => void;
  theme: Theme;
  rows?: number;
  placeholder?: string;
  readOnly?: boolean;
}

export const TextArea = ({
  label,
  name,
  value,
  onChange,
  theme,
  rows = 4,
  placeholder,
  readOnly,
}: TextAreaProps) => (
  <div>
    <label htmlFor={name} className={`block text-sm font-semibold ${theme.muted}`}>
      {label}
    </label>
    <textarea
      id={name}
      name={name}
      value={value ?? ''}
      onChange={onChange}
      rows={rows}
      placeholder={placeholder}
      readOnly={readOnly}
      disabled={readOnly}
      className={`mt-1.5 block w-full rounded-lg border shadow-sm sm:text-sm px-3 py-2 leading-relaxed focus:ring-2 focus:ring-mdc-blue focus:border-mdc-blue [field-sizing:content] min-h-[44px] whitespace-pre-wrap break-words ${theme.input} ${readOnly ? 'opacity-80 cursor-default' : ''}`}
    />
  </div>
);

interface SelectProps {
  label: string;
  name: string;
  value?: string | null;
  onChange: (e: ChangeEvent<HTMLSelectElement>) => void;
  theme: Theme;
  options: readonly string[];
  readOnly?: boolean;
}

export const Select = ({ label, name, value, onChange, theme, options, readOnly }: SelectProps) => (
  <div>
    <label htmlFor={name} className={`block text-sm font-semibold ${theme.muted}`}>
      {label}
    </label>
    <select
      id={name}
      name={name}
      value={value ?? ''}
      onChange={onChange}
      disabled={readOnly}
      className={`mt-1.5 block w-full rounded-lg border shadow-sm sm:text-sm min-h-[44px] px-3 focus:ring-2 focus:ring-mdc-blue focus:border-mdc-blue ${theme.input} ${readOnly ? 'opacity-80 cursor-default' : ''}`}
    >
      {options.map((opt) => (
        <option key={opt || '__empty'} value={opt} disabled={opt === ''}>
          {opt || 'Seleccionar…'}
        </option>
      ))}
    </select>
  </div>
);