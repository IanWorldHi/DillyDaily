import { Component, type ErrorInfo, type ReactNode } from 'react';
import { Button } from './Button';
import './Panel.css';

interface State {
  failed: boolean;
}

/** Catches render errors so one broken view shows a friendly card instead of a blank page. */
export class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  override state: State = { failed: false };

  static getDerivedStateFromError(): State {
    return { failed: true };
  }

  override componentDidCatch(error: Error, info: ErrorInfo): void {
    // Local console only: nothing leaves the browser.
    console.error('DillyDaily crashed while rendering', error, info.componentStack);
  }

  override render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="dd-panel dd-surface" role="alert" style={{ margin: 16 }}>
        <h2 className="dd-display" style={{ margin: '0 0 6px', fontSize: 22 }}>
          Something went wrong
        </h2>
        <p style={{ margin: '0 0 12px' }}>
          DillyDaily hit a snag showing this page. Your saved results are safe.
        </p>
        <Button onClick={() => window.location.reload()}>Reload</Button>
      </div>
    );
  }
}
