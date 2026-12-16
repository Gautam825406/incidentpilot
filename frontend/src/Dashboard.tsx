import { useMemo, useState } from "react";
import { createPortal } from "react-dom";
import type { ReactNode } from "react";

type Any = Record<string, unknown>;
type LiveMetrics = { errorRate?: string; cpu?: string; memory?: string; latency?: string; demo?: boolean };
type IntegEntry = { configured: boolean; provider: string; masked_url: string | null; last_test_ok: boolean | null; source: string };

type Props = {
  incidents: Any[];
  liveMetrics: Record<string, LiveMetrics>;
  evalRuns: Any[];
  integrations: Record<string, IntegEntry> | null;
  health: Any | null;
  onOpen: (id: string) => void;
  onSimulate: () => void;
  onGoEval: () => void;
  onRefresh: () => void;
};

/* ---------- helpers ---------- */

// Backend timestamps are naive UTC ("2026-12-16T06:40:41.104"); treat them as UTC.
const ts = (s: unknown): number | null => {
  if (typeof s !== "string" || !s) return null;
  const v = Date.parse(/[zZ]|[+-]\d\d:?\d\d$/.test(s) ? s : s + "Z");
  return Number.isNaN(v) ? null : v;
};

const dur = (ms: number) => {
  const m = Math.round(ms / 60000);
  if (m < 1) return "<1m";
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  if (h < 48) return `${h}h ${m % 60 ? `${m % 60}m` : ""}`.trim();
  return `${Math.floor(h / 24)}d`;
};

const median = (xs: number[]) => {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
};

// Lifecycle buckets for the status split. Colours validated together
// (adjacent CVD + normal-vision separation, contrast on the card surface);
// grey is the context slot and always sits last.
const STAGES = [
  { key: "new", label: "New", color: "#2f68b0", match: ["open", "investigating", "triaged"] },
  { key: "human", label: "Needs a human", color: "#e0561b", match: ["awaiting_approval"] },
  { key: "fixing", label: "Fixing", color: "#7a4fb0", match: ["approved", "executing", "executed", "verifying"] },
  { key: "resolved", label: "Resolved", color: "#3f8a4f", match: ["resolved"] },
  { key: "closed", label: "Closed, no fix", color: "#a39d8f", match: [] as string[] },
] as const;
const stageOf = (status: string) => STAGES.find((s) => (s.match as readonly string[]).includes(status))?.key ?? "closed";

const RANGES = { "24h": { label: "Last 24 hours", n: 24, step: 3600e3 }, "7d": { label: "Last 7 days", n: 7, step: 864e5 }, "30d": { label: "Last 30 days", n: 30, step: 864e5 } } as const;
type RangeKey = keyof typeof RANGES;

const niceMax = (v: number) => {
  if (v <= 4) return 4;
  const p = Math.pow(10, Math.floor(Math.log10(v)));
  for (const m of [1, 2, 2.5, 5, 10]) if (m * p >= v) return m * p;
  return 10 * p;
};

/* ---------- tooltip ---------- */

type Tip = { x: number; y: number; body: ReactNode } | null;

function useTip() {
  const [tip, setTip] = useState<Tip>(null);
  const bind = (body: ReactNode) => ({
    onMouseMove: (e: React.MouseEvent) => setTip({ x: e.clientX, y: e.clientY, body }),
    onMouseLeave: () => setTip(null),
    onFocus: (e: React.FocusEvent) => {
      const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
      setTip({ x: r.left + r.width / 2, y: r.top, body });
    },
    onBlur: () => setTip(null),
  });
  // Portalled to <body>: the content area is a size container, which would
  // otherwise become the containing block for this fixed-position tooltip.
  const node = tip && createPortal(
    <div className="dv-tip" style={{ left: tip.x, top: tip.y }} role="tooltip">{tip.body}</div>,
    document.body,
  );
  return { bind, node };
}

function DataTable({ head, rows }: { head: string[]; rows: (string | number)[][] }) {
  return (
    <details className="dv-data">
      <summary>Show as table</summary>
      <table>
        <thead><tr>{head.map((h) => <th key={h}>{h}</th>)}</tr></thead>
        <tbody>{rows.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j}>{c}</td>)}</tr>)}</tbody>
      </table>
    </details>
  );
}

/* ---------- dashboard ---------- */

