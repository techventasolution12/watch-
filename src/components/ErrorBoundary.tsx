import { Component, type ErrorInfo, type ReactNode } from 'react';
import { parseFirestoreErrorMessage } from '../lib/firebase';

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
    this.state = {
      hasError: false,
      message: '',
    };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: parseFirestoreErrorMessage(error),
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('Application ErrorBoundary caught an error:', error, info.componentStack);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-[#FAFAF9] px-4 text-[#111110]">
          <div className="w-full max-w-md border border-[#E4E2DC] bg-[#FFFFFF] p-8 text-center">
            <p className="text-xs font-medium tracking-[0.16em] text-[#5C5A55] uppercase">
              Notice
            </p>
            <h1 className="font-display mt-2 text-3xl font-medium text-[#111110]">
              Something went wrong
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-[#4C4A46]">
              {this.state.message || 'An unexpected error interrupted this page.'}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-6 min-h-[44px] w-full cursor-pointer bg-[#111110] px-6 text-sm font-semibold text-[#FAFAF9] hover:bg-[#2A2A27]"
            >
              Reload Page
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
