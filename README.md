# DocuChat AI — an AI knowledge assistant for your documents

**Teams lose hours searching policies, contracts and manuals. DocuChat is a RAG-based AI assistant that answers from your own documents, cites every claim and admits when the answer is not there.** A built portfolio demo of the knowledge-assistant building block of a custom business AI system, by Akshay Kumar (AI engineer).

Build a private document library (PDF, Word, CSV, web pages, TXT, Markdown), ask questions in plain English, and get **streamed answers with numbered citations** and the supporting passages **highlighted** in the source text. Parsing, chunking and retrieval run **in your browser** — there is no backend and no server cost.

**Live demo:** https://docuchat-ai.pages.dev · **Source:** https://github.com/akshay-official-me/docuchat-ai

**Lighthouse (mobile, live build, 1 Dec 2026, after the feature batch):** Performance 92–95 (3 runs) · Accessibility 100 · Best Practices 100 · SEO 100.

| Reading room, light | Reading room, dark |
|---|---|
| ![DocuChat light](docs/screenshot-light.png) | ![DocuChat dark](docs/screenshot-dark.png) |

![Summary, key points and auto-FAQ](docs/screenshot-summary.png)

## The app: a reading room
Landing page and a one-click demo that opens with three sample documents already shelved and a few answered questions (made by the same demo-mode rules the ask box uses). The home screen is the reading room: document shelf, ask box, answers with sources in the margin. A narrow spine holds **Ask, Library, History, Analytics**, with Activity log, Team, Integrations, Usage & billing and Settings under More, plus Notifications, plus a ⌘K palette, toasts, skeleton/empty/error states, light/dark and 360px layouts.
- Library: search, folder/tag filters, sort, bulk move/include/delete with undo, CSV export, document detail page.
- Analytics: daily volume, answer confidence mix, top documents, per-person usage and unanswered-question gaps, drawn as SVG with a "Show the numbers" table.
- **Simulated on purpose (labelled in the UI):** sign-in, team and roles, API keys, billing/plans/invoices, seeded 28-day usage history. No server, no payments, no real emails.
- **Real:** retrieval, citations, per-sentence evidence check, streaming BYOK answers, exports, share links, backup, in-browser storage.
- Competitor research behind the feature set: [research/COMPETITORS.md](research/COMPETITORS.md). Sample documents are fictional (Halden & Brook).
- Tests: `npm test` (60 unit), `npx playwright test` (routes, demo preload, ask, palette, 360px, axe on every page in light and dark).

## The problem
Staff spend hours searching and re-reading long documents (policies, contracts, manuals) are slow to search and hard to trust when an AI summarises them. DocuChat answers only from the text you give it, shows exactly where each claim comes from, and says so when the document doesn't contain the answer.

## Features
**Library**
- **Multi-document library saved in your browser** (IndexedDB): rename, delete, folders and tags, filter by name/folder/tag, and **ask across only the documents you tick**.
- **Imports, all parsed client-side:** PDF (pdf.js, page numbers kept), **DOCX** (tiny built-in ZIP reader, no dependency), **CSV** (each row becomes a searchable line), TXT/MD, **web pages by URL** (fetched by your browser where the site allows CORS; otherwise a clear message and a **paste-text** fallback) and pasted text. Up to 15 MB per file.
- **Per-document Summary, key points and auto-FAQ.** With your own key the model writes them; in demo mode they are *extractive* (highest-scoring sentences, one point per section) and labelled as such. FAQ items can be sent straight to the chat.

