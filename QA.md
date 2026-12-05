# QA — docuchat-ai auto-deploy (2026-12-05) — **PASS**
Reviewer: QA & Security Engineer · commit `eb88dd1` · live https://docuchat-ai.pages.dev

| Check | Result |
|---|---|
| Action run | [push to main](https://github.com/akshay-official-me/docuchat-ai/actions/runs/47541609129): build + deploy succeeded, first attempt; 58 unit, 16 e2e (2 skipped) |
| Live | 200; CSP (matches public/_headers), nosniff, X-Frame-Options, Referrer-Policy; home page identical to this run's deployment; all home-page scripts 200 |
| Live smoke | demo sign-in → onboarding seeds 2 questions → recorded cited answer; off-topic question says "not found"; "includes sample history" label shown |
| Security | PR runs get no secrets (deploy gated to push on main); token permission read-only; no secret patterns or .env files in history; npm audit 0 |

Shared workflow findings: /data/portfolio/_qa/autodeploy-QA-2026-12-05.md

---

# QA: docuchat-ai v3 product upgrade (live https://docuchat-ai.pages.dev, 1 Dec 2026)

**Verdict: PASS (re-test of ab4f48e on live, 1 Dec 2026). Initial round was FAIL; all four defects below are fixed and re-verified live: seeded History now shows 2 answered questions (1 document, high); "remote days per week" returns not-found; Overview tile reads "includes sample history"; checkboxes restyled (not visually re-checked). Design review: no generic AI look: PASS.**

_Original round (FAIL) follows._
Tested live in Chromium (Playwright), light/dark x 1280/360, against PRODUCT-UPGRADE.md + DESIGN-BAR.md.

## Defects
1. **BLOCKER: onboarding "Ask two example questions" fails.** After "Create workspace", History and the Ask chat show both seeded questions as `error` / `0 documents` with "Add a document first…" (questions run before the 3 sample docs are indexed). First impression is two red errors. Fix: await indexing before asking the seeds (or write the recorded answers directly), then re-run e2e on a fresh profile.
2. Minor: demo-mode retrieval for "How many remote days per week are allowed?" returns Information Security Policy sentences at "Medium (67%)" confidence instead of "not found" or the handbook. Raise the confidence threshold or require the term overlap on a content word.
3. Minor: onboarding checkboxes use the native blue browser style, off-brand (the rest of the app is custom). Style them like the Ask page toggles.
4. Minor: Overview says 71 questions (7 days), History lists 2, Analytics 246 (28 days). Sample volume is labelled on Analytics only; add "includes sample history" on Overview too.

## Passed (evidence)
- All 14 routes (landing, login, onboarding, overview, ask, library, library/doc, history, analytics, activity, team, billing, integrations, notifications, settings, share): load, correct h1, no overflow at 360 (light+dark), 0 console errors/page errors/failed requests.
- One-click demo sign-in ("Continue as Maya Okafor (demo)"), onboarding, workspace persists across reload.
- Ask (demo): extractive answers with numbered sources, evidence check "2 of 2 sentences supported", confidence, Regenerate, Retry, Edit & resend, follow-ups, not-found refusal ("I couldn't find this… won't guess"), Export Markdown/Print/Share.
- Library search/filter/sort, CSV export OK; History search/confidence filter/select-all/bulk Delete OK; ⌘K palette + navigation OK.
- Simulated parts labelled: Team ("mock team: no emails are sent"), Billing ("takes no payments… sample"), Integrations, Activity, Analytics, Settings ("Demo account").
- Security: CSP/XFO/nosniff/referrer headers live; no secrets in git or bundle; `npm audit --omit=dev` 0 vulns; the only dangerouslySetInnerHTML is the theme-init constant. XSS: an uploaded .md with `<img onerror>`, `<script>`, `javascript:` link and a filename containing HTML rendered as text everywhere (no execution, no injected nodes). Typed `<img onerror>` question is inert. API key field is a password input and is not persisted to localStorage/sessionStorage.
- research/COMPETITORS.md present: 6 products, links, facts tagged [verified]/[recalled], feature matrix, edge. Honest.
- Design review: distinct identity (serif + mono labels, plum accent, warm paper light / plum-black dark), proper empty states, no emoji icons. Screenshots: docs/design-review/qa-*.png.

## Not verified
Own-key (real model) flow, PDF/DOCX parsing, share-link round trip, Safari/WebKit, screen-reader pass, formula-injection in CSV exports (not tested).

---

# QA — docuchat-ai redesign re-review (682fc35 + docs 922b385, live https://docuchat-ai.pages.dev) — QA Engineer 2, 1 Dec 2026

**Verdict: PASS.** Design review PASS; all earlier design findings fixed; functional regression clean; no blockers. Earlier report kept below.

## Earlier design findings: re-checked live
| Earlier finding | Now |
|---|---|
| Stock grey/indigo look | FIXED: "Reading Room" identity, burgundy ink on warm paper, serif answers + sans UI + mono labels, designed dark theme (rose on near-black), logo mark |
| Emoji icons | FIXED: custom SVG icons (theme, keyboard, upload, check, document); no emoji/dingbat characters in page text |
| Oversized citation chips | FIXED: small inline numbered chips inside the sentence; 0 interactive targets under 44px (label-aware measure) |
| 360px library above answer | FIXED: at 360 the answer sits at y=934, Library at y=2174; scrollWidth = 360 in light and dark |
| 24px checkboxes | FIXED: no target under 44px (hit area enlarged via label) |
| Stray space before full stop | FIXED: none in rendered answer text |
| `connect-src https:` too wide | FIXED, live header: `connect-src 'self' api.openai.com api.anthropic.com generativelanguage.googleapis.com cdn.jsdelivr.net huggingface.co *.hf.co raw.githubusercontent.com en.wikipedia.org` |
| Lighthouse | Mobile 98 and 97 (two runs), A11y/BP/SEO 100; LCP 0.9 s, TBT 170-180 ms (developer reported 94; better here) |

## Functional regression (live, real Chromium)
- Repo e2e vs live: **34/34 pass** (chromium). axe 0 violations light/dark x 1280/360.
- Sample question: cited answer in 75 ms; evidence panel 2/2 Supported; source viewer highlights passages.
- **Semantic model download under the new CSP: works.** Real run, no stubs: model fetched from cdn.jsdelivr.net, huggingface.co and us.aws.cdn.hf.co; "Semantic search ready … saved for next time" in 4 s; 0 CSP violations, 0 failed requests.
- Delete then immediate reload: doc stays deleted.
- URL import: raw.githubusercontent.com (46 passages) and en.wikipedia.org/wiki/Invoice (39 passages) import; evil.example.com blocked with a clear paste-instead message; `javascript:` rejected ("Only https links can be imported").
- XSS: `<script>`/`<img onerror>` in document text, filename and question render as text, no execution.
- Headers still present: CSP, nosniff, no-referrer, XFO DENY.

## Design review: no generic AI look: **PASS**
Fresh screenshots: `docs/design-review/v2-view{1-landing,2-answer,3-evidence}-{1280,360}-{light,dark}.png` (earlier FAIL-era shots moved to `docs/design-review/old/`).
- Identity: distinct editorial "reading room" character, not a stock Tailwind/shadcn skin.
- Type: serif for answers and headings, sans for UI, mono caps for labels; clear hierarchy.
- Evidence panel: per-sentence SVG status icons, "Supported" label plus overlap %, matched snippet with an accent rule; colour is never the only signal.
- Dark theme designed, not inverted; answer-first mobile layout; honest, specific copy.
- Nits (non-blocking): library document name truncates ("Example-…") at 1280; "Load sample" looks disabled once the sample is loaded (label it "Sample loaded"); Wikipedia pages containing `<base>` print a harmless CSP console message (base-uri 'self'), consider stripping `<base>` before parsing.

## Not verified
Real BYOK streaming; Safari/WebKit and Firefox on the redesign; PDF/DOCX XSS payloads; reduced-motion behaviour; first-run model download on a slow or offline network.

---

# QA — docuchat-ai (commit aa23c3b, live https://docuchat-ai.pages.dev) — QA Engineer 2, 1 Dec 2026

**Verdict: FAIL — design review only. Functional + security: PASS.** Design FAIL blocks shipping (DESIGN-BAR.md).

## Functional / security (live, real Chromium)
| Check | Result |
|---|---|
| Demo answer | 340 ms after click (<30s) |
| Evidence panel | Labelled "Heuristic word-overlap… not a model probability… can still be wrong". Sample doc: 2/2 Supported, 92%/100%, matching snippets shown. Finance doc: Supported 100%. "Not found" answer shows no panel. Labels honest on the cases tried |
| Reload / saved embeddings | Docs persist; "reused N saved passage embeddings" shown; e2e proves 0 re-embeds on reopen |
| Delete then immediate reload | doc gone; IndexedDB `vecs` holds only the remaining doc's vectors (8), no orphans |
| Tour | Keyboard (Enter on focused buttons) advances and dismisses; dismissal persists after reload |
| Folder scope | repo's live e2e passes (scoped question → "Not found", then answers) |
| XSS | `<script>`/`<img onerror>` in doc text and in filename `a"><img onerror…>.txt`, and in a question that is then shared: nothing executes, rendered as literal text (shared view too) |
| Share-link tampering | 5 bad `#s=` values (garbage, non-base64, valid base64 wrong JSON, HTML payload, 20 KB) → "damaged link" message, no JS error, no XSS |
| CSP / headers | CSP, nosniff, no-referrer, X-Frame-Options DENY present on live. `connect-src 'self' https:` is wide (needed for BYOK + model download) |
| axe (light/dark × 1280/360) | 0 violations; no horizontal scroll at 360 |
| Lighthouse mobile | Perf 87, A11y 100, BP 100, SEO 100 (PROGRESS said 92-95: not a blocker, likely run noise) |
| Repo gates | lint clean, 39 unit pass, `npm audit --omit=dev` 0, no key patterns in tree; live `upgrade.spec.ts` 9/9 chromium |
| 44px targets | Only the two "Include doc" checkboxes are 24×24 (≥24 WCAG 2.2 AA, below the 44px goal) |

## Design review: no generic AI look: **FAIL**
Screenshots (1280/360, light/dark; views: landing+tour, answer+evidence, source viewer, shared view): `docs/design-review/view*.png`.
- Identity: default grey-card + indigo-button look; no own palette, mark or illustration. Reads as a stock Tailwind/shadcn layout.
- Icons: emoji used as icons (🌙 theme toggle, ⌨ Shortcuts); ✔ glyph for status.
- Type/spacing: single generic sans, flat scale; hero and tour copy are plain; evidence panel has no visual hierarchy beyond small text (status is a coloured word).
- Empty states/motion: "Load sample" looks disabled (pale grey); no visible purposeful motion.
- Copy bug: stray space before full stop in rendered answers ("monitor ."; "portal .") and citation chip sits on its own line break.
**Fixes:** (1) define a DocuChat identity: document/ledger-style palette as CSS tokens with designed (not inverted) dark mode, self-hosted display+text font pair, custom SVG icons replacing emoji and ✔; (2) redesign evidence panel as a per-sentence margin gauge (custom SVG: filled/half/empty) with distinct non-colour-only states; (3) restyle citation chips inline and remove the space-before-period bug in answer rendering; (4) make "Load sample" a primary visible CTA, add 150–250 ms transitions honouring prefers-reduced-motion; (5) enlarge checkbox hit areas to 44px.

## Not verified
Real BYOK streaming; URL import XSS via a live remote page (only text/filename/share paths); WebKit/Safari; PDF/DOCX XSS payloads.
