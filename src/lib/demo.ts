// Demo mode content. The sample handbook is fictional text written for this demo ("Halden & Brook" is a fictional company).
export const SAMPLE_NAME = "Halden-Brook-Remote-Work-Handbook.md";

export const SAMPLE_DOC = `# Halden & Brook Remote Work Handbook (sample document)

## Working hours
Core collaboration hours are 10:00 to 15:00 in each employee's local time zone. Outside core hours people may schedule their work flexibly, provided their manager agrees to the arrangement. Meetings should not be scheduled outside core hours without the consent of every attendee.

## Home office stipend
New remote employees receive a one-time home office stipend of $600 for a desk, chair or monitor. After the first year, employees may claim up to $150 per year to replace or upgrade equipment. Receipts must be submitted within 30 days of purchase through the expense portal.

## Internet and phone
The company reimburses up to $40 per month for home internet. Mobile phone costs are not reimbursed unless the role requires on-call availability, in which case up to $25 per month is covered.

## Travel and co-working
Employees may expense a co-working membership of up to $200 per month if their home setup is unsuitable, with prior approval from their manager. Travel to the annual team retreat is paid in full by the company, including two nights of accommodation.

## Time off
Full-time employees receive 25 days of paid vacation per year plus public holidays in their country of residence. Unused vacation days, up to five, can be carried over into the next calendar year. Sick leave is separate and unlimited, with a doctor's note required after three consecutive days.

## Security
All work must be done on company-managed laptops with full-disk encryption enabled. Public Wi-Fi may only be used together with the company VPN. Lost or stolen devices must be reported to the security team within 24 hours.

## Equipment return
When employment ends, company equipment must be returned within 14 days. The company provides a prepaid shipping label. The home office stipend is not repayable.
`;

export type RecordedAnswer = { question: string; match: string[]; answer: string; anchors: string[] };

/** Pre-recorded runs. `anchors` are phrases used to locate the cited passages in the sample doc at runtime. */
export const RECORDED: RecordedAnswer[] = [
  {
    question: "How much is the home office stipend?",
    match: ["stipend", "home office", "desk", "chair", "monitor"],
    anchors: ["one-time home office stipend of $600", "Receipts must be submitted"],
    answer: "New remote employees get a one-time home office stipend of **$600** for a desk, chair or monitor [1]. After the first year you can claim up to $150 per year to replace or upgrade equipment, and receipts must be submitted within 30 days of purchase through the expense portal [1].",
  },
  {
    question: "Can I carry over unused vacation days?",
    match: ["vacation", "carry", "holiday", "time off", "leave", "sick"],
    anchors: ["Unused vacation days, up to five"],
    answer: "Yes, but only up to **five** unused vacation days can be carried into the next calendar year [1]. Full-time employees receive 25 paid vacation days per year plus public holidays, and sick leave is separate [1].",
  },
  {
    question: "What are the rules for using public Wi-Fi?",
    match: ["wifi", "wi-fi", "public", "vpn", "security", "laptop", "encrypt"],
    anchors: ["Public Wi-Fi may only be used together with the company VPN", "report"],
    answer: "Public Wi-Fi may only be used **together with the company VPN** [1]. Work must be done on company-managed laptops with full-disk encryption, and lost or stolen devices must be reported to the security team within 24 hours [1].",
  },
  {
    question: "Does the company pay for internet?",
    match: ["internet", "phone", "mobile", "reimburse", "broadband"],
    anchors: ["reimburses up to $40 per month for home internet"],
    answer: "Yes — up to **$40 per month** for home internet [1]. Mobile phone costs are only covered ($25/month) when the role requires on-call availability [1].",
  },
];
export const SUGGESTED = RECORDED.map((r) => r.question);

export function findRecorded(q: string): RecordedAnswer | undefined {
  const ql = q.toLowerCase().replace(/[^a-z0-9 ]/g, "");
  const exact = RECORDED.find((r) => r.question.toLowerCase().replace(/[^a-z0-9 ]/g, "") === ql);
  if (exact) return exact;
  let best: RecordedAnswer | undefined, bestN = 0;
  for (const r of RECORDED) {
    const n = r.match.filter((m) => ql.includes(m.replace(/[^a-z0-9 ]/g, ""))).length;
    if (n > bestN) { best = r; bestN = n; }
  }
  return best;
}
