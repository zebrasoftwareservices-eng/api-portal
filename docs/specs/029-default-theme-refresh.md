---
id: 029
title: Default theme refresh
status: draft   # draft → ready → designed → building → testing → uat → review → approved → done
owner: product-manager
created: 2026-12-03
linear:            # the one feature issue, e.g. JSO-117 — filled by `node scripts/factory.mjs linear-init 029`
---

# 029 — Default theme refresh

## Summary
Every portal that has not customised its theme gets a crisp developer-tool look by default
(neutral greys, Inter, 6px radius, an indigo `#4f46e5` primary, a full dark palette and a refreshed
type scale and components in `packages/ui`), and every visitor gets a header Theme menu with
System default, Light and Dark. Token names do not change, so saved customer themes keep working.

This is spec 1 of 2 from the UI/UX review of 2026-12-03 (decision 5). The developer-journey UX
changes are spec 2 and are built after this one, on the new look.

Source of truth: [`docs/design/ui-ux-review-design.md`](../design/ui-ux-review-design.md)
(decisions 1, 2 and 5, routine choices Q4 and Q6, "Theme menu" and "Full dark palette") and the
clickable prototype [`docs/design/ui-ux-review-visual.html`](../design/ui-ux-review-visual.html)
(token block at lines 99–148). No research brief exists for this idea.

## Problem
API consumers judge a portal on first sight, and today ours looks close to stock shadcn/ui:
slate text, a `#1d4ed8` blue primary, system fonts and an `8px` radius
(`docs/design/tokens.md`). For a reputation project competing with Apiable and measured against
Stripe, Twilio, Vercel and Scalar, that first impression costs adoption. A visitor also cannot go
back to following their system setting: the header toggle (`apps/portal/components/header.tsx`)
flips only between light and dark, and only from the admin top bar.

It is solved when a fresh `docker compose up` and an upgraded uncustomised portal both show the new
defaults in light and dark, every primary/background pair still meets 4.5:1, a visitor can pick
System, Light or Dark from the header on every screen, and an admin who preferred the old look can
get it back by importing one theme file.

## Users
- **API consumer (developer)**: sees the new look on every public and signed-in screen and uses the
  Theme menu.
- **Portal admin**: sees the new look in the admin area (which always uses the default theme),
  reads the before/after screenshots in the release notes, and can import the old defaults in
  Admin → Theme.
- **Platform engineer**: upgrades an existing install and must not lose a customised theme.

## User stories
- As a developer evaluating a company's APIs, I want the portal to look like a top developer-tool
  site, so that I trust the APIs behind it.
- As a developer, I want to choose System, Light or Dark from the header on any screen, so that the
  portal matches my preference and can follow my operating system again after I override it.
- As a developer who works in dark mode, I want every screen, badge and code panel to have proper
  dark colours, so that nothing glares or becomes unreadable.
- As a portal admin who never customised the theme, I want the new defaults to arrive on upgrade
  with before/after screenshots, so that I know what changed without doing anything.
- As a portal admin who preferred the old look, I want the old default values as a theme file I can
  import in Admin → Theme, so that I can restore it in one step.
- As a portal admin with a customised theme, I want my saved values to survive the upgrade, so that
  my branding does not change.

## Acceptance criteria
1. **Given** a fresh install from `docker compose up` with no saved theme **When** a visitor opens
   `/` in light mode **Then** the computed styles use the new defaults from the prototype:
   `--primary #4f46e5`, `--background #ffffff`, `--foreground #0a0a0a`, `--border #e5e5e5`,
   `--radius 6px`, and Inter first in the sans font stack, loaded from the portal's own origin
   (no request to a third-party font host).
2. **Given** the same fresh install **When** the visitor's mode is Dark **Then** the dark defaults
   apply on every screen (at least `/`, `/apis`, an API page with its Try it panel, My apps and
   `/admin`): `--primary #818cf8`, `--background #0a0a0a`, `--foreground #fafafa`, and method
   badges, status badges, cards, inputs and the code panel all use dark values from the prototype.
3. **Given** the new light and dark default palettes **When** the automated contrast check runs on
   every foreground/background token pair listed in `docs/design/tokens.md` **Then** every
   text pair, including `--primary` on `--background` and `--primary-foreground` on `--primary`, is
   at least 4.5:1 in both modes, and the check fails the build if any pair drops below it.
4. **Given** any screen in the portal, signed out or signed in, public or admin **When** the visitor
   opens the header button labelled "Theme" **Then** a menu offers System default, Light and Dark,
   System default is checked on a first visit, and the menu works by keyboard (open with
   Enter/Space, move with arrows, close with Escape, focus returns to the button).
5. **Given** the visitor chose System default **When** the operating system switches between light
   and dark while the page is open **Then** the portal follows it live without a reload; **and given**
   the visitor chose Light or Dark **When** they reload or open another page in the same browser
   **Then** that choice persists and the page renders in it without a flash of the other mode.
6. **Given** an install upgraded from the previous release whose admin never saved a theme
   **When** the upgraded portal starts **Then** it shows the new defaults with no admin action;
   **and given** an install whose admin saved a customised theme **When** it is upgraded **Then**
   every saved value is unchanged and Admin → Theme shows the same values as before the upgrade.
7. **Given** the old default values shipped as a theme file (`#1d4ed8` primary, system font stack,
   `8px` radius and the old dark palette) **When** an admin imports it in Admin → Theme and saves
   **Then** the public portal renders with the old look in light and dark; **and given** a theme file
   that is not valid theme JSON **When** the admin imports it **Then** the import is refused with the
   existing error message and the current theme is unchanged.
