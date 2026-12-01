import { Component, ErrorInfo, ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error.message || 'An unexpected error occurred in the atelier workspace.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Atelier ErrorBoundary caught:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F7F5F0] text-[#1A1916] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white border border-[#1A1916]/12 rounded-2xl p-8 text-center">
            <p className="text-xs font-medium text-[#C43C32] mb-2">Atelier Notice</p>
            <h1 className="font-serif text-3xl font-semibold text-[#1A1916]">
              Something interrupted this view
            </h1>
            <p className="text-sm text-[#635E54] mt-3 leading-relaxed">
              Your workspace is safe. Refresh to return to your table decor shift recap.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-6 px-5 py-2.5 rounded-lg bg-[#1A1916] hover:bg-[#C43C32] text-[#FAF8F4] text-sm font-medium transition-colors cursor-pointer"
            >
              Reload Workspace
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
