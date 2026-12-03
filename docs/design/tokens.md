# Design tokens

Owned by the ui-designer. `packages/ui` turns this file into CSS variables and a Tailwind
preset. Components use these variables only — never a literal colour, font, radius or
shadow — so a customer theme is a stylesheet that overrides `:root` variables and nothing else.

Names follow the shadcn/ui convention (`--background`, `--primary`, …) so shadcn components
work unchanged and people who already theme shadcn know the names. Portal-specific tokens
use the `--portal-` prefix.

Spec 001 shipped one light theme. Spec 013 adds the dark defaults below and runtime themes:
admins override these variables from **Admin → Theme**, and the server serves the result as
`/v1/theme.css`. The admin area always uses these built-in values.

Spec 029 replaces the defaults with the UI/UX review design (neutral greys, Inter, 6px radius,
indigo primary, full dark palette) and adds the code, proposal, HTTP method and hover-shadow
tokens. A stored spec 013 theme is not converted; it keeps its nine colours and takes the new
defaults for the new tokens. Every value below was measured with the WCAG 2.2 formula.

## Colour

Values are hex for readability; `packages/ui` may store them in whatever format its Tailwind
version expects (HSL channels or OKLCH), as long as the rendered colour is the same.
Contrast ratios are against the background the token is meant to sit on.

| Token | Value | Used for | Contrast |
| --- | --- | --- | --- |
| `--background` | `#ffffff` | Page background | — |
| `--foreground` | `#0a0a0a` | Body text, headings | 19.8:1 on background |
| `--card` | `#ffffff` | Card, dialog, table surfaces | — |
| `--card-foreground` | `#0a0a0a` | Text on cards | 19.8:1 |
| `--popover` | `#ffffff` | Menus, select lists | — |
| `--popover-foreground` | `#0a0a0a` | Text in menus | 19.8:1 |
| `--muted` | `#f5f5f5` | Subtle fills: table header, skeletons, search field, menu item hover | — |
| `--muted-foreground` | `#525252` | Secondary text, hints, metadata | 7.8:1 on background, 7.2:1 on muted |
| `--primary` | `#4f46e5` | Primary buttons, links, selected states | 6.3:1 on background |
| `--primary-foreground` | `#ffffff` | Text on primary | 6.3:1 on primary |
| `--secondary` | `#f5f5f5` | Secondary buttons | — |
| `--secondary-foreground` | `#0a0a0a` | Text on secondary | 18.2:1 |
| `--accent` | `#eef2ff` | Hover and highlighted rows, current sidebar item | — |
| `--accent-foreground` | `#3730a3` | Text on accent | 8.9:1 (`--primary` on accent 5.6:1) |
| `--destructive` | `#b91c1c` | Revoke buttons, error text and icons | 6.5:1 on background |
| `--destructive-foreground` | `#ffffff` | Text on destructive | 6.5:1 |
| `--portal-destructive-subtle` | `#fef2f2` | Error alert background | `--destructive` text 5.9:1 on it |
| `--portal-success` | `#15803d` | Active badge, success icon and text | 5.0:1 on background |
| `--portal-success-subtle` | `#f0fdf4` | Success alert / Active badge background | `--portal-success` 4.8:1 on it |
| `--portal-warning` | `#92400e` | Warning text and icon | 7.1:1 on background |
| `--portal-warning-subtle` | `#fffbeb` | Warning alert background ("shown once" notice) | `--portal-warning` 6.8:1 on it |
| `--border` | `#e5e5e5` | Decorative dividers, card and table borders | decorative only |
| `--input` | `#737373` | Borders of inputs, selects, checkboxes, radios | 4.7:1 on background (≥3:1, WCAG 1.4.11) |
| `--ring` | `#4f46e5` | Focus ring | 6.3:1 on background |

Rules:
- Text never uses `--border`. Form-control boundaries use `--input`, which meets 3:1.
- Status is never shown by colour alone; every badge and alert also has a word and an icon.
- A theme that overrides a colour pair must keep the listed contrast (4.5:1 text, 3:1 UI).

### Code, proposal, HTTP method and hover tokens (spec 029)

Editable in Admin → Theme for light and dark. `ThemeColors` key in brackets.

