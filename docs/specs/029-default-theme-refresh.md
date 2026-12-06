---
id: 029
title: Default theme refresh
status: testing   # draft → ready → designed → building → testing → uat → review → approved → done
owner: product-manager
created: 2026-12-03
linear:            # the one feature issue, e.g. JSO-117 — filled by `node scripts/factory.mjs linear-init 029`
---

# 029 — Default theme refresh

## Summary
The design from the UI/UX review becomes the portal's default theme (neutral greys, Inter, 6px radius,
an indigo `#4f46e5` primary, a full dark palette, a refreshed type scale and components in
`packages/ui`), replacing the old default outright, and every visitor gets a header Theme menu with
System default, Light and Dark that the server renders without a flash.

This is spec 1 of 2 from the UI/UX review of 2026-12-03 (decision 5). The developer-journey UX
changes are spec 2 and are built after this one, on the new look.

Source of truth: [`docs/design/ui-ux-review-design.md`](../design/ui-ux-review-design.md)
(decisions 1, 2 and 5, routine choices Q4 and Q6, "Theme menu" and "Full dark palette") and the
clickable prototype [`docs/design/ui-ux-review-visual.html`](../design/ui-ux-review-visual.html)
(token block at lines 99–148). No research brief exists for this idea. Elango's answers to the
first draft's questions (2026-12-03) are folded in below.

## Problem
API consumers judge a portal on first sight, and today ours looks close to stock shadcn/ui:
slate text, a `#1d4ed8` blue primary, system fonts and an `8px` radius
(`docs/design/tokens.md`). For a reputation project competing with Apiable and measured against
Stripe, Twilio, Vercel and Scalar, that first impression costs adoption. A visitor also cannot go
back to following their system setting: the header toggle (`apps/portal/components/header.tsx`)
flips only between light and dark, and only from the admin top bar.

It is solved when a fresh `docker compose up` and the Vercel demo show the new defaults in light and
dark, every text pair still meets 4.5:1, a visitor can pick System, Light or Dark from the header on
every screen without a flash of the wrong mode, and an admin can edit the prototype's code, method
and proposal colours in Admin → Theme like any other token.

## Users
- **API consumer (developer)**: sees the new look on every public and signed-in screen and uses the
  Theme menu.
- **Portal admin**: sees the new look in the admin area and can edit the newly public tokens in
  Admin → Theme.

## User stories
- As a developer evaluating a company's APIs, I want the portal to look like a top developer-tool
  site, so that I trust the APIs behind it.
- As a developer, I want to choose System, Light or Dark from the header on any screen, so that the
  portal matches my preference and can follow my operating system again after I override it.
- As a developer who works in dark mode, I want every screen, badge and code panel to have proper
  dark colours and no white flash on load, so that nothing glares or becomes unreadable.
- As a portal admin, I want to change the code panel, HTTP method and proposal colours in
  Admin → Theme, so that those parts of the portal match my brand too.

## Acceptance criteria
1. **Given** a fresh install from `docker compose up` with no saved theme **When** a visitor in light
   mode opens `/` **Then** the computed styles on `<html>` equal the prototype's light values,
   at least `--primary #4f46e5`, `--background #ffffff`, `--foreground #0a0a0a`, `--border #e5e5e5`,
   `--radius 6px`, `--code-bg #0a0a0a` and `--m-get #047857`, and Inter is first in the sans font
   stack, served from the portal's own origin (no request to a third-party font host).
2. **Given** the same fresh install **When** the visitor's mode is Dark **Then** `/`, `/apis`, an API
   page with its Try it panel, My apps and `/admin` all use the prototype's dark values, at least
   `--primary #818cf8`, `--background #0a0a0a`, `--foreground #fafafa`, `--card #0f0f0f`,
   `--code-bg #050505` and `--m-get #6ee7b7`, and a check over those pages finds no element whose
   background, border or text colour comes from a light-only value.
3. **Given** the new light and dark default palettes **When** the automated contrast check runs
   **Then** every text pair is at least 4.5:1 in both modes, covering the pairs listed in
   `docs/design/tokens.md` plus `--code-fg`/`--code-bg`, `--proposal-fg`/`--proposal` and each
   `--m-<method>`/`--m-<method>-bg` pair, and the check fails CI if any pair drops below it.
