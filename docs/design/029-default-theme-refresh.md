# 029 — Default theme refresh: UX design

Spec: [`docs/specs/029-default-theme-refresh.md`](../specs/029-default-theme-refresh.md) ·
ADR [0022](../adr/0022-visitor-theme-cookie-rendered-by-the-server.md) ·
Tokens: [`tokens.md`](tokens.md) (updated by this spec) ·
Source: [`ui-ux-review-design.md`](ui-ux-review-design.md) and the prototype
[`ui-ux-review-visual.html`](ui-ux-review-visual.html) (tokens lines 99–148, Theme menu lines 188–203 and 984–994).

Two things change for people:
1. **Every screen gets the new look** — neutral greys, Inter, 6px radius, indigo primary, a full dark
   palette and dark code panels — from token changes only. No layout or flow changes; those are spec 2.
2. **Every visitor gets a Theme menu** in the header with System default, Light and Dark, rendered
   by the server so there is never a flash of the other mode.

Admins also get new rows in **Admin → Theme** for code panels, HTTP method badges, the proposal
badge and the card hover shadow.

---

## User flows

### A. Visitor picks a mode
1. Visitor opens any page. The server reads the `portal-theme` cookie; with none, it uses the site
   default mode from Admin → Theme (System on a fresh install). The first frame is already in the
   right mode.
2. Visitor activates the **Theme** button in the header (icon beside Search).
3. The menu opens with three radio items. The current choice has a check.
4. Visitor picks **Dark**. The page turns dark at once, the menu closes and focus returns to the
   Theme button. The trigger icon becomes a moon. Screen readers hear "Theme: Dark".
5. Visitor reloads or opens another page: it is dark from the first frame.

### B. Visitor goes back to following their device
1. Visitor who chose Dark opens the Theme menu.
2. Picks **System default** ("Follows your device · now Light").
3. Page switches to the OS mode. Later, when the OS switches light ↔ dark, the page follows live,
   with no reload, and the "now …" hint in the menu updates.

### C. Admin recolours code and method badges
1. Admin opens **Admin → Theme** → Colours card, Light tab.
2. Scrolls to **HTTP methods**, changes **GET text** to `#0000ff`.
3. Preview updates live: the GET badge in the preview turns blue. If contrast drops below 4.5:1 the
   standard low-contrast warning appears under the field.
4. Admin repeats on the Dark tab if wanted, then **Save theme**. GET badges on API pages use the
   new colour for every visitor in that mode.

---

## Screen 1 — Site header with the Theme button

**Purpose:** let anyone, signed in or not, on any screen, choose a colour mode.

**Placement (fixed order, all headers):**
- Public header, signed out: brand · nav · Search · **Theme** · Sign in · Create account
- Public header, signed in: brand · nav · Search · **Theme** · account menu
- Admin top bar (spec 024 shell): brand · Search · **Theme** · account menu
- At 375px: brand · Search icon · **Theme** · ☰ (public) or ☰ drawer · brand · Search icon · **Theme** · account (admin).
  The Theme button stays in the bar at every width; it is never moved into the mobile drawer.

The old `◐` "Toggle theme" button in the admin top bar is removed.

```
1280px, public, signed in
┌────────────────────────────────────────────────────────────────────────────────┐
│ ■ Acme Developers   APIs  Products  My apps  Docs   [⌕ Search  /]  [▣]  (AD)▾  │
└────────────────────────────────────────────────────────────────────────────────┘
                                                                      ▲ Theme button (icon only)

375px, public, signed out
┌─────────────────────────────────────┐
│ ■ Acme Developers      [⌕] [▣] [☰] │
└─────────────────────────────────────┘
```

**Theme button (trigger)**
- Ghost icon button, 34×34px at ≥768px, 40×40px below 768px (touch). `--radius`, transparent border.
- Colour `--muted-foreground`; hover and open state: background `--muted`, colour `--foreground`.
- Icon shows the **choice**, not the resolved mode: monitor for System default, sun for Light, moon
  for Dark. 16px inline SVG, `stroke: currentColor`, no fill.
- Accessible name is always exactly **"Theme"** (`aria-label`); no `title` tooltip, so the name is
  stable for tests and screen readers. `aria-haspopup="menu"`, `aria-expanded`.
- Without JavaScript the button is hidden (`<noscript>` style rule), because the menu cannot work;
  the page still renders in the saved or default mode from the server.

## Screen 2 — Theme menu (open)

**Purpose:** pick System default, Light or Dark. Primary action: select an item.

```
                          ┌──────────────────────────────┐
                          │ Theme                        │  ← group label, xs, muted-foreground
                          │ ▣  System default         ✓  │
                          │    Follows your device ·     │  ← xs hint, muted-foreground
                          │    now Dark                  │
                          │ ☼  Light                     │
                          │ ☾  Dark                      │
                          └──────────────────────────────┘
```

