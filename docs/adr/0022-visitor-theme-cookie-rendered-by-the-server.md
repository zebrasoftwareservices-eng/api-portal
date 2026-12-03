# ADR 0022 — Visitor theme choice is a cookie the server renders

- Status: Proposed (accept by merging)
- Date: 2026-12-03
- Spec: 029 Default theme refresh

## Context
Spec 029 gives every visitor a header Theme menu (System default, Light, Dark) that must render
without a flash of the wrong mode, follow the OS live when System is chosen, and override the
admin's site mode (spec 013 `defaultMode`) for that browser only. It also makes the code, HTTP
method, proposal and hover-shadow tokens editable in Admin → Theme. ADR 0016 stores the theme as
typed values in Postgres and serves it as runtime CSS; the root layout is already dynamic.

## Decision
1. **The choice is a first-party cookie** `portal-theme` = `light` | `dark` | `system`
   (`Path=/`, one year, `SameSite=Lax`, `Secure` on https). The browser writes it from the menu;
   there is no API endpoint and nothing is stored per user. Not `HttpOnly`: it holds no secret.
2. **The server renders it.** The root layout parses the cookie with an allow-list, resolves
   `choice = cookie ?? site defaultMode`, and renders `data-theme` on `<html>` for light or dark.
   For System there is no attribute and the CSS media query paints the first frame. An unknown
   value counts as absent and is never echoed.
3. **A fixed inline head script** (no interpolated values) corrects `data-theme` if cached HTML
   disagrees with the cookie and keeps `color-scheme` in step with the OS.
4. **Theme CSS always carries the OS media block** for dark, whatever `defaultMode` is, because a
   visitor's System choice must follow the OS even on a site set to always light or dark.
   `defaultMode` now only means "what a visitor without a cookie sees".
5. **New editable tokens extend `ThemeColors` additively.** They are optional on write and filled
   from the shipped default on write and on read, so spec 013 saved themes and export files
   (version 1) stay valid without a migration. `--hover-shadow` is edited as one eight-digit
   `#rrggbbaa` colour with fixed geometry, so every theme value stays typed and safe to write
   into CSS.

## Consequences
- No flash and no client-only state: the HTML is correct before any script runs.
- The choice is per browser; syncing it for signed-in users would need a profile field later.
- Pages stay dynamic (already true since ADR 0016). CDN caching of HTML would need `Vary: Cookie`;
  the inline script covers a stale page in the meantime.
- Adding more editable tokens later follows the same optional-with-default rule.
- Alternatives rejected: `localStorage` plus a blocking script (cannot render server-side, flashes
  with JS off); a per-user database setting (needs sign-in, out of scope); free-text shadow values
  (breaks the typed-values rule of ADR 0016).
