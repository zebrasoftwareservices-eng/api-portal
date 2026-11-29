# UAT report — 015 Portal governance

- Date: 2026-11-28 (entries in UTC 2026-11-29); retest of the two failed rows the same day
- Commit: `91f9d82` (first walk), `3c3aa38` (retest)
- Portal: `http://localhost:3010` (worktree stack `portal-015-portal-governance-5bad`)
- Viewports: 1280×900 desktop, 390×844 mobile
- Accounts: `admin@example.com` (test admin), `uat-po@example.com` (Product owner of Payments),
  `uat-viewer@example.com` (Viewer), `uat-dev1@example.com` (approved), `uat-dev2@example.com` (rejected)
- Result: **review**. The retest passed both rows that failed (audit `key.create`, Staff dialog keyboard). No blocker or major is open; the minors below stay in the spec.
- Retest account: `uat-retest-dev@example.com` (developer)

| User story / criterion | Result | What I saw |
| --- | --- | --- |
| 1 Staff roles, list, last admin | pass | Added a Viewer and a Product owner (Payments). The Staff list shows each person's email, role and "Payments 808c…". `/v1/me` returned `product-owner` on the next request. When I tried to make myself Viewer: "One portal admin must remain. Make someone else a portal admin first." |
| 2 Product owner scope | pass | Sidebar: Overview, APIs, Products, Apps, Access requests, Insights. No Admin group. An edit to my own product saved ("Saved Payments 808c…"). On another product: "You can view this product. Only its product owners and portal admins can change it." No edit controls. Staff, Gateways, Theme and Audit log showed "You don't have access to this page". The server answered 403 to PATCH on product B ("You do not own this product."), and to staff, registration, theme, gateways, pages and audit-log. |
| 3 Viewer read-only | pass | Banner: "You have view-only access. Ask a portal admin if you need to make changes." Products, Apps, Access requests, Insights and APIs had no edit, approve, revoke or publish controls. Every write I tried answered 403. |
| 4 Pending sign-up | pass | Sign-up went to `/pending` with "Your account is waiting for approval". `/dashboard` sent me back to `/pending`. POST `/v1/apps` and `/v1/teams` answered 403 `/problems/account-pending`. An account created before approval was on stayed `active`. |
| 5 Approve / reject | pass | Approve removed the sign-up from the queue, and that developer then landed on "My apps". Reject opened a confirm ("They won't be able to sign in…"). Signing in as that account then showed "Your request to join this portal was declined. If you think this is a mistake, contact the portal's administrators." The queue showed "Pending (0)". SMTP is not configured, so I did not check the approval email. |
| 6 Company / Use case | pass | With Company empty, the form showed "⚠ Enter your company." and created no account. The queue showed "Acme UAT" and "Testing payments" beside the sign-up. |
| 7 Private portal | pass | As an anonymous visitor, `/`, `/apis`, a product page, an API page and `/search?q=sample` sent me to `/sign-in?next=…`. `/api/v1/apis`, `/products`, `/pages` and `/search` answered 401 problem+json. `/sign-up` and `/forgot-password` still opened. After sign-in, `/apis` listed the APIs. Minor: `/llms.txt` answers 401 with the body `[object Object]`. |
| 8 Allowed domains | pass | `dev@other.org` got "⚠ Sign-up is limited to approved email domains." with no domain named. `UAT-Dev1@Example.COM` was accepted (shown as `uat-dev1@example.com`) and went into the queue. |
| 9 Audit entries | pass (retest) | First walk: no `key.create` for the key issued with a new app. Retest: "Create app and get key" (UAT retest app) and "Subscribe and get key" (Payments, UAT retest sub) each logged one `app.create` and one `key.create`. The key entries read "key …aMDA · app UAT retest app · team Personal" and "key …COJg · app UAT retest sub · team Personal", ✓ Success, no secret. The actor filter showed "4 entries". |
| 10 Filters + CSV | pass | The filter `?actor=admin%40example.com&action=staff.role.set&from=2026-11-29` showed 2 rows. Export CSV downloaded `audit-log.csv` with the same 2 rows and the columns time, actor, role, action, target, result. The Product owner and the Viewer got 403 on the page and the API. |
| Mobile 390px | pass | Staff, Sign-ups, Audit log and Registration all have `scrollWidth` 390, so nothing scrolls sideways. Staff and Audit log show cards (`success-mobile.png`). |
| Keyboard | pass (retest) | On Staff, Enter on "Change role" moves focus into the dialog (Role select). Tab cycles Role → Cancel → Save role and wraps; Shift+Tab stays inside. Escape closes it and focus returns to "Change role for admin@example.com". "Remove" opens on Cancel, Tab stays inside, and Escape returns focus to the Remove button. "Add staff member" opens on Email, Tab wraps inside, and Escape returns focus to the trigger. Only one dialog was ever open, and the page behind it is hidden from the accessibility tree. |

Console: `orca console --limit 50` returned no errors (first walk and retest).

## Findings
- Fixed (retest): Audit log has no key.create entry for the key issued when an app is created or a product subscribed.
- Fixed (retest): Staff dialogs do not take focus or close on Escape; keyboard users can open two dialogs.
- Minor: when the portal is private, anonymous `/llms.txt` shows `[object Object]`.
- Minor: audit targets for sign-up approve/reject show a UUID, not the email. Registration settings entries show the API path.
- Minor: the Viewer's Admin overview says "Review requests for products you own."
- Still open, rechecked: a Viewer still gets 200 from `GET /v1/admin/registrations`.

Both majors were verified fixed, so the failure image was deleted and no Linear issue is needed.

I set the registration settings back to off after testing (approval, private portal, domains, fields).
