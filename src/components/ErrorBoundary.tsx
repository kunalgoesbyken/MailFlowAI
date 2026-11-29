'use client';

import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, Bug, Home, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { APP_PATH } from '@/lib/routes';

type FallbackProps = { error: Error; componentName?: string; reset: () => void };

type ErrorBoundaryProps = {
  children: ReactNode;
  componentName?: string;
  fallback?: (props: FallbackProps) => ReactNode;
};

type ErrorBoundaryState = { error: Error | null };

const IS_DEVELOPMENT = process.env.NODE_ENV === 'development';

function PageErrorFallback({ error, componentName, reset }: FallbackProps) {
  return (
    <main className="flex min-h-dvh items-center justify-center bg-neutral-50 p-4 dark:bg-neutral-950">
      <div role="alert" className="w-full max-w-lg overflow-hidden rounded-lg border border-neutral-200 bg-surface-raised dark:border-neutral-800">
        <div className="border-b border-neutral-200 px-6 py-8 text-center dark:border-neutral-800">
          <AlertTriangle aria-hidden className="mx-auto mb-4 h-8 w-8 text-error-ink" />
          <h1 className="text-xl font-semibold text-neutral-900 dark:text-neutral-50">Something went wrong</h1>
          <p className="mt-2 text-sm text-neutral-600 dark:text-neutral-400">
            {componentName ? `An error occurred in ${componentName}.` : 'An unexpected error occurred while rendering this page.'}
          </p>
        </div>

        {IS_DEVELOPMENT && (
          <details className="border-b border-neutral-200 bg-neutral-100 px-6 py-4 text-xs dark:border-neutral-800 dark:bg-neutral-950">
            <summary className="flex cursor-pointer items-center gap-2 font-medium text-neutral-700 dark:text-neutral-300">
              <Bug aria-hidden className="h-3.5 w-3.5" />
              View error details (development)
            </summary>
            <p className="mt-3 break-words font-mono text-error-ink">
              {error.name}: {error.message}
            </p>
            {error.stack && <pre className="mt-2 max-h-32 overflow-auto font-mono text-neutral-600 dark:text-neutral-400">{error.stack}</pre>}
          </details>
        )}

        <div className="flex items-center gap-3 px-6 py-5">
          <Button onClick={reset} className="flex-1">
            <RefreshCw />
            Try again
          </Button>
          <Button onClick={() => window.location.assign(APP_PATH)} variant="outline" className="flex-1">
            <Home />
            Go home
          </Button>
        </div>
        <p className="px-6 pb-6 text-center text-xs text-neutral-500">If this keeps happening, refresh the page.</p>
      </div>
    </main>
  );
}

function InlineErrorFallback({ componentName, reset }: FallbackProps) {
  return (
    <div role="alert" className="flex flex-col items-center gap-2 p-6 text-center">
      <AlertTriangle aria-hidden className="h-5 w-5 text-error-ink" />
      <p className="text-sm font-medium text-neutral-900 dark:text-neutral-50">
        {componentName ? `${componentName} failed to load` : 'Something went wrong'}
      </p>
      <Button onClick={reset} variant="outline" size="sm">
        <RefreshCw />
        Retry
      </Button>
    </div>
  );
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { error };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo): void {
    console.error(`Render error${this.props.componentName ? ` in ${this.props.componentName}` : ''}`, error, errorInfo.componentStack);
  }

  reset = (): void => this.setState({ error: null });

  render(): ReactNode {
    const { error } = this.state;
    if (!error) return this.props.children;
    const Fallback = this.props.fallback ?? PageErrorFallback;
    return <Fallback error={error} componentName={this.props.componentName} reset={this.reset} />;
  }
}

export function InlineErrorBoundary({ children, componentName }: { children: ReactNode; componentName?: string }) {
  return (
    <ErrorBoundary componentName={componentName} fallback={InlineErrorFallback}>
      {children}
    </ErrorBoundary>
  );
}
