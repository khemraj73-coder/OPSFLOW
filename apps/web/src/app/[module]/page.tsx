import Link from 'next/link';
import { notFound } from 'next/navigation';

type ModuleConfig = {
  title: string;
  eyebrow: string;
  description: string;
  purpose: string;
  capabilities: string[];
  nextSteps: string[];
};

const modules: Record<string, ModuleConfig> = {
  tasks: {
    title: 'Tasks & workflows',
    eyebrow: 'WORK OWNERSHIP',
    description: 'Create work, assign clear ownership and follow every operational task through its controlled lifecycle.',
    purpose: 'Keep operational work visible from first assignment through completion, with an auditable history of every meaningful change.',
    capabilities: ['Create and assign work items', 'Track status, priority and due dates', 'Add comments and follow activity history', 'Use version checks to prevent stale updates'],
    nextSteps: ['Connect a protected organization session', 'Load the tenant-scoped task list', 'Enable create, assign and transition actions'],
  },
  handovers: {
    title: 'Digital handover',
    eyebrow: 'SHIFT CONTINUITY',
    description: 'Transfer responsibility with item-level context, acknowledgement and a permanent version history.',
    purpose: 'Make sure incoming owners can see what changed, what remains open and exactly which version they are accepting.',
    capabilities: ['Prepare a draft and add work-item snapshots', 'Submit to the assigned incoming owner', 'Record an acknowledgement for every item', 'Create reasoned successor versions without rewriting the source handover'],
    nextSteps: ['Connect a protected organization session', 'Load handovers and revision lineage', 'Enable draft, submit, acknowledge and amend actions'],
  },
  incidents: {
    title: 'Incidents & corrective actions',
    eyebrow: 'OPERATIONAL ASSURANCE',
    description: 'Capture operational incidents, coordinate investigation and track corrective actions to completion.',
    purpose: 'Give teams one traceable place to report issues, assign follow-up and monitor resolution.',
    capabilities: ['Report and categorize incidents', 'Track severity and controlled status changes', 'Assign corrective actions to active members', 'Monitor due dates and completion history'],
    nextSteps: ['Connect a protected organization session', 'Load tenant-scoped incidents and actions', 'Enable report, assign and status workflows'],
  },
  notifications: {
    title: 'Notification center',
    eyebrow: 'TEAM AWARENESS',
    description: 'See the updates that matter to your membership, including task assignments, handover requests and incident changes.',
    purpose: 'Notifications are delivery hints. The underlying task, handover or incident remains the authoritative record.',
    capabilities: ['Read notifications for the active membership', 'See handover submission and amendment requests', 'Track assignment and corrective-action updates', 'Mark individual notifications as read'],
    nextSteps: ['Connect a protected organization session', 'Load notifications for the active membership', 'Enable read-state controls and linked record navigation'],
  },
};

const navigation = [
  { label: 'Overview', href: '/' },
  { label: 'Tasks', href: '/tasks' },
  { label: 'Handovers', href: '/handovers' },
  { label: 'Incidents', href: '/incidents' },
  { label: 'Notifications', href: '/notifications' },
];

export function generateStaticParams() {
  return Object.keys(modules).map((module) => ({ module }));
}

export default async function OperationsModulePage({
  params,
}: {
  params: Promise<{ module: string }>;
}) {
  const { module: segment } = await params;
  const moduleConfig = modules[segment];
  if (!moduleConfig) notFound();

  return (
    <main className="app-shell module-shell">
      <aside className="sidebar">
        <Link className="brand" href="/">OPS<span>FLOW</span><b>.</b></Link>
        <p className="workspace-label">WORKSPACE</p>
        <nav className="side-nav" aria-label="Main navigation">
          {navigation.map((item) => (
            <Link className={item.href === `/${segment}` ? 'nav-item active' : 'nav-item'} href={item.href} key={item.href}>
              <span className="nav-icon" aria-hidden="true">{item.label === 'Overview' ? '◫' : item.label === 'Tasks' ? '▤' : item.label === 'Handovers' ? '⇄' : item.label === 'Incidents' ? '◇' : '◉'}</span>
              {item.label}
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
          <div className="breadcrumb"><Link href="/">Workspace</Link> <span>/</span> {moduleConfig.title}</div>
          <div className="topbar-right"><span className="environment">PREVIEW</span><span className="avatar" aria-label="Guest workspace">G</span></div>
        </header>
        <div className="content module-content">
          <section className="welcome module-welcome">
            <div>
              <p className="eyebrow">{moduleConfig.eyebrow}</p>
              <h1>{moduleConfig.title.split(' & ')[0]}{moduleConfig.title.includes(' & ') ? <> <span>&amp; {moduleConfig.title.split(' & ').slice(1).join(' & ')}</span></> : null}</h1>
              <p className="welcome-copy">{moduleConfig.description}</p>
            </div>
          </section>
          <section className="connection-banner" aria-label="Secure data connection status">
            <div className="connection-icon">i</div>
            <div><strong>Protected workspace connection required</strong><p>Live records and actions remain unavailable until production sign-in and server-side sessions are enabled. No sample operational data is shown.</p></div>
            <span className="connection-state">NOT CONNECTED</span>
          </section>
          <section className="section-block" aria-labelledby="purpose-title">
            <div className="section-title"><div><p className="eyebrow">MODULE PURPOSE</p><h2 id="purpose-title">What this workspace supports</h2></div><span className="muted-label">API foundation available</span></div>
            <p className="module-purpose">{moduleConfig.purpose}</p>
            <div className="module-capability-grid">
              {moduleConfig.capabilities.map((capability, index) => <article className="module-capability" key={capability}><span>{String(index + 1).padStart(2, '0')}</span><strong>{capability}</strong></article>)}
            </div>
          </section>
          <section className="section-block" aria-labelledby="activation-title">
            <div className="section-title"><div><p className="eyebrow">ACTIVATION PLAN</p><h2 id="activation-title">Next integration steps</h2></div></div>
            <div className="module-steps">
              {moduleConfig.nextSteps.map((step, index) => <div className="module-step" key={step}><span>{index + 1}</span><p>{step}</p></div>)}
            </div>
          </section>
          <div className="module-actions"><Link className="back-link" href="/">← Back to overview</Link><span>Secure sign-in is intentionally not simulated.</span></div>
          <footer className="app-footer"><span>OPSFLOW</span><span>One Platform. Every Operation. Complete Control.</span><Link href="https://github.com/khemraj73-coder/OPSFLOW">Repository ↗</Link></footer>
        </div>
      </section>
    </main>
  );
}
