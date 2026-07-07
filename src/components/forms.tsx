import type { ChangeEvent } from 'react';
import type { Theme } from '../types';

interface InputProps {
    label: string;
    name: string;
    value: string;
    onChange: (e: ChangeEvent<HTMLInputElement>) => void;
    theme: Theme;
}

export const Input = ({ label, name, value, onChange, theme }: InputProps) => (
    <div>
        <label className={`block text-sm font-medium ${theme.muted}`}>{label}</label>
        <input
            type="text"
            name={name}
            value={value}
            onChange={onChange}
            className={`mt-1 block w-full rounded-md border-gray-600 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm ${theme.input}`}
        />
    </div>
);

interface TextAreaProps {
    label: string;
    name: string;
    value: string;
    onChange: (e: ChangeEvent<HTMLTextAreaElement>) => void;
    theme: Theme;
    rows?: number;
}

export const TextArea = ({
    label,
    name,
    value,
    onChange,
    theme,
    rows = 3
}: TextAreaProps) => (
    <div>
        <label className={`block text-sm font-medium ${theme.muted}`}>{label}</label>
        <textarea
            name={name}
            value={value}
            onChange={onChange}
            rows={rows}
            className={`mt-1 block w-full rounded-md border-gray-600 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm ${theme.input}`}
        />
    </div>
);