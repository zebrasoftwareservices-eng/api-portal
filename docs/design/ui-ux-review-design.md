# Portal UI and UX review — design decisions

Grill session 2026-12-03 · Owner: Elango · Status: decisions settled, not yet specified

## Summary

The portal's look and the developer journey get a **refresh**: new default theme values (crisp
developer-tool look, neutral greys, Inter, 6px radius, indigo `#4f46e5` primary, a full dark
palette, a System / Light / Dark theme menu), keeping every token name so customer themes keep
working. The developer journey is reworked first: a hero home page with search and "Get a key in
three steps" that admins can rearrange with a section builder, a three-column API page with a key
status card, a product page with plan tiers side by side, a richer My apps list, a Get started
checklist and a first-sign-in welcome panel. The admin sidebar is shown in full in the prototype,
which also flags a naming fix. The new defaults apply automatically on upgrade. The work ships as
two specs: the theme refresh first, then the UX changes. The clickable prototype is
[`ui-ux-review-visual.html`](ui-ux-review-visual.html) (Home, API page, Product, My apps and Admin
screens; developer-state and viewer selectors; light and dark).

## Terms

- **developer journey** — The path an API consumer walks: catalog, API page, sign-up, create app,
  get a key, first call in Try it. *Avoid:* user flow, funnel.
- **admin area** — Everything under `/admin`: APIs, products and plans, requests, apps, pages,
  navigation, theme, gateways, insights, tracing, settings. *Avoid:* backoffice, console.
- **default theme** — The built-in token values in `docs/design/tokens.md` that every portal shows
  until an admin changes them in Admin → Theme. The admin area always uses them. *Avoid:* skin, brand.

## Why

In Elango's words: "I want to review my current UI design and how can I improve the current UI and
UX design." And: "I'm developing an API portal for the gateway, my competitor is Apiable, I want to
design and develop my api-portal UI and UX design like a top high quality and top companies portal."

Today the portal works end to end but looks close to stock shadcn/ui: slate text, a `#1d4ed8` blue
primary, system fonts, an `8px` radius. The home page is the catalog list itself, `/apis` is a
second plainer list of the same APIs, a new developer lands on an empty My apps page with no
guidance, and the API page puts the access action apart from the reference. The aim is to look
like the best developer-tool brands (Stripe, Twilio, Vercel, Scalar) rather than like Apiable, and
to beat Apiable on what it charges for: open source, self-hosted, a five-minute quickstart.

## Locked decisions

### 1. Refresh, not polish or redesign (Q3)

**Decision: B — Refresh.** New default theme values, type scale and page layouts, keeping every
token name and the theming contract from spec 013.

| Option | UX | Correctness | Risk | Cost |
| --- | --- | --- | --- | --- |
| A. Polish inside today's layout and look | mixed | good | good | good |
| **B. Refresh: new defaults, type scale, layouts; token names unchanged** | **good** | **good** | **mixed** | **good** |
| C. Redesign: rework IA and navigation, add or rename tokens | good | mixed | poor | mixed |

A refresh makes the first impression clearly better while every saved customer theme keeps working,
because token names do not change. Its weakest axis is risk: changing default values shifts the
look of every portal that never customised its theme (see decision 2).

- **A lost** because it is the safest but leaves the portal looking like generic shadcn, which
  undercuts the reputation goal.
- **C lost** because renaming or adding tokens breaks customer themes, and reworking navigation
  reopens decisions from specs 019 and 024.

Thread note: Elango wrote "im ok with complete" on this question. I asked whether that meant a
complete redesign (C). The answer was not changed, so B stands, applied completely across every screen.

### 2. New defaults apply automatically on upgrade (Q5)

**Decision: A — Automatic.** New defaults apply on upgrade, announced in the changelog with
before/after screenshots.

| Option | UX | Correctness | Risk | Cost |
| --- | --- | --- | --- | --- |
| **A. Automatic on upgrade, changelog with before/after** | **good** | **good** | **mixed** | **good** |
| B. Opt-in switch in Admin → Theme; upgrades keep the old look | mixed | mixed | good | good |
| C. Two named presets (Classic and New) | good | mixed | good | good |

