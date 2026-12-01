"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { SharedView } from "@/components/shared-view";
import { decodeShare, shareHash, type SharedChat } from "@/lib/share";

export default function SharePage() {
  const router = useRouter();
  const [chat, setChat] = useState<SharedChat | "bad" | null>(null);
  useEffect(() => { const h = shareHash(); (h ? decodeShare(h) : Promise.reject(new Error("none"))).then(setChat).catch(() => setChat("bad")); }, []);
  return (
    <main id="main" className="mx-auto w-full max-w-3xl flex-1 px-5 py-10">
      {chat === null ? <p role="status">Opening shared conversation…</p> : chat === "bad" ? (
        <div className="space-y-3"><h1 className="serif text-2xl font-semibold">This share link is not valid</h1><p className="text-sm text-muted-foreground">It may be cut off. Ask the sender to copy it again.</p><Link className="text-primary underline" href="/">Go to DocuChat</Link></div>
      ) : <SharedView chat={chat} onExit={() => router.push("/login/")} />}
    </main>
  );
}
