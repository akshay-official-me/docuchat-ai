import type { Turn } from "@/lib/types";
import { checkEvidence, summarize, type EvidenceStatus } from "@/lib/evidence";
import { Gauge } from "@/components/kit/icons";

const LABEL: Record<EvidenceStatus, string> = { supported: "Supported", weak: "Weak overlap", unsupported: "No matching passage" };
const TONE: Record<EvidenceStatus, string> = { supported: "text-accent", weak: "text-warn", unsupported: "text-danger" };

/** Per-sentence evidence for one answer. Heuristic word overlap with the retrieved passages: labelled as such, never as a probability.
 *  Each sentence gets a margin gauge: filled check = supported, half disc = weak, struck ring = unsupported. */
export function EvidencePanel({ turn }: { turn: Turn }) {
  if (turn.state !== "done" || turn.notFound || !turn.a || !turn.sources.length) return null;
  const items = checkEvidence(turn.a, turn.sources);
  if (!items.length) return null;
  const s = summarize(items);
  return (
    <details className="rounded-lg border border-border print:hidden" data-testid="evidence">
      <summary className="flex min-h-11 cursor-pointer flex-wrap items-center gap-x-3 gap-y-1 px-3 py-1.5 text-sm font-medium">
        <span className="flex items-center gap-1" aria-hidden>{items.slice(0, 8).map((it, i) => <Gauge key={i} status={it.status} size={14} />)}</span>
        <span>Answer evidence</span>
        <span className="text-xs font-normal text-muted-foreground" data-testid="evidence-summary">
          {s.supported} of {s.total} sentence{s.total === 1 ? "" : "s"} supported{s.unsupported ? `, ${s.unsupported} unsupported` : ""}
        </span>
      </summary>
      <div className="space-y-3 border-t border-border p-3">
        <p className="text-xs text-muted-foreground">Heuristic word-overlap check between each answer sentence and the retrieved passages. It is not a model probability, and a “supported” sentence can still be wrong.</p>
        <ol className="space-y-2">
          {items.map((it, i) => (
            <li key={i} className="flex gap-3 rounded-md bg-muted/60 p-2.5 text-sm" data-testid={`claim-${it.status}`}>
              <Gauge status={it.status} />
              <div className="min-w-0 flex-1">
                <p className="serif">{it.text}</p>
                <p className="mt-1 flex flex-wrap gap-x-2 text-xs">
                  <strong className={TONE[it.status]}>{LABEL[it.status]}</strong>
                  <span className="text-muted-foreground">word overlap {Math.round(it.overlap * 100)}%{it.source ? ` · best match: source ${it.source}` : ""}</span>
                  {it.missingNumbers && <span className="text-warn">figure not in the passage: {it.missingNumbers.join(", ")}</span>}
                  {it.citedMismatch && <span className="text-danger">cited source does not match this sentence</span>}
                </p>
                {it.snippet && <blockquote className="mt-1 border-l-2 border-hl pl-2 text-xs text-muted-foreground">{it.snippet}</blockquote>}
              </div>
            </li>
          ))}
        </ol>
      </div>
    </details>
  );
}
