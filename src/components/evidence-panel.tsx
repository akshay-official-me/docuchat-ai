import type { Turn } from "@/lib/types";
import { checkEvidence, summarize, type EvidenceStatus } from "@/lib/evidence";
import { cn } from "@/lib/cn";

const LABEL: Record<EvidenceStatus, string> = { supported: "✔ Supported", weak: "◐ Weak overlap", unsupported: "✖ No matching passage" };
const TONE: Record<EvidenceStatus, string> = {
  supported: "text-emerald-800 dark:text-emerald-300", weak: "text-amber-800 dark:text-amber-300", unsupported: "text-red-700 dark:text-red-300",
};

/** Per-sentence evidence for one answer. Heuristic word overlap with the retrieved passages: labelled as such, never as a probability. */
export function EvidencePanel({ turn }: { turn: Turn }) {
  if (turn.state !== "done" || turn.notFound || !turn.a || !turn.sources.length) return null;
  const items = checkEvidence(turn.a, turn.sources);
  if (!items.length) return null;
  const s = summarize(items);
  return (
    <details className="rounded-lg border border-border print:hidden" data-testid="evidence">
      <summary className="flex min-h-11 cursor-pointer items-center gap-2 px-3 text-xs font-medium">
        <span>Answer evidence</span>
        <span className="text-muted-foreground" data-testid="evidence-summary">
          {s.supported} of {s.total} sentence{s.total === 1 ? "" : "s"} supported{s.unsupported ? `, ${s.unsupported} unsupported` : ""}
        </span>
      </summary>
      <div className="space-y-3 border-t border-border p-3">
        <p className="text-xs text-muted-foreground">Heuristic word-overlap check between each answer sentence and the retrieved passages. It is not a model probability, and a “supported” sentence can still be wrong.</p>
        <ol className="space-y-2">
          {items.map((it, i) => (
            <li key={i} className="rounded-md bg-muted/60 p-2 text-sm" data-testid={`claim-${it.status}`}>
              <p>{it.text}</p>
              <p className="mt-1 flex flex-wrap gap-x-2 text-xs">
                <strong className={cn(TONE[it.status])}>{LABEL[it.status]}</strong>
                <span className="text-muted-foreground">word overlap {Math.round(it.overlap * 100)}%{it.source ? ` · best match: source ${it.source}` : ""}</span>
                {it.missingNumbers && <span className="text-amber-800 dark:text-amber-300">figure not in the passage: {it.missingNumbers.join(", ")}</span>}
                {it.citedMismatch && <span className="text-red-700 dark:text-red-300">cited source does not match this sentence</span>}
              </p>
              {it.snippet && <blockquote className="mt-1 border-l-2 border-border pl-2 text-xs text-muted-foreground">{it.snippet}</blockquote>}
            </li>
          ))}
        </ol>
      </div>
    </details>
  );
}
