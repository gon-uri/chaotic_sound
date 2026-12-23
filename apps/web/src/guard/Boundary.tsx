/**
 * An **error boundary** (ADR 0051): a `try/except` around a part of the page.
 *
 * React draws the page by calling our components. If one raises while it draws, React removes
 * the WHOLE page, unless a component above it says "I handle that". That is this class. In
 * Python terms, for each redraw:
 *
 *     try:
 *         draw(children)
 *     except Exception as error:
 *         draw(fallback(retry))
 *
 * It must be a class: React offers `getDerivedStateFromError` (what to show from now on) and
 * `componentDidCatch` (what else to do) only as methods of a class. It catches faults while
 * drawing and in effects. A fault in a click handler or a timer does not blank the page, so
 * it needs no guard.
 */

import { Component, type ReactNode } from "react";

interface Props {
  children: ReactNode;
  /** What to draw after a fault (nothing by default). `retry` draws the children again. */
  fallback?: (retry: () => void) => ReactNode;
  onFault?: (error: Error, retry: () => void) => void;
}

export class Boundary extends Component<Props, { failed: boolean }> {
  override state = { failed: false };

  static getDerivedStateFromError(): { failed: boolean } {
    return { failed: true };
  }

  override componentDidCatch(error: Error): void {
    // React has already written the error and where it happened to the console.
    this.props.onFault?.(error, this.retry);
  }

  readonly retry = (): void => this.setState({ failed: false });

  override render(): ReactNode {
    return this.state.failed ? (this.props.fallback?.(this.retry) ?? null) : this.props.children;
  }
}
