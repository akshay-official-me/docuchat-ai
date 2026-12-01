"use client";
import { Answer } from "@/components/answer";
import { Card } from "@/components/kit/ui";
import { Button } from "@/components/kit/ui";
import type { SharedChat } from "@/lib/share";

export function SharedView({ chat, onExit }: { chat: SharedChat; onExit: () => void }) {
  return (
    <div className="mx-auto max-w-3xl space-y-6 [overflow-wrap:anywhere]">
      <div role="status" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-muted p-4 text-sm">
        <p><strong>Read-only shared conversation.</strong> It lives entirely in this link; nothing was uploaded.</p>
        <Button type="button" onClick={onExit}>Open DocuChat</Button>
      </div>
      <h1 className="text-2xl font-bold tracking-tight">{chat.title}</h1>
      {chat.turns.map((t, i) => (
        <article key={i} className="space-y-3" aria-label="Question and answer">
          <p className="ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-sm bg-primary px-4 py-2 text-sm text-primary-foreground">{t.q}</p>
          <Card className="space-y-3">
            <Answer text={t.a} />
            {t.confidence && <p className="text-xs text-muted-foreground">Retrieval confidence: {t.confidence}</p>}
            {t.sources.length > 0 && (
              <ol className="space-y-2 border-t border-border pt-3 text-sm">
                {t.sources.map((s, n) => (
                  <li key={n} className="rounded-lg border border-border p-3"><p className="mb-1 text-xs font-medium text-muted-foreground">{n + 1} · {s.doc}{s.page ? ` · p.${s.page}` : ""}</p><p className="whitespace-pre-line leading-relaxed">{s.text}</p></li>
                ))}
              </ol>
            )}
          </Card>
        </article>
      ))}
    </div>
  );
}
