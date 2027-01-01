import { Component, Suspense, type ReactNode } from 'react';
import { PartLoadError } from '@shared/util/load-part';
import styles from './LazyBoundary.module.css';

interface LazyBoundaryProps {
  /** Shown while the part is loading. */
  fallback: ReactNode;
  children: ReactNode;
}

interface LazyBoundaryState {
  error: unknown;
}

/**
 * `Suspense` for components whose `import()` goes through `loadPart`. Publishing the site deletes
 * the files of its previous version, so a tab opened before that cannot load its other parts: it
 * offers a reload in their place, and the rest of the page keeps working.
 */
export class LazyBoundary extends Component<LazyBoundaryProps, LazyBoundaryState> {
  state: LazyBoundaryState = { error: null };

  static getDerivedStateFromError(error: unknown): LazyBoundaryState {
    return { error };
  }

  render() {
    const { error } = this.state;
    if (error === null) {
      return <Suspense fallback={this.props.fallback}>{this.props.children}</Suspense>;
    }
    if (!(error instanceof PartLoadError)) throw error;
    return (
      <div className={styles.failed} role="alert">
        <p>This part of the page could not be loaded. The site may have been updated since you opened it.</p>
        <button type="button" onClick={() => window.location.reload()}>Reload page</button>
      </div>
    );
  }
}
