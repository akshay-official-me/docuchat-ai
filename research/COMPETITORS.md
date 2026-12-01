# DocuChat AI: competitor research (1 Dec 2026)

Method: public product/pricing pages only. Facts marked **[verified]** were read on the page on 1 Dec 2026; **[recalled]** are from general knowledge of the product and could not be re-fetched that day (page 404 / unreachable), so treat them as approximate. Inspiration only: no brand, copy or layout is reused.

## 1. Humata: https://www.humata.ai/pricing
- Core: chat with PDFs/files, folder-level organisation, OCR (Team+), response personalisation (Team+). [verified]
- UI pattern [recalled]: split view, document on one side, chat on the other; clickable citations jump to the highlighted passage.
- Onboarding: free plan, "no credit card required", sign up then upload. [verified]
- Pricing [verified]: Free $0 (1 user, 60 pages/mo); Expert $9.99/mo (3 users, 500 pages, $0.02/extra page); Team $49/user/mo (10 users, 5,000 pages, folder/department permissions, OCR); Enterprise custom (SOC 2, SLA).
- Praise: simplicity, clean UI (their own testimonials). Complaints [recalled]: page-metered pricing is hard to predict; free tier runs out fast.

## 2. NotebookLM (Google): https://support.google.com/notebooklm/answer/16206563
- Core: a *notebook* = isolated collection of sources; Chat panel + Studio panel (reports, audio/video overviews, mind maps, flashcards/quizzes, data tables, slides). [verified]
- Organisation: auto-labels sources once a notebook has 5+; labels renamable, sources movable; notebooks cannot see each other. [verified]
- Export: reports to Docs, data tables to Sheets with citations in a second tab. [verified]
- Sharing: viewer/editor by email, link incl. chat-only view, "allow copies" switch, usage analytics once shared with 4+ people. [verified]
- Onboarding: "Create new notebook" then "Upload a source". [verified]
- Pricing: standard limits without a plan; AI Plus/Pro/Ultra raise compute limits 2x/4x/5-20x, refreshed every 5 hours with a weekly cap; no US$ figures on the help pages. [verified]
- Praise [recalled]: inline citations, generous free tier. Complaints [recalled]: sources live in Google's cloud; per-notebook isolation; opaque limits.

## 3. AskYourPDF: https://askyourpdf.com/pricing
- Core: chat with PDF/PPT/TXT/EPUB/RTF, multi-document "Knowledge Base", summariser, OCR, Chrome extension, mobile apps, website chatbot widget. [verified]
- Onboarding: "Start free". Premium/Pro need a card for a 3-day trial. [verified]
- Pricing [verified]: Free $0 (1 doc/day, 50 questions/day, 15 MB, 100 pages/doc); Premium $14.99/mo ($11.99 yearly); Pro $19.99/mo ($14.99 yearly, "most popular"); Enterprise custom.
- Complaints [recalled]: daily caps, credits system, upsell prompts.

## 4. ChatPDF: https://www.chatpdf.com (pricing page 404 on 1 Dec; tiers [recalled])
- Core: drag in a PDF, instant chat, page-number citations, folders, multi-PDF chat on Plus, shareable link. [recalled]
- UX: radically minimal: one input, one doc, answer plus page refs. Praised for speed and zero setup.
- Pricing [recalled, approximate]: free tier with a few docs/day and page/size caps; paid Plus around $5-10/mo. Complaints: tight free limits, thin organisation, no team features.

## 5. Adobe Acrobat AI Assistant: https://www.adobe.com/acrobat (feature page 404; [recalled])
- Core: summarise, ask questions with clickable citations inside the PDF viewer, multi-document, generate emails/slides from content, enterprise governance.
- Praise: lives where PDFs already live; trust/brand. Complaints: add-on price on top of the Acrobat plan, heavy UI, generic answers.

## 6. Glean: https://www.glean.com (unreachable on 1 Dec; [recalled])
- Core: enterprise search + assistant across 100+ connected apps with permission-aware answers, citations, agents, analytics for admins. Sales-led pricing.
- Complaints: heavy deployment, enterprise-only; far beyond a team that has a folder of contracts.

## Feature matrix (their tier-1 features vs DocuChat after this upgrade)
| Feature | Humata | NotebookLM | AskYourPDF | ChatPDF | Acrobat AI | DocuChat |
|---|---|---|---|---|---|---|
| Cited answers | yes | yes | partial | page refs | yes | yes, numbered + highlighted sentence |
| Per-sentence evidence check | no | no | no | no | no | **yes** (supported / weak / unsupported) |
| Says "not found" instead of guessing | n/s | n/s | n/s | n/s | n/s | **yes**, with closest passages |
| Runs fully in the browser (no upload) | no | no | no | no | no | **yes** |
| Bring your own key / no usage cap | no | no | no | no | no | **yes** |
| Folders / collections | yes | notebooks | yes | yes | yes | yes |
| Compare two documents | n/s | no | no | no | yes | yes |
| Share link / export | yes | yes | yes | yes | yes | link, Markdown, CSV, print/PDF |
| Team roles, activity log | Team+ | share roles | Enterprise | no | enterprise | roles + audit log (mock) |
| Usage analytics from own data | no | owner stats | no | no | no | yes |
| Source viewer with page jump | yes | yes | yes | yes | yes | yes |
| Command palette / shortcuts | no | no | no | no | no | yes |

## Best features adopted
1. NotebookLM-style **collections** with auto-labels and per-collection chat scope (done as Collections + scope).
2. Humata/Acrobat **split source viewer** with click-to-highlight citations (kept, plus per-sentence evidence).
3. NotebookLM **share modes** (chat-only link, copy-allowed switch) and viewer/editor roles on the Team page.
4. NotebookLM **report/export outputs**: summary, FAQ, CSV of Q&A, Markdown, print.
5. Humata/AskYourPDF **tiered plan page with usage meters** (pages, questions, seats), no payment.
6. NotebookLM admin **usage analytics**, shown here as charts of questions, confidence and top documents.

## Where we beat them
1. **Evidence, not vibes:** every answer sentence is checked against the retrieved passages and flagged, and low-confidence questions answer "not found" instead of inventing.
2. **Private by design:** parsing, chunking, embeddings and storage stay in the browser; with your own key the only network call is to your provider. None of the six can say that.
3. **No metering:** page-based and daily-cap pricing is the top complaint in this category; BYOK means cost is the user's own API bill, and the demo works with no key at all.