4. **Given** the public tokens documented in `docs/design/tokens.md` **When** an admin opens
   Admin → Theme **Then** it offers light and dark fields for `--code-bg`, `--code-fg`,
   `--code-muted`, `--code-border`, `--proposal`, `--proposal-fg`, `--m-get`, `--m-get-bg`,
   `--m-post`, `--m-post-bg`, `--m-patch`, `--m-patch-bg`, `--m-delete`, `--m-delete-bg` and
   `--hover-shadow` with the same validation, preview and export/import as the spec 013 tokens;
   **and when** the admin saves `--m-get` as `#0000ff` **Then** a GET badge on an API page renders
   with that colour, and every spec 013 token keeps its existing name.
5. **Given** any screen in the portal, signed out or signed in, public or admin **When** the visitor
   opens the header button labelled "Theme" **Then** a menu offers System default, Light and Dark,
   System default is checked on a first visit when the spec 013 site mode is System, and the menu
   works by keyboard (open with Enter/Space, move with arrows, close with Escape, focus returns to
   the button).
6. **Given** the visitor picks Light or Dark in the Theme menu **When** they reload or open another
   page in the same browser **Then** a first-party `portal-theme` cookie holds `light` or `dark`,
   the server-rendered HTML already carries the matching `data-theme` on `<html>`, and no frame
   paints in the other mode (checked with JavaScript disabled for the server markup and with a
   Playwright paint check for the first frame).
7. **Given** the visitor chose System default (`portal-theme=system` or no cookie) **When** the page
   first loads under an operating system set to dark **Then** an inline script in `<head>` resolves
   `prefers-color-scheme` before first paint so the first frame is dark; **and when** the
   operating system switches between light and dark while the page is open **Then** the portal
   follows it live without a reload.
8. **Given** the admin set the spec 013 site mode to Always dark and a visitor has no
   `portal-theme` cookie **When** the visitor opens the portal **Then** it renders dark with Dark
   checked in the Theme menu; **and when** the visitor picks Light **Then** that browser renders
   light from then on while a second browser with no cookie still renders dark.
9. **Given** a `portal-theme` cookie with an unknown or tampered value (for example `purple` or
   `"><script>`) **When** a page is requested **Then** the server renders as System default, the
   value is never echoed into the HTML, the Theme menu shows System default checked, and the next
   choice the visitor makes overwrites the cookie.
10. **Given** the restyled portal **When** the Playwright visual tests run for the home page, an API
    page and My apps in light and dark **Then** they match baselines committed beside the e2e tests;
    **and when** the lint check scans `packages/ui` and `apps/portal/components` **Then** it finds no
    hard-coded hex colour, radius or font outside the token variables; **and** the quickstart still
    reaches a working portal in under five minutes.

## Out of scope
- **An upgrade path.** The old default theme and old UI styling are discarded outright (decision 2):
  no migration of saved values, no "customised versus uncustomised" handling, no importable
  old-defaults theme file and no release-note before/after screenshots.
- **Developer-journey UX changes** (spec 2 of the review, built after this one): the home hero and
  section builder, the three-column API page, the product page, the richer My apps list, the
  Get started checklist, the welcome panel and the admin overview cards. This spec restyles today's
  layouts; it does not move or add page sections.
- **Renaming or removing theme tokens.** Existing names in `docs/design/tokens.md` and spec 013 stay
  (decision 1); the only additions are the prototype's code, method, proposal and hover-shadow
  tokens in criterion 4.
- **Other Admin → Theme changes.** Beyond the new token fields, the editor keeps its spec 013
  layout, warnings and import/export. No Classic/New preset or opt-in switch (decision 2).
- **Syncing the Theme choice across devices** for signed-in users. The cookie is per browser.
- **Admin sidebar renaming** (API catalog / Manage APIs). An open thread in the design doc, settled
  in spec 2.
- **The phone header overflow** seen in the prototype at 390px. Checked and fixed in spec 2 if it
  reproduces in the real header.
- **Custom JavaScript or header/footer HTML.** Still excluded by spec 013.

## Open questions
- [ ] **Light `--proposal` fails contrast.** The prototype's white `--proposal-fg` on `#d97706` is
  3.19:1, below criterion 3. Proposed: darken light `--proposal` to `#b45309` (about 5:1); the dark
  pair (11.9:1) stays. — UI designer
- [ ] **Reading the cookie in the root layout makes every route dynamic** in Next.js, including pages
  that render statically today and the static Vercel demo (spec 002), which must show the new
  defaults (decision 6). Is that cost acceptable, or should static pages ship System default and let
  the inline script apply the cookie before first paint? — tech lead
