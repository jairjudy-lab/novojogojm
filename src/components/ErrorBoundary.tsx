import React from 'react';
import {AlertTriangle, RotateCcw} from 'lucide-react';

interface ErrorBoundaryProps {
  children: React.ReactNode;
  moduleName?: string;
  onReset?: () => void;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = {hasError: false, errorMessage: ''};
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error?.message || 'Erro inesperado durante a renderização do módulo.',
    };
  }

  componentDidCatch(error: Error) {
    console.error(`[ErrorBoundary:${this.props.moduleName || 'Global'}]`, error);
  }

  handleRecover = () => {
    this.setState({hasError: false, errorMessage: ''});
    this.props.onReset?.();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="mx-auto my-8 max-w-xl rounded-xl border border-amber-500/30 bg-zinc-900 p-6 text-zinc-100">
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-400" />
            <div className="min-w-0 flex-1">
              <h2 className="text-base font-semibold text-white">
                Falha temporária {this.props.moduleName ? `em ${this.props.moduleName}` : 'no aplicativo'}
              </h2>
              <p className="mt-1 text-sm text-zinc-400">
                Ocorreu uma interrupção inesperada ({this.state.errorMessage}). Seus dados locais permanecem preservados.
              </p>
              <button
                type="button"
                onClick={this.handleRecover}
                className="mt-4 inline-flex items-center gap-2 rounded-lg bg-amber-500 px-4 py-2 text-xs font-semibold text-zinc-950 transition hover:bg-amber-400"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Restaurar módulo
              </button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
