import type { ReactNode } from "react";

/** Safe mini-renderer: **bold** and [n] citation chips only. No HTML injection path. */
export function Answer({ text, onCite }: { text: string; onCite?: (n: number) => void }) {
  const out: ReactNode[] = [];
  const re = /\*\*(.+?)\*\*|\[(\d{1,2})\]/g;
  let last = 0, k = 0, m: RegExpExecArray | null;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index));
    if (m[1]) out.push(<strong key={k++}>{m[1]}</strong>);
    else {
      const n = Number(m[2]);
      if (!onCite) out.push(<sup key={k++} className="mx-0.5 font-semibold text-primary">[{n}]</sup>);
      else out.push(
        <button key={k++} onClick={() => onCite(n)} aria-label={`Show source ${n}`}
          className="mx-0.5 inline-flex h-11 min-w-11 -my-3.5 items-center justify-center rounded bg-primary/15 px-1 align-text-top text-xs font-semibold text-primary hover:bg-primary/25">
          {n}
        </button>,
      );
    }
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push(text.slice(last));
  return <p className="whitespace-pre-wrap leading-relaxed">{out}</p>;
}

/** Render a passage with the evidence sentences wrapped in <mark>. */
export function Passage({ text, marks }: { text: string; marks: string[] }) {
  if (!marks.length) return <>{text}</>;
  const parts: ReactNode[] = [];
  let rest = text, k = 0;
  const spans = marks.map((m) => ({ m, i: text.indexOf(m) })).filter((x) => x.i >= 0).sort((a, b) => a.i - b.i);
  let cursor = 0;
  for (const { m, i } of spans) {
    if (i < cursor) continue;
    if (i > cursor) parts.push(text.slice(cursor, i));
    parts.push(<mark key={k++} className="cite">{m}</mark>);
    cursor = i + m.length;
  }
  rest = text.slice(cursor);
  if (rest) parts.push(rest);
  return <>{parts}</>;
}
