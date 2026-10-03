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
  /** Veces que se pulsó «Reintentar» sin que la pantalla se recuperara. */
  attempts: number;
  retried: boolean;
}

// La tarjeta es blanca también en tema oscuro: `.dark .his-btn:focus-visible` (index.css) pintaría el contorno celeste
// con un halo navy (1.7:1 sobre blanco). Se fuerza azul 700 (≈6.7:1) y se anula el box-shadow del botón.
const FOCUS =
  'focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:!outline-blue-700 focus-visible:!shadow-none';

/** Evita que un fallo en el editor clínico (o en una vista) deje la app en pantalla roja o blanca sin salida. */
export class ClinicalErrorBoundary extends Component<Props, State> {
  state: State = { error: null, attempts: 0, retried: false };
  private titleRef = createRef<HTMLHeadingElement>();
  private settleTimer: ReturnType<typeof setTimeout> | null = null;

  static getDerivedStateFromError(error: Error): Partial<State> {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Error en historia clínica:', error, info.componentStack);
  }

  componentDidMount() {
    // Si el error ocurre en el primer montaje no hay componentDidUpdate: sin esto el foco se quedaría en <body>.
    if (this.state.error) this.titleRef.current?.focus();
  }

  componentDidUpdate(_prev: Props, prevState: State) {
    // Al aparecer un error (nuevo o el mismo tras «Reintentar»), el foco pasa al título para que lectores de pantalla y teclado lo encuentren.
    if (this.state.error && this.state.error !== prevState.error) this.titleRef.current?.focus();
    // Si el reintento se recuperó (sin nuevo error), limpiar el contador tras un momento: un fallo en efectos tardíos aún cuenta como «sigue».
    if (!this.state.error && this.state.retried && !this.settleTimer) {
      this.settleTimer = setTimeout(() => {
        this.settleTimer = null;
        if (!this.state.error) this.setState({ attempts: 0, retried: false });
      }, 1500);
    }
  }

  componentWillUnmount() {
    if (this.settleTimer) clearTimeout(this.settleTimer);
  }

  private retry = () => this.setState((s) => ({ error: null, attempts: s.attempts + 1, retried: true }));

  render() {
    if (!this.state.error) {
      return (
        <div className="flex-1 min-h-0 min-w-0 flex flex-col overflow-hidden">
          {this.props.children}
        </div>
      );
    }
    const { onBack, backLabel } = this.props;
    const stillFailing = this.state.retried && this.state.attempts > 0;
    return (
      <div
        role="alert"
        className="m-3 rounded-xl border-2 border-red-700 bg-white text-slate-900 p-4 max-w-xl"
      >
        <h2
          ref={this.titleRef}
          tabIndex={-1}
          className={`text-base font-black text-red-800 outline-none ${FOCUS}`}
        >
          Error: {this.props.fallbackTitle || 'No se pudo abrir la historia clínica'}
        </h2>
        <p className="mt-2 text-sm text-slate-800">
          Ocurrió un problema al mostrar esta pantalla. No se perdió información guardada y el resto de la
          aplicación sigue disponible. Pulse «Reintentar» o vuelva a la pantalla anterior.
        </p>
        {stillFailing && (
          <p
            key={this.state.attempts}
            className="mt-2 rounded-lg border-l-4 border-red-700 bg-red-50 p-2 text-sm font-bold text-red-900"
          >
            Sigue el error: al reintentar, la pantalla volvió a fallar (intento {this.state.attempts}). Puede volver a
            intentarlo o salir de esta vista y avisar a soporte con el detalle técnico.
          </p>
        )}
        <details className="mt-3 text-xs text-slate-700">
          <summary className="cursor-pointer font-bold min-h-[44px] flex items-center">Detalle técnico (para soporte)</summary>
          <pre
            tabIndex={0}
            role="region"
            aria-label="Detalle técnico del error (se puede desplazar con el teclado)"
            className={`mt-1 font-mono whitespace-pre-wrap text-red-900 bg-red-50 p-2 rounded-lg max-h-32 overflow-auto ${FOCUS}`}
          >
            {this.state.error.message}
          </pre>
        </details>
        <div className="mt-3 flex flex-wrap gap-2">
          <button
            type="button"
            className={`his-btn-primary text-sm min-h-[44px] px-4 ${FOCUS}`}
            onClick={this.retry}
          >
            Reintentar
          </button>
          {onBack && (
            <button
              type="button"
              className={`min-h-[44px] px-4 rounded-lg border-2 border-slate-600 bg-white text-sm font-bold text-slate-900 hover:bg-slate-100 ${FOCUS}`}
              onClick={() => {
                this.setState({ error: null, attempts: 0, retried: false });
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