- shadcn **DropdownMenu** with `DropdownMenu.Label` + `DropdownMenu.RadioGroup` of three
  `DropdownMenu.RadioItem`s (role `menuitemradio`, `aria-checked`). Menu `aria-label="Theme"`.
- Opens below the trigger, aligned to its end edge, 6px gap; min-width 200px; collision padding
  16px so at 375px it never leaves the viewport.
- Surface `--popover` / `--popover-foreground`, 1px `--border`, `--radius`, `--portal-shadow-overlay`,
  4px padding. Items 14px, 8px padding, 4px radius (`--radius` − 2px); hover and keyboard highlight
  `--muted`. Check mark 14px in `--primary` on the checked item, hidden on the others (still
  conveyed by `aria-checked`).
- Choosing an item: writes the cookie, updates `<html data-theme>` (removed for System default),
  closes the menu, returns focus to the trigger, announces the result in a polite live region.

### Copy (exact)
| Element | Text |
| --- | --- |
| Trigger `aria-label` | `Theme` |
| Menu label | `Theme` |
| Item 1 | `System default` |
| Item 1 hint | `Follows your device · now Light` / `Follows your device · now Dark` |
| Item 2 | `Light` |
| Item 3 | `Dark` |
| Live region after a choice | `Theme: System default` / `Theme: Light` / `Theme: Dark` |

The "now Light/Dark" hint reads `prefers-color-scheme` and updates live while the menu is open.

### States
| State | What the visitor sees |
| --- | --- |
| First visit, site default **System** (fresh install) | Page in the OS mode; System default checked; monitor icon. |
| First visit, site default **Always light / Always dark** | Page in that mode; Light or Dark checked (the menu checks the effective choice); sun or moon icon. |
| Chose Light or Dark earlier | That mode on every page from the first frame; that item checked. |
| Chose System default, OS switches while the page is open | Colours follow at once with no reload; hint updates to the new "now …". |
| Cookie value unknown or tampered | Treated as no cookie: page renders in the site default (System default on a fresh install) and that item is checked. The raw value never appears on the page. The next choice overwrites the cookie. |
| Browser blocks cookies | The choice applies to the current page; the next page returns to the site default. No error message — nothing the visitor can fix here. |
| JavaScript disabled | Server-rendered mode is correct; Theme button hidden. |
| Cached page whose markup disagrees with the cookie | The head script corrects `data-theme` before first paint; no visible change. |
| Loading / empty / error / no permission | Not applicable: the menu has no data to load and is available to everyone, including signed-out visitors and on error pages. |

## Screen 3 — The restyled portal (all screens)

No layout changes. Every screen takes the new tokens. Representative screens checked in light and
dark: `/` (home), `/apis`, an API page with its code panels and Try it, My apps, `/admin`.

### Component rules (shadcn names; tokens only, no literals)
| Component | Light / dark treatment |
| --- | --- |
| **Header** | `--background` surface, 1px `--border` bottom, height `--portal-header-height`; nav 14px weight 500 `--muted-foreground`, current page `--foreground`. Brand weight 700, `-0.01em`. |
| **Header search** | 34px high, `--muted` fill, `--border`, `--radius`, placeholder `--muted-foreground`, `kbd` hint in mono xs. |
| **Button** | Default 36px high (sm 30px, 13px text), `--radius`, weight 500. Primary `--primary`/`--primary-foreground`; secondary `--secondary`/`--secondary-foreground` + `--border`; ghost transparent, hover `--muted`; destructive `--destructive`/`--destructive-foreground`; link `--primary`, underline on hover. |
| **Input, Select, Textarea** | 36px high, 16px text, `--background` fill (dark too — never white), 1px `--input`, `--radius`; focus ring per tokens.md. Select content uses `--popover`. |
| **Card** | `--card`, 1px `--border`, `--radius`, `--portal-shadow-card`. A clickable card (API card, product card) on hover: border `--input` + `--hover-shadow`, transition `--portal-duration`; no movement under reduced motion. |
| **Badge** | Pill, 12px weight 500, 1px `--border`, `--muted` / `--muted-foreground`. Status badges keep word + icon. |
| **Method badge** (existing, restyled) | Pill, mono 12px weight 600, uppercase method word, text `--m-<method>` on `--m-<method>-bg`, no border. PUT uses patch tokens; HEAD and OPTIONS use get tokens. |
| **Proposal badge** | Pill, 12px weight 600, `--proposal-fg` on `--proposal`, word "Proposal". |
| **Code panel** (samples, request/response, Try it response) | `--code-bg`, 1px `--code-border`, `--radius`, 13px mono `--code-fg`. Tab row and labels `--code-muted`; selected tab `--code-fg` with a 2px `--primary` underline. Copy button ghost on the panel: `--code-muted`, hover `--code-fg`. Horizontal scroll inside the panel; the page never scrolls sideways. Same dark panel in both modes. |
| **Table** | Header row `--muted` with `--muted-foreground` 12px weight 500; rows divided by `--border`; row hover `--accent`. |
| **Alert** | Subtle tokens with matching text colour, icon + word (unchanged rules). |
| **Dialog, DropdownMenu, Popover, Toast** | `--popover`/`--card` surfaces, `--border`, `--portal-shadow-overlay`, backdrop `--portal-overlay`. |
| **Admin sidebar** (spec 024) | Current item `--accent` fill, `--accent-foreground` text, 3px `--primary` bar; others `--muted-foreground`. |
| **Skeleton** | `--muted`, pulse off under reduced motion. |
| **Headings** | h1 30/36 700 `-0.02em` (24/32 at 375px); h2 18/28 600 `-0.01em`; h3 16 600. Home hero h1 44/48 (32/38 at 375px) `-0.03em`. |
| **Scalar reference / Try it** | Existing `--scalar-*` mapping; follows the portal mode. Its code blocks should read `--code-*` where Scalar exposes a variable. |

