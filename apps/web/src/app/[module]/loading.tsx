export default function ModuleLoading() {
  return (
    <main className="app-shell module-shell" aria-busy="true" aria-live="polite">
      <aside className="sidebar" aria-hidden="true">
        <div className="brand">OPS<span>FLOW</span><b>.</b></div>
        <div className="skeleton-line skeleton-nav" />
        <div className="skeleton-line skeleton-nav" />
        <div className="skeleton-line skeleton-nav" />
      </aside>
      <section className="main-panel">
        <header className="topbar"><div className="skeleton-line skeleton-breadcrumb" /></header>
        <div className="content module-content module-loading">
          <span className="sr-only">Loading operations workspace</span>
          <div className="skeleton-line skeleton-eyebrow" />
          <div className="skeleton-line skeleton-heading" />
          <div className="skeleton-line skeleton-copy" />
          <div className="skeleton-banner" />
          <div className="skeleton-line skeleton-section" />
          <div className="skeleton-grid"><div className="skeleton-card" /><div className="skeleton-card" /><div className="skeleton-card" /><div className="skeleton-card" /></div>
        </div>
      </section>
    </main>
  );
}
