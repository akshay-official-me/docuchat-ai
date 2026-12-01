import Link from "next/link";
import { Logo } from "@/components/kit/icons";
import { ThemeToggle } from "@/components/kit/theme-toggle";
import { PLANS } from "@/lib/plans";

const FEATURES = [
  ["Every sentence checked", "Each sentence of an answer is tested against the passages it cites. Unsupported lines are flagged, not hidden."],
  ["Says “not found”", "When the documents do not contain the answer, DocuChat says so and logs the gap so you can add the missing file."],
  ["Private by design", "Documents, embeddings and chats stay in your browser. Bring your own model key and nothing passes through our servers."],
  ["Libraries, not one file", "Folders, tags, scoped questions and a compare mode across several documents."],
  ["Team controls", "Roles, activity log, usage analytics and API keys (sample data in this demo)."],
  ["Share and export", "Read-only share links, Markdown and CSV exports, JSON backup."],
] as const;
const VS = [
  ["Per-sentence evidence check", "Yes", "No", "No"],
  ["Admits when it does not know", "Yes", "Partly", "Partly"],
  ["Documents stay on your device", "Yes", "No", "No"],
  ["No per-question metering", "Yes (BYOK)", "Plan limits", "Plan limits"],
  ["Free self-hosted demo", "Yes", "No", "No"],
] as const;
const FAQ = [
  ["Is this a real product?", "It is a working portfolio demo by Akshay Kumar. The retrieval, citations, evidence check and exports are real. Accounts, team, billing and API keys are simulated and labelled as such."],
  ["Where do my files go?", "Nowhere. They are parsed and stored in your browser (IndexedDB). With your own model key, only the retrieved passages and your question go to the provider you choose."],
  ["What does demo mode do?", "Without a key it never generates text. It answers recorded questions about the sample handbook and otherwise shows the best-matching passages."],
  ["Which models work?", "OpenAI, Anthropic and Gemini with your own key."],
] as const;

