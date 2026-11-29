// Where the tracker data lives: the "Job Application Tracker" Google Sheet.
// The sheet must be shared as "Anyone with the link can view" for this public site to read it.
export const SHEET_ID = "11ypAdhmu-pS7KjbUDXYj1c1gdKbBrmlVniO0QMm7I7k";

export const SHEET_EDIT_URL = `https://docs.google.com/spreadsheets/d/${SHEET_ID}/edit`;

// gviz CSV endpoint allows browser (CORS) reads. headers=1 keeps row 1 as the only header row.
export const SHEET_CSV_URL =
  process.env.NEXT_PUBLIC_SHEET_CSV_URL ||
  `https://docs.google.com/spreadsheets/d/${SHEET_ID}/gviz/tq?tqx=out:csv&headers=1`;

export type Application = Record<string, string>;

export type StatusKey = "applied" | "shortlisted" | "interview" | "offer" | "closed";

export function statusKey(s: string | undefined): StatusKey {
  const v = (s || "").toLowerCase().trim();
  if (v === "applied" || v === "shortlisted" || v === "interview" || v === "offer") return v;
  return v ? "closed" : "applied";
}

// Warnings / to-dos live in the sheet's "Warnings" tab (see AGENTS.md section 3.13).
export const WARNINGS_CSV_URL =
  process.env.NEXT_PUBLIC_WARNINGS_CSV_URL ||
  `https://docs.google.com/spreadsheets/d/${SHEET_ID}/gviz/tq?tqx=out:csv&headers=1&sheet=Warnings`;

export type Warning = Record<string, string>;
export type Severity = "critical" | "warning" | "info";

export function severityOf(w: Warning): Severity {
  const s = (w.severity || "").toLowerCase().trim();
  return s === "critical" || s === "info" ? s : "warning";
}

export async function fetchWarnings(): Promise<Warning[]> {
  const res = await fetch(WARNINGS_CSV_URL, { cache: "no-store" });
  if (!res.ok) return [];
  const text = await res.text();
  if (!/^﻿?"?id"?,/.test(text.trim())) return [];
  const rank = { critical: 0, warning: 1, info: 2 };
  return toApplications(text)
    .filter((w) => (w.status || "open").toLowerCase().trim() !== "done")
    .sort((a, b) => rank[severityOf(a)] - rank[severityOf(b)] || (a.due || "9").localeCompare(b.due || "9"));
}

// Daily application targets (see AGENTS.md section 3.11).
export const DAILY_TARGET = { tech: 30, govt: 1 };

export type Category = "tech" | "govt";

// Category comes from the sheet's `category` column; older rows without it are guessed.
export function categoryOf(a: Application): Category {
  const c = (a.category || "").toLowerCase().trim();
  if (c === "govt" || c === "government") return "govt";
  if (c === "tech") return "tech";
  return /teletalk|govt|government|ministry|directorate|bpsc|bangladesh bank/i.test(
    `${a.channel} ${a.organization}`,
  )
    ? "govt"
    : "tech";
}

// Today's date in Bangladesh time, as YYYY-MM-DD (matches the sheet's date_applied).
export function todayDhaka(offsetDays = 0): string {
  const d = new Date(Date.now() + offsetDays * 86400000);
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Dhaka" }).format(d);
}

export function parseCSV(text: string): string[][] {
  const out: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else quoted = false;
      } else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ",") {
      row.push(field);
      field = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(field);
      out.push(row);
      row = [];
      field = "";
    } else field += c;
  }
  if (field !== "" || row.length) {
    row.push(field);
    out.push(row);
  }
  return out.filter((r) => r.some((x) => x.trim() !== ""));
}

export function toApplications(csv: string): Application[] {
  const [header, ...rows] = parseCSV(csv.replace(/^﻿/, ""));
  if (!header) return [];
  const keys = header.map((h) => h.trim());
  return rows
    .map((r) => Object.fromEntries(keys.map((k, i) => [k, (r[i] || "").trim()])))
    .filter((a) => a.id || a.organization || a.position);
}

export async function fetchApplications(): Promise<Application[]> {
  const res = await fetch(SHEET_CSV_URL, { cache: "no-store" });
  if (!res.ok) throw new Error(`Sheet request failed (${res.status})`);
  const text = await res.text();
  if (!/^﻿?"?id"?,/.test(text.trim())) {
    throw new Error("The sheet is not shared publicly yet");
  }
  return toApplications(text);
}

// "Field: value" lines -> pairs. A line that doesn't start a new "Label:" belongs to the previous value.
export function fieldPairs(text: string): [string, string][] {
  return (text || "")
    .split(/\n(?=[^\n:]{2,80}:\s)/)
    .map((line): [string, string] => {
      const i = line.indexOf(":");
      return i > 0 ? [line.slice(0, i).trim(), line.slice(i + 1).trim()] : ["", line.trim()];
    })
    .filter((p) => p[1]);
}

export function bulletLines(text: string): string[] {
  return (text || "")
    .split("\n")
    .map((x) => x.replace(/^[-•*]\s*/, "").trim())
    .filter(Boolean);
}

export function safeHttps(u: string | undefined): string | null {
  return u && /^https:\/\/\S+$/i.test(u) ? u : null;
}
