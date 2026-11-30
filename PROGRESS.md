# docuchat-ai PROGRESS
Done: app complete (upload PDF/TXT/MD, heading-aware chunking, BM25 + local embeddings via CDN transformers.js w/ fallback, streaming BYOK chat for OpenAI/Anthropic/Gemini, demo mode w/ recorded answers, citations + highlights), 15 unit tests, 3 Playwright tests, README, MIT, screenshots.
Next: live URL in README; manual 360px pass. QA PASS (QA.md). Build: clean .next, NODE_ENV=production npm run build (dev env breaks /_global-error prerender).
Decisions: embeddings loaded from jsDelivr at runtime (keeps bundle small; BM25 fallback); key in memory only; recorded demo answers anchored by phrases found in sample doc.
Env: NODE_ENV=production is set in shell -> `export NODE_ENV=development; npm i --include=dev`.
