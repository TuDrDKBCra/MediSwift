import { Component, createRef, type ErrorInfo, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
  fallbackTitle?: string;
  /** Si se indica, la pantalla de error ofrece además un botón para salir de la vista (p. ej. «Volver al inicio»). */
  onBack?: () => void;
  backLabel?: string;
}

interface State {
  error: Error | null;
}

/** Evita que un fallo en el editor clínico (o en una vista) deje la app en pantalla roja o blanca sin salida. */
export class ClinicalErrorBoundary extends Component<Props, State> {
  state: State = { error: null };
  private titleRef = createRef<HTMLHeadingElement>();

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Error en historia clínica:', error, info.componentStack);
  }

  componentDidUpdate(_prev: Props, prevState: State) {
    // Al aparecer el error, el foco pasa al título para que lectores de pantalla y teclado lo encuentren.
    if (this.state.error && !prevState.error) this.titleRef.current?.focus();
  }

  render() {
    if (!this.state.error) {
      return (
        <div className="flex-1 min-h-0 min-w-0 flex flex-col overflow-hidden">
          {this.props.children}
        </div>
      );
    }
    const { onBack, backLabel } = this.props;
    return (
      <div
        role="alert"
        className="m-3 rounded-xl border-2 border-red-700 bg-white text-slate-900 p-4 max-w-xl"
      >
        <h2
          ref={this.titleRef}
          tabIndex={-1}
          className="text-base font-black text-red-800 outline-none focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-blue-700"
        >
          Error: {this.props.fallbackTitle || 'No se pudo abrir la historia clínica'}
        </h2>
        <p className="mt-2 text-sm text-slate-800">
          Ocurrió un problema al mostrar esta pantalla. No se perdió información guardada y el resto de la
          aplicación sigue disponible. Pulse «Reintentar» o vuelva a la pantalla anterior.
        </p>
        <details className="mt-3 text-xs text-slate-700">
          <summary className="cursor-pointer font-bold min-h-[44px] flex items-center">Detalle técnico (para soporte)</summary>
          <pre className="mt-1 font-mono whitespace-pre-wrap text-red-900 bg-red-50 p-2 rounded-lg max-h-32 overflow-auto">
            {this.state.error.message}
          </pre>
        </details>
        <div className="mt-3 flex flex-wrap gap-2">
          <button
            type="button"
            className="his-btn-primary text-sm min-h-[44px] px-4"
            onClick={() => this.setState({ error: null })}
          >
            Reintentar
          </button>
          {onBack && (
            <button
              type="button"
              className="min-h-[44px] px-4 rounded-lg border-2 border-slate-600 bg-white text-sm font-bold text-slate-900 hover:bg-slate-100 focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-blue-700"
              onClick={() => {
                this.setState({ error: null });
                onBack();
              }}
            >
              {backLabel || 'Volver al inicio'}
            </button>
          )}
        </div>
      </div>
    );
  }
}
