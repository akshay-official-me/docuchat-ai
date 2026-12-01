import type { ReactNode } from "react";

/** Safe mini-renderer: **bold** and [n] citation chips only. No HTML injection path. */
export function Answer({ text, onCite }: { text: string; onCite?: (n: number) => void }) {
  const out: ReactNode[] = [];
  const re = /\*\*(.+?)\*\*|\[(\d{1,2})\]/g;
  let last = 0, k = 0, m: RegExpExecArray | null;
  while ((m = re.exec(text))) {
    // A citation hugs the word it supports: drop the space before it so the full stop never floats away.
    if (m.index > last) out.push(m[2] ? text.slice(last, m.index).replace(/[ \t]+$/, "") : text.slice(last, m.index));
    if (m[1]) out.push(<strong key={k++}>{m[1]}</strong>);
    else {
      const n = Number(m[2]);
      if (!onCite) out.push(<sup key={k++} className="ml-0.5 font-mono text-[0.7em] font-semibold text-primary">[{n}]</sup>);
      else out.push(
        <button key={k++} onClick={() => onCite(n)} aria-label={`Show source ${n}`}
          className="group relative -my-3 -ml-[11px] -mr-[13px] inline-flex size-11 items-center justify-center align-middle">
          <span className="inline-flex h-[1.15rem] min-w-[1.15rem] items-center justify-center rounded-[5px] bg-primary px-1 font-mono text-[0.68rem] font-semibold leading-none text-primary-foreground group-hover:bg-primary/80">{n}</span>
        </button>,
      );
    }
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push(text.slice(last));
  return <p className="prose-answer whitespace-pre-wrap">{out}</p>;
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
