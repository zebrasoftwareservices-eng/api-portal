# User testing — 029 Default theme refresh

- Date: 2026-12-06
- Commit: `fbe9423eec5ac5dbfb3ea2db49cdd0d1897401c5`
- Portal: `http://localhost:3014` (the stack QA left up; HTTP 200)
- Viewports: desktop 1280×900; mobile 390×844, device scale 1
- Console: after the main journey, `orca console --limit 50` returned no entries and no error line.

The walk used a fresh signed-out browser, then a developer account created as test data (`uat-theme-029@example.com`), and the seeded admin. The Always dark check was put back to System before the end (`Already the default theme`, default mode `system`).

| Criterion | Result | What was on screen |
| --- | --- | --- |
| 1. Light defaults, Inter from this origin | pass | Heading "APIs". No cookie, OS light: `--primary #4f46e5`, `--background #ffffff`, `--foreground #0a0a0a`, `--border #e5e5e5`, `--radius 6px`, `--code-bg #0a0a0a`, `--m-get #047857`. Body background `rgb(255, 255, 255)`. Inter Variable is first in the body font stack and the font file is served from this origin. No third-party font host. |
| 2. Dark palette on the main pages | pass | After Dark: `/`, `/apis`, the Sample HTTP API page (Test Request, GET text `#6ee7b7`, code panels `rgb(5, 5, 5)`), sign-in, `/admin`, and My apps at `/dashboard` (heading "My apps", status "Theme: Dark"). Tokens `--primary #818cf8`, `--background #0a0a0a`, `--foreground #fafafa`, `--card #0f0f0f`, `--code-bg #050505`, `--m-get #6ee7b7`. Body `rgb(10, 10, 10)` / `rgb(250, 250, 250)`. A saved GET colour of `#0000ff` rendered `rgb(0, 0, 255)`, then Reset restored the default. |
| 3. Contrast at least 4.5:1 | pass | Automated in QA. The editor shows "Needs 4.5:1 on Code background." An unsaved `#0000ff` showed "Unsaved changes · 1 contrast warning" and "Dark (1 warning)". Reload after Reset showed a plain "Dark" tab and no warning. This pass did not re-run CI. |
| 4. Admin theme fields and a saved GET colour | pass | Admin → Theme, heading "Theme". Groups Base colours, Code panels, HTTP methods, Proposal badge, Hover shadow. Import, Export, Reset to default, Light and Dark tabs, preview. Hints name `--background`, `--foreground`, `--primary`, `--border`. Saving dark GET text `#0000ff` showed that colour on the API page. Light GET stayed `#047857`. Reset returned "Already the default theme". |
| 5. Theme menu, including keyboard | pass | Button named "Theme" on the signed-out home, sign-in, sign-up, an API page, the admin header, and My apps. Menu: "System default" ("Follows your device · now Light" or "now Dark"), "Light", "Dark". Enter opens, arrows move, Escape closes and focus returns to Theme. Space also opens it. Choosing Dark announced "Theme: Dark". |
| 6. Cookie and server HTML | pass | Choosing Dark set cookie `portal-theme=dark`. Reload and later pages stayed dark. A request with that cookie returned `<html lang="en" data-theme="dark">`. Choosing Light set `portal-theme=light`, `data-theme="light"`, and a white page. |
| 7. System follows the operating system | pass | System default: cookie `portal-theme=system`, no `data-theme`, status "Theme: System default". OS light stayed white with `--primary #4f46e5`. Switching the OS to dark without a reload turned the open page to `rgb(10, 10, 10)` / `rgb(250, 250, 250)` and `--primary #818cf8`. A fresh load under OS dark was dark with no `data-theme`. The head script is 494 bytes and listens to `prefers-color-scheme`. |
| 8. Site mode Always dark, then restored | pass | Saving Always dark made a second browser with no cookie and OS light render dark, with Dark checked and "Follows your device · now Light". The browser that already had `portal-theme=light` stayed white. Reset restored "Already the default theme" and "Follow visitor's system setting". |
| 9. Tampered cookie | pass | `portal-theme=purple` was not written into the HTML, `data-theme` was absent, and System default was checked. The next choice, Light, replaced the cookie. A cookie value of `"><script>` was not echoed and set no `data-theme`. |
| 10. Restyled pages; automated visuals and quickstart | pass | Home, an API page, My apps, and admin use Inter, a 6px radius, and the indigo primary. Desktop and mobile shots: `success-desktop.png`, `success-mobile.png`. QA already recorded the Linux visual pass, the token lint pass, and a 125s quickstart. This pass did not re-run those. The Linux baseline PNGs are still untracked; that open minor stays open. |

Keyboard pass (desktop, dark catalog): Tab order was Skip to content, Developer Portal, APIs, My apps, the search field, Search, Theme, then the account menu. Enter on Theme opened the menu with Dark checked. Escape closed it and returned focus to Theme.

Mobile pass (390×844): heading "APIs", dark tokens as in criterion 2, Theme in the header beside Search and Open menu. The header did not overflow (`scrollWidth` 390). The menu showed Dark checked and "Follows your device · now Light".

Open bug retest: "Linux visual baselines stay untracked because the QA guard rejects deploy/e2e PNGs" is still untracked. No new blocker or major.
