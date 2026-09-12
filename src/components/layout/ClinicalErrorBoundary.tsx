import { Component, type ErrorInfo, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
  fallbackTitle?: string;
}

interface State {
  error: Error | null;
}

/** Evita que un fallo en el editor clínico deje la app en pantalla blanca. */
export class ClinicalErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Error en historia clínica:', error, info.componentStack);
  }

  render() {
    if (!this.state.error) {
      return (
        <div className="flex-1 min-h-0 min-w-0 flex flex-col overflow-hidden">
          {this.props.children}
        </div>
      );
    }
    return (
      <div className="m-3 rounded-xl border border-red-300 bg-white text-slate-900 p-4 max-w-xl">
        <h2 className="text-sm font-black text-red-800">
          {this.props.fallbackTitle || 'No se pudo abrir la historia clínica'}
        </h2>
        <p className="mt-2 text-xs text-slate-700">
          El resto de la aplicación sigue disponible. Intente de nuevo o cambie de pestaña.
        </p>
        <pre className="mt-3 text-[11px] font-mono whitespace-pre-wrap text-red-900 bg-red-50 p-2 rounded-lg max-h-32 overflow-auto">
          {this.state.error.message}
        </pre>
        <button
          type="button"
          className="mt-3 his-btn-primary text-xs"
          onClick={() => this.setState({ error: null })}
        >
          Reintentar
        </button>
      </div>
    );
  }
}