The project is pre-1.0 with few real deployments, and keeping two default themes doubles every
visual test and screenshot. Its weakest axis is risk: a live portal's look changes on upgrade,
which is hard for that admin to undo. **Mitigation required:** the release notes include the old
default values as a theme file the admin can import in Admin → Theme.

- **B lost** because it leaves old installs on a look the project is moving away from.
- **C lost** for the same reason, and because it adds a preset concept the theme editor lacks.

### 3. Home page: hero, then featured products and the catalog (Q9)

**Decision: A.** `/` opens with a hero (portal name and tagline from theme settings, a search box,
"Get a key in three steps"), then featured products, then the catalog. `/apis` becomes the full
filterable catalog.

| Option | UX | Correctness | Risk | Cost |
| --- | --- | --- | --- | --- |
| **A. Hero, featured products, catalog; `/apis` is the full catalog** | **good** | **good** | **mixed** | **good** |
| B. Keep `/` as the catalog, polished, with a three-step strip | mixed | good | good | good |
| C. `/` is an admin-built spec-014 page with a hero template | good | mixed | mixed | mixed |

The hero turns the first screen from a list into an invitation and removes today's duplicate
catalog. Its weakest axis is risk: a portal with no tagline needs a sensible default, and moving
the catalog can break bookmarks. **Required:** a default tagline, and a redirect for any old
catalog URLs that move.

- **B lost** because it keeps the list-first feel that separates generic portals from top ones.
- **C lost** as the default because it depends on every admin writing a good home page; decision 4
  gives admins that power on top of A.

### 4. Home page customisation: section builder now, sandboxed code later (Q12)

**Decision: D — A then B.** Ship a section builder now: the admin orders and toggles sections
(Hero, Featured products, Catalog, Custom content) and styles them with Admin → Theme custom CSS.
Custom content is a sanitised spec-014 page. **No JavaScript.** A sandboxed custom-code section
(HTML, CSS and JS in an iframe on a separate origin) follows later as its own spec.

| Option | UX | Correctness | Risk | Cost |
| --- | --- | --- | --- | --- |
| A. Section builder, sanitised content, custom CSS, no JS | good | good | good | good |
| B. Full HTML/CSS/JS in a sandboxed iframe on a separate origin | mixed | mixed | mixed | good |
| C. Full HTML/CSS/JS injected straight into the portal page | good | mixed | poor | good |
| **D. A now, B later as its own spec** | **good** | **good** | **good** | **good** |

Elango asked for admins to be able to set their own HTML, CSS and JS home page and optionally
include the catalog. Spec 013 deliberately excluded custom JavaScript and header/footer HTML
because "script injection is a security risk that needs its own design". A script on the portal's
own origin can read the developer's session and any key shown in the key-reveal dialog. D is best
or tied on every axis; what it gives up is that full custom JavaScript waits a release.

- **A alone lost** only because it leaves no path for admins who truly need JavaScript.
- **B alone lost** because a sandboxed iframe is a worse default (separate scroll and height
  handling, harder styling) and needs the security design first.
- **C lost** because any script could read developers' sessions and freshly revealed keys. A
  reputable open-source portal cannot ship that.

### 5. Findings become two specs (Q8)

**Decision: A.** Spec one is the default-theme refresh: tokens, type scale, the dark palette, the
theme menu, and components in `packages/ui`. Spec two covers the developer-journey UX changes.

| Option | UX | Correctness | Risk | Cost |
| --- | --- | --- | --- | --- |
| **A. Two specs: theme refresh first, then UX changes** | **good** | **good** | **good** | **good** |
| B. One big spec | good | mixed | poor | good |
| C. One spec per screen or step | mixed | mixed | good | poor |

The refresh is shared plumbing every screen depends on, so landing it first means the UX changes
are built and screenshot-tested once, on the new look. Two specs keep PRs reviewable and stay well
inside the Linear issue budget. Best or tied on every axis; the price is that the UX changes wait
about a sprint for the theme.

- **B lost** because one huge PR is hard to review and risks breaking the quickstart.
- **C lost** because it multiplies Linear issues and QA runs.

