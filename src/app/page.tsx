import Link from "next/link";
import { Logo } from "@/components/kit/icons";
import { ThemeToggle } from "@/components/kit/theme-toggle";
import { LandingSheet } from "@/components/landing-sheet";
import { PLANS } from "@/lib/plans";

const link = "underline decoration-1 underline-offset-4 hover:decoration-2";
const row = "grid gap-x-10 gap-y-3 border-t border-border py-10 lg:grid-cols-[minmax(0,1fr)_17rem]";
const aside = "border-l-2 border-border pl-3 text-sm text-muted-foreground";

export default function Landing() {
  return (
    <>
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:bg-card focus:p-3">Skip to content</a>
      <header className="mx-auto flex w-full max-w-5xl items-center gap-3 px-4 py-3">
        <Link href="/" className="serif flex items-center gap-2 text-lg font-semibold"><Logo width={28} height={28} aria-hidden />DocuChat</Link>
        <div className="ml-auto flex items-center gap-2">
          <ThemeToggle />
          <Link href="/login/" className="inline-flex min-h-11 items-center whitespace-nowrap rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground">Open<span className="hidden sm:inline">&nbsp;the</span>&nbsp;demo<span className="hidden sm:inline">&nbsp;workspace</span></Link>
        </div>
      </header>
      <main id="main" className="mx-auto w-full max-w-5xl flex-1 px-4">
        <section aria-labelledby="title" className="pb-10 pt-3">
          <h1 id="title" className="serif text-balance text-3xl font-semibold leading-tight sm:text-4xl">Ask your handbook. Read the line it came from.</h1>
          <p className="mb-4 mt-2 max-w-2xl text-muted-foreground">DocuChat answers from your own policies and manuals, marks the passage beside each answer, and tells you when the files do not say.</p>
          <LandingSheet />
          <p className="mt-4 text-sm text-muted-foreground">The real workspace has three documents already loaded. <Link href="/login/" className={link + " inline-flex min-h-11 items-center font-medium text-primary"}>Open the demo workspace</Link></p>
        </section>

        <section aria-labelledby="desk" className={row}>
          <div className="max-w-2xl space-y-4 leading-relaxed">
            <h2 id="desk" className="serif text-2xl font-semibold">Your files stay on your desk</h2>
            <p>PDF, DOCX, CSV, text and Markdown files are read and stored in your browser. With your own OpenAI, Anthropic or Gemini key, only your question and the passages found for it go to that provider.</p>
            <p>Put documents into collections, ask one collection at a time, or compare two files. Send a read-only link, or export the questions and answers as Markdown or CSV.</p>
            <p>Each sentence of an answer is tested against the passage it cites. A weak or unsupported sentence is flagged where you can see it.</p>
          </div>
          <div className={aside}>
            <p className="font-medium text-foreground">Free plans elsewhere are metered</p>
            <p className="mt-1">As published on 1 Dec 2026: <a className={link} href="https://www.humata.ai/pricing">Humata</a> allows 60 pages a month; <a className={link} href="https://askyourpdf.com/pricing">AskYourPDF</a> allows 1 document and 50 questions a day. This demo does not meter pages or questions.</p>
          </div>
        </section>

        <section aria-labelledby="plans" className={row}>
          <div className="max-w-2xl">
            <h2 id="plans" className="serif text-2xl font-semibold">What it would cost</h2>
            <dl className="mt-3 divide-y divide-border">
              {PLANS.map((p) => (
                <div key={p.id} className="flex flex-wrap items-baseline justify-between gap-x-4 py-3">
                  <dt className="serif text-lg font-semibold">{p.name}</dt>
                  <dd className="font-medium">{p.price ? `$${p.price} a seat each month` : "Free"}</dd>
                  <dd className="w-full text-sm text-muted-foreground">Up to {p.seats} {p.seats === 1 ? "seat" : "seats"}, {p.docs.toLocaleString("en-US")} documents and {p.questions.toLocaleString("en-US")} questions.</dd>
                </div>
              ))}
            </dl>
          </div>
          <p className={aside}>Illustrative prices. This demo takes no payments and enforces no plan limits.</p>
        </section>

        <section aria-labelledby="colophon" className={row}>
          <div className="max-w-2xl space-y-3 leading-relaxed">
            <h2 id="colophon" className="serif text-2xl font-semibold">About this demo</h2>
            <p>A working portfolio project by Akshay Kumar. Search, citations, the sentence check and exports are real. Accounts, team, billing and API keys are simulated and labelled.</p>
            <p>Without a model key it never writes new text: it replays recorded answers about the sample handbook, or shows you the closest passages.</p>
          </div>
        </section>
      </main>
      <footer className="border-t border-border px-4 py-6 text-center text-xs text-muted-foreground">Portfolio demo by <a className="inline-flex min-h-11 items-center underline" href="https://akshay.ceo/" target="_blank" rel="noopener">Akshay Kumar</a> · <a className="underline" href="https://github.com/akshay-official-me/docuchat-ai">Source</a> · Fictional sample data</footer>
    </>
  );
}
