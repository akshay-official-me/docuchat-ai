# QA — docuchat-ai (commit e38bf93)

**Verdict: PASS** (no blockers; 6 non-blocking fixes below). Reviewed 2026-11-30.

## Gates
| Check | Result |
|---|---|
| `npm run lint` | pass |
| `npm test` | 15/15 pass |
| `npm run build` | **pass with `NODE_ENV=production`**; fails with `NODE_ENV=development` (see #1) |
| `npm run e2e` (3 Playwright: demo cited answer + highlight, upload TXT + extractive fallback, theme toggle + BYOK note) | 3/3 pass |
| `npm audit --omit=dev` | 0 vulnerabilities |
| Secrets in git history / tree | none found (searched `sk-…`, `AIza…`) |

## Security review
- Key handling: OK. Key lives only in the zustand/in-memory store (`ai-mode-panel.tsx:42`, `type=password`, `autoComplete=off`); no persist, no localStorage use except the theme, no `console.*` in src. Key appears only in request headers (`llm.ts:20,29,39`); error text shows provider body only (`llm.ts:78`).
- BYOK request construction verified by code + `tests/llm.test.ts` (OpenAI Bearer, Anthropic x-api-key + browser-access header, Gemini x-goog-api-key header, not in URL). 401/403 give "check your API key" (`llm.ts:78`). **A real call with a bad or real key was not run (no key).**
- XSS: OK. `answer.tsx` renders only React text nodes, `<strong>` and numbered buttons; no `dangerouslySetInnerHTML`. `Passage` marks are text children.
- Prompt injection: reasonable (system rule + delimited sources, `prompt.ts:3-4,13`); not a hard guarantee. Output is text-only so impact is limited to answer quality.

## Findings
1. **Low (process)** — build fails under `NODE_ENV=development` (`/_global-error` prerender "useContext of null", a Next 16 quirk). Build is fine in production mode. Fix: document `NODE_ENV=production npm run build` in README/PROGRESS; do not use the dev env for build.
2. **Medium** — `src/lib/embed.ts:6` imports `@huggingface/transformers@3.7.2` from jsDelivr at runtime with no SRI (dynamic `import()` cannot take SRI) and the model weights are fetched from Hugging Face. Version is pinned (good), but a CDN compromise would run code on the page that handles the user's API key. Fix: self-host/vendor transformers.js and the worker/WASM in `public/` (or bundle it), and add a CSP; at minimum add the README note below (#3).
3. **Low (honesty)** — README says document text never leaves the device and the key is "sent only to the provider you choose". Both are true for text, but the first-use CDN + model download (jsDelivr, huggingface.co) is a third-party network request and is not disclosed. Fix: add one sentence in README "Privacy" listing those two hosts.
4. **Low** — no Content-Security-Policy (no `_headers` in `public/`). Fix: add `public/_headers` for Cloudflare Pages with CSP restricting `connect-src` to the three providers + jsDelivr + huggingface.co, plus `X-Content-Type-Options`, `Referrer-Policy`.
5. **Low** — `llm.ts:83` `res.body!` non-null assertion crashes with a vague error if a provider returns no body; `llm.ts:95` silently swallows mid-stream JSON errors (provider error events in SSE would show as an empty answer). Fix: check `res.body`, surface `error` events.
6. **Low (unverified)** — README "Live demo" is a placeholder until deploy; add the URL after deploy. Accessibility was code-checked only (labelled controls, `aria-label` on citation chips, password field); the 360px layout check and contrast/keyboard audit were **not completed** (my browser run was cut off). Recommend a 5-minute manual pass at 360px light/dark after deploy.

## Not verified
Real BYOK streaming, real PDF upload by hand (only TXT covered by e2e), 360px overflow, colour contrast numbers.

## Live QA 2026-12-01 — https://docuchat-ai.pages.dev (demo mode)
Method: real browser on the live site + headless Chromium at 360px (light and dark). Real PDF generated for the test (travel-policy.pdf, 1 page).
| Feature | Result |
|---|---|
| Load sample doc, ask, streamed answer with numbered citation + highlighted passage | PASS |
| Upload real PDF (parsed in browser), ask, retrieved passage with page ref + highlighted sentence | PASS (demo mode correctly says it can only replay answers for the sample doc and shows passages) |
| Semantic search model loads from CDN, then ask works | PASS |
| Dark mode toggle, rendering | PASS |
| Text contrast WCAG AA 4.5:1 (computed for every text node, light and dark, 360px, after a chat) | PASS, 0 failures (disabled controls excluded) |
| 360px layout: empty state | PASS (no horizontal scroll) |
| 360px layout: after a chat with a doc loaded | **FAIL**: page scrolls horizontally (scrollWidth 468 vs 360, light and dark). Widest: `aside.space-y-4` and the chat card, right edge 452px. Likely a grid/flex child missing `min-w-0` (and overflow-wrap on long text). |
| Console errors | PASS (only an onnxruntime "dtype not specified" warning) |
Minor: "1 passages" should be "1 passage"; some small tap targets at 360px (remove-doc and "show source" buttons are 20px high).
Untested: BYOK path with a live key (no key available); scanned/image-only or very large PDFs; Safari/Firefox; screen reader pass.

## Re-QA live 2026-12-01 (main 7a9f762) — PASS
360px, light and dark, headless Chromium on https://docuchat-ai.pages.dev: no horizontal scroll (scrollWidth 360) empty, after sample chat, and after uploaded-TXT chat. "1 passage" singular shown. Remove-doc and "Show source" buttons are 32x32. Sample demo flow (cited answer, source buttons) and upload flow (passages) work; 0 page errors. Non-blocking: a 13x13 checkbox remains below 32px (wrap it in a label with padding). BYOK with a live key still untested.

## Live re-test 2026-12-01 (redeployed build): PASS
- 360px with PDF + sample doc + chat loaded: no horizontal scroll (scrollWidth 360), light and dark. Previous FAIL fixed.
- Plural fixed ("1 passage"). Contrast AA 4.5:1: 0 failures, light and dark.
- Remaining nit: semantic-search checkbox is 13x13px (native); remove/show-source buttons now fine.
- Untested: BYOK with a live key (no key), other browsers, screen reader.

## Final live QA 2026-12-01 (main 70e0e21): PASS
Lighthouse mobile (independent, once): Perf 95 / A11y 100 / BP 100 / SEO 100.
Live e2e vs https://docuchat-ai.pages.dev: 4/4 pass (demo cited answer, upload+ask, theme/BYOK note, 360px no overflow + checkbox 24px / label 44px).
axe wcag2a/aa/21aa: 0 violations (contrast AA 0) light+dark, 360+1280 on landing.
Method: independent run on the LIVE URL, headless Chromium, 1 Dec 2026. Meta: title, description, og:image (https abs), twitter tags present; og.png 200 image/png 1200x630; robots.txt present. Secrets: git grep + live JS bundles: none. README has pitch, screenshot, features, stack, how-it-works, live link, honest limits; BYOK still marked untested with a live key. Untested: BYOK with a real key, WebKit/Safari, screen reader.
Non-blocking fix: after the first question the landing <h1> is removed, so axe best-practice "page-has-heading-one" (moderate) fires in the chat state, all 4 viewport/theme combos. Fix: keep an h1 (e.g. sr-only) while chatting.

## Live QA, feature batch (aa2bc81) 2026-12-01: PASS; 5 non-blocking defects
Target https://docuchat-ai.pages.dev, headless Chromium, independent scripts plus the repo e2e run against live.
- Repo e2e vs live: 22/22 pass (axe 0 violations light/dark 360/1280 incl. library + dialogs, 44px chat targets, library CRUD/persist, multi-doc ask, not-found, summary/FAQ/follow-ups, regenerate/edit, PDF pages + viewer, DOCX/CSV, URL import, compare, shortcuts, share link + JSON backup, mocked BYOK stream/Stop). Native <dialog> traps focus; Esc returns focus; 0 overflow at 360px.
- URL import: javascript:, file:, data:, ftp: refused ("Only http(s)"); localhost/169.254.169.254/[::1] only reach the user's own browser fetch and fail with the CORS message (no SSRF possible: no backend); hostile HTML page (script, iframe, onclick, img onerror, prompt-injection text) imported as plain text, no execution.
- Share links (#s=): XSS payloads in title/q/a/sources render as text (no execution, no javascript: links); damaged base64, wrong version, non-JSON, and a 400 MB gzip bomb all give the "damaged share link" message (2 MB decode cap works); __proto__ ignored; 5000 turns capped.
- Imports: malformed DOCX (truncated, not a zip, empty, no body, ../ zip-slip name, entity expansion, 300 MB deflate bomb with a lying size header, 80 MB declared) all rejected or harmless with a message, tab stayed responsive. CSV formula/HTML cells stored as text; empty CSV rejected. JSON backup: XSS names/tags, wrong kind, string, no docs, __proto__, 3000 docs: no execution, clear "isn't a DocuChat backup" message. Markdown export is plain text (see 4).
Defects:
1. [Low/security hardening] CSP `connect-src 'self' https:` allows any https host (needed for URL import), so a future XSS could exfiltrate a typed API key. Mitigation: documented; optional: move URL import behind an explicit consent note.
2. [Low] Citation number buttons and "Include <doc>" checkboxes are 32x32 / 24x24 (checkbox label is 44px high); README claims "44 px touch targets". Fix the buttons to min 44px or soften the README.
3. [Low] Header-only CSV (`a,b` only) and a binary file named .csv are accepted as documents (1 and 59 junk passages). Fix: reject CSV with 0 data rows / non-text bytes.
4. [Low] Markdown export writes imported/answer text verbatim, including raw HTML (`<img onerror>`) that a Markdown viewer that allows HTML could render. Fix: escape `<` in exported answers/questions.
5. [Info] URL with embedded credentials (https://user:pw@host) is passed to fetch; it fails with the CORS message. Fix: reject with a clear message.
Also seen once, not reproducible (18 loads): React hydration error #418 during the tampered-backup run.
Untested: BYOK with a live key, WebKit/Safari, axe in Firefox (crashes on this host), screen reader.

## Polish re-check on live 2026-12-01: PASS (ec694ff)
- Headers: CSP, X-Frame-Options DENY, nosniff, referrer no-referrer present. No CSP violations in console; sample doc + recorded question works.
- Citation chips are 44x44 at 360px (PASS). Header-only CSV: "no data rows - nothing was imported"; binary .csv: "looks binary, not a text CSV" (PASS); empty CSV: "No rows found" (PASS).
- Remaining <44px at 360px: dark-mode toggle 43x44 (1px short, trivial) and the 24x24 semantic-search checkbox (label hit area was accepted earlier).
- React #418 (hydration mismatch, harmless): reproduced on ALL THREE sites, not only flowpilot, in Chromium and Firefox at ~1 in 15 loads (flow 1/15 Chromium, ib 1/15 + dc 1/15 Firefox; 1 more flow hit in 60 Chromium). Served HTML is byte-identical across 8 fetches, so the mismatch is client-side first-render (shared template pattern, e.g. Date.now/localStorage/theme state read during first render; flowpilot use-board.ts:12 useState(() => Date.now()) is one candidate, unconfirmed). React recovers by client-rendering: after a hit, sample inbox loaded and theme toggle worked. No user-visible impact seen. Fix (non-blocking): initialise time/localStorage/theme state to a fixed value and set it in useEffect. Unverified: exact source line.
