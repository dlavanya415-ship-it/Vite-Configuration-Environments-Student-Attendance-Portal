import {appEnv} from '@config/env';
import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  {children: React.ReactNode},
  ErrorBoundaryState
> {
  constructor(props: {children: React.ReactNode}) {
    super(props);
    this.state = {hasError: false, message: ''};
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    // Only expose error detail message outside production to avoid leaking internals
    const safeMessage =
      appEnv.mode === 'production'
        ? 'An unexpected error occurred while rendering the attendance portal. Reload the page to restore the workspace.'
        : error.message || 'Unexpected rendering error.';
    return {hasError: true, message: safeMessage};
  }

  componentDidCatch(error: Error): void {
    if (appEnv.mode !== 'production') {
      console.error('[ErrorBoundary]', error);
    }
  }

  handleReload = (): void => {
    this.setState({hasError: false, message: ''});
    window.location.reload();
  };

  render(): React.ReactNode {
    if (this.state.hasError) {
      return (
        <main className="min-h-screen bg-[#F6F8FA] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white border border-slate-200 rounded-lg p-8">
            <h1 className="text-xl font-semibold text-slate-900">
              Unable to load attendance view
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-slate-600">
              {this.state.message}
            </p>
            <div className="mt-6 flex items-center gap-3">
              <button
                type="button"
                onClick={this.handleReload}
                className="px-4 py-2 text-sm font-medium text-white bg-[#1E3A5F] rounded-md hover:bg-[#162C49] transition-colors cursor-pointer whitespace-nowrap"
              >
                Reload portal
              </button>
            </div>
          </div>
        </main>
      );
    }

    return this.props.children;
  }
}