Thread note: Elango wants to see the design and then say what to implement and what to skip. The
items under "Routine choices" and the screen list below are written so each can be kept or dropped
on its own.

## Routine choices

- **Q1, surface first: A — the developer journey** (catalog → API page → sign-up → app → key →
  first call). Every installing company shows it to its API consumers, and time to first call is
  the product's headline promise. The first-run setup wizard is the natural next review.
- **Q2, evidence: A + C** — walk the running portal and screenshot every step for a heuristic
  review (hierarchy, spacing, copy, empty and error states, accessibility), and benchmark the same
  steps against Apiable (the direct competitor) and best-in-class portals (Stripe, Twilio, Zudoku,
  Scalar). Check each borrowed pattern against our model (plans, teams, approvals) before adopting it.
- **Q7, where to walk: C — both.** Use the local `docker compose` stack with real Kong, seeded with
  two or three realistic APIs and products, for the full journey. Use the Vercel demo for the first
  impression an evaluator gets.
- **Q4, default look: A — crisp developer-tool.** Neutral greys, one strong accent, Inter (already
  self-hosted from spec 013, no third-party download), `6px` radius, more contrast between
  sections. Elango's reason: it should look like a top-company portal.
- **Q6, accent: A — indigo `#4f46e5`** for `--primary` in light mode. In the prototype, dark mode
  uses `#818cf8`, about 6.9:1 on the dark background. Every primary/background pair must keep
  ≥ 4.5:1 contrast. This is only the **default**: admins still set their own palette in Admin → Theme.
- **Q10, API page: A — three columns at ≥ 1280px.** Endpoint navigation on the left, with a
  persistent *Get access* card at its top showing the developer's key status. The description sits
  in the middle, with a sticky code and Try it panel (request, response, trace) on the right.
  Narrower screens collapse to fewer columns.
- **Q11, first call: A — a Get started checklist** on the dashboard: pick an API → create app →
  copy key → make first call. It ticks itself off from real events (app created, key revealed,
  first 2xx call seen by Kong) and hides after the first successful call.
- **Q13, menu introduction: B — a welcome panel** on first sign-in. It is a dismissible card at the
  top of My apps (developers) or the admin overview (admins). It lists each menu with one line on
  what it does and a link. Developers see APIs, Products, My apps, Teams, Search and the Theme
  button. Admins see the sidebar groups. "Got it" dismisses it, and "Show welcome again" in the
  account menu replays it. *Seen* is a flag on the user stored on the server, not in the browser.
  It sits above the Get started checklist.

### Changes drawn during the session (visual feedback)

These came from feedback on the prototype rather than from a question. Each one is part of the UX spec.

- **Theme menu.** The site header on every screen gets a Theme icon button (`aria-label="Theme"`)
  with System (default), Light and Dark. System follows `prefers-color-scheme` live, and the choice
  persists per browser. Today the real header only toggles light/dark from the admin top bar, with
  no way back to System.
- **Full dark palette** for the refreshed theme on every screen, including method badges, the code
  and Try it panel, and the Customize home panel.
- **My apps with several apps.** A team switcher and a *Create app* button sit at the top. Each app
  row shows the name, product and plan, an access status badge (active, pending approval), the
  masked key and its creation date, calls this month against the quota with the 2xx/4xx/5xx split,
  a quota warning near the limit, and *Open app*, *Try it* and *Regenerate key*. Clicking a row
  opens an app detail view with usage, the key and a regenerate confirmation. An Access requests
  list sits below the table.
- **Product page** (`/products/[slug]`): breadcrumb and header with self-service and approval
  badges (plus *Visibility* and *Edit product* for admins), a Markdown description, cards for the
  APIs it includes, and the free plan tiers side by side. Each tier shows rate limit, monthly quota,
  whether approval is required, and which APIs it includes or excludes. There are **no prices**.
  The main action follows the developer's state: signed out "Sign in to subscribe"; signed in
  "Subscribe" and "Create app with this plan"; subscribed "Your app *X* is on *Plan* · Change plan";
  pending "Request pending approval". Featured product cards on the home page link here.
