"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Application,
  SHEET_EDIT_URL,
  StatusKey,
  bulletLines,
  fetchApplications,
  fieldPairs,
  safeHttps,
  statusKey,
} from "@/lib/sheet";

type Filter = "all" | StatusKey;
const FILTERS: Filter[] = ["all", "applied", "shortlisted", "interview", "offer", "closed"];

export default function Home() {
  const [apps, setApps] = useState<Application[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [loadedAt, setLoadedAt] = useState<Date | null>(null);
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setApps(await fetchApplications());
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

  const shown = useMemo(() => {
    const q = query.toLowerCase().trim();
    return apps
      .filter((a) => filter === "all" || statusKey(a.status) === filter)
      .filter((a) => !q || `${a.organization} ${a.position}`.toLowerCase().includes(q))
      .sort((a, b) => (b.date_applied || "").localeCompare(a.date_applied || ""));
  }, [apps, filter, query]);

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
