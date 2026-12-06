# User testing — 029 Default theme refresh

Date: 2026-12-06
Commit: `663857db0abce97a2b07c390f17dc985f80a864c`
Portal: `http://localhost:3014`
Viewport: desktop 1280×800, then one mobile pass at 390×844 (no device scale)

Signed in as the local test admin for Admin → Theme, and as a new developer for My apps. The saved theme was reset to the default before the stack was stopped. Success shots: `success-desktop.png`, `success-mobile.png`.

| User story | Result | What I saw |
| --- | --- | --- |
| 1. Light defaults and Inter from this origin | pass | Heading "APIs". Computed `--primary #4f46e5`, `--background #ffffff`, `--foreground #0a0a0a`, `--border #e5e5e5`, `--radius 6px`, `--code-bg #0a0a0a`, `--m-get #047857`. The sans stack starts with "Inter Variable". The font file came from this origin: `/_next/static/media/inter-latin-wght-normal.0gsaq8ukbf34m.woff2`. No third-party font request. |
| 2. Dark palette on catalog, API, My apps, admin | pass | Heading "My apps". Dark `--primary #818cf8`, `--background #0a0a0a`, `--foreground #fafafa`, `--card #0f0f0f`, `--code-bg #050505`, `--m-get #6ee7b7` on `/`, `/apis`, `/apis/sample` (Try it showed "Test Request"), `/dashboard` and `/admin/apps`. GET badges were `rgb(110, 231, 183)`. Code panels were `rgb(5, 5, 5)`. No large white panel on those pages. |
| 3. Contrast at least 4.5:1 | pass | Default theme showed the hint "Needs 4.5:1 on Code background." with no warning. Setting dark GET text to `#0000ff` showed "Low contrast: between GET text and GET fill. Text needs at least 4.5:1." and "1 contrast warning". Reset cleared it. |
| 4. Theme editor fields and saved GET colour | pass | Heading "Theme". Light and Dark tabs had Code background, Code text, Code secondary, Code border, GET/POST/PATCH/DELETE text and fill, Badge fill, Badge text, Shadow colour and Opacity. Import, Export and the preview were on the page. Saved dark GET text `#0000ff`; the Sample HTTP API GET badge rendered `rgb(0, 0, 255)`. Reset, then "Already the default theme". |
| 5. Theme menu on every header, keyboard | pass | Button "Theme" on the public header, the sign-in page, the signed-in developer header, the admin top bar, and the 390px bar. Menu: "System default", "Light", "Dark". First visit checked "System default" with "Follows your device · now Light". Status "Theme: Dark" after choosing Dark. Enter and Space opened the menu, ArrowDown moved to Light, Escape closed it and focus returned to "Theme". |
| 6. Cookie and server `data-theme` | pass | Choosing Dark set `portal-theme=dark`. After reload the server HTML was `<html lang="en" data-theme="dark">` and the page stayed dark. |
| 7. System follows the OS without reload | pass | With `portal-theme=system`, the server HTML was `<html lang="en">` (no `data-theme`). Under a dark OS the open page was `#0a0a0a` and `--primary #818cf8`. Switching the OS to light, with no reload, changed it to `#ffffff` and `--primary #4f46e5`. The menu said "Follows your device · now Light" and System default stayed checked. |
| 8. Always dark for a visitor with no cookie | pass | After saving Always dark, a browser with no cookie was dark (`data-theme="dark"`) while the OS was light, and Dark was checked. Picking Light on the first browser set `portal-theme=light` and that browser stayed light. The second browser, still with no cookie, stayed dark with Dark checked. Restored Follow visitor's system setting, then Reset. The page said "Already the default theme". |
| 9. Tampered cookie treated as System | pass | `portal-theme=purple` was not in the HTML. The tag was `<html lang="en">` and System default stayed checked. A cookie value of `"><script>` was not echoed. The next choice overwrote the cookie with `portal-theme=light`. |
| 10. Restyled pages; visuals, lint, quickstart | pass | Light home and dark home use the new palette, 6px cards and the indigo primary. Mobile pass at 390×844: heading "APIs", dark background, Theme stayed in the bar, Try it loaded on Sample HTTP API. Keyboard pass: Tab reached "Theme", Enter opened the menu, Escape returned focus to the button. QA's test report already passed the visual baselines, token lint and quickstart on this commit. |

## Console

No console error. The latest info line was `addDocument: 54 ms`.

## Notes

At 390px the wordmark wraps onto two lines ("Developer" / "Portal") while Theme and the menu button stay in the bar. The spec leaves phone-header overflow to the next spec. It did not stop the journey, so it is not a bug here.

No blocker or major is open. Status set to review.
