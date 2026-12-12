import Link from 'next/link';
import type { ReactNode } from 'react';

const navigation = [
  { label: 'Overview', href: '/', icon: '◫' },
  { label: 'Tasks', href: '/tasks', icon: '▤' },
  { label: 'Handovers', href: '/handovers', icon: '⇄' },
  { label: 'Incidents', href: '/incidents', icon: '◇' },
  { label: 'Audit trail', href: '/audit', icon: '▧' },
  { label: 'Administration', href: '/administration', icon: '⚙' },
  { label: 'Notifications', href: '/notifications', icon: '◉' },
];

type WorkspaceShellProps = {
  activeHref: string;
  breadcrumb: string;
  children: ReactNode;
};

export function WorkspaceShell({ activeHref, breadcrumb, children }: WorkspaceShellProps) {
  return (
    <main className="app-shell">
      <aside className="sidebar">
        <Link className="brand" href="/">OPS<span>FLOW</span><b>.</b></Link>
        <p className="workspace-label">WORKSPACE</p>
        <nav className="side-nav" aria-label="Main navigation">
          {navigation.map((item) => (
            <Link
              aria-current={item.href === activeHref ? 'page' : undefined}
              className={item.href === activeHref ? 'nav-item active' : 'nav-item'}
              href={item.href}
              key={item.href}
            >
              <span className="nav-icon" aria-hidden="true">{item.icon}</span>{item.label}
            </Link>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="secure-note"><span className="secure-dot" /> Secure access is being prepared</div>
          <span className="version">OPSFLOW · EARLY ACCESS</span>
        </div>
      </aside>
      <section className="main-panel">
        <header className="topbar">
          <div className="breadcrumb"><Link href="/">Workspace</Link> <span>/</span> {breadcrumb}</div>
          <div className="topbar-right">
            <span className="environment">PREVIEW</span>
            <span className="avatar" aria-label="Guest workspace">G</span>
          </div>
        </header>
        {children}
      </section>
    </main>
  );
}