| Token | Light | Dark | Used for | Contrast (light / dark) |
| --- | --- | --- | --- | --- |
| `--code-bg` (`codeBg`) | `#0a0a0a` | `#050505` | Code panels, request/response samples, Try it response body | — |
| `--code-fg` (`codeFg`) | `#e5e5e5` | `#e5e5e5` | Code text | 15.7:1 / 16.2:1 on code-bg |
| `--code-muted` (`codeMuted`) | `#a3a3a3` | `#a3a3a3` | Comments, line numbers, panel labels, copy-button text | 7.9:1 / 8.1:1 on code-bg |
| `--code-border` (`codeBorder`) | `#262626` | `#262626` | Code panel border and tab divider | decorative only |
| `--proposal` (`proposal`) | `#b45309` | `#fbbf24` | "Proposal" badge fill (draft and proposed APIs) | — |
| `--proposal-fg` (`proposalFg`) | `#ffffff` | `#0a0a0a` | Text on the proposal badge | 5.0:1 / 11.9:1 on proposal |
| `--m-get` / `--m-get-bg` | `#047857` / `#ecfdf5` | `#6ee7b7` / `#022c22` | GET badge text / fill | 5.2:1 / 9.9:1 |
| `--m-post` / `--m-post-bg` | `#4338ca` / `#eef2ff` | `#a5b4fc` / `#1e1b4b` | POST badge | 7.1:1 / 8.0:1 |
| `--m-patch` / `--m-patch-bg` | `#a16207` / `#fefce8` | `#fde047` / `#2a2205` | PATCH and PUT badge | 4.8:1 / 12.0:1 |
| `--m-delete` / `--m-delete-bg` | `#b91c1c` / `#fef2f2` | `#fca5a5` / `#3b0a0a` | DELETE badge | 5.9:1 / 9.0:1 |
| `--hover-shadow` (`hoverShadow`) | `0 4px 14px #0a0a0a0f` | `0 4px 14px #00000080` | Card hover lift (API cards, product cards) | decorative only |

- Light `--proposal` is `#b45309`, not the prototype's `#d97706`, which gives only 3.2:1 with white.
- The code panel is dark in both modes, so `--code-fg`, `--code-muted` and `--code-border` keep
  the same values; only `--code-bg` deepens in dark mode to stay distinct from `--card`.
- PUT, HEAD and OPTIONS reuse the nearest method pair: PUT → patch, HEAD and OPTIONS → get. The
  method word is always printed in the badge; colour is never the only signal.
- `--hover-shadow` is stored as `#rrggbbaa`; the geometry `0 4px 14px` is fixed. Hover lift also
  changes the border to `--input`, so it is visible without the shadow.

## Dark mode defaults

Applied under `@media (prefers-color-scheme: dark)` on `:root:not([data-theme=light])` and on
`:root[data-theme=dark]`. Since spec 029 both blocks are always emitted, whatever the site's default
mode; the mode a visitor sees is decided by the `portal-theme` cookie, then the site default
(ADR 0022). `DEFAULT_THEME.colors.dark` in `@portal/theme` must match the editable rows.
`styles.css` carries the same full palette, because the admin area does not load `theme.css`.

| Token | Value | Contrast |
| --- | --- | --- |
| `--background` | `#0a0a0a` | — |
| `--foreground` | `#fafafa` | 19.0:1 on background, 18.4:1 on card |
| `--card` / `--popover` | `#0f0f0f` | — (one step above the page, so cards read without shadows) |
| `--card-foreground` / `--popover-foreground` | `#fafafa` | 18.4:1 |
| `--muted` / `--secondary` | `#171717` | — |
| `--secondary-foreground` | `#fafafa` | — |
| `--muted-foreground` | `#a3a3a3` | 7.9:1 on background, 7.6:1 on card, 7.1:1 on muted |
| `--primary` / `--ring` | `#818cf8` | 6.6:1 on background, 6.4:1 on card |
| `--primary-foreground` | `#0a0a0a` | 6.6:1 on primary |
| `--accent` | `#1e1b4b` | — |
| `--accent-foreground` | `#c7d2fe` | 10.7:1 (`--primary` on accent 5.4:1) |
| `--border` | `#262626` | decorative only |
| `--input` | `#737373` | 4.2:1 on background (≥3:1) |
| `--destructive` | `#f87171` | 7.2:1 on background |
| `--destructive-foreground` | `#0a0a0a` | 7.2:1 |
| `--portal-destructive-subtle` | `#450a0a` | `--destructive` 5.8:1 on it |
| `--portal-success` | `#4ade80` | 11.4:1 on background |
| `--portal-success-subtle` | `#052e16` | `--portal-success` 8.6:1 on it |
| `--portal-warning` | `#fbbf24` | 11.9:1 on background |
| `--portal-warning-subtle` | `#451a03` | `--portal-warning` 9.0:1 on it |
| `--portal-shadow-card` | `0 1px 2px rgb(0 0 0 / 0.5)` | — |
| `--portal-shadow-overlay` | `0 10px 30px rgb(0 0 0 / 0.6)` | — |
| `--portal-overlay` | `rgb(0 0 0 / 0.7)` | Dialog backdrop |

Dark-mode code, proposal and method values are in the spec 029 table above. Every surface in dark
mode comes from this table; no component may fall back to a light-only value (white card, light
grey table header, pale badge). `color-scheme: dark` is set with the palette so native scrollbars,
form controls and the date picker turn dark. Scalar follows the portal's mode.