**Chat**
- **Chat history saved locally** and restored on reload; **export as Markdown**, **print / save as PDF** (print stylesheet), and **share**: a read-only link (the conversation is compressed into the URL hash, no backend) or a self-contained JSON backup you can import elsewhere.
- **Streaming answers with citations** `[1] [2]`; click a number to jump to the source, with the evidence highlighted. **Stop**, **Regenerate** and **Edit & resend** a question.
- **Source passage viewer**: open the cited passage in its document, with PDF page navigation and the evidence highlighted.
- **Retrieval-confidence indicator** (share of your question's terms found in the top passages) and an explicit **"Not found in the selected documents"** instead of a guess when retrieval is weak — in demo mode no answer is made up.
- **Suggested follow-up questions** after each answer (AI-suggested with a key; from the document outline in demo mode).
- **Compare two documents**: retrieves from each separately and answers side by side (AI-written with a key; quoted sentences plus shared terms in demo mode).
- **Keyboard shortcuts**: `/` focus the question box, `Ctrl/⌘+Enter` send, `?` help.

**Under the hood**
- **Hybrid retrieval in the browser:** heading-aware chunking → BM25 fused (reciprocal-rank fusion) with optional local embeddings (`all-MiniLM-L6-v2` via transformers.js, loaded from jsDelivr on first use; falls back to BM25).
- **Two AI modes.** *Demo mode* (no key, no cost): sample handbook with *pre-recorded* answers (labelled); on your own documents it returns **extractive** answers — sentences quoted from the document with citations, never generated text. *Use your own key* — OpenAI, Anthropic or Gemini; the key lives only in this tab's memory and goes only to the provider you pick.
- Prompt-injection aware (document text is untrusted data; safe answer renderer, no HTML injection). Responsive, light/dark, keyboard accessible, 44 px touch targets, axe-clean.
- **Answer evidence.** Under each answer, an expandable panel checks every sentence against the retrieved passages and labels it Supported, Weak overlap or No matching passage, with the best-matching passage sentence. It is a **heuristic word-overlap check** (stemmed content words; a figure missing from the passage caps a sentence at Weak; a citation pointing at a non-matching passage is flagged). It is not a model probability, and a "supported" sentence can still be wrong.
- **Saved embeddings.** Passage vectors are stored in IndexedDB (keyed by passage id, text hash and model name), so reopening a document skips re-embedding it. The question itself is still embedded, which loads the model from the browser cache.
- **Getting-started pill.** A small "Guide" button with four steps that tick from what you actually do; "Hide guide" is remembered in this browser.
- **Chat scope.** When documents are filed in folders, a toggle limits questions to one folder (or all). The chat history stays one shared thread; it is not split per folder.

## How it works
Files are parsed and split into heading-aware passages in your browser. A question is matched against them with keyword (BM25) and optional local semantic search, the top passages are sent to the answer step (recorded demo answers, or your own provider key), and the reply streams back with numbered citations that jump to highlighted source text.

## Architecture
```mermaid
flowchart LR
  U[User] -->|upload| P
  P --> S[(IndexedDB library + chat)][Parse: pdf.js / DOCX / CSV / text / URL]
  P --> C[Heading-aware chunker]
  C --> B[BM25 index]
  C --> E[Local embeddings\ntransformers.js]
  Q[Question] --> R[Hybrid retrieval\nBM25 + cosine, RRF]
  B --> R
  E --> R
  R -->|top passages| L{AI mode}
  L -->|Demo| D[Recorded answer + real sources]
  L -->|Own key| A[OpenAI / Anthropic / Gemini\ndirect from browser, streaming]
  D --> V[Answer + citations + highlights]
  A --> V
```

## Tech stack
Next.js (App Router, static export) · TypeScript · Tailwind CSS 4 · pdf.js · transformers.js · Vitest (unit, fake-indexeddb) · Playwright (Chromium + Firefox e2e) · axe-core · GitHub Actions · Cloudflare Pages.

## Run locally
```bash
npm install
npm run dev          # http://localhost:3000
npm run lint && npm test && NODE_ENV=production npm run build && npm run e2e
```
Static output is written to `out/` and can be hosted anywhere (`npx wrangler pages deploy out`).

## Privacy
Your documents and chat are stored only in this browser (IndexedDB); "Delete all saved data" wipes them. The site's Content-Security-Policy allows `https:` connections so that URL import can reach arbitrary pages; the app has no backend and never sends your text anywhere except as described below. Your document text and API key never go to any server of mine (there is none). The only third-party requests are: your chosen AI provider (own-key mode), and on first use of semantic search `cdn.jsdelivr.net` (pinned transformers.js 3.7.2) and `huggingface.co` (the ~23 MB open embedding model). Untick "Semantic search" to avoid both. A strict CSP in `public/_headers` limits connections to these hosts.

## Honest notes
- **BYOK path untested with a live key.** The own-key mode is covered by mocked-provider tests only; it has not been run against a real provider key.
- Share links carry the Q&A text and cited snippets (not whole documents) in the URL; anyone with the link can read it, and very long chats exceed link limits (use the JSON export). URL import only works for sites that allow cross-origin reads; there is deliberately no third-party proxy.
- Demo-mode confidence and "not found" are lexical heuristics (question terms found in the top passages), not a calibrated probability; follow-ups, summaries and comparisons in demo mode are extractive and labelled.
- axe-core runs in Chromium only (it crashes headless Firefox on the build host); WebKit untested.
- The sample handbook is fictional text written for this demo ("Example Co" is not a real company). Recorded demo answers are not live model output.
- Tested in Chromium and Firefox; Safari/WebKit was not tested (browser could not run on the build host).
- Scanned (image-only) PDFs are not supported — there is no OCR. Not added in this release: it would need a ~10 MB+ OCR engine and language data fetched at runtime (a new third-party dependency and CSP host), which the no-new-runtime-deps rule rules out.
- The evidence panel and the saved-embeddings reuse are checked with unit tests and e2e against a stubbed embedder; the real 23 MB model path was not re-run in CI.
- Calls to OpenAI/Anthropic/Gemini go straight from your browser; usage is billed to your own key. Anthropic requests use its browser-access header.
- Retrieval quality on very large documents is limited by in-browser memory; this is a demo, not a vector database.

---
**Built by [Akshay Kumar](https://akshay.ceo/) — available for freelance AI & full-stack projects.** MIT licensed. Case study: [akshay.ceo/works/docuchat-ai](https://akshay.ceo/works/docuchat-ai/).

## Auto-deploy

Every push to `main` runs lint, tests, build and browser tests in [GitHub Actions](https://github.com/akshay-official-me/docuchat-ai/actions). If all pass, the build is deployed to https://docuchat-ai.pages.dev (Cloudflare Pages).
