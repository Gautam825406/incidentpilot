import { useState } from "react";
import type { ReactNode } from "react";

type Any = Record<string, unknown>;
export type Tab = "overview" | "incidents" | "eval" | "knowledge" | "integrations" | "team";

type Props = {
  tab: Tab;
  setTab: (t: Tab) => void;
  health: Any | null;
  user: Any | null;
  orgName: string | null;
  effectiveRole: string | null;
  waiting: number;
  active: number;
  onHome: () => void;
  onLogin: () => void;
  onSignup: () => void;
  onSignOut: () => void;
};

/* 18px line icons, drawn on a 24 grid */
const I = ({ d }: { d: ReactNode }) => (
  <svg className="sb-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{d}</svg>
);
const ICONS: Record<string, ReactNode> = {
  overview: <I d={<><rect x="3.5" y="3.5" width="7" height="9" rx="1" /><rect x="13.5" y="3.5" width="7" height="5" rx="1" /><rect x="13.5" y="11.5" width="7" height="9" rx="1" /><rect x="3.5" y="15.5" width="7" height="5" rx="1" /></>} />,
  incidents: <I d={<><path d="M12 3.5 21 19.5H3z" /><path d="M12 10v4.5" /><path d="M12 17.2v.1" /></>} />,
  eval: <I d={<><path d="M4 20V10" /><path d="M10 20V4" /><path d="M16 20v-7" /><path d="M21 20H3" /></>} />,
  knowledge: <I d={<><path d="M5 4.5h10a3 3 0 0 1 3 3v12H8a3 3 0 0 1-3-3z" /><path d="M5 16.5a3 3 0 0 1 3-3h10" /></>} />,
  integrations: <I d={<><path d="M9 3.5v5" /><path d="M15 3.5v5" /><path d="M6.5 8.5h11V12a5.5 5.5 0 0 1-11 0z" /><path d="M12 17.5v3" /></>} />,
  team: <I d={<><circle cx="9" cy="8.5" r="3.5" /><path d="M2.5 20a6.5 6.5 0 0 1 13 0" /><path d="M16 5.2a3.5 3.5 0 0 1 0 6.6" /><path d="M18.5 14.5a6.5 6.5 0 0 1 3 5.5" /></>} />,
  home: <I d={<><path d="M10 6 4 12l6 6" /><path d="M4 12h16" /></>} />,
  out: <I d={<><path d="M14 4.5h4.5a1.5 1.5 0 0 1 1.5 1.5v12a1.5 1.5 0 0 1-1.5 1.5H14" /><path d="M9 8l-4 4 4 4" /><path d="M5 12h10" /></>} />,
  lock: <I d={<><rect x="5" y="11" width="14" height="9.5" rx="1.5" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></>} />,
  menu: <I d={<><path d="M4 7h16" /><path d="M4 12h16" /><path d="M4 17h16" /></>} />,
  close: <I d={<><path d="M6 6l12 12" /><path d="M18 6 6 18" /></>} />,
};

export default function Sidebar(p: Props) {
  const [open, setOpen] = useState(false);
  const go = (t: Tab) => { p.setTab(t); setOpen(false); window.scrollTo({ top: 0 }); };

  const groups: { label: string; items: { key: Tab; label: string; count?: number; hot?: boolean; locked?: boolean; title?: string }[] }[] = [
    { label: "Respond", items: [
      { key: "overview", label: "Overview", count: p.waiting || undefined, hot: p.waiting > 0, title: p.waiting ? `${p.waiting} plans waiting for approval` : undefined },
      { key: "incidents", label: "Incidents", count: p.active || undefined, title: p.active ? `${p.active} active incidents` : undefined },
    ] },
    { label: "Learn", items: [
      { key: "eval", label: "Eval dashboard" },
      { key: "knowledge", label: "Knowledge base" },
    ] },
    { label: "Workspace", items: [
      { key: "integrations", label: "Integrations", locked: !p.user, title: !p.user ? "Log in as a workspace admin to manage integrations" : p.effectiveRole !== "admin" ? "Integrations are admin only" : "Connect your tools" },
      { key: "team", label: "Team", locked: !p.user, title: !p.user ? "Log in to see your workspace team" : "Team members" },
    ] },
  ];

  const email = p.user ? String(p.user.email ?? "") : "";
  const initials = email ? email.slice(0, 2).toUpperCase() : "";
  const live = p.health && !p.health.demo_mode;

  return (
    <>
      {/* mobile top bar */}
      <div className="sb-mobile">
        <button className="sb-burger" onClick={() => setOpen(true)} aria-label="Open navigation" aria-expanded={open}>{ICONS.menu}</button>
        <span className="sb-brand-sm"><span className="logo-mark">IP</span>IncidentPilot</span>
        {p.waiting > 0 && <button className="sb-chip hot" onClick={() => go("overview")}>{p.waiting} waiting</button>}
      </div>
      {open && <div className="sb-scrim" onClick={() => setOpen(false)} aria-hidden="true" />}

      <aside className={`sidebar ${open ? "open" : ""}`} aria-label="Console navigation">
        <div className="sb-top">
          <div className="sb-brand">
            <span className="logo-mark">IP</span>
            <div><strong>IncidentPilot</strong><span>incident console</span></div>
          </div>
          <button className="sb-close" onClick={() => setOpen(false)} aria-label="Close navigation">{ICONS.close}</button>
        </div>

        <div className={`sb-status ${p.health ? (live ? "live" : "demo") : "wait"}`} title={p.health?.demo_mode ? "Add GROQ_API_KEY on the backend for the live LLM" : undefined}>
          <i aria-hidden="true" />
          <div>
            <b>{p.health ? (live ? "Live LLM" : "Demo mode") : "Connecting…"}</b>
            <span>{p.health ? (live ? String(p.health.model) : "fixtures, simulated services") : "waiting for backend"}</span>
          </div>
        </div>

        <nav className="sb-nav">
          {groups.map((g) => (
            <div key={g.label} className="sb-group">
              <p className="sb-label">{g.label}</p>
              {g.items.map((it) => (
                <button
                  key={it.key}
                  className={`sb-item ${p.tab === it.key ? "active" : ""}`}
                  aria-current={p.tab === it.key ? "page" : undefined}
                  disabled={it.locked}
                  title={it.title}
                  onClick={() => go(it.key)}
                >
                  {ICONS[it.key]}
                  <span className="sb-text">{it.label}</span>
                  {it.locked ? <span className="sb-lock">{ICONS.lock}</span>
                    : it.count !== undefined ? <span className={`sb-count ${it.hot ? "hot" : ""}`}>{it.count}</span> : null}
                </button>
              ))}
            </div>
          ))}
        </nav>

        <div className="sb-foot">
          {p.user ? (
            <div className="sb-user">
              <span className="sb-avatar">{initials}</span>
              <div className="sb-who">
                <b title={email}>{email}</b>
                <span>{String(p.effectiveRole ?? p.user.role ?? "")}{p.orgName ? ` · ${p.orgName}` : ""}</span>
              </div>
              <button className="sb-icon-btn" onClick={p.onSignOut} title="Sign out" aria-label="Sign out">{ICONS.out}</button>
            </div>
          ) : (
            <div className="sb-auth">
              <p>Log in to approve plans and run fixes. Browsing works without an account.</p>
              <button className="sb-primary" onClick={p.onLogin}>Log in</button>
              <button className="sb-ghost" onClick={p.onSignup}>Create workspace</button>
            </div>
          )}
          <button className="sb-back" onClick={p.onHome}>{ICONS.home}<span>Back to site</span></button>
        </div>
      </aside>
    </>
  );
}
