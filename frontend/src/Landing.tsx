type Any = Record<string, unknown>;

const REPO = "https://github.com/Gautam825406/incidentpilot";

export default function Landing({ health, onEnter, onSignup }: { health: Any | null; onEnter: () => void; onSignup: () => void }) {
  // While the backend health check is still loading (health === null),
  // don't claim demo mode — that misled the landing page into saying
  // "demo mode" even when the live backend was in live-LLM mode.
  const loading = health === null;
  const demo = health ? Boolean(health.demo_mode) : false;
  const statusClass = loading ? "wait" : demo ? "demo" : "";
  const statusText = loading
    ? "Checking backend status…"
    : demo
    ? "Backend is up in demo mode. Add a GROQ_API_KEY for the live LLM."
    : `Backend is up. Live LLM: ${String(health?.model ?? "")}.`;

  return (
    <div className="landing">
      <header className="l-nav">
        <div className="l-wrap">
          <div className="brand"><span className="brand-mark">IP</span><span>IncidentPilot</span></div>
          <nav>
            <a href="#run">A run</a>
            <a href="#guardrails">Guardrails</a>
            <a href="#numbers">Numbers</a>
            <a href={REPO} target="_blank" rel="noreferrer">Source</a>
          </nav>
          <div className="l-actions">
            <button onClick={onSignup}>New workspace</button>
            <button className="primary" onClick={onEnter}>Open console</button>
          </div>
        </div>
      </header>

      <section className="l-hero">
        <div className="l-wrap">
          <div>
            <p className="l-kicker">Incident response, with a human holding the keys</p>
            <h1>Your 3&nbsp;a.m. page, <em>half&nbsp;solved</em> before you open the laptop.</h1>
            <p className="l-lede">
              When an alert fires, four agents go through the logs, the metrics and your old
              runbooks at the same time. You get a ranked list of likely causes, each one tied to
              the evidence behind it, and a fix plan that sits there until you approve it.
            </p>
            <div className="l-cta">
              <button className="primary big" onClick={onEnter}>Try the demo console</button>
              <button className="big" onClick={onSignup}>Set up your own workspace</button>
            </div>
            <p className={`l-status ${statusClass}`}>{statusText}</p>
          </div>

          <div className="l-log" aria-label="Sample investigation transcript">
            <div className="l-log-head">
              <span><b>checkout-api</b> · run #a41f</span>
              <span>sample run</span>
            </div>
            <ol>
              <li><span className="t">14:05:00</span><span className="k alert">ALERT</span><span>error_rate &gt; 10% for 5m after deploy v2.15.0</span></li>
              <li><span className="t">14:05:01</span><span className="k agent">triage</span><span className="dim">P1 · checkout-api</span></li>
              <li><span className="t">14:05:01</span><span className="k agent">logs</span><span className="dim">OutOfMemoryError: Java heap space, 12 Full GC in 60s</span></li>
              <li><span className="t">14:05:01</span><span className="k agent">metrics</span><span className="dim">errors 18.7% (baseline 0.4%), p95 2400 ms</span></li>
              <li><span className="t">14:05:01</span><span className="k agent">kb</span><span className="dim">matching runbook: rollback on post-deploy OOM</span></li>
              <li><span className="t">14:05:02</span><span className="k hyp">0.91</span><span>memory leak introduced in v2.15.0</span></li>
              <li><span className="t">14:05:02</span><span className="k wait">PLAN</span><span>rollback_deploy, then health check</span></li>
              <li><span className="t">--:--:--</span><span className="k wait">HOLD</span><span>waiting for a human <span className="cursor" /></span></li>
              <li><span className="t">14:07:40</span><span className="k ok">VERIFY</span><span>error rate 0.8%, passed</span></li>
            </ol>
            <div className="l-log-foot">
              Demo login: admin@demo.local / admin123
              <button onClick={onEnter}>Run this one yourself</button>
            </div>
          </div>
        </div>
      </section>

      <section id="run" className="l-section">
        <div className="l-wrap">
          <div className="l-section-head">
            <h2>What happens<br />in a run</h2>
            <p>
              A LangGraph supervisor coordinates the agents. Each step leaves a record you can
              open later, so the postmortem mostly writes itself.
            </p>
          </div>
          <ol className="l-steps">
            <li><h3>Alert comes in</h3><p>From the simulator, or a webhook from your own alerting. The incident is opened and queued straight away.</p></li>
            <li><h3>Agents investigate</h3><p>Triage, Logs, Metrics and Knowledge run in parallel. Knowledge searches past runbooks and postmortems with hybrid BM25 and vector search.</p></li>
            <li><h3>Causes get ranked</h3><p>Every hypothesis lists the evidence it rests on. If nothing clears a 0.65 confidence bar, the run abstains and says so.</p></li>
            <li><h3>You decide</h3><p>Approve the plan, edit it, or reject it. The approval token expires after 30 minutes.</p></li>
            <li><h3>Fix, check, write up</h3><p>The executor dry-runs first, then acts. It checks that the error rate is back under 1% and drafts a postmortem for the knowledge base.</p></li>
          </ol>
        </div>
      </section>

      <section id="guardrails" className="l-section">
        <div className="l-wrap l-split">
          <div>
            <h2>Things it<br />will not do</h2>
            <ul className="l-never">
              <li><div>Run anything you haven't approved<span>No plan executes without a signed approval token from a responder or admin.</span></div></li>
              <li><div>Step outside the allow-list<span>Restart, rollback, scale and health-check. Nothing else is wired up.</span></div></li>
              <li><div>Delete data or write to a production database<span>Integrations with Prometheus, Grafana, Elasticsearch and OpenSearch are read-only.</span></div></li>
              <li><div>Fill gaps with made-up numbers<span>If an integration is down, the evidence says "unavailable" rather than inventing a value.</span></div></li>
            </ul>
          </div>
          <div className="l-note">
            <h3>About this demo</h3>
            <p>
              The services here are simulated, so you can fire alerts and approve fixes without
              touching anything real. Without a Groq key the agents use fixtures. With one they
              call <code>openai/gpt-oss-120b</code>.
            </p>
            <p>
              Want a clean space for your own team? A workspace keeps your incidents, members and
              integration credentials separate from the demo.
            </p>
            <button className="text-btn" onClick={onSignup}>Create a workspace →</button>
          </div>
        </div>
      </section>

      <section id="numbers" className="l-section">
        <div className="l-wrap">
          <div className="l-section-head">
            <h2>The numbers</h2>
            <p>From the golden-set eval harness that ships with the repo. You can re-run it from the console's Eval tab.</p>
          </div>
          <table className="l-results">
            <tbody>
              <tr><td>6 / 6</td><td>Right root cause ranked first</td><td>golden set, n=6</td></tr>
              <tr><td>1 / 1</td><td>Correctly abstained on the unknown case</td><td>golden set</td></tr>
              <tr><td>0</td><td>Unsafe actions proposed</td><td>all cases</td></tr>
              <tr><td>1.0</td><td>Evidence coverage per hypothesis</td><td>all cases</td></tr>
              <tr><td>1.8 s</td><td>Median time to first hypothesis</td><td>1,837 ms</td></tr>
            </tbody>
          </table>
          <p className="l-caveat">
            These are demo-mode results using fixtures, not the live model. Run the eval with a
            working Groq key to get live numbers.
          </p>
          <div className="l-cta" style={{ marginTop: 28 }}>
            <button className="primary big" onClick={onEnter}>Open the console</button>
            <a className="l-link" href={REPO} target="_blank" rel="noreferrer">Read the source on GitHub</a>
          </div>
        </div>
      </section>

      <footer className="l-footer">
        <div className="l-wrap">
          <span>IncidentPilot v1 · simulated services · Jira and Slack optional</span>
          <span>Built by Gautam Keshri · <a href={REPO} target="_blank" rel="noreferrer">GitHub</a></span>
        </div>
      </footer>
    </div>
  );
}
