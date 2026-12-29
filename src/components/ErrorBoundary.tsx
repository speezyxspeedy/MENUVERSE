import React from 'react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    let message = error.message || 'An unexpected error occurred.';
    if (message.startsWith('{') && message.includes('operationType')) {
      try {
        const parsed = JSON.parse(message);
        message = parsed.error || message;
      } catch {
        // leave raw message
      }
    }
    return { hasError: true, message };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-zinc-50 px-6">
          <div className="max-w-md w-full border border-zinc-200 bg-white p-8 rounded-xl">
            <h1 className="font-display text-2xl font-semibold text-zinc-900">
              Something went wrong
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-zinc-600">{this.state.message}</p>
            <button
              onClick={() => window.location.assign('/')}
              className="mt-6 px-5 py-2.5 text-sm font-medium bg-zinc-900 text-white rounded-lg hover:bg-zinc-800 transition-colors"
            >
              Return Home
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