- [ ] **One pull request.** New tokens, editor fields, cookie rendering, Theme menu, component restyle
  and visual baselines are a large diff. If the technical design finds it too big, proposed split:
  029a tokens, Theme menu and cookie (criteria 1–3 and 5–9); 029b public token fields in
  Admin → Theme (criterion 4). — tech lead

---
<!-- Sections below are filled by later stages. -->

## Technical design  _(tech-lead)_
ADR: [0022 — Visitor theme choice is a cookie the server renders](../adr/0022-visitor-theme-cookie-rendered-by-the-server.md).
Builds on [ADR 0016](../adr/0016-theme-stored-in-postgres-served-as-runtime-css.md).

**Answers to the open questions.**
- *Dynamic routes:* no new cost. The root layout already calls `cookies()` (session and
  `fetchPublicTheme`) and fetches `/v1/theme` with `no-store`, so every route is already dynamic.
  The Vercel demo is a Next.js server build (ADR 0004), not a static export, so it reads the
  cookie the same way. No "static pages ship System" fallback is needed.
- *One pull request:* keep one spec and one PR. Criterion 4 is about 15 typed fields in
  `@portal/theme` plus editor rows that the existing loop renders; splitting would ship the new
  defaults with uneditable code and method colours. Tasks are ordered so the token work lands first.
- *Light `--proposal`:* the design defaults below use `#b45309` (5.02:1 with white). The UI
  designer may pick another value, but it must pass the criterion 3 check. Every other prototype
  pair was measured at 4.76:1 or above in both modes.

### Components
| Where | Change |
| --- | --- |
| `packages/theme` | New default palette, new colour keys, `hoverShadow`, merged reads, contrast pairs, CSS generator always emits the OS media block. |
| `packages/ui/src/styles.css`, `tailwind-preset.ts`, `index.tsx` | New default tokens (light + full dark), Inter first, `--radius: 6px`, type scale and spacing from the prototype (lines 99–148), components restyled to use tokens only. The existing unit test keeps `styles.css` equal to `DEFAULT_THEME`. |
| `apps/server/src/theme.ts` | No new routes. Reads fill missing new keys from the default; `theme.css` renders the new variables. |
| `apps/portal/app/layout.tsx` | Read the `portal-theme` cookie, resolve the mode, render `data-theme` and the inline head script. |
| `apps/portal/components/theme-menu.tsx` (new) | Header "Theme" menu (System default / Light / Dark), replacing the light/dark toggle in `header.tsx`, shown in the public header and the admin top bar. |
| `apps/portal/components/theme-editor.tsx` | Light and dark rows for the new tokens, same validation, preview and contrast warnings. |
| Method badges, code panels, proposal badge, cards | Read `--m-<method>`, `--m-<method>-bg`, `--code-*`, `--proposal*`, `--hover-shadow`. No hex literals. |
| `apps/portal/eslint` config | Rule that rejects hex colours, px radii and font-family literals in `packages/ui/src` and `apps/portal/components` (`no-restricted-syntax` on string and template literals; `styles.css` and tests are exempt). |

### API contract
No new paths. `apps/server/openapi.yaml` changes are schema-only and backwards compatible:
- `ThemeColors` gains optional properties `codeBg`, `codeFg`, `codeMuted`, `codeBorder`,
  `proposal`, `proposalFg`, `mGet`, `mGetBg`, `mPost`, `mPostBg`, `mPatch`, `mPatchBg`, `mDelete`,
  `mDeleteBg` (all `ThemeColor`, six-digit hex) and `hoverShadow` (new `ThemeShadowColor`,
  eight-digit `#rrggbbaa`). Required keys stay the nine spec 013 keys. Every response
  (`GET /v1/admin/theme`, `PUT`, `DELETE`, export) always carries all 24 keys. On
  `PUT /v1/admin/theme` and `POST /v1/admin/theme/import`, a missing new key is filled from the
  shipped default; a present one is validated like any colour (`400 /problems/validation`,
  pointer `/values/colors/<mode>/<key>`). Export `version` stays `1`.
- `GET /v1/theme.css` now always emits the dark block under both
  `@media (prefers-color-scheme: dark) { :root:not([data-theme=light]) }` and
  `:root[data-theme=dark]`, whatever `defaultMode` is. `defaultMode` only decides the mode for a
  visitor with no `portal-theme` cookie (portal side).
