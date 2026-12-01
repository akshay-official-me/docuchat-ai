"use client";
import Link from "next/link";
import { useState } from "react";
import { Badge, Button, Card } from "@/components/kit/ui";
import { PageHeader, Skeleton, ago, field } from "@/components/kit/ui2";
import { NKey, NTrash } from "@/components/kit/nav-icons";
import { useToast } from "@/components/app/toast";
import { logActivity, update, useWS } from "@/lib/store";
import { useWorkspace } from "@/lib/workspace";

const ROADMAP = [["Google Drive", "Sync a folder as a collection."], ["Notion", "Index pages and databases."], ["SharePoint", "Permission-aware document sync."], ["Slack", "Ask from a channel, answers with citations."]];

export default function IntegrationsPage() {
  const ws = useWS();
  const { setModal } = useWorkspace();
  const { toast } = useToast();
  const [name, setName] = useState("");
  const [fresh, setFresh] = useState("");
  if (!ws) return <Skeleton className="h-64" />;
  const make = (e: React.FormEvent) => {
    e.preventDefault();
    const n = name.trim(); if (!n) return;
    const secret = "dc_demo_" + Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => b.toString(16).padStart(2, "0")).join("");
    update((w) => ({ ...w, keys: [...w.keys, { id: Math.random().toString(36).slice(2, 9), name: n, prefix: secret.slice(0, 12), created: Date.now(), lastUsed: null, scope: "read" }] }));
    logActivity("created API key", n, "key"); setFresh(secret); setName(""); toast("Key created. Copy it now: it is shown once.");
  };
  return (
    <div>
      <PageHeader title="Integrations" sub="How documents get in, and how other tools could talk to DocuChat." />
      <h2 className="kicker mb-2">Working now</h2>
      <div className="mb-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[["File upload", "PDF, DOCX, CSV, TXT, Markdown. Parsed in the browser.", <Link key="a" href="/workspace/library/?add=1" className="font-medium text-primary underline">Open library</Link>],
          ["Web page import", "Wikipedia and GitHub raw URLs (browser CORS limits others).", <button key="b" type="button" onClick={() => setModal({ k: "import" })} className="min-h-11 font-medium text-primary underline">Import a page</button>],
          ["Paste text", "Drop in notes, emails or a policy excerpt.", <button key="c" type="button" onClick={() => setModal({ k: "import" })} className="min-h-11 font-medium text-primary underline">Paste text</button>],
          ["JSON backup", "Move a library and chat between browsers.", <button key="d" type="button" onClick={() => setModal({ k: "share" })} className="min-h-11 font-medium text-primary underline">Back up / restore</button>]].map(([t, b, a]) => (
          <Card key={String(t)} className="flex flex-col gap-2 !p-4"><div className="flex items-center justify-between"><h3 className="font-semibold">{t}</h3><Badge className="text-accent">active</Badge></div><p className="flex-1 text-sm text-muted-foreground">{b}</p>{a}</Card>
        ))}
      </div>
      <h2 className="kicker mb-2">On the roadmap</h2>
      <div className="mb-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {ROADMAP.map(([n, b]) => { const on = ws.roadmap.includes(n); return (
          <Card key={n} className="flex flex-col gap-2 !p-4"><div className="flex items-center justify-between"><h3 className="font-semibold">{n}</h3><Badge>planned</Badge></div><p className="flex-1 text-sm text-muted-foreground">{b}</p>
            <Button variant={on ? "primary" : "outline"} aria-pressed={on} onClick={() => { update((w) => ({ ...w, roadmap: on ? w.roadmap.filter((x) => x !== n) : [...w.roadmap, n] })); toast(on ? `Removed ${n} from your interest list.` : `Noted: you want ${n}. Saved in this browser only.`); }}>{on ? "On my list" : "I want this"}</Button></Card>
        ); })}
      </div>
      <h2 className="kicker mb-2">API keys</h2>
      <Card className="space-y-4">
        <p className="text-sm text-muted-foreground">Demo only: this app has no server, so these keys do not authenticate anything. They show the workflow (create, copy once, revoke) a production deployment would have.</p>
        <form onSubmit={make} className="flex flex-wrap gap-2"><label htmlFor="k-name" className="sr-only">Key name</label><input id="k-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Key name, e.g. nightly-sync" className={field + " !w-64 max-w-full"} /><Button type="submit" disabled={!name.trim()}><NKey width={16} height={16} />Create key</Button></form>
        {fresh && <p role="status" className="break-all rounded-lg border border-accent bg-accent/10 p-3 font-mono text-xs">New key (shown once): {fresh}</p>}
        <ul className="divide-y divide-border" aria-label="API keys">
          {ws.keys.map((k) => (
            <li key={k.id} className="flex flex-wrap items-center gap-3 py-2.5 text-sm"><div className="min-w-0 flex-1 basis-40"><p className="font-medium">{k.name}</p><p className="font-mono text-xs text-muted-foreground">{k.prefix}…  ·  {k.scope}  ·  created {ago(k.created)}  ·  last used {ago(k.lastUsed)}</p></div>
              <Button variant="ghost" className="text-danger" aria-label={`Revoke ${k.name}`} onClick={() => { update((w) => ({ ...w, keys: w.keys.filter((x) => x.id !== k.id) })); logActivity("revoked API key", k.name, "key"); toast("Key revoked.", { undo: () => update((w) => ({ ...w, keys: [...w.keys, k] })) }); }}><NTrash />Revoke</Button></li>
          ))}
          {!ws.keys.length && <li className="py-3 text-sm text-muted-foreground">No keys yet.</li>}
        </ul>
      </Card>
    </div>
  );
}
