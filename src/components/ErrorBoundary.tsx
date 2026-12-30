import React from 'react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error?.message || 'Ocorreu um erro inesperado na interface.',
    };
  }

  componentDidCatch(error: Error) {
    console.error('Erro capturado pelo ErrorBoundary:', error);
  }

  render() {
    if (this.state.hasError) {
      let friendly = this.state.message;
      try {
        const parsed = JSON.parse(this.state.message);
        if (parsed?.error) {
          friendly = `Erro de sincronização (${parsed.operationType}): ${parsed.error}`;
        }
      } catch {
        // Keep raw message
      }

      return (
        <div className="min-h-screen surface-canvas flex items-center justify-center p-6">
          <div className="max-w-md w-full surface-card rounded-2xl p-6 space-y-4">
            <h1 className="text-xl font-semibold text-ink tracking-tight">
              Algo interrompeu o sistema
            </h1>
            <p className="text-sm text-secondary-ink leading-relaxed break-words">
              {friendly}
            </p>
            <button
              type="button"
              onClick={() => {
                this.setState({ hasError: false, message: '' });
                window.location.reload();
              }}
              className="btn-accent h-11 px-5 rounded-lg text-sm font-semibold whitespace-nowrap cursor-pointer"
            >
              Recarregar SHAQ OS
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
