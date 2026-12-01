# docuchat-ai PROGRESS
Done: app complete (upload PDF/TXT/MD, heading-aware chunking, BM25 + local embeddings via CDN transformers.js w/ fallback, streaming BYOK chat for OpenAI/Anthropic/Gemini, demo mode w/ recorded answers, citations + highlights), 15 unit tests, 3 Playwright tests, README, MIT, screenshots.
Next: QA re-run of live site. QA PASS (QA.md). Build: clean .next, NODE_ENV=production npm run build (dev env breaks /_global-error prerender).
Decisions: embeddings loaded from jsDelivr at runtime (keeps bundle small; BM25 fallback); key in memory only; recorded demo answers anchored by phrases found in sample doc.
Env: NODE_ENV=production is set in shell -> `export NODE_ENV=development; npm i --include=dev`.
Live QA fixes (1 Dec): 360px overflow (min-w-0, overflow-wrap), singular passage, 32px tap targets; e2e overflow test added. Playwright reuses a stale :4173 server: pkill -f 'serve out' before e2e after rebuilding.
Polish (1 Dec): semantic checkbox 24px with 44px label hit area (e2e asserts); SEO/OG/icon/robots/sitemap; Chromium+Firefox e2e (WebKit not possible on host); e2e port 4273. Live Lighthouse mobile 94-97/100/96-100/100.