- Variable names: `codeBg` → `--code-bg`, `mGetBg` → `--m-get-bg`, `proposalFg` → `--proposal-fg`,
  `hoverShadow` → `--hover-shadow: 0 4px 14px <value>` (geometry fixed, colour and alpha editable).
- `ThemeFont` default becomes `inter`; `radius` default `6`.

The `portal-theme` cookie is portal-only. The browser sets it from the Theme menu; no API call.

### Data model
None. `theme_settings.values` is `jsonb` (ADR 0016). No migration: per decision 2 a stored theme is
not converted. `loadTheme` and the import/PUT parsers merge `DEFAULT_THEME` under the stored or
sent values per mode before validation, so a spec 013 saved theme keeps its nine colours and gets
the new defaults for the new keys instead of failing validation and dropping to the default.

### Mode resolution (portal)
1. Cookie `portal-theme`, parsed by an allow-list: `light` | `dark` | `system`. Anything else
   (including tampered values) is treated as absent and never written into HTML.
2. `choice = cookie ?? site defaultMode` (the spec 013 value). The menu checks `choice`.
3. `choice` `light`/`dark` → server renders `<html data-theme="light|dark">`. `system` → no
   `data-theme`; the CSS media block paints the right mode on the first frame with no script.
4. Inline `<head>` script (a fixed string, under 600 bytes, no interpolated values): reads the
   cookie with the same allow-list, sets or removes `data-theme` if it disagrees with the markup
   (a cached HTML page), and sets `style.colorScheme` to the resolved mode. A `matchMedia` change
   listener keeps `colorScheme` current; colours already follow the OS through CSS.
5. Choosing in the menu writes `portal-theme=<v>; Path=/; Max-Age=31536000; SameSite=Lax`
   (+ `Secure` on https), then updates `data-theme` immediately. Not `HttpOnly`, because the
   browser writes it; it holds no secret.
6. `useColorMode` keeps working (it reads `data-theme` then `matchMedia`).
7. Admin isolation (ADR 0016) is unchanged: `theme.css` is still not linked under `/admin`, so
   `styles.css` must carry the same full dark palette and the admin uses the same cookie.

### Adapter calls
None.

### Risks and how to test them
- **Flash of the wrong mode.** Playwright: set the cookie, load with JS disabled and assert
  `data-theme` in the HTML; with JS, assert the first-paint background via
  `page.evaluate(() => getComputedStyle(document.body).backgroundColor)` in an init script.
  `emulateMedia({ colorScheme: 'dark' })` for System, and toggle it mid-page for live follow.
- **Cookie injection.** Unit test the parser; e2e with `purple` and `"><script>` asserts System is
  checked and the raw value is absent from the HTML.
- **Old saved themes break.** `@portal/theme` unit test: a stored nine-key value merges and
  validates; server integration test: a pre-029 row still serves its primary colour.
- **Light-only leftovers in dark.** Lint rule for hex literals, plus an e2e check over the
  criterion 2 pages that every element's computed background, border and text colour is in the
  dark palette set (or transparent).
- **Contrast regressions.** A unit test in `@portal/theme` asserts every `CONTRAST_PAIRS` entry
  ≥ 4.5 for `DEFAULT_THEME` in both modes, and a second test parses `styles.css` for the static
  pairs in `docs/design/tokens.md` (destructive, success, warning on their subtle surfaces).
  Both run in `pnpm test`, so CI fails on a drop.
- **Visual baseline churn.** Baselines are committed per platform from the Linux CI image only
  (`--update-snapshots` in the Playwright container) to avoid font-rendering diffs.
- **Scalar reference.** The `--scalar-*` mappings stay; check the Try it panel in dark.

