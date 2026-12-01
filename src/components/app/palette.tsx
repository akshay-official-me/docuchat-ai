"use client";
import { useRouter } from "next/navigation";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { NAV } from "./nav";
import { useWorkspace } from "@/lib/workspace";
import { useToast } from "./toast";
import { cn } from "@/lib/cn";

type Cmd = { id: string; label: string; hint: string; run: () => void };

/** ⌘K command palette on a native <dialog>: type to filter, ↑↓ to move, Enter to run, Esc to close. Pages, actions and documents. */
export function Palette({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const ref = useRef<HTMLDialogElement>(null);
  const { docs, setModal, loadSamples, ask, ai } = useWorkspace();
  const { toast } = useToast();
  const [q, setQ] = useState("");
  const [i, setI] = useState(0);
  const lid = useId();
  useEffect(() => { const d = ref.current; if (d && !d.open) d.showModal(); return () => { if (d?.open) d.close(); }; }, []);
  const go = (href: string) => () => router.push(href);
  const cmds = useMemo<Cmd[]>(() => [
    ...NAV.map((n) => ({ id: n.href, label: `Go to ${n.label}`, hint: "Page", run: go(n.href) })),
    { id: "ask-new", label: q.trim() ? `Ask: “${q.trim()}”` : "Ask a question…", hint: "Action", run: () => { if (q.trim()) { router.push("/workspace/ask/"); void ask(q.trim()); } else router.push("/workspace/ask/"); } },
    { id: "upload", label: "Add documents", hint: "Action", run: go("/workspace/library/?add=1") },
    { id: "import", label: "Import a web page or pasted text", hint: "Action", run: () => setModal({ k: "import" }) },
    { id: "samples", label: "Load the three sample documents", hint: "Action", run: () => { void loadSamples().then((n) => toast(n ? `Added ${n} sample document${n === 1 ? "" : "s"}.` : "Sample documents are already in the library.")); } },
    { id: "share", label: "Share or back up this chat", hint: "Action", run: () => setModal({ k: "share" }) },
    { id: "keys", label: "Keyboard shortcuts", hint: "Help", run: () => setModal({ k: "help" }) },
    { id: "theme", label: "Toggle light / dark", hint: "Action", run: () => { const d = document.documentElement; const on = !d.classList.contains("dark"); d.classList.toggle("dark", on); try { localStorage.setItem("theme", on ? "dark" : "light"); } catch { /* private mode */ } } },
    { id: "ai", label: `AI mode: ${ai.mode === "demo" ? "Demo (switch in Settings)" : "Own key"}`, hint: "Settings", run: go("/workspace/settings/#ai") },
    ...docs.map((d) => ({ id: d.id, label: d.name, hint: "Document", run: go(`/workspace/library/doc/?id=${encodeURIComponent(d.id)}`) })),
    // eslint-disable-next-line react-hooks/exhaustive-deps
  ], [docs, q, ai.mode]);
  const shown = cmds.filter((c) => c.id === "ask-new" || c.label.toLowerCase().includes(q.trim().toLowerCase())).slice(0, 9);
  const at = Math.min(i, shown.length - 1);
  const exec = (c?: Cmd) => { if (!c) return; onClose(); c.run(); };
  return (
    <dialog ref={ref} aria-label="Command palette" onClose={onClose} onClick={(e) => { if (e.target === ref.current) onClose(); }} className="mx-auto mt-[12vh] w-[calc(100%-1.5rem)] max-w-xl rounded-xl border border-border bg-card p-0 text-foreground shadow-2xl backdrop:bg-black/50 print:hidden">
      <div className="border-b border-border p-2">
        <label htmlFor={`${lid}-in`} className="sr-only">Type a command or search</label>
        <input id={`${lid}-in`} autoFocus value={q} role="combobox" aria-expanded aria-controls={lid} aria-activedescendant={shown[at] ? `${lid}-${at}` : undefined} placeholder="Type a command, page or document name…" autoComplete="off"
          onChange={(e) => { setQ(e.target.value); setI(0); }}
          onKeyDown={(e) => { if (e.key === "ArrowDown") { e.preventDefault(); setI((at + 1) % shown.length); } else if (e.key === "ArrowUp") { e.preventDefault(); setI((at - 1 + shown.length) % shown.length); } else if (e.key === "Enter") { e.preventDefault(); exec(shown[at]); } }}
          className="min-h-11 w-full bg-transparent px-3 text-base outline-none" />
      </div>
      <ul id={lid} role="listbox" aria-label="Commands" className="max-h-80 overflow-y-auto p-1.5">
        {shown.map((c, n) => (
          <li key={c.id} id={`${lid}-${n}`} role="option" aria-selected={n === at} onMouseMove={() => setI(n)} onClick={() => exec(c)} className={cn("flex min-h-11 cursor-pointer items-center gap-3 rounded-lg px-3 text-sm", n === at && "bg-primary/10")}>
            <span className="min-w-0 flex-1 truncate">{c.label}</span><span className="kicker">{c.hint}</span>
          </li>
        ))}
        {!shown.length && <li className="p-4 text-sm text-muted-foreground">Nothing matches “{q}”.</li>}
      </ul>
      <p className="border-t border-border px-3 py-2 text-xs text-muted-foreground">↑↓ move · Enter run · Esc close · shortcuts: g then o/a/l/h/n/s</p>
    </dialog>
  );
}
