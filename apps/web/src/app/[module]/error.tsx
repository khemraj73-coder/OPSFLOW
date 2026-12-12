'use client';

import Link from 'next/link';

export default function ModuleError({
  error: _error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main className="app-shell module-shell">
      <section className="main-panel module-error-panel">
        <div className="content module-content">
          <section className="module-error-card" role="alert">
            <span className="module-error-icon" aria-hidden="true">!</span>
            <p className="eyebrow">WORKSPACE UNAVAILABLE</p>
            <h1>We couldn’t load this module.</h1>
            <p className="welcome-copy">Your work has not been changed by this page. Try loading the module again. If the problem continues, contact your workspace administrator.</p>
            <div className="module-error-actions">
              <button className="primary-button" onClick={() => reset()} type="button">Try again</button>
              <Link className="back-link" href="/">Back to overview</Link>
            </div>
            <p className="module-error-footnote">No operational records or access credentials are included in this error screen.</p>
          </section>
        </div>
      </section>
    </main>
  );
}
