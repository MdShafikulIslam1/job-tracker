"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Application,
  DAILY_TARGET,
  SHEET_EDIT_URL,
  StatusKey,
  bulletLines,
  categoryOf,
  fetchApplications,
  fetchWarnings,
  severityOf,
  Warning,
  fieldPairs,
  safeHttps,
  statusKey,
  todayDhaka,
} from "@/lib/sheet";

type Filter = "all" | StatusKey;
const FILTERS: Filter[] = ["all", "applied", "shortlisted", "interview", "offer", "closed"];

type DateFilter = "all" | "today" | "yesterday" | "7d" | "date";
const DATE_FILTERS: { key: DateFilter; label: string }[] = [
  { key: "all", label: "All dates" },
  { key: "today", label: "Today" },
  { key: "yesterday", label: "Yesterday" },
  { key: "7d", label: "Last 7 days" },
];

function matchesDate(a: Application, f: DateFilter, picked: string): boolean {
  const d = (a.date_applied || "").slice(0, 10);
  if (f === "all") return true;
  if (f === "today") return d === todayDhaka();
  if (f === "yesterday") return d === todayDhaka(-1);
  if (f === "7d") return d >= todayDhaka(-6) && d <= todayDhaka();
  return !!picked && d === picked;
}

export default function Home() {
  const [apps, setApps] = useState<Application[]>([]);
  const [warnings, setWarnings] = useState<Warning[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [loadedAt, setLoadedAt] = useState<Date | null>(null);
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");
  const [dateFilter, setDateFilter] = useState<DateFilter>("all");
  const [pickedDate, setPickedDate] = useState("");
  const [today, setToday] = useState("");

  useEffect(() => {
    setToday(todayDhaka());
  }, [loadedAt]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [a, w] = await Promise.all([fetchApplications(), fetchWarnings().catch(() => [])]);
      setApps(a);
      setWarnings(w);
      setLoadedAt(new Date());
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load the sheet");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const count = (k: StatusKey) => apps.filter((a) => statusKey(a.status) === k).length;

  const todayApps = apps.filter((a) => today && (a.date_applied || "").slice(0, 10) === today);
  const todayTech = todayApps.filter((a) => categoryOf(a) === "tech").length;
  const todayGovt = todayApps.filter((a) => categoryOf(a) === "govt").length;

  const shown = useMemo(() => {
    const q = query.toLowerCase().trim();
    return apps
      .filter((a) => matchesDate(a, dateFilter, pickedDate))
      .filter((a) => filter === "all" || statusKey(a.status) === filter)
      .filter((a) => !q || `${a.organization} ${a.position}`.toLowerCase().includes(q))
      .sort((a, b) => (b.date_applied || "").localeCompare(a.date_applied || ""));
  }, [apps, filter, query, dateFilter, pickedDate]);

  return (
    <div className="wrap">
      <header>
        <div>
          <h1>Job Application Tracker</h1>
          <p className="sub">
            {apps.length
              ? `${apps.length} application${apps.length === 1 ? "" : "s"}, read live from my Google Sheet.`
              : "Every job I've applied to, read live from my Google Sheet."}
          </p>
        </div>
        <div className="actions">
          <button className="btn" type="button" onClick={load} disabled={loading}>
            ↻ {loading ? "Loading…" : "Refresh"}
          </button>
          <a className="btn" href={SHEET_EDIT_URL} target="_blank" rel="noopener noreferrer">
            Open sheet ↗
          </a>
        </div>
      </header>

      {warnings.length > 0 && <Warnings items={warnings} />}

      <section className="today" aria-label="Today's target">
        <div className="today-head">
          <h2>Today</h2>
          <span className="mono">{today}</span>
          <button
            type="button"
            className="link-btn"
            onClick={() => {
              setDateFilter("today");
              setFilter("all");
            }}
          >
            Show today&apos;s applications →
          </button>
        </div>
        <div className="targets">
          <Target label="Tech jobs" done={todayTech} goal={DAILY_TARGET.tech} />
          <Target label="Government jobs" done={todayGovt} goal={DAILY_TARGET.govt} />
        </div>
      </section>

      <section className="stats" aria-label="Applications by status">
        <Stat value={apps.length} label="Total" />
        <Stat value={count("applied")} label="Applied" />
        <Stat value={count("shortlisted")} label="Shortlisted" />
        <Stat value={count("interview")} label="Interview" />
        <Stat value={count("offer")} label="Offer" />
      </section>

      <div className="filters" role="group" aria-label="Filter by status">
        {FILTERS.map((f) => (
          <button
            key={f}
            type="button"
            className="chip"
            aria-pressed={filter === f}
            onClick={() => setFilter(f)}
          >
            {f === "all" ? "All" : f[0].toUpperCase() + f.slice(1)}
          </button>
        ))}
        <input
          id="search"
          className="search"
          type="search"
          placeholder="Search company or position"
          aria-label="Search company or position"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>

      <div className="filters" role="group" aria-label="Filter by date applied">
        {DATE_FILTERS.map((d) => (
          <button
            key={d.key}
            type="button"
            className="chip"
            aria-pressed={dateFilter === d.key}
            onClick={() => setDateFilter(d.key)}
          >
            {d.label}
          </button>
        ))}
        <label className="date-pick">
          <span>Pick a date</span>
          <input
            id="date-picker"
            type="date"
            value={pickedDate}
            onChange={(e) => {
              setPickedDate(e.target.value);
              setDateFilter(e.target.value ? "date" : "all");
            }}
          />
        </label>
        <span className="notice">
          {shown.length} shown
        </span>
      </div>

      <main className="list">
        {error ? (
          <div className="empty">
            Couldn&apos;t load the tracker: {error}.<br />
            <span className="notice">
              Make sure the Google Sheet is shared as &quot;Anyone with the link can view&quot;, then press Refresh.
            </span>
          </div>
        ) : loading && !apps.length ? (
          <div className="empty">Loading applications from Google Sheets…</div>
        ) : !shown.length ? (
          <div className="empty">
            {apps.length ? "No applications match this filter." : "No applications yet."}
          </div>
        ) : (
          shown.map((a, i) => <Card key={a.id || i} app={a} open={shown.length === 1} />)
        )}
      </main>

      {loadedAt && <p className="notice">Last loaded {loadedAt.toLocaleString()}</p>}
    </div>
  );
}

const TYPE_LABEL: Record<string, string> = {
  resume: "Resume",
  profile: "Profile",
  todo: "To do",
  rule: "Rules",
  habit: "Habits",
};

function Warnings({ items }: { items: Warning[] }) {
  const [type, setType] = useState("all");
  const types = Array.from(new Set(items.map((w) => (w.type || "todo").toLowerCase())));
  const shown = items.filter((w) => type === "all" || (w.type || "todo").toLowerCase() === type);
  const critical = items.filter((w) => severityOf(w) === "critical").length;
  return (
    <details className="warnings" open>
      <summary>
        <span className="warn-icon" aria-hidden="true">!</span>
        <span className="warn-title">
          {items.length} warning{items.length === 1 ? "" : "s"} need attention
        </span>
        {critical > 0 && <span className="pill sev-critical">{critical} critical</span>}
      </summary>
      <div className="warn-body">
        <div className="filters" role="group" aria-label="Filter warnings by type">
          {["all", ...types].map((t) => (
            <button key={t} type="button" className="chip" aria-pressed={type === t} onClick={() => setType(t)}>
              {t === "all" ? "All" : TYPE_LABEL[t] || t}
              {t !== "all" && ` (${items.filter((w) => (w.type || "todo").toLowerCase() === t).length})`}
            </button>
          ))}
        </div>
        <ul className="warn-list">
          {shown.map((w) => {
            const sev = severityOf(w);
            const link = safeHttps(w.link);
            return (
              <li key={w.id} className={`warn sev-${sev}`}>
                <div className="warn-head">
                  <span className={`pill sev-${sev}`}>{sev}</span>
                  <span className="warn-type">{TYPE_LABEL[(w.type || "").toLowerCase()] || w.type}</span>
                  <b>{w.title}</b>
                  {w.due &&
                    (w.due < todayDhaka() ? (
                      <span className="warn-due overdue">Overdue since {w.due}</span>
                    ) : w.due === todayDhaka() ? (
                      <span className="warn-due overdue">Due today</span>
                    ) : (
                      <span className="warn-due">Due {w.due}</span>
                    ))}
                  {w.cadence && <span className="warn-due">Every {w.cadence}</span>}
                  {w.last_done && <span className="warn-due">Last done {w.last_done}</span>}
                </div>
                {w.detail && <p>{w.detail}</p>}
                {w.action && (
                  <p className="warn-action">
                    <strong>Fix:</strong> {w.action}
                  </p>
                )}
                <div className="warn-foot">
                  {link && (
                    <a href={link} target="_blank" rel="noopener noreferrer">
                      Open ↗
                    </a>
                  )}
                  {w.related_app_ids && <span className="mono">{w.related_app_ids}</span>}
                  <span className="mono">{w.id}</span>
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    </details>
  );
}

function Target({ label, done, goal }: { label: string; done: number; goal: number }) {
  const pct = Math.min(100, Math.round((done / goal) * 100));
  const met = done >= goal;
  return (
    <div className={`target${met ? " met" : ""}`}>
      <div className="target-top">
        <span>{label}</span>
        <b>
          {done}
          <small> / {goal}</small>
        </b>
      </div>
      <div className="bar" role="progressbar" aria-valuenow={done} aria-valuemin={0} aria-valuemax={goal}>
        <i style={{ width: `${pct}%` }} />
      </div>
      <span className="target-note">{met ? "Target met" : `${goal - done} to go`}</span>
    </div>
  );
}

function Stat({ value, label }: { value: number; label: string }) {
  return (
    <div className="stat">
      <b>{value}</b>
      <span>{label}</span>
    </div>
  );
}

function Card({ app, open }: { app: Application; open: boolean }) {
  const sk = statusKey(app.status);
  const jobLink = safeHttps(app.link);
  const meta: [string, string][] = (
    [
      ["Applied", app.date_applied],
      ["Via", app.channel],
      ["Next", app.next_date],
      ["Salary", app.salary_range_in_post],
    ] as [string, string][]
  ).filter(([, v]) => v);

  return (
    <details className="card" open={open}>
      <summary>
        <div>
          <p className="role">{app.position || "Untitled role"}</p>
          <div className="org">{app.organization}</div>
        </div>
        <span className={`pill st-${sk}`}>{app.status || "applied"}</span>
        <div className="meta">
          {meta.map(([k, v]) => (
            <span key={k}>
              {k} <strong>{v}</strong>
            </span>
          ))}
        </div>
      </summary>

      <div className="body">
        <div className="links">
          {jobLink && (
            <a className="btn" href={jobLink} target="_blank" rel="noopener noreferrer">
              View job post ↗
            </a>
          )}
          <span className="mono">{app.id}</span>
        </div>

        {app.gaps_and_cautions && (
          <section className="sec">
            <h3>Gaps &amp; cautions for me</h3>
            <ul className="gaps">
              {bulletLines(app.gaps_and_cautions).map((g, i) => (
                <li key={i}>{g}</li>
              ))}
            </ul>
          </section>
        )}

        {app.form_fields_submitted && (
          <section className="sec">
            <h3>What I submitted</h3>
            <KeyValues pairs={fieldPairs(app.form_fields_submitted)} />
          </section>
        )}

        <section className="sec">
          <h3>Application details</h3>
          <KeyValues
            pairs={[
              ["Deadline", app.deadline],
              ["Fee (BDT)", app.fee_bdt],
              ["Payment", app.payment_status],
              ["Reference / user ID", app.user_id_or_ref],
              ["CV used", app.resume_used],
              ["Job ID", app.job_id],
              ["Notes", app.notes],
            ]}
          />
        </section>

        {app.job_description && (
          <section className="sec">
            <h3>Job description</h3>
            <details className="jd">
              <summary>Show full job description</summary>
              <JobDescription text={app.job_description} />
            </details>
          </section>
        )}
      </div>
    </details>
  );
}

function KeyValues({ pairs }: { pairs: [string, string | undefined][] }) {
  const rows = pairs.filter(([, v]) => v);
  if (!rows.length) return null;
  return (
    <dl className="kv">
      {rows.map(([k, v], i) => {
        const link = v && !/\s/.test(v) ? safeHttps(v) : null;
        return (
          <div key={i} style={{ display: "contents" }}>
            <dt>{k}</dt>
            <dd>
              {link ? (
                <a href={link} target="_blank" rel="noopener noreferrer">
                  {v}
                </a>
              ) : (
                v
              )}
            </dd>
          </div>
        );
      })}
    </dl>
  );
}

// Headings are plain lines; "- item" lines become bullet lists under the heading above them.
function JobDescription({ text }: { text: string }) {
  const blocks: { heading?: string; items: string[] }[] = [];
  for (const raw of text.split("\n")) {
    const line = raw.trim();
    if (!line) continue;
    if (/^[-•*]\s*/.test(line)) {
      if (!blocks.length) blocks.push({ items: [] });
      blocks[blocks.length - 1].items.push(line.replace(/^[-•*]\s*/, ""));
    } else {
      blocks.push({ heading: line, items: [] });
    }
  }
  return (
    <div className="jd">
      {blocks.map((b, i) => (
        <div key={i}>
          {b.heading && <h4>{b.heading}</h4>}
          {b.items.length > 0 && (
            <ul>
              {b.items.map((it, j) => (
                <li key={j}>{it}</li>
              ))}
            </ul>
          )}
        </div>
      ))}
    </div>
  );
}
