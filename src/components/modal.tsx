"use client";
import { useEffect, useId, useRef, type ReactNode } from "react";
import { cn } from "@/lib/cn";
import { IconClose } from "@/components/kit/icons";

/** Native <dialog>: focus trap, Esc to close and inert background come from the browser. Render it only while open. */
export function Modal({ title, onClose, children, wide }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
    return () => { if (d?.open) d.close(); };
  }, []);
  return (
    <dialog ref={ref} aria-labelledby={id} onClose={onClose} onClick={(e) => { if (e.target === ref.current) onClose(); }}
      className={cn("m-auto max-h-[90dvh] w-[calc(100%-1.5rem)] overflow-y-auto rounded-xl border border-border bg-card p-0 text-foreground shadow-2xl backdrop:bg-black/50 print:hidden", wide ? "max-w-3xl" : "max-w-lg")}>
      <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-2">
        <h2 id={id} className="min-w-0 truncate text-lg font-semibold">{title}</h2>
        <button type="button" onClick={onClose} aria-label="Close dialog" className="inline-flex size-11 shrink-0 items-center justify-center rounded-lg hover:bg-muted"><IconClose /></button>
      </div>
      <div className="min-w-0 space-y-4 p-4 [overflow-wrap:anywhere]">{children}</div>
    </dialog>
  );
}