8. **Given** the release that ships this spec **When** its release notes are published **Then** they
   include before/after screenshots of at least the home page, an API page and My apps in light
   and dark, and link the old-defaults theme file from criterion 7.
9. **Given** the refreshed type scale and component styles in `packages/ui` **When** the Playwright
   visual tests run for buttons, inputs, cards, badges, tables, dialogs, the header and the admin
   sidebar in light and dark **Then** they match the approved baselines, and no component references
   a colour, radius or font outside the token variables (no hard-coded hex values in components).
10. **Given** the admin set the spec 013 site mode to Always dark and a visitor has no saved choice
    **When** the visitor opens the portal **Then** it renders dark with Dark checked in the Theme menu,
    and choosing Light there overrides it for that browser only (proposed default; see Open
    questions); **and** the quickstart still reaches a working portal in under five minutes.

## Out of scope
- **Developer-journey UX changes** (spec 2 of the review, built after this one): the home hero and
  section builder, the three-column API page, the product page, the richer My apps list, the
  Get started checklist, the welcome panel and the admin overview cards. This spec restyles today's
  layouts; it does not move or add page sections.
- **Renaming, removing or adding theme tokens.** Token names stay as in `docs/design/tokens.md`
  and spec 013 so customer themes keep working (decision 1). See Open questions for the prototype's
  extra variables.
- **An opt-in switch or a Classic/New preset choice** in Admin → Theme. Decision 2 rejected both;
  the old look comes back only by importing the theme file.
- **Theme editor changes.** Admin → Theme keeps its spec 013 fields, warnings and import/export.
- **Admin sidebar renaming** (API catalog / Manage APIs). An open thread in the design doc, settled
  in spec 2.
- **The phone header overflow** seen in the prototype at 390px. Checked and fixed in spec 2 if it
  reproduces in the real header.
- **Custom JavaScript or header/footer HTML.** Still excluded by spec 013.

## Open questions
- [ ] **Site mode versus the Theme menu.** Spec 013 lets the admin set the site to System, Always light
  or Always dark. Proposed default: the admin setting is the starting mode for a visitor with no
  saved choice, and the Theme menu still appears and overrides it per browser; Always light/dark
  only change which item is checked first. Alternative: hide the menu when the admin forces a mode.
  — Elango
- [ ] **"Never customised" for a partly edited theme.** Proposed default: only token values the admin
  never saved move to the new defaults; any value they saved is kept. Alternative: any saved theme
  keeps all of the old values. — Elango, then tech lead
- [ ] **Prototype-only variables.** The prototype uses names that are not in `tokens.md` today
  (`--code-bg`, `--code-fg`, `--m-get`/`--m-post`/`--m-patch`/`--m-delete` and their `-bg` pairs,
  `--proposal`, `--hover-shadow`). With token names unchanged, are these internal component
  variables derived from existing tokens, not editable in Admin → Theme? — tech lead, with the UI designer
- [ ] **Where the screenshots and old-defaults file live.** Proposed: the theme file in `deploy/themes/`
  (or `docs/`) in the repo, linked from the Changeset/release notes, with screenshots captured by
  the Playwright visual tests. — tech lead
- [ ] **Theme choice storage.** Proposed: `localStorage` per browser, with an inline script setting
  `data-theme` before first paint so criterion 5 has no flash. Signed-in users do not sync the choice
  across devices. — tech lead
- [ ] **Static demo on Vercel (spec 002).** Proposed: the demo shows the new defaults and the Theme
  menu like any fresh install. — Elango

---
<!-- Sections below are filled by later stages. -->

## Technical design  _(tech-lead)_
Components · API contract · Data model · Adapter calls · Risks

### Tasks
- [ ] [backend] …
- [ ] [frontend] …
- [ ] [qa] …

## UX  _(ui-designer)_
Summary + link to `docs/design/029-*.md`

## Build notes  _(backend-developer, frontend-developer)_

## Test report  _(qa-tester)_
Commit tested: `<sha>` · Portal: `<url from worktree-compose env>`

| Criterion | Test file | Result |
| --- | --- | --- |

Long notes go in `docs/specs/log/029.md`, not here.

### Bugs
<!-- Track every finding here. `node scripts/factory.mjs linear issue <id> bug|review` adds a key for a blocker or major only. -->
<!-- Examples: - [ ] Revoke leaves the Kong credential (minor); - [ ] JSO-140 Revoke leaves the Kong credential (major) -->
- [ ] …

## User testing  _(user-tester)_
| User story | Result | Evidence |
| --- | --- | --- |

One row per user-visible criterion. Evidence is a short quote of what was on the screen.
Name an image only for an open failure. On a retest, change only the failed rows.
Earlier rounds go in `docs/specs/log/029.md`. The full report is `docs/uat/029/report.md`.

## Review  _(tech-lead)_
`blocking` findings get a Fix task. `suggestion` findings do not, and they do not
return the spec to building. Earlier rounds go in `docs/specs/log/029.md`.

## Definition of Done
- [ ] Every acceptance criterion has a passing automated test
- [ ] Every user story passes in the browser (User testing section)
- [ ] lint, typecheck, unit, integration and e2e all green in CI
- [ ] Quickstart (`docker compose up`) still works end to end
- [ ] API contract, README and docs updated
- [ ] Tech-lead review has no blocking findings
- [ ] Elango merged the PR
