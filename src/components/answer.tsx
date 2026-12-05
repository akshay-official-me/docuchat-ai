import type { ReactNode } from "react";

/** Safe mini-renderer: **bold** and [n] citation chips only. No HTML injection path. */
export function Answer({ text, onCite }: { text: string; onCite?: (n: number) => void }) {
  const out: ReactNode[] = [];
  const re = /\*\*(.+?)\*\*|\[(\d{1,2})\]/g;
  let last = 0, k = 0, m: RegExpExecArray | null;
  while ((m = re.exec(text))) {
    // A citation hugs the word it supports: that word, the chip and the punctuation after it never split across lines.
    const before = m[2] ? text.slice(last, m.index).replace(/[ \t]+$/, "") : text.slice(last, m.index);
    const word = m[2] ? (before.match(/\S+$/)?.[0] ?? "") : "";
    if (before.length > word.length) out.push(before.slice(0, before.length - word.length));
    let end = m.index + m[0].length;
    if (m[1]) out.push(<strong key={k++}>{m[1]}</strong>);
    else {
      const n = Number(m[2]);
      const tail = text.slice(end).match(/^[.,;:!?)]+/)?.[0] ?? "";
      end += tail.length;
      const chip = !onCite ? <sup className="ml-0.5 font-mono text-[0.7em] font-semibold text-primary">[{n}]</sup> : (
        <button onClick={() => onCite(n)} aria-label={`Show source ${n}`}
          className="group relative -my-3 -ml-[11px] -mr-[13px] inline-flex size-11 items-center justify-center align-middle">
          <span className="inline-flex h-[1.15rem] min-w-[1.15rem] items-center justify-center rounded-[5px] bg-primary px-1 font-mono text-[0.68rem] font-semibold leading-none text-primary-foreground group-hover:bg-primary/80">{n}</span>
        </button>
      );
      out.push(<span key={k++} className="whitespace-nowrap">{word}{chip}{tail}</span>);
    }
    last = re.lastIndex = end;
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
