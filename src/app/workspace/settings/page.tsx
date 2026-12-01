"use client";
import { useState } from "react";
import { Button, Card } from "@/components/kit/ui";
import { AIModePanel } from "@/components/kit/ai-mode-panel";
import { PageHeader, Skeleton, field } from "@/components/kit/ui2";
import { download } from "@/components/dialogs";
import { useToast } from "@/components/app/toast";
import { logActivity, update, wipeWorkspace, useWS, type Settings } from "@/lib/store";
import { useWorkspace } from "@/lib/workspace";
import { useRouter } from "next/navigation";

function Switch({ id, label, hint, on, set }: { id: string; label: string; hint: string; on: boolean; set: (v: boolean) => void }) {
  return (
    <div className="flex items-start justify-between gap-4 py-2"><div><label htmlFor={id} className="text-sm font-medium">{label}</label><p id={`${id}-h`} className="text-xs text-muted-foreground">{hint}</p></div>
      <button id={id} type="button" role="switch" aria-checked={on} aria-describedby={`${id}-h`} onClick={() => set(!on)} className="relative -my-1.5 inline-flex min-h-11 min-w-14 shrink-0 items-center justify-center"><span className={`h-7 w-12 rounded-full border-2 transition-colors ${on ? "border-primary bg-primary" : "border-foreground/40 bg-muted"}`}><span className={`absolute top-1/2 size-5 -translate-y-1/2 rounded-full bg-card shadow transition-all ${on ? "left-[calc(50%+4px)]" : "left-[calc(50%-20px)]"}`} /></span></button></div>
  );
}

export default function SettingsPage() {
  const ws = useWS();
  const w = useWorkspace();
  const router = useRouter();
  const { toast } = useToast();
  const [confirm, setConfirm] = useState("");
  const [name, setName] = useState<string | null>(null);
  if (!ws) return <Skeleton className="h-64" />;
  const s = ws.settings;
  const set = <K extends keyof Settings>(k: K, v: Settings[K], label: string) => { update((x) => ({ ...x, settings: { ...x.settings, [k]: v } })); logActivity("changed setting", label, "settings"); toast("Saved."); };
  return (
    <div className="max-w-3xl">
      <PageHeader title="Settings" sub="Saved automatically in this browser." />
      <div className="space-y-6">
        <Card className="space-y-3"><h2 className="serif text-lg font-semibold">Workspace</h2>
          <div><label htmlFor="ws-name" className="block text-xs font-medium text-muted-foreground">Workspace name</label>
            <div className="flex gap-2"><input id="ws-name" value={name ?? s.workspace} onChange={(e) => setName(e.target.value)} className={field} /><Button variant="outline" disabled={name === null || !name.trim() || name === s.workspace} onClick={() => { set("workspace", name!.trim(), "workspace name"); setName(null); }}>Save</Button></div></div>
          <p className="text-xs text-muted-foreground">Signed in as {ws.session!.name} ({ws.session!.email}), role {ws.session!.role}. Demo account.</p></Card>
        <section id="ai" className="space-y-3 scroll-mt-20"><h2 className="serif text-lg font-semibold">AI</h2><AIModePanel />
          <Card className="divide-y divide-border !py-2">
            <div className="py-3"><label htmlFor="style" className="text-sm font-medium">Answer depth</label><p className="text-xs text-muted-foreground">Concise retrieves 4 passages per question, detailed retrieves 6.</p>
              <select id="style" value={s.answerStyle} onChange={(e) => set("answerStyle", e.target.value as Settings["answerStyle"], "answer depth")} className={field + " mt-2 !w-48"}><option value="concise">Concise</option><option value="detailed">Detailed</option></select></div>
            <Switch id="sw-ev" label="Show the answer evidence check" hint="Per-sentence support check under each answer." on={s.showEvidence} set={(v) => set("showEvidence", v, "evidence check")} />
            <Switch id="sw-sem" label="Semantic search" hint="Embeds passages in your browser (about 23 MB model, downloaded once). Off uses keyword search." on={s.semantic} set={(v) => set("semantic", v, "semantic search")} /></Card></section>
        <Card className="divide-y divide-border !py-2"><h2 className="serif py-2 text-lg font-semibold">Notifications</h2>
          <Switch id="sw-dig" label="Weekly digest" hint="Preference only: this demo sends no email." on={s.digest} set={(v) => set("digest", v, "weekly digest")} />
          <Switch id="sw-nf" label="Alert me when a question has no answer" hint="Adds a notification so you can add the missing document." on={s.alertNotFound} set={(v) => set("alertNotFound", v, "no-answer alerts")} /></Card>
        <Card className="space-y-3"><h2 className="serif text-lg font-semibold">Data and privacy</h2>
          <div><label htmlFor="ret" className="text-sm font-medium">Keep question history for</label><p className="text-xs text-muted-foreground">Older questions are removed from History the next time the workspace opens.</p>
            <select id="ret" value={s.retentionDays} onChange={(e) => set("retentionDays", Number(e.target.value), "retention")} className={field + " mt-2 !w-48"}><option value={30}>30 days</option><option value={90}>90 days</option><option value={365}>1 year</option><option value={0}>Forever</option></select></div>
          <div className="flex flex-wrap gap-2"><Button variant="outline" onClick={() => w.setModal({ k: "share" })}>Back up or restore</Button>
            <Button variant="outline" onClick={() => { download("docuchat-workspace.json", JSON.stringify({ settings: ws.settings, members: ws.members, activity: ws.activity }, null, 2), "application/json"); toast("Workspace metadata downloaded."); }}>Export settings and logs</Button></div></Card>
        <Card className="space-y-3 border-danger/60"><h2 className="serif text-lg font-semibold text-danger">Delete everything</h2>
          <p className="text-sm text-muted-foreground">Removes documents, saved embeddings, chats, team, logs and settings from this browser. It cannot be undone. Type <strong>delete</strong> to confirm.</p>
          <div className="flex gap-2"><label htmlFor="del" className="sr-only">Type delete to confirm</label><input id="del" value={confirm} onChange={(e) => setConfirm(e.target.value)} className={field + " !w-48"} autoComplete="off" />
            <Button variant="outline" className="text-danger" disabled={confirm.trim().toLowerCase() !== "delete"} onClick={async () => { await w.wipeAll(); wipeWorkspace(); toast("Everything was deleted from this browser."); router.push("/"); }}>Delete all data</Button></div></Card>
      </div>
    </div>
  );
}
