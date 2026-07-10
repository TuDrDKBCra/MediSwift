import type { ReactNode } from 'react';

interface Props {
  title: string;
  subtitle?: string;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
}

export function HisPanel({ title, subtitle, actions, children, className = '' }: Props) {
  return (
    <div className={`his-panel ${className}`}>
      <div className="his-panel-header">
        <div>
          <h2 className="his-panel-title">{title}</h2>
          {subtitle && <p className="his-panel-subtitle">{subtitle}</p>}
        </div>
        {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
      </div>
      <div className="his-panel-body">{children}</div>
    </div>
  );
}