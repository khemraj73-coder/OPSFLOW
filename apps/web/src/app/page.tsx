import Link from 'next/link';
import { WorkspaceShell } from '../components/workspace-shell';

const metrics = [
  { label: 'Open tasks', key: 'tasks', hint: 'Work requiring attention' },
  { label: 'Pending handovers', key: 'handovers', hint: 'Awaiting acknowledgement' },
  { label: 'Open incidents', key: 'incidents', hint: 'Reported operational issues' },
  { label: 'Unread alerts', key: 'notifications', hint: 'Updates for your team' },
];

const workflows = [
  { id: '01', title: 'Tasks & workflows', description: 'Assign ownership, track progress and keep a complete activity trail.', href: '/tasks', tag: 'API foundation delivered' },
  { id: '02', title: 'Digital handover', description: 'Prepare shift notes, attach work items and record item-level acknowledgement.', href: '/handovers', tag: 'API foundation delivered' },
  { id: '03', title: 'Incidents & actions', description: 'Capture incidents, manage corrective actions and follow resolution.', href: '/incidents', tag: 'API foundation delivered' },
  { id: '04', title: 'Audit trail', description: 'Review authorized, tenant-scoped operational and administrative history.', href: '/audit', tag: 'audit:read permission' },
  { id: '05', title: 'Organization administration', description: 'Review members, roles and permission assignments for your organization.', href: '/administration', tag: 'members:read · roles:read' },
];

export default function HomePage() {
  return (
    <WorkspaceShell activeHref="/" breadcrumb="Overview">
      <div className="content">
        <section className="welcome">
          <div>
            <p className="eyebrow">OPERATIONS CONTROL CENTER</p>
            <h1>Good operations start<br /><span>with clear visibility.</span></h1>
            <p className="welcome-copy">A single place to coordinate work, transfer responsibility and stay ahead of operational issues.</p>
          </div>
          <div className="welcome-mark" aria-hidden="true"><span>O</span><i /><i /><i /></div>
        </section>

        <section className="connection-banner" aria-label="Data connection status">
          <div className="connection-icon">i</div>
          <div><strong>Workspace preview</strong><p>Live operational data will appear after secure organization sign-in is enabled. No sample figures are being presented as real data.</p></div>
          <span className="connection-state">NOT CONNECTED</span>
        </section>

        <section className="section-block" aria-labelledby="pulse-title">
          <div className="section-title">
            <div><p className="eyebrow">LIVE OPERATIONS</p><h2 id="pulse-title">Operational pulse</h2></div>
            <span className="muted-label">Awaiting secure data connection</span>
          </div>
          <div className="metric-grid">
            {metrics.map((metric) => (
              <article className="metric-card" key={metric.key}>
                <div className="metric-top"><span>{metric.label}</span><span className="metric-symbol">↗</span></div>
                <div className="metric-value">—</div>
                <p>{metric.hint}</p>
                <span className="metric-foot">No live data</span>
              </article>
            ))}
          </div>
        </section>

        <section className="section-block" aria-labelledby="workflow-title">
          <div className="section-title">
            <div><p className="eyebrow">CORE WORKFLOWS</p><h2 id="workflow-title">Built around the work</h2></div>
            <span className="muted-label">MVP modules</span>
          </div>
          <div className="workflow-grid">
            {workflows.map((workflow) => (
              <Link className="workflow-card" href={workflow.href} key={workflow.id}>
                <span className="workflow-id">{workflow.id}</span>
                <h3>{workflow.title}</h3>
                <p>{workflow.description}</p>
                <span className="workflow-tag"><i />{workflow.tag}</span>
                <span className="workflow-arrow" aria-hidden="true">↗</span>
              </Link>
            ))}
          </div>
        </section>

        <section className="section-block activity-block" aria-labelledby="activity-title">
          <div className="section-title">
            <div><p className="eyebrow">TEAM CONTINUITY</p><h2 id="activity-title">Recent activity</h2></div>
          </div>
          <div className="empty-state"><span className="empty-icon">◷</span><strong>Your activity feed will appear here</strong><p>Once your organization is securely connected, task updates, handover acknowledgements and incident changes will be shown here.</p></div>
        </section>

        <footer className="app-footer"><span>OPSFLOW</span><span>One Platform. Every Operation. Complete Control.</span><Link href="https://github.com/khemraj73-coder/OPSFLOW">Repository ↗</Link></footer>
      </div>
    </WorkspaceShell>
  );
}
