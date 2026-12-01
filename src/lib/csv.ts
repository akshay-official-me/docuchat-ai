import type { Page } from "./types";

/** RFC 4180-style parser (quotes, escaped quotes, CRLF, embedded newlines). Delimiter auto-detected. */
export function parseCsvRows(text: string): string[][] {
  const first = text.split(/\r?\n/, 1)[0] ?? "";
  const delim = [",", ";", "\t"].map((d) => [d, first.split(d).length] as const).sort((a, b) => b[1] - a[1])[0][0];
  const rows: string[][] = [];
  let row: string[] = [], cell = "", q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c;
    } else if (c === '"') q = true;
    else if (c === delim) { row.push(cell); cell = ""; }
    else if (c === "\n" || c === "\r") { if (c === "\r" && text[i + 1] === "\n") i++; row.push(cell); cell = ""; if (row.some((x) => x.trim())) rows.push(row); row = []; }
    else cell += c;
  }
  row.push(cell);
  if (row.some((x) => x.trim())) rows.push(row);
  return rows;
}

/** Each data row becomes one self-describing line ("Header: value; …") so retrieval can match column names. */
export function csvToPages(text: string, rowsPerPage = 40): Page[] {
  if (/\u0000/.test(text.slice(0, 4096)) || (text.slice(0, 4096).match(/[\u0001-\u0008\u000e-\u001f\ufffd]/g)?.length ?? 0) > 8) throw new Error("This file looks binary, not a text CSV — nothing was imported.");
  const rows = parseCsvRows(text).filter((r) => r.some((c) => c.trim()));
  if (rows.length < 1) throw new Error("No rows found in this CSV");
  const head = rows[0].map((h, i) => h.trim() || `Column ${i + 1}`);
  const lines = rows.slice(1).map((r, n) => `Row ${n + 1} — ` + head.map((h, i) => `${h}: ${(r[i] ?? "").trim()}`).join("; "));
  if (!lines.length) throw new Error("This CSV has a header row but no data rows — nothing was imported.");
  const pages: Page[] = [];
  for (let i = 0; i < lines.length; i += rowsPerPage) pages.push({ text: (i === 0 ? `Columns: ${head.join(", ")}\n` : "") + lines.slice(i, i + rowsPerPage).join("\n") });
  return pages;
}
