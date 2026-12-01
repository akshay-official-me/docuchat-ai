"use client";
import { useState, useSyncExternalStore } from "react";
import { Button, Card } from "@/components/kit/ui";
import { IconCheck } from "@/components/kit/icons";

const KEY = "docuchat-onboarding-dismissed";
const STEPS = [
  { title: "Load the sample handbook", body: "A fictional remote-work handbook, stored only in this browser. No upload.", cta: "Load the sample" },
  { title: "Ask a question", body: "Demo mode answers by quoting sentences from the document. It never generates text, so nothing is made up.", cta: "Ask a sample question" },
  { title: "Check the evidence", body: "Click a numbered citation to open its source, then expand “Answer evidence” to see which passage backs each sentence (a word-overlap heuristic, not a probability).", cta: "" },
] as const;

let mem = false; const listeners = new Set<() => void>();
const subscribe = (cb: () => void) => { listeners.add(cb); return () => { listeners.delete(cb); }; };
const read = () => { if (mem) return true; try { return localStorage.getItem(KEY) === "1"; } catch { return false; } };

/** Dismissible 3-step guide for the sample document. Progress follows what the person actually does; dismissal is remembered in this browser. */
export function Onboarding({ hasSample, asked, sourceOpened, busy, onLoad, onAsk }: {
  hasSample: boolean; asked: boolean; sourceOpened: boolean; busy: boolean; onLoad: () => void; onAsk: () => void;
}) {
  const dismissed = useSyncExternalStore(subscribe, read, () => true); // server/first render: hidden, so no hydration mismatch
  const [manual, setManual] = useState<number | null>(null);
  if (dismissed) return null;
  const auto = !hasSample ? 0 : !asked ? 1 : 2;
  const step = manual ?? auto;
  const dismiss = () => { mem = true; try { localStorage.setItem(KEY, "1"); } catch { /* private mode */ } listeners.forEach((l) => l()); };
  const s = STEPS[step];
  return (
    <Card role="region" aria-label="Guided tour: 30 seconds" className="space-y-3 border-l-4 border-l-primary" data-testid="onboarding">
      <div className="flex items-start justify-between gap-2">
        <p className="kicker !text-primary">30-second tour · step {step + 1} of {STEPS.length}</p>
        <button type="button" onClick={dismiss} className="-m-2 min-h-11 rounded px-3 text-xs text-muted-foreground underline" aria-label="Dismiss the guided tour">Dismiss</button>
      </div>
      <h2 className="text-lg font-semibold" data-testid="onboarding-title">{s.title}</h2>
      <p className="text-sm text-muted-foreground">{s.body}</p>
      {step === 2 && sourceOpened && <p className="flex items-center gap-1.5 text-sm font-medium text-accent"><IconCheck width={16} height={16} />You opened a source. That is the whole tour.</p>}
      <div className="flex flex-wrap gap-2">
        {step === 0 && <Button onClick={() => { onLoad(); setManual(null); }}>{s.cta}</Button>}
        {step === 1 && <Button onClick={onAsk} disabled={busy}>{s.cta}</Button>}
        {step === 2 && <Button onClick={dismiss}>Finish tour</Button>}
        {step > 0 && <Button variant="outline" onClick={() => setManual(step - 1)}>Back</Button>}
        {step < STEPS.length - 1 && <Button variant="outline" onClick={() => setManual(step + 1)}>Skip step</Button>}
      </div>
    </Card>
  );
}
