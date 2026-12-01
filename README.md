# DocuChat AI — chat with your documents

Upload a PDF, TXT or Markdown file, ask questions in plain English, and get **streamed answers with numbered citations** and the supporting passages **highlighted** in the source text. Parsing, chunking and retrieval run **in your browser** — there is no backend and no server cost.

**Live demo:** https://docuchat-ai.pages.dev · **Source:** https://github.com/akshay-official-me/docuchat-ai

**Lighthouse (mobile, live build, 1 Dec 2026):** Performance 94–97 (3 runs) · Accessibility 100 · Best Practices 96–100 · SEO 100.

| Light | Dark |
|---|---|
| ![DocuChat light](docs/screenshot-light.png) | ![DocuChat dark](docs/screenshot-dark.png) |

## The problem
Long documents (policies, contracts, manuals) are slow to search and hard to trust when an AI summarises them. DocuChat answers only from the text you give it, shows exactly where each claim comes from, and says so when the document doesn't contain the answer.

## Features
- **Upload PDF / TXT / MD** (drag & drop, multiple files, up to 15 MB each); PDFs parsed locally with pdf.js, page numbers kept as citations.
- **Hybrid retrieval in the browser:** heading-aware chunking → BM25 keyword search fused (reciprocal-rank fusion) with semantic search from local embeddings (`all-MiniLM-L6-v2` via transformers.js, ~23 MB downloaded once from a CDN and cached). Falls back to BM25 automatically if the model can't load.
- **Streaming answers with citations** `[1] [2]`; click a number to jump to the source, where the evidence sentences are highlighted.
- **Two AI modes**
  - **Demo mode** — no key, no cost: loads a sample handbook and replays *pre-recorded* answers (clearly labelled). Uploaded documents in demo mode return the most relevant passages only, not generated answers.
  - **Use your own key** — OpenAI, Anthropic or Gemini. The key lives only in this tab's memory, is never stored or logged, and is sent only to the provider you choose.
- Prompt-injection aware: document text is passed as untrusted data and the model is told to ignore instructions inside it. Answers render through a tiny safe renderer (no HTML injection).
- Responsive, light/dark, keyboard accessible (skip link, labelled controls, focus rings, reduced-motion).

## How it works
Files are parsed and split into heading-aware passages in your browser. A question is matched against them with keyword (BM25) and optional local semantic search, the top passages are sent to the answer step (recorded demo answers, or your own provider key), and the reply streams back with numbered citations that jump to highlighted source text.

## Architecture
```mermaid
flowchart LR
  U[User] -->|upload| P[Parse: pdf.js / text]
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
Next.js (App Router, static export) · TypeScript · Tailwind CSS 4 · pdf.js · transformers.js · Vitest · Playwright (Chromium + Firefox) · GitHub Actions · Cloudflare Pages.

## Run locally
```bash
npm install
npm run dev          # http://localhost:3000
npm run lint && npm test && NODE_ENV=production npm run build && npm run e2e
```
Static output is written to `out/` and can be hosted anywhere (`npx wrangler pages deploy out`).

## Privacy
Your document text and API key never go to any server of mine (there is none). The only third-party requests are: your chosen AI provider (own-key mode), and on first use of semantic search `cdn.jsdelivr.net` (pinned transformers.js 3.7.2) and `huggingface.co` (the ~23 MB open embedding model). Untick "Semantic search" to avoid both. A strict CSP in `public/_headers` limits connections to these hosts.

## Honest notes
- **BYOK path untested with a live key.** The own-key mode is covered by mocked-provider tests only; it has not been run against a real provider key.
- The sample handbook is fictional text written for this demo ("Example Co" is not a real company). Demo answers are pre-recorded, not live model output.
- Tested in Chromium and Firefox; Safari/WebKit was not tested (browser could not run on the build host).
- Scanned (image-only) PDFs are not supported — there is no OCR.
- Calls to OpenAI/Anthropic/Gemini go straight from your browser; usage is billed to your own key. Anthropic requests use its browser-access header.
- Retrieval quality on very large documents is limited by in-browser memory; this is a demo, not a vector database.

---
**Built by Akshay Kumar — available for freelance AI & full-stack projects.** Profiles: _links to be added_. MIT licensed.