## Typography

| Token | Value |
| --- | --- |
| `--portal-font-sans` | `Inter, ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif` |
| `--portal-font-mono` | `ui-monospace, SFMono-Regular, "SF Mono", Menlo, Consolas, "Liberation Mono", monospace` |

Inter is the default since spec 029. It is the self-hosted Inter from spec 013, served from the
portal's own origin with `font-display: swap` (no third-party font host), so the system stack
paints first and the quickstart works offline. Admins can still pick another spec 013 font.

| Step | Size / line height | Weight | Letter spacing | Used for |
| --- | --- | --- | --- | --- |
| `--portal-text-xs` | 12px / 16px | 500 | 0 | Badges, menu group label, method badges |
| `--portal-text-sm` | 14px / 20px | 400 (nav 500) | 0 | Hints, table cells, metadata, header nav, menu items |
| `--portal-text-code` | 13px / 20px | 400 | 0 | Code panels, inline code, base URL |
| `--portal-text-base` | 16px / 24px | 400 | 0 | Body, inputs (16px stops iOS zoom on focus), h3 at 600 |
| `--portal-text-lg` | 18px / 28px | 600 | -0.01em | Card titles, section headings (h2), hero lead at 400 |
| `--portal-text-2xl` | 24px / 32px | 700 | -0.02em | Page heading (h1) at 375px |
| `--portal-text-3xl` | 30px / 36px | 700 | -0.02em | Page heading (h1) at ≥768px |
| `--portal-text-hero` | 44px / 48px at ≥768px, 32px / 38px below | 700 | -0.03em | Home hero heading only |

API keys, URLs, header names, slugs and paths are always set in `--portal-font-mono`.

## Spacing

4px base. Tailwind's default spacing scale is used as-is (`1` = 4px). Layout tokens:

| Token | Value | Used for |
| --- | --- | --- |
| `--portal-page-max-width` | `1200px` | Content container |
| `--portal-page-gutter` | `16px` below 768px, `32px` from 768px | Left/right page padding |
| `--portal-header-height` | `56px` below 768px, `64px` from 768px | Site header |
| `--portal-form-max-width` | `640px` | Create-app and import forms |
| `--portal-auth-max-width` | `400px` | Sign-up and sign-in cards |
| `--portal-prose-max-width` | `720px` | Text column of Markdown pages (spec 014) |
| `--portal-sidebar-width` | `240px` | Admin sidebar at ≥1024px (spec 024); the drawer below 1024px is 280px, max 85vw |

## Radius, shadow, motion

| Token | Value | Used for |
| --- | --- | --- |
| `--radius` | `6px` | Base radius: buttons, inputs, cards, menus, code panels (shadcn derives `sm` = 4px, `md` = 6px, `lg` = 8px) |
| `--portal-shadow-card` | `0 1px 2px rgb(10 10 10 / 0.05)` | Cards |
| `--portal-shadow-overlay` | `0 10px 30px rgb(10 10 10 / 0.18)` | Dialogs, menus |
| `--hover-shadow` | `0 4px 14px rgb(10 10 10 / 0.06)` | Card hover (editable, see spec 029 table) |
| `--portal-overlay` | `rgb(10 10 10 / 0.5)` | Dialog backdrop |
| `--portal-duration` | `150ms` | Hover, focus, menu and dialog transitions |

Badges and avatars are fully rounded (`999px`); that is a shape, not a token. Dark values for the
shadows and overlay are in the dark table.

Under `prefers-reduced-motion: reduce`, `--portal-duration` is `0ms` and skeletons don't pulse.

## Focus

All interactive elements: `outline: 2px solid var(--ring); outline-offset: 2px` on
`:focus-visible`. Never remove the outline without this replacement.

## Mapping to Scalar

`@scalar/api-reference-react` is themed with its own variables. `packages/ui` sets them
from ours (custom theme, `hideDarkModeToggle: true`; since spec 013 the dark state follows the portal's mode) so a
customer theme flows into the reference automatically:

| Scalar variable | Portal token |
| --- | --- |
| `--scalar-font` | `--portal-font-sans` |
| `--scalar-font-code` | `--portal-font-mono` |
| `--scalar-background-1` | `--background` |
| `--scalar-background-2` | `--muted` |
| `--scalar-background-3` | `--secondary` |
| `--scalar-color-1` | `--foreground` |
| `--scalar-color-2` | `--muted-foreground` |
| `--scalar-color-3` | `--muted-foreground` |
| `--scalar-color-accent` | `--primary` |
| `--scalar-background-accent` | `--accent` |
| `--scalar-border-color` | `--border` |
| `--scalar-color-red` | `--destructive` |
| `--scalar-color-green` | `--portal-success` |
| `--scalar-color-orange` | `--portal-warning` |
| `--scalar-radius` | `--radius` |
