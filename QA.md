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