export default function Landing() {
  return (
    <>
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:bg-card focus:p-3">Skip to content</a>
      <header className="mx-auto flex w-full max-w-6xl items-center gap-3 px-5 py-4">
        <Link href="/" className="serif flex items-center gap-2 text-lg font-semibold"><Logo width={28} height={28} aria-hidden />DocuChat</Link>
        <nav aria-label="Primary" className="ml-auto hidden gap-5 text-sm sm:flex"><a href="#features" className="hover:underline">Features</a><a href="#compare" className="hover:underline">Compare</a><a href="#pricing" className="hover:underline">Pricing</a><a href="#faq" className="hover:underline">FAQ</a></nav>
        <div className="ml-auto flex items-center gap-2 sm:ml-0"><ThemeToggle /><Link href="/login/" className="inline-flex min-h-11 items-center rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground">Try the demo</Link></div>
      </header>
      <main id="main" className="flex-1">
        <section className="mx-auto grid w-full max-w-6xl gap-10 px-5 pb-16 pt-10 lg:grid-cols-2 lg:items-center">
          <div>
            <p className="kicker">AI knowledge assistant · portfolio demo</p>
            <h1 className="serif mt-2 text-4xl font-semibold leading-tight sm:text-5xl">Answers from your documents, <mark className="cite">with the receipts</mark>.</h1>
            <p className="mt-4 max-w-prose text-lg text-muted-foreground">Ask policies, contracts and handbooks in plain words. Every answer cites the passage it came from, checks itself sentence by sentence, and admits when the answer is not there.</p>
            <div className="mt-6 flex flex-wrap gap-3"><Link href="/login/" className="inline-flex min-h-12 items-center rounded-lg bg-primary px-5 font-medium text-primary-foreground">Open the demo workspace</Link><a href="#features" className="inline-flex min-h-12 items-center rounded-lg border border-border px-5">See how it works</a></div>
            <p className="mt-3 text-xs text-muted-foreground">One click, no sign-up, no card. Sample data is fictional and stays in your browser.</p>
          </div>
          <div role="img" aria-label="Preview: a question about remote work stipends answered with a numbered citation and a highlighted source passage" className="rounded-2xl border border-border bg-card p-4 shadow-lg">
            <p className="ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-sm bg-primary px-4 py-2 text-sm text-primary-foreground">How much is the home-office stipend?</p>
            <div className="mt-3 rounded-xl border border-border p-3 text-sm"><p>Employees get a one-off home-office stipend of <strong>$600</strong> after probation <sup className="rounded bg-muted px-1 font-mono text-xs">1</sup>.</p>
              <p className="mt-2 flex items-center gap-2 text-xs text-accent"><span className="size-2 rounded-full bg-accent" />High confidence · 1 of 1 sentences supported</p></div>
            <div className="mt-3 rounded-lg bg-muted p-3 text-xs"><p className="mb-1 font-mono text-muted-foreground">1 · Halden-Brook-Remote-Work-Handbook.md</p><p>…a <mark className="cite">one-off stipend of $600</mark> toward home-office equipment once probation is complete…</p></div>
          </div>
        </section>
        <section id="features" className="mx-auto w-full max-w-6xl scroll-mt-16 px-5 py-12"><h2 className="serif text-3xl font-semibold">What you get</h2>
          <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{FEATURES.map(([t, d]) => <li key={t} className="rounded-xl border border-border bg-card p-5"><h3 className="serif text-lg font-semibold">{t}</h3><p className="mt-1 text-sm text-muted-foreground">{d}</p></li>)}</ul></section>
        <section id="compare" className="mx-auto w-full max-w-6xl scroll-mt-16 px-5 py-12"><h2 className="serif text-3xl font-semibold">How it compares</h2>
          <p className="mt-1 text-sm text-muted-foreground">Based on public product pages in Dec 2026; details in the repo&apos;s research notes. Categories are general: “typical PDF chat tools” are not a single product.</p>
          <div className="mt-4 overflow-x-auto"><table className="w-full min-w-[34rem] text-left text-sm"><caption className="sr-only">Feature comparison</caption><thead><tr className="border-b border-border"><th scope="col" className="py-2">Feature</th><th scope="col">DocuChat</th><th scope="col">Typical PDF chat tools</th><th scope="col">Enterprise search</th></tr></thead>
            <tbody>{VS.map(([f, ...c]) => <tr key={f} className="border-b border-border"><th scope="row" className="py-2 font-medium">{f}</th>{c.map((x, i) => <td key={i} className={i === 0 ? "font-medium text-accent" : "text-muted-foreground"}>{x}</td>)}</tr>)}</tbody></table></div></section>
        <section id="pricing" className="mx-auto w-full max-w-6xl scroll-mt-16 px-5 py-12"><h2 className="serif text-3xl font-semibold">Pricing</h2><p className="mt-1 text-sm text-muted-foreground">Illustrative plans. This demo takes no payments.</p>
          <ul className="mt-6 grid gap-4 md:grid-cols-3">{PLANS.map((p) => <li key={p.id} className="rounded-xl border border-border bg-card p-5"><h3 className="serif text-xl font-semibold">{p.name}</h3><p className="serif mt-1 text-3xl font-semibold">${p.price}<span className="text-sm font-normal text-muted-foreground"> /seat/mo</span></p><p className="mt-1 text-sm text-muted-foreground">{p.blurb}</p><ul className="mt-3 space-y-1 text-sm">{p.features.map((f) => <li key={f}>{f}</li>)}</ul></li>)}</ul></section>
        <section id="faq" className="mx-auto w-full max-w-3xl scroll-mt-16 px-5 py-12"><h2 className="serif text-3xl font-semibold">Questions</h2>
          <div className="mt-4 divide-y divide-border">{FAQ.map(([q, a]) => <details key={q} className="group py-3"><summary className="flex min-h-11 cursor-pointer items-center font-medium">{q}</summary><p className="pb-2 text-sm text-muted-foreground">{a}</p></details>)}</div></section>
        <section className="mx-auto w-full max-w-6xl px-5 pb-16"><div className="rounded-2xl bg-primary p-8 text-center text-primary-foreground"><h2 className="serif text-2xl font-semibold">See it on a real handbook in 30 seconds</h2><Link href="/login/" className="mt-4 inline-flex min-h-12 items-center rounded-lg bg-background px-5 font-medium text-foreground">Open the demo workspace</Link></div></section>
      </main>
      <footer className="border-t border-border px-5 py-6 text-center text-xs text-muted-foreground">Portfolio demo by Akshay Kumar · <a className="underline" href="https://github.com/akshay-official-me/docuchat-ai">Source</a> · Fictional sample data</footer>
    </>
  );
}