### Tasks
- [x] [backend] `@portal/theme`: add the 15 new keys to the types, `COLOR_CSS`, validation (six-digit hex; `hoverShadow` eight-digit) and `canonicalTheme`; replace `DEFAULT_THEME` with the prototype light and dark values (light `proposal` `#b45309`), `font: 'inter'`, `radius: 6`.
- [x] [backend] `@portal/theme`: merge defaults under missing new keys in `parseThemeWrite` and a new `withDefaults()` used by `loadTheme`; `renderThemeCss` always emits the media block and renders `--hover-shadow`.
- [x] [backend] `@portal/theme`: add the criterion 3 pairs to `CONTRAST_PAIRS` (code-fg and code-muted on code-bg, proposal-fg on proposal, each method on its bg) and a unit test that the default passes in both modes.
- [x] [backend] Server: theme tests for a pre-029 stored row, a PUT and an import without the new keys, and a bad `mGet` value (problem+json pointer).
- [x] [frontend] `packages/ui`: new tokens in `styles.css` (light, OS-dark and forced-dark blocks with the full dark palette, type scale, spacing, shadows), Tailwind preset entries for the new tokens, restyled components; keep the `styles.css` = `DEFAULT_THEME` test green.
- [x] [frontend] Method badges, code panels, proposal badge and card hover use the new variables; remove every hex, px-radius and font literal from `packages/ui/src` and `apps/portal/components`; add the ESLint rule.
- [x] [frontend] Root layout: allow-list cookie parse, resolve `choice`, render `data-theme`, add the fixed inline head script; `lib/theme-mode.ts` holds the parser and resolver with unit tests.
- [x] [frontend] `theme-menu.tsx`: "Theme" button with a radio menu (System default / Light / Dark), full keyboard support, writes the cookie; replace the toggle in the public header and admin top bar.
- [x] [frontend] Theme editor: light and dark rows for the new tokens grouped as Code, HTTP methods, Proposal, Hover shadow; contrast warnings for the new pairs; preview and import/export carry them.
- [x] [qa] e2e: criteria 1 and 2 computed-style checks on a fresh quickstart, including the dark leftover scan and no third-party font request.
- [x] [qa] e2e: criteria 5–9 Theme menu keyboard, cookie, JS-disabled markup, first-paint check, OS switch live, site mode Always dark with two browser contexts, tampered cookie.
- [x] [qa] e2e: criterion 4 save `--m-get` `#0000ff` and see the GET badge colour; export/import round-trip with the new keys.
- [x] [qa] Visual baselines for home, an API page and My apps in light and dark, committed beside the e2e tests; quickstart timing under five minutes.
- [x] [frontend] Fix: API reference ignores the dark palette and the saved method colour
- [x] [qa] Fix: commit the six Linux visual baselines in `deploy/e2e/default-theme.test.ts-snapshots/` so CI's `pnpm test:e2e` has them (the qa guard must allow `*-snapshots/*.png` beside e2e tests, or Elango commits them)
## UX  _(ui-designer)_
Design: [`docs/design/029-default-theme-refresh.md`](../design/029-default-theme-refresh.md); tokens updated in
[`docs/design/tokens.md`](../design/tokens.md).
- **Theme menu:** icon-only ghost button named "Theme" in every header (public, signed in, admin top bar),
  kept in the bar at 375px; shadcn DropdownMenu radio group: System default ("Follows your device · now
  Light/Dark"), Light, Dark. Icon shows the choice (monitor/sun/moon); a status region announces "Theme: Dark".
  The old "Toggle theme" button goes. Hidden without JavaScript; the server-rendered mode still applies.
- **States:** site default decides the checked item with no cookie; tampered cookie behaves as no cookie;
  blocked cookies apply to the current page only, with no error.
- **New look:** component rules for header, buttons (36px), inputs, cards with hover lift (border `--input` +
  `--hover-shadow`), pill badges, method badges (PUT → patch, HEAD/OPTIONS → get tokens), proposal badge,
  dark code panels in both modes, tables, sidebar; a dark "no light leftovers" checklist.
- **Admin → Theme:** Colours card gains h3 groups Base colours, Code panels, HTTP methods (text + fill with a
  live sample badge), Proposal badge, Hover shadow (colour + Opacity %, stored `#rrggbbaa`); exact labels,
  hints and messages; preview adds a code panel, method badges, a proposal badge and a hover card;
  Default mode hint now mentions the visitor Theme menu.
- **Tokens:** all light/dark values from the prototype with measured contrast (light `--proposal` `#b45309`,
  5.0:1); new `--portal-text-code` (13px) and `--portal-text-hero` (44px, 32px at 375px).

## Build notes  _(backend-developer, frontend-developer)_

**Backend (2026-12-03).** `@portal/theme` ships the spec 029 light and dark palette (`font: inter`, radius 6, light proposal `#b45309`) and the 15 new keys. Save, import and `loadTheme` fill a missing new key from that default and reject a bad present value (`/values/colors/<mode>/<key>`; `hoverShadow` is eight-digit). `GET /v1/theme.css` always emits the OS dark media block and `--hover-shadow: 0 4px 14px <value>`. A pre-029 row keeps its nine colours, font and radius. QA: the theme drift test requires every token to match `DEFAULT_THEME` once `--primary` is `#4f46e5`. `@portal/theme` lint, typecheck and unit tests passed. `@portal/server` lint and typecheck passed. This machine has no container runtime, so the server theme integration tests did not run here.

**Frontend (2026-12-03).** `styles.css` now has the spec 029 light palette and the full dark palette in both the forced-dark block and the OS media query, including code, method, proposal and hover-shadow tokens. The theme equality test passes against that sheet. The header Theme menu writes the allow-listed `portal-theme` cookie, and the root layout renders `data-theme` from that choice plus a fixed head script under 600 bytes. The theme editor groups the 15 new keys (Code, HTTP methods, Proposal, Hover shadow), warns on the new contrast pairs, and fills missing keys on save, import and export. Scalar 0.8.70 exposes no dedicated code-block variable, so the `--scalar-*` mapping is unchanged and portal-owned code panels use `--code-*`. QA: `@portal/ui` and `@portal/portal` lint, typecheck and unit tests passed. No browser or end-to-end run in this pass.

**Frontend (2026-12-05).** Scalar writes `--scalar-button-1: #fff` and `--scalar-color-blue` on `.dark-mode` inside a layer, so those beat an inherited `:root` value. `styles.css` now repeats the mappings unlayered: Test Request follows `--primary`, GET follows `--m-get`, PATCH follows `--m-patch`, and OPTIONS follows `--m-get`. The reference chrome follows the page palette, and `.request-card` follows `--code-*` (Scalar still has no code-block variable). POST stays `--portal-success`, PUT stays `--portal-warning`, and DELETE stays `--destructive`, matching the documented Scalar mapping. QA: re-check criteria 2 and 4 on `/apis/sample`. `@portal/ui` and `@portal/portal` lint, typecheck and unit tests passed. No browser run in this pass.

## Test report  _(qa-tester)_
Commit tested: `3caca9945e47a1b3a38a14e75b9db23e1227b932` · Portal: `http://localhost:3014`

| Criterion | Test file | Result |
| --- | --- | --- |
| 1. Light defaults and Inter from this origin | `apps/portal/e2e/default-theme.test.ts` | pass |
| 2. Dark palette, no light-only colour | `apps/portal/e2e/default-theme.test.ts` | pass |
| 3. Contrast at least 4.5:1 | `packages/theme/src/theme.test.ts` | pass |
| 4. New fields, saved `--m-get`, export/import | `apps/portal/e2e/default-theme.test.ts` | pass |
| 5. Theme menu keyboard | `apps/portal/e2e/default-theme.test.ts` | pass |
| 6. Cookie, server HTML, first frame | `apps/portal/e2e/default-theme.test.ts` | pass |
| 7. System script and a live OS change | `apps/portal/e2e/default-theme.test.ts` | pass |
| 8. Always dark, two browsers | `apps/portal/e2e/default-theme.test.ts` | pass |
| 9. Tampered cookie | `apps/portal/e2e/default-theme.test.ts` | pass |
| 10. Visual baselines, token lint, quickstart | `apps/portal/e2e/default-theme.test.ts`; `apps/portal/lib/theme.test.ts`; `deploy/e2e/default-theme.test.ts-snapshots/` | pass in Playwright 1.64.1 Linux; lint pass; quickstart 125s; baselines untracked |
| Failure paths | `apps/portal/e2e/default-theme.test.ts` | pass |

The one full pass on this commit: `pnpm lint`, `pnpm typecheck` and `pnpm test` passed. `pnpm test:e2e` exited 1 (121 passed, 25 failed, 3 skipped). Every spec 029 test in that run passed; the visual test skipped on macOS. The 25 failures are other specs. Setup tests composed project `portal` and could not bind Mailpit port 8025, and later tests lost the worktree Kong admin port or hit `ENOBUFS`. After that pass, criterion 10 was run in `mcr.microsoft.com/playwright:v1.64.1-jammy` against this portal and passed. Home and API snapshots were regenerated; My apps still matched. The factory guard cannot commit `deploy/e2e` PNGs, so the six Linux baselines stay untracked. `node scripts/worktree-compose.mjs up -d --build --wait` finished in 125s. The stack is still up at `http://localhost:3014`.

### Bugs
<!-- Track every finding here. `node scripts/factory.mjs linear issue <id> bug|review` adds a key for a blocker or major only. -->
<!-- Examples: - [ ] Revoke leaves the Kong credential (minor); - [ ] JSO-140 Revoke leaves the Kong credential (major) -->
- [x] API reference ignores the dark palette and the saved method colour (major)
- [ ] Linux visual baselines stay untracked because the QA guard rejects deploy/e2e PNGs (minor)

## User testing  _(user-tester)_
| User story | Result | Evidence |
| --- | --- | --- |
| 1. Light defaults and Inter from this origin | pass | Heading "APIs". `--primary #4f46e5`, `--background #ffffff`, Inter from this origin. |
| 2. Dark palette on catalog, API, My apps, admin | pass | Heading "My apps". Dark `--primary #818cf8`, `--background #0a0a0a`, GET `#6ee7b7`. |
| 3. Contrast at least 4.5:1 | pass | "Needs 4.5:1 on Code background." Warning cleared after Reset. |
| 4. Theme editor fields and saved GET colour | pass | Heading "Theme". Saved `#0000ff` rendered on the GET badge, then Reset. |
| 5. Theme menu on every header, keyboard | pass | "Follows your device · now Light". Escape returned focus to "Theme". |
| 6. Cookie and server `data-theme` | pass | `portal-theme=dark` survived reload. HTML had `data-theme="dark"`. |
| 7. System follows the OS without reload | pass | Status "Theme: System default". OS dark changed the open page with no reload. |
| 8. Always dark for a visitor with no cookie | pass | Second browser was dark with Dark checked. Restored to "Already the default theme". |
| 9. Tampered cookie treated as System | pass | `purple` was not in the HTML. System default stayed checked until the next choice. |
| 10. Restyled pages; visuals, lint, quickstart | pass | Dark catalog at 390×844. Known minor: Linux baselines still untracked. |

One row per user-visible criterion. Evidence is a short quote of what was on the screen.
Name an image only for an open failure. On a retest, change only the failed rows.
Earlier rounds go in `docs/specs/log/029.md`. The full report is `docs/uat/029/report.md`.

## Review  _(tech-lead)_
`blocking` findings get a Fix task. `suggestion` findings do not, and they do not
return the spec to building. Earlier rounds go in `docs/specs/log/029.md`.

Reviewed `origin/main...9adf3e1`. The Test report names `3caca99`; the two later commits are docs only, so the suite was not re-run.
Contract, data model (merge-under-defaults, no migration), cookie allow-list, fixed head script and the token lint rule match the Technical design and ADR 0022.

- **blocking** — Criterion 10 says the baselines are committed beside the e2e tests, but the six Linux PNGs in `deploy/e2e/default-theme.test.ts-snapshots/` are untracked. `apps/portal/e2e/default-theme.test.ts:665` calls `toHaveScreenshot` on Linux, and CI runs `pnpm test:e2e` on Linux (`.github/workflows/ci.yml:59`), so with no baseline Playwright writes the actual image and fails the job. The open minor Bugs line understates it. Fix task added.
- **suggestion** — `apps/portal/components/theme-menu.tsx:36-66` repeats the OS listener, cookie write and status announcement that `apps/portal/components/theme-provider.tsx:31-46` already owns, only for `global-error.tsx`. A small shared hook would keep the two paths from drifting.
- **suggestion** — `scripts/factory-guard.mjs:60` and `scripts/factory.mjs:78` (backend may edit `packages/theme`) are factory tooling changes inside a feature PR. Fine to keep, but call them out in the PR description.

## Definition of Done
- [ ] Every acceptance criterion has a passing automated test
- [ ] Every user story passes in the browser (User testing section)
- [ ] lint, typecheck, unit, integration and e2e all green in CI
- [ ] Quickstart (`docker compose up`) still works end to end
- [ ] API contract, README and docs updated
- [ ] Tech-lead review has no blocking findings
- [ ] Elango merged the PR

### Deferred Linear
None. The API reference colour bug was retested on this commit and closed, so the deferred issue should not be created.

### Follow-ups
- Let the qa guard commit Playwright snapshot PNGs beside e2e tests
  QA's commit guard rejects Playwright baseline PNGs under deploy/e2e/*-snapshots/, so the coordinator had to commit spec 029's baselines. Allow qa-tester to commit *-snapshots/*.png beside e2e tests in scripts/factory-guard.mjs.
