"use client";
import { Fragment, useState } from "react";
import { cn } from "@/lib/cn";

/** The landing hero: one page of the sample handbook. Picking a question marks the lines it came from and puts the answer in the margin. */
const SECTIONS: { title: string; lines: string[] }[] = [
  { title: "Home office stipend", lines: ["New remote employees receive a one-time home office stipend of $600 for a desk, chair or monitor.", "After the first year, employees may claim up to $150 per year to replace or upgrade equipment.", "Receipts must be submitted within 30 days of purchase through the expense portal."] },
  { title: "Time off", lines: ["Full-time employees receive 25 days of paid vacation per year plus public holidays in their country of residence.", "Unused vacation days, up to five, can be carried over into the next calendar year.", "Sick leave is separate and unlimited, with a doctor's note required after three consecutive days."] },
  { title: "Security", lines: ["All work must be done on company-managed laptops with full-disk encryption enabled.", "Public Wi-Fi may only be used together with the company VPN.", "Lost or stolen devices must be reported to the security team within 24 hours."] },
];

type Note = { q: string; short: string; section: number; marks: number[]; answer: [string, number][] };
export const NOTES: Note[] = [
  { q: "How much is the home office stipend?", short: "Stipend", section: 0, marks: [0, 2], answer: [["A one-time $600 for a desk, chair or monitor", 1], ["Send receipts within 30 days", 2]] },
  { q: "Can I carry over unused vacation?", short: "Vacation", section: 1, marks: [1], answer: [["Yes, up to five days move into the next calendar year", 1]] },
  { q: "Can I work on public Wi-Fi?", short: "Public Wi-Fi", section: 2, marks: [1], answer: [["Only together with the company VPN", 1]] },
  { q: "What is parental leave in Germany?", short: "Parental leave", section: -1, marks: [], answer: [] },
];

const Num = ({ n }: { n: number }) => <sup className="ml-0.5 inline-flex min-w-[1.1rem] justify-center rounded-[4px] bg-primary px-1 font-sans text-[0.65rem] font-semibold leading-[1.1rem] text-primary-foreground">{n}</sup>;

/** The last word, its chip and the full stop never split across lines. */
function Cited({ text, n }: { text: string; n: number }) {
  const cut = text.lastIndexOf(" ") + 1;
  return <>{text.slice(0, cut)}<span className="whitespace-nowrap">{text.slice(cut)}<Num n={n} />.</span></>;
}

function MarginNote({ note }: { note: Note }) {
  const found = note.section >= 0;
  return (
    <div key={note.q} className={cn("rise border-l-2 pl-3", found ? "border-primary" : "border-warn")}>
      <p className="text-sm font-semibold">{note.q}</p>
      {found ? (
        <>
          <p className="serif mt-1.5 text-[0.95rem] leading-relaxed">{note.answer.map(([t, n], i) => <Fragment key={i}>{i > 0 && " "}<Cited text={t} n={n ?? 1} /></Fragment>)}</p>
          <p className="mt-1.5 text-xs text-accent">Every sentence matches a marked line.</p>
        </>
      ) : (
        <>
          <p className="serif mt-1.5 text-[0.95rem] leading-relaxed">Not found in this handbook. DocuChat says so instead of guessing.</p>
          <p className="mt-1.5 text-xs text-warn">Logged as a content gap, so someone can add the missing file.</p>
        </>
      )}
    </div>
  );
}

export function LandingSheet() {
  const [i, setI] = useState(0);
  const note = NOTES[i];
  const missing = note.section < 0;
  return (
    <div className="overflow-hidden rounded-xl border border-border bg-card shadow-[0_1px_0_var(--border),0_18px_40px_-24px_rgb(35_26_31/0.45)]">
      <div role="group" aria-label="Pick a sample question" className="flex flex-wrap items-center gap-2 border-b border-border bg-muted px-4 py-3 sm:px-8">
        <span className="mr-1 w-full text-sm font-medium sm:w-auto">Ask this page:</span>
        {NOTES.map((n, k) => (
          <button key={n.q} type="button" aria-pressed={k === i} onClick={() => setI(k)} className={cn("min-h-11 rounded-full border px-4 text-sm", k === i ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card hover:border-primary")}>{n.short}</button>
        ))}
      </div>
      <article aria-label="Sample handbook page" aria-live="polite" className="px-4 py-5 sm:px-8">
        <p className="serif flex justify-between gap-3 border-b border-border pb-2 text-xs italic text-muted-foreground"><span>Halden &amp; Brook Remote Work Handbook</span><span className="shrink-0">fictional sample</span></p>
        {missing && (
          <div className="grid gap-4 pt-4 lg:grid-cols-[minmax(0,1fr)_17rem] lg:gap-10">
            <p className="serif text-muted-foreground lg:order-first">Searched the whole handbook. No passage about parental leave, so nothing is marked.</p>
            <div className="order-first lg:order-none"><MarginNote note={note} /></div>
          </div>
        )}
        {SECTIONS.map((s, k) => {
          const here = k === note.section;
          return (
            <section key={s.title} className={cn("gap-4 pt-4 lg:grid lg:grid-cols-[minmax(0,1fr)_17rem] lg:gap-10", here ? "grid" : "hidden")}>
              <div>
                <h2 className="text-lg font-semibold">{s.title}</h2>
                <p className={cn("serif mt-1 leading-[1.8]", !here && "text-muted-foreground")}>{s.lines.map((line, l) => {
                  const m = here ? note.marks.indexOf(l) : -1;
                  return <Fragment key={l}>{m >= 0 ? <><mark className="cite">{line}</mark><Num n={m + 1} /></> : line}{" "}</Fragment>;
                })}</p>
              </div>
              <div>{here && <MarginNote note={note} />}</div>
            </section>
          );
        })}
      </article>
    </div>
  );
}
