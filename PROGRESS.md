# docuchat-ai PROGRESS
Done (v1): upload PDF/TXT/MD, heading-aware chunking, BM25 + local embeddings (CDN transformers.js, BM25 fallback), streaming BYOK chat (OpenAI/Anthropic/Gemini), demo mode, citations + highlights, README, MIT, QA PASS.
Done (batch 1, 1 Dec): IndexedDB library (rename/delete/folders/tags/filter/select), saved chat + Markdown export + print CSS, summary/key points/auto-FAQ, follow-ups, confidence + not-found, Stop/Regenerate/Edit&resend, source viewer w/ PDF pages, URL/paste/DOCX/CSV import, compare 2 docs, shortcuts (/, Ctrl+Enter, ?), share link (#s= gzip+base64url) + JSON backup/import.
Layout: src/lib = db, zip, docx, csv, url-import, summary, answering, share, types (all unit-tested in tests/features.test.ts); src/components = docuchat (state), library, dialogs, modal, shared-view. e2e: smoke, features, a11y (axe, chromium only).
Next: nothing planned. Possible: persist embeddings, OCR, per-folder chats.
Decisions: no new runtime deps (own ZIP reader via DecompressionStream, own CSV parser); demo mode never generates text (extractive/recorded only); chat is one history for the library (not per folder); link share carries Q&A+snippets only.
Env: NODE_ENV=production is set in shell -> `export NODE_ENV=development; npm i --include=dev`. Build: rm -rf .next out; NODE_ENV=production npm run build. e2e port 4273: kill old server with `pgrep -f "[s]erve out -l 4273" | xargs kill` (never pkill -f 'serve out' in-shell). WebKit not runnable; axe crashes headless Firefox.
Live (1 Dec, 9578612): Lighthouse mobile 92-95/100/100/100; live e2e chromium+firefox 40 pass.
Polish (1 Dec, 2nd): citation chips 44px; header-only/binary CSV rejected with message (unit+e2e); e2e 42 pass (chromium+firefox).
AI repositioning (1 Dec, v2): README/hero/meta copy only, redeployed.