- **Admin overview.** The admin screen shows the full 240px sidebar with the Admin group expanded,
  and stat tiles on `/admin/insights`: 30-day sign-ups, active apps, top API, median time to first
  call. Two new cards follow: Pending requests (linking to Requests) and Gateway status. Below
  1024px the sidebar becomes a 280px drawer.

## Verified facts

Established by reading the repo rather than asking:

- The portal has about 50 routes: the public journey, 17 admin screens plus the setup wizard, and
  account pages (`apps/portal/app`).
- `/` renders `CatalogView` (a "How it works" card, a Products grid, an APIs grid), and
  `/apis/(catalog)` is a second, plainer list of the same APIs.
- The default theme today: `--primary #1d4ed8`, system font stack, `--radius 8px`, card shadow
  `0 1px 2px rgb(15 23 42 / 0.06)` (`docs/design/tokens.md`). Components use only token variables,
  and customer themes override `:root`.
- Dark mode already exists: both palettes are editable in Admin → Theme, and the site mode can be
  System, Always light or Always dark (spec 013). The refresh needs new dark **values**, not a new mode.
- The header toggle (`apps/portal/components/header.tsx`) flips `data-theme` between light and dark
  in the admin top bar, with no way back to System.
- Spec 013 excludes custom JavaScript and header/footer HTML as needing their own security design.
  Spec 014 pages strip scripts, iframes, event attributes and `javascript:`/`data:` URLs.
- The admin sidebar (`apps/portal/components/admin-sidebar.tsx`) has two items labelled **APIs**:
  `/apis` (the public catalog, primary group) and `/admin/apis` (management, Admin group).
- `factory.config.json` sends backend, frontend, QA and user-tester roles to **Codex**, while
  AGENTS.md's role table says Grok.

## Risks

- **Upgrade surprise.** Automatic new defaults change live portals' looks (decision 2). Mitigate with
  before/after screenshots and the old values shipped as an importable theme.
- **Scalar layout coupling.** The three-column API page customises Scalar through config and CSS
  variables, which can break on a Scalar upgrade. Pin the version and add a Playwright screenshot test.
- **Moved catalog URLs.** Moving the catalog off `/` can break bookmarks. Add redirects.
- **Contrast regressions.** New palette values, especially the dark palette and status colours, must
  be re-checked against the ratios in `tokens.md`. Theme-editor warnings must still fire.
- **Quickstart.** Neither spec may slow `docker compose up` or the first paint. Inter is
  self-hosted, so there is no web-font download from a third party.
- **Phone header overflow.** While drawing v5 the prototype's signed-in header did not fit at 390px.
  Check the real header at phone width during the walk-through and fix it in the UX spec if it reproduces.
- **Welcome and checklist fatigue.** Two first-time aids on one screen can feel heavy. The panel
  dismisses with one click and the checklist hides after the first call.

## Deferred

- **Sandboxed custom-code home section** (HTML, CSS and JS in an isolated iframe). It is deferred by
  decision 4 and reopens as its own spec once the security design exists (origin, CSP, sizing,
  what the frame may read).
- **First-run setup wizard review** (Q1 option C). It reopens as the next grill after these two specs ship.
- **Admin-area UX review** beyond the sidebar rename (Q1 option B). It reopens after the developer journey ships.
- **Moderated user testing** with 3 to 5 developers (Q2 option D). It reopens after the first fixes land.

## Open threads

- **Admin sidebar naming.** The prototype suggests renaming the two "APIs" items to **API catalog**
  (`/apis`) and **Manage APIs** (`/admin/apis`). Not decided; small enough to settle in the UX spec.
- **Admin overview cards.** Pending requests and Gateway status on `/admin/insights` were drawn as
  "new on this page". They were not asked as a question; include them or drop them in the UX spec.
- **Coding agent.** Elango asked to implement these changes with **Grok** as the coding agent.
  `factory.config.json` currently names Codex for the build roles. Switching needs a config edit
  plus `node scripts/sync-agents.mjs`, and it changes every future spec. It is waiting for Elango's
  confirmation.
- **Q10 thread.** Elango wrote "ok wi" after accepting A, and the message may have been cut off.