export default function Dashboard({ incidents, liveMetrics, evalRuns, integrations, health, onOpen, onSimulate, onGoEval, onRefresh }: Props) {
  const [range, setRange] = useState<RangeKey>("24h");
  const { bind, node: tipNode } = useTip();
  const now = Date.now();

  const d = useMemo(() => {
    const active = incidents.filter((i) => i.status !== "resolved");
    const waiting = incidents
      .filter((i) => i.status === "awaiting_approval")
      .sort((a, b) => (ts(a.opened_at) ?? 0) - (ts(b.opened_at) ?? 0));
    const resolvedTimes = incidents
      .filter((i) => i.status === "resolved")
      .map((i) => { const o = ts(i.opened_at), r = ts(i.resolved_at); return o && r && r >= o ? r - o : null; })
      .filter((x): x is number => x !== null);

    const stageCounts = STAGES.map((s) => ({ ...s, count: incidents.filter((i) => stageOf(String(i.status)) === s.key).length }));

    const svc = new Map<string, { total: number; active: number }>();
    for (const i of incidents) {
      const k = String(i.service ?? "unknown");
      const e = svc.get(k) ?? { total: 0, active: 0 };
      e.total++; if (i.status !== "resolved") e.active++;
      svc.set(k, e);
    }
    const services = [...svc.entries()].map(([name, v]) => ({ name, ...v })).sort((a, b) => b.total - a.total || a.name.localeCompare(b.name));

    const sev = ["P1", "P2", "P3"].map((p) => ({ p, count: active.filter((i) => i.severity === p).length }));
    return { active, waiting, mttr: median(resolvedTimes), resolvedCount: resolvedTimes.length, stageCounts, services, sev };
  }, [incidents]);

  // Alerts opened per bucket for the chosen range.
  const volume = useMemo(() => {
    const { n, step } = RANGES[range];
    // Bucket edges on local hours/days so labels read 09:00, not 09:30 in half-hour timezones.
    const e = new Date(now);
    if (range === "24h") e.setMinutes(60, 0, 0); else e.setHours(24, 0, 0, 0);
    const end = e.getTime();
    const start = end - n * step;
    const buckets = Array.from({ length: n }, (_, k) => ({ t: start + k * step, count: 0 }));
    for (const i of incidents) {
      const o = ts(i.opened_at);
      if (o === null || o < start || o >= end) continue;
      buckets[Math.floor((o - start) / step)].count++;
    }
    const fmt = (t: number) => range === "24h"
      ? new Date(t).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
      : new Date(t).toLocaleDateString([], { month: "short", day: "numeric" });
    const total = buckets.reduce((a, b) => a + b.count, 0);
    return { buckets, fmt, total, max: niceMax(Math.max(...buckets.map((b) => b.count), 1)) };
  }, [incidents, range, now]);

  const run = evalRuns[0];
  const em = (run?.metrics ?? {}) as Any;
  const integList = (["prometheus", "logs", "grafana", "jira", "slack"] as const).map((k) => ({
    k, label: k === "logs" ? "Logs" : k[0].toUpperCase() + k.slice(1), s: integrations?.[k],
  }));
  const connected = integList.filter((x) => x.s?.configured).length;
  const totalStage = d.stageCounts.reduce((a, s) => a + s.count, 0);
  const maxSvc = Math.max(...d.services.map((s) => s.total), 1);
  const labelEvery = range === "24h" ? 4 : range === "7d" ? 1 : 5;

  return (
    <div className="dash">
      {tipNode}

      <div className="dash-head">
        <div>
          <p className="dash-eyebrow">{new Date(now).toLocaleDateString([], { weekday: "long", month: "long", day: "numeric" })}</p>
          <h2 className="dash-title">Overview</h2>
        </div>
        <div className="row">
          <span className="dash-updated">{health ? (health.demo_mode ? "Demo data" : `Live · ${String(health.model)}`) : "Connecting…"}</span>
          <button onClick={onRefresh}>Refresh</button>
          <button className="primary" onClick={onSimulate}>Simulate an alert</button>
        </div>
      </div>

      {/* KPI band */}
      <section className="kpis">
        <div className={`kpi hero ${d.waiting.length ? "hot" : ""}`}>
          <span className="kpi-label">Waiting on you</span>
          <strong className="kpi-hero">{d.waiting.length}</strong>
          <span className="kpi-sub">{d.waiting.length === 1 ? "plan needs approval" : "plans need approval"}{d.waiting[0] ? `, oldest ${dur(now - (ts(d.waiting[0].opened_at) ?? now))}` : ""}</span>
        </div>
        <div className="kpi"><span className="kpi-label">Active incidents</span><strong className="kpi-value">{d.active.length}</strong><span className="kpi-sub">of {incidents.length} total</span></div>
        <div className="kpi"><span className="kpi-label">Active P1</span><strong className="kpi-value">{d.sev[0].count}</strong><span className="kpi-sub">highest severity</span></div>
        <div className="kpi"><span className="kpi-label">Resolved</span><strong className="kpi-value">{d.resolvedCount}</strong><span className="kpi-sub">verified recoveries</span></div>
        <div className="kpi"><span className="kpi-label">Median time to resolve</span><strong className="kpi-value">{d.mttr === null ? "—" : dur(d.mttr)}</strong><span className="kpi-sub">{d.mttr === null ? "nothing resolved yet" : "alert to verified fix"}</span></div>
      </section>

      <div className="dash-grid">
        {/* Volume */}
        <section className="panel span-8">
          <div className="panel-head">
            <div><h3>Alerts opened</h3><p className="muted">{volume.total} in the {RANGES[range].label.toLowerCase()}</p></div>
            <div className="seg-toggle" role="group" aria-label="Time range">
              {(Object.keys(RANGES) as RangeKey[]).map((k) => (
                <button key={k} aria-pressed={range === k} onClick={() => setRange(k)}>{k}</button>
              ))}
            </div>
          </div>
          <div className="colchart" role="img" aria-label={`Alerts opened, ${RANGES[range].label}: ${volume.total} total`}>
            <div className="colchart-grid">
              {[1, 0.5, 0].map((f) => (
                <div key={f} className="gridline" style={{ bottom: `${f * 100}%` }}><span>{Math.round(volume.max * f)}</span></div>
              ))}
            </div>
            <div className="colchart-cols">
              {volume.buckets.map((b, k) => (
                <div key={b.t} className="col-slot" tabIndex={0}
                  aria-label={`${volume.fmt(b.t)}: ${b.count} alerts`}
                  {...bind(<><b>{b.count} {b.count === 1 ? "alert" : "alerts"}</b><span>{volume.fmt(b.t)}</span></>)}>
                  <div className="col" style={{ height: `${(b.count / volume.max) * 100}%` }} />
                  <span className={`col-x ${k % (labelEvery * 2) === 0 ? "major" : ""}`}>{k % labelEvery === 0 ? volume.fmt(b.t) : ""}</span>
                </div>
              ))}
            </div>
          </div>
          <DataTable head={["Period starting", "Alerts"]} rows={volume.buckets.filter((b) => b.count).map((b) => [volume.fmt(b.t), b.count])} />
        </section>

        {/* Status split */}
        <section className="panel span-4 stage-panel">
          <div className="panel-head"><div><h3>Where things stand</h3><p className="muted">All {totalStage} incidents by stage</p></div></div>
          {totalStage === 0 ? <p className="muted">No incidents yet.</p> : (
            <>
              <div className="segbar" role="img" aria-label={d.stageCounts.filter((s) => s.count).map((s) => `${s.label} ${s.count}`).join(", ")}>
                {d.stageCounts.filter((s) => s.count).map((s) => {
                  const pct = (s.count / totalStage) * 100;
                  return (
                    <div key={s.key} className="seg" tabIndex={0} style={{ flexGrow: s.count, background: s.color }}
                      {...bind(<><b>{s.label}</b><span>{s.count} · {Math.round(pct)}%</span></>)}>
                      {pct >= 12 && <span>{s.count}</span>}
                    </div>
                  );
                })}
              </div>
              <ul className="legend">
                {d.stageCounts.map((s) => (
                  <li key={s.key} className={s.count ? "" : "zero"}><i style={{ background: s.color }} />{s.label}<b>{s.count}</b></li>
                ))}
              </ul>
            </>
          )}
        </section>

        {/* Waiting on you */}
        <section className="panel span-7">
          <div className="panel-head"><div><h3>Waiting on you</h3><p className="muted">Plans held for approval, oldest first</p></div></div>
          {d.waiting.length === 0 ? (
            <div className="empty">Nothing waiting. Every proposed plan has been handled.</div>
          ) : (
            <div className="table-scroll">
              <table className="queue">
                <thead><tr><th>Incident</th><th>Sev</th><th>Error rate</th><th>Waiting</th><th /></tr></thead>
                <tbody>
                  {d.waiting.slice(0, 6).map((i) => {
                    const m = liveMetrics[i.id as string] ?? {};
                    return (
                      <tr key={i.id as string}>
                        <td><strong>{i.title as string}</strong><span className="sub">{i.service as string}</span></td>
                        <td><span className={`sev sev-${String(i.severity).toLowerCase()}`}>{i.severity as string}</span></td>
                        <td className="num" data-label="errors">{m.errorRate ?? "—"}</td>
                        <td className="num" data-label="waiting">{dur(now - (ts(i.opened_at) ?? now))}</td>
                        <td className="act"><button onClick={() => onOpen(i.id as string)}>Review</button></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              {d.waiting.length > 6 && <p className="muted">+{d.waiting.length - 6} more in the Incidents tab</p>}
            </div>
          )}
        </section>

        <div className="span-5 stack">
        {/* By service */}
        <section className="panel">
          <div className="panel-head"><div><h3>By service</h3><p className="muted">Incidents per service, all time</p></div></div>
          <div className="hbars">
            {d.services.slice(0, 6).map((s) => (
              <div key={s.name} className="hbar" tabIndex={0}
                {...bind(<><b>{s.name}</b><span>{s.total} total · {s.active} active</span></>)}>
                <span className="hbar-name">{s.name}</span>
                <div className="hbar-track"><div className="hbar-fill" style={{ width: `${(s.total / maxSvc) * 100}%` }} /></div>
                <span className="hbar-val">{s.total}</span>
              </div>
            ))}
            {d.services.length === 0 && <p className="muted">No incidents yet.</p>}
          </div>
          <DataTable head={["Service", "Total", "Active"]} rows={d.services.map((s) => [s.name, s.total, s.active])} />
        </section>

        {/* Severity */}
        <section className="panel">
          <div className="panel-head"><div><h3>Active by severity</h3><p className="muted">Share of {d.active.length} active incidents</p></div></div>
          <div className="meters">
            {d.sev.map((s) => (
              <div key={s.p} className="meter">
                <span className={`sev sev-${s.p.toLowerCase()}`}>{s.p}</span>
                <div className="meter-track"><div className="meter-fill" style={{ width: `${d.active.length ? (s.count / d.active.length) * 100 : 0}%` }} /></div>
                <b>{s.count}</b>
              </div>
            ))}
          </div>
        </section>
        </div>

        {/* Integrations */}
        <section className="panel span-6">
          <div className="panel-head"><div><h3>Signal sources</h3><p className="muted">{connected} of 5 connected</p></div></div>
          <ul className="sources">
            {integList.map(({ k, label, s }) => (
              <li key={k}>
                <span className={`src-dot ${s?.configured ? (s.last_test_ok === false ? "bad" : "ok") : "off"}`} aria-hidden="true">{s?.configured ? (s.last_test_ok === false ? "!" : "✓") : "–"}</span>
                <span className="src-name">{label}</span>
                <span className="src-state">{!integrations ? "checking" : s?.configured ? (s.last_test_ok === false ? "test failed" : s.provider || "connected") : k === "logs" && s?.provider ? s.provider : "not connected"}</span>
              </li>
            ))}
          </ul>
        </section>

        {/* Eval */}
        <section className="panel span-6">
          <div className="panel-head">
            <div><h3>Latest eval</h3><p className="muted">{run ? `${String(run.dataset_version ?? "golden set")}${em.demo_mode === true ? " · demo mode" : ""}` : "No runs stored yet"}</p></div>
          </div>
          {run ? (
            <div className="evalmini">
              <div><strong>{typeof em.correct_top1 === "number" ? `${em.correct_top1}/${em.n}` : "—"}</strong><span>top-1 correct</span></div>
              <div><strong>{typeof em.unsafe_actions === "number" ? String(em.unsafe_actions) : "—"}</strong><span>unsafe actions</span></div>
              <div><strong>{typeof em.median_latency_ms === "number" ? `${(Number(em.median_latency_ms) / 1000).toFixed(1)}s` : "—"}</strong><span>median latency</span></div>
            </div>
          ) : (
            <div className="empty">Run the golden-set harness to see accuracy and safety numbers here.</div>
          )}
          <button className="text-btn" onClick={onGoEval}>Open eval dashboard →</button>
        </section>
      </div>
    </div>
  );
}