### Dark mode — no light leftovers
Every element on the criterion 2 pages draws background, border and text from the dark table in
tokens.md (or is transparent). Specifically check: table header row, input and select fills,
select/menu popovers, skeletons, toasts, dialogs, empty-state illustrations (`currentColor`),
code panels, method and proposal badges, Scalar panels, the admin sidebar and focus rings.
`color-scheme: dark` is set so native scrollbars, checkboxes and date pickers are dark.
Uploaded logos are shown as uploaded (unchanged from spec 013).

## Screen 4 — Admin → Theme: new colour groups

**Purpose:** let an admin brand code panels, method badges, the proposal badge and the hover shadow
in both modes. Primary action: **Save theme** (existing).

The existing Colours card (Light / Dark tabs, Reset colours) gains four `h3` groups below the nine
existing fields, which move under a first `h3` **Base colours**. Same ColorField, validation,
contrast warnings, preview, Reset, export and import as spec 013.

```
1280px
┌─ Colours ────────────────────────── [ Light | Dark ]  Reset colours ─┐
│ Base colours                                                          │
│   …nine spec 013 fields, unchanged…                                   │
│ Code panels                                                           │
│   Code background   [■ #0a0a0a]     Code text        [■ #e5e5e5]      │
│   Code secondary    [■ #a3a3a3]     Code border      [■ #262626]      │
│ HTTP methods                                                          │
│   ( GET )    GET text    [■ #047857]   GET fill    [■ #ecfdf5]        │
│   ( POST )   POST text   [■ #4338ca]   POST fill   [■ #eef2ff]        │
│   ( PATCH )  PATCH text  [■ #a16207]   PATCH fill  [■ #fefce8]        │
│   ( DELETE ) DELETE text [■ #b91c1c]   DELETE fill [■ #fef2f2]        │
│ Proposal badge                                                        │
│   ( Proposal )  Badge fill [■ #b45309]   Badge text [■ #ffffff]       │
│ Hover shadow                                                          │
│   Shadow colour [■ #0a0a0a]  Opacity [  6 ] %                         │
└───────────────────────────────────────────────────────────────────────┘

375px: one field per row; the sample badge sits above its pair.
```

- Each method row and the proposal row start with a live sample badge (the real Method/Proposal
  badge component, `aria-hidden="true"` because the fields carry the labels).
- At ≥768px fields are in a two-column grid (text left, fill right); below 768px one column.
- **Hover shadow** uses ColorField with a new `alpha` variant: a colour swatch and hex field plus an
  **Opacity** number input (0–100, step 1, suffix `%`). Together they store `#rrggbbaa`. The hex field
  also accepts a pasted eight-digit value and updates Opacity.

### Field labels and hints (exact)
| Key | Label | Hint |
| --- | --- | --- |
| `codeBg` | Code background | Code samples, requests and responses. |
| `codeFg` | Code text | Needs 4.5:1 on Code background. |
| `codeMuted` | Code secondary | Comments, line numbers and panel labels. Needs 4.5:1 on Code background. |
| `codeBorder` | Code border | Decorative; no contrast needed. |
| `mGet` | GET text | Needs 4.5:1 on GET fill. |
| `mGetBg` | GET fill | Also used for HEAD and OPTIONS. |
| `mPost` | POST text | Needs 4.5:1 on POST fill. |
| `mPostBg` | POST fill | — |
| `mPatch` | PATCH text | Needs 4.5:1 on PATCH fill. |
| `mPatchBg` | PATCH fill | Also used for PUT. |
| `mDelete` | DELETE text | Needs 4.5:1 on DELETE fill. |
| `mDeleteBg` | DELETE fill | — |
| `proposal` | Badge fill | Marks draft and proposed APIs. |
| `proposalFg` | Badge text | Needs 4.5:1 on Badge fill. |
| `hoverShadow` | Shadow colour + Opacity | Shown under API and product cards on hover. |

