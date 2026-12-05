"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Logo } from "@/components/kit/icons";
import * as N from "@/components/kit/nav-icons";
import { Avatar } from "@/components/kit/ui2";
import { useWS } from "@/lib/store";
import { cn } from "@/lib/cn";
import { NAV } from "./nav";

const MAIN = ["/workspace/", "/workspace/library/", "/workspace/history/", "/workspace/analytics/"];
const item = "flex min-h-16 w-full flex-col items-center justify-center gap-1 text-xs hover:bg-muted";

/** The book spine: four places you work, everything else behind "More". */
export function Spine({ path, onSearch, onSignOut }: { path: string; onSearch: () => void; onSignOut: () => void }) {
  const ws = useWS();
  const [more, setMore] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const [last, setLast] = useState(path);
  if (last !== path) { setLast(path); setMore(false); }
  useEffect(() => {
    if (!more) return;
    const off = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setMore(false); };
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setMore(false);
    document.addEventListener("mousedown", off); document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("mousedown", off); document.removeEventListener("keydown", esc); };
  }, [more]);
  const on = (h: string) => (h === "/workspace/" ? /^\/workspace(\/ask)?\/?$/.test(path) : path.startsWith(h.slice(0, -1)));
  const rest = NAV.filter((n) => !MAIN.includes(n.href));
  const inRest = rest.some((n) => on(n.href));
  return (
    <div className="flex h-full flex-col items-stretch py-3">
      <Link href="/workspace/" aria-label="DocuChat home" className="mx-auto mb-3 rounded-lg p-2"><Logo style={{ "--primary": "#a8365d", "--primary-foreground": "#fff7f9" } as React.CSSProperties} /></Link>
      <nav aria-label="Workspace">
        <ul>{NAV.filter((n) => MAIN.includes(n.href)).map((n) => (
          <li key={n.href}><Link href={n.href} aria-current={on(n.href) ? "page" : undefined} className={cn(item, on(n.href) && "bg-muted font-semibold text-primary")}><n.icon />{n.label}</Link></li>
        ))}</ul>
      </nav>
      <div ref={ref} className="relative">
        <button type="button" aria-expanded={more} onClick={() => setMore(!more)} className={cn(item, inRest && "font-semibold text-primary")}><N.NMenu />More</button>
        {more && (
          <ul aria-label="More pages" className="rise absolute left-full top-0 z-50 ml-1 w-56 rounded-xl border border-border bg-card p-1.5 shadow-2xl">
            {rest.map((n) => <li key={n.href}><Link href={n.href} aria-current={on(n.href) ? "page" : undefined} onClick={() => setMore(false)} className="flex min-h-11 items-center gap-2.5 rounded-lg px-2.5 text-sm hover:bg-muted"><n.icon />{n.label}</Link></li>)}
          </ul>
        )}
      </div>
      <button type="button" onClick={onSearch} className={cn(item, "mt-auto")}><N.NSearch />Search</button>
      <button type="button" onClick={onSignOut} title={`Sign out ${ws?.session?.name ?? ""}`} className={item}><Avatar name={ws?.session?.name ?? "?"} size={28} />Sign out</button>
    </div>
  );
}
