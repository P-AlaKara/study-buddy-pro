// Error boundaries for the app.
//
// - RouteErrorFallback: the router's error component (root and every route),
//   so a failing loader or render replaces only that route's outlet.
// - AppErrorBoundary: wraps widgets that can crash on their own (3D viewers,
//   microscope, floating panels) so one broken section doesn't blank the page.
import { Component, type ErrorInfo, type ReactNode } from "react";
import { useRouter, type ErrorComponentProps } from "@tanstack/react-router";

import { newCorrelationId } from "@/lib/errors/app-error";
import { toAppError } from "@/lib/errors/classify";
import { logError } from "@/lib/errors/log";
import { ErrorFallback, type ErrorFallbackVariant } from "./error-fallback";

export function RouteErrorFallback({ error, reset }: ErrorComponentProps) {
  const router = useRouter();
  return (
    <ErrorFallback
      error={error}
      scope={`Route ${router.state.location.pathname}`}
      variant="route"
      onRetry={() => {
        reset();
        void router.invalidate();
      }}
    />
  );
}

export function RootErrorFallback({ error, reset }: ErrorComponentProps) {
  const router = useRouter();
  return (
    <ErrorFallback
      error={error}
      scope="Root route"
      variant="page"
      onRetry={() => {
        reset();
        void router.invalidate();
      }}
    />
  );
}

interface BoundaryProps {
  children: ReactNode;
  /** Log scope, e.g. "Anatomy lab: 3D viewer". */
  scope: string;
  /** Custom fallback; defaults to a compact section card with "Try again". */
  fallback?: (props: { error: unknown; reset: () => void; correlationId: string }) => ReactNode;
  variant?: ErrorFallbackVariant;
  title?: string;
  description?: string;
  /** When any of these change, a shown error is cleared and children re-render. */
  resetKeys?: readonly unknown[];
  onReset?: () => void;
  /** Called once per caught error, after it is logged. */
  onError?: (error: unknown, correlationId: string) => void;
}

interface BoundaryState {
  error: unknown;
  hasError: boolean;
  correlationId: string;
}

export class AppErrorBoundary extends Component<BoundaryProps, BoundaryState> {
  override state: BoundaryState = { error: null, hasError: false, correlationId: "" };

  static getDerivedStateFromError(error: unknown): Partial<BoundaryState> {
    return { error, hasError: true, correlationId: newCorrelationId() };
  }

  override componentDidCatch(error: unknown, info: ErrorInfo) {
    const appError = toAppError(error);
    appError.correlationId ??= this.state.correlationId;
    logError({
      scope: this.props.scope,
      error,
      appError,
      correlationId: this.state.correlationId,
      context: { componentStack: info.componentStack?.split("\n").slice(0, 8).join("\n") },
    });
    this.props.onError?.(error, this.state.correlationId);
  }

  override componentDidUpdate(previous: BoundaryProps) {
    if (!this.state.hasError) return;
    const before = previous.resetKeys ?? [];
    const after = this.props.resetKeys ?? [];
    if (before.length !== after.length || before.some((key, i) => !Object.is(key, after[i]))) {
      this.reset();
    }
  }

  reset = () => {
    this.props.onReset?.();
    this.setState({ error: null, hasError: false, correlationId: "" });
  };

  override render() {
    if (!this.state.hasError) return this.props.children;
    const { fallback, variant = "section", title, description } = this.props;
    if (fallback) {
      return fallback({
        error: this.state.error,
        reset: this.reset,
        correlationId: this.state.correlationId,
      });
    }
    const optional: { title?: string; description?: string } = {};
    if (title !== undefined) optional.title = title;
    if (description !== undefined) optional.description = description;
    return (
      <ErrorFallback
        error={this.state.error}
        correlationId={this.state.correlationId}
        variant={variant}
        onRetry={this.reset}
        {...optional}
      />
    );
  }
}