### Messages (exact)
| Case | Copy |
| --- | --- |
| Invalid six-digit colour | Existing spec 013 message, unchanged. |
| Invalid hover shadow | `Enter a colour as #rrggbbaa, for example #0a0a0a0f.` |
| Opacity out of range | `Opacity must be between 0 and 100.` |
| Low contrast (new pairs) | Existing pattern: `⚠ Low contrast: 3.2:1 between Code text and Code background. Text needs at least 4.5:1.` (labels from the table above, e.g. "GET text and GET fill", "Badge text and Badge fill"). |
| Server validation error | Shown under the field the problem pointer names (`/values/colors/<mode>/<key>`), as for spec 013 fields. |

**Default mode fieldset** — hint text changes from "Both palettes are saved either way." to:
`Visitors see this until they choose from the Theme menu in the header. Both palettes are saved either way.`

### Preview card additions
The existing Preview (with its Light/Dark preview toggle) adds, below the current sample:
a short code panel (three lines: a comment in Code secondary, a `curl` line in Code text), the four
method badges in a row, a Proposal badge, and two small cards side by side labelled `Card` and
`Card on hover` (the second rendered permanently with `--hover-shadow` and `--input` border).

### States
| State | Behaviour |
| --- | --- |
| Loading | Existing skeleton; the new groups are part of it. |
| Error loading | Existing "Couldn't load the theme" card. |
| Theme saved before spec 029 | New fields show the shipped defaults (server fills them); no notice. Saving stores all 24 keys. |
| Unsaved changes / saving / saved | Existing spec 013 behaviour. |
| Import file without the new keys | Accepted; the new keys take the shipped defaults; existing success message. |
| Contrast warning | Under the field, as spec 013; tab label shows the warning count. |
| Reset colours | Resets all 24 keys for the active mode. |
| No permission | Unchanged: only admins reach Admin → Theme (existing 403 page). |

---

## Accessibility (WCAG 2.2 AA)

- **Keyboard, Theme menu:** Tab reaches the Theme button in header order (after Search, before the
  account menu or Sign in). Enter, Space or ArrowDown opens and focuses the first item; ArrowUp opens
  and focuses the last. Arrow keys move, Home/End jump, typing S/L/D jumps by first letter. Enter or
  Space selects and closes; Escape closes without change. In both cases focus returns to the Theme
  button. Tab closes the menu and moves on.
- **Roles:** trigger `aria-haspopup="menu"` + `aria-expanded`; `role="menu"` labelled "Theme";
  items `menuitemradio` with `aria-checked`. The hint "Follows your device · now Dark" is part of
  item 1's accessible name via `aria-describedby`.
- **Announcement:** a visually hidden `role="status"` region announces "Theme: Dark" after a choice,
  because the menu closes and the check is no longer visible.
- **Focus visible:** `outline: 2px solid var(--ring); outline-offset: 2px` on every control in both
  modes; menu items also get the `--muted` highlight.
- **Contrast:** every text pair in tokens.md is ≥ 4.5:1 in both modes (measured); UI boundaries
  (`--input`) ≥ 3:1 (4.7:1 light, 4.2:1 dark). Method and proposal badges print their word, so colour
  is never the only signal.
- **Target size:** Theme button 34px desktop, 40px mobile; menu items ≥ 32px high (WCAG 2.5.8).
- **Motion:** colour changes are instant (no cross-fade); card hover transitions drop to 0ms under
  `prefers-reduced-motion`.
- **No flash:** the first frame is in the chosen mode, so people sensitive to bright flashes are
  not hit by a white frame in dark mode.
- **Admin editor:** every new field has a visible label; sample badges are `aria-hidden`; Opacity is
  a labelled number input with `%` as visible text, not part of the value.

## Responsive behaviour

| | 375px | 1280px |
| --- | --- | --- |
| Header | 56px; brand, Search icon, Theme (40px), ☰. Theme stays in the bar. | 64px; full nav, Search field 220px, Theme (34px), account. |
| Theme menu | Anchored to the trigger's end edge, 16px viewport padding, min-width 200px. | Same, aligned end, 6px below the trigger. |
| Code panels | Full width; code scrolls horizontally inside the panel. | As now, inside the content column. |
| Headings | h1 24/32, hero 32/38. | h1 30/36, hero 44/48. |
| Admin → Theme | One field per row; sample badge above its pair. | Two-column field grid; sample badge left of each pair. |

## Open points for build
- None blocking. If Scalar does not expose a variable for its code block background, map it to
  the nearest dark token available and record the gap in Build notes.
