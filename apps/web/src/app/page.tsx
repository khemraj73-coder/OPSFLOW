import Link from 'next/link';

const modules = [
  'Operations overview',
  'Digital handover',
  'Tasks and workflows',
  'Incidents and issues',
  'Workforce and shifts',
  'Inventory and shortages',
];

export default function HomePage() {
  return (
    <main className="shell">
      <nav className="nav">
        <Link className="brand" href="/">OPSFLOW<span>.</span></Link>
        <span className="nav-note">OPERATIONS INTELLIGENCE PLATFORM</span>
      </nav>
      <section className="hero">
        <p className="eyebrow">ONE PLATFORM. EVERY OPERATION.</p>
        <h1>Bring every operation<br /><span>into focus.</span></h1>
        <p className="intro">
          A unified workspace for teams, tasks, handovers and operational decisions.
          Built for the people who keep operations moving.
        </p>
        <div className="status"><i /> PLATFORM FOUNDATION IN PROGRESS</div>
      </section>
      <section className="modules" aria-label="Planned platform modules">
        <div className="section-heading">
          <p className="eyebrow">THE OPSFLOW WORKSPACE</p>
          <h2>Everything connected.</h2>
        </div>
        <div className="grid">
          {modules.map((module, index) => (
            <article className="module" key={module}>
              <span className="number">0{index + 1}</span>
              <h3>{module}</h3>
              <span className="arrow" aria-hidden="true">↗</span>
            </article>
          ))}
        </div>
      </section>
      <footer>OPSFLOW · Designed for clarity, control and continuity.</footer>
    </main>
  );
}
