# UAT report — 015 Portal governance

- Date: 2026-11-28 (entries in UTC 2026-11-29)
- Commit: `91f9d82`
- Portal: `http://localhost:3010` (worktree stack `portal-015-portal-governance-5bad`)
- Viewports: 1280×900 desktop, 390×844 mobile
- Accounts: `admin@example.com` (test admin), `uat-po@example.com` (Product owner of Payments),
  `uat-viewer@example.com` (Viewer), `uat-dev1@example.com` (approved), `uat-dev2@example.com` (rejected)
- Result: **building**. Two majors are open: audit coverage and Staff dialog keyboard handling.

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
| 9 Audit entries | **fail** | Staff role changes, approve, reject, registration settings, product update, app create and key revoke each had one entry. The key revoke entry reads "key …4LjY · app UAT audit app · team Personal" and shows no secret. There is **no `key.create` for the key issued with "Create app and get key"**: the filter returns "No entries match these filters". A key from the separate Create key action is logged. (major, backend) |
| 10 Filters + CSV | pass | The filter `?actor=admin%40example.com&action=staff.role.set&from=2026-11-29` showed 2 rows. Export CSV downloaded `audit-log.csv` with the same 2 rows and the columns time, actor, role, action, target, result. The Product owner and the Viewer got 403 on the page and the API. |
| Mobile 390px | pass | Staff, Sign-ups, Audit log and Registration all have `scrollWidth` 390, so nothing scrolls sideways. Staff and Audit log show cards (`success-mobile.png`). |
| Keyboard | **fail** | On Staff, I tabbed to "Change role" and pressed Enter. The dialog opened, but focus stayed on the trigger behind the overlay, and Escape did nothing. Tab reached the "Remove" button behind the overlay, and Enter opened a second dialog on top. Add staff member does focus Email, but Escape does not close it, and Tab leaves it after its last button. Escape does close the account menu. `staff-dialog-keyboard-fail.png` (major, frontend) |

Console: `orca console --limit 50` returned no errors.

## Findings
- Major (backend): Audit log has no key.create entry for the key issued when an app is created or a product subscribed.
- Major (frontend): Staff dialogs do not take focus or close on Escape; keyboard users can open two dialogs.
- Minor: when the portal is private, anonymous `/llms.txt` shows `[object Object]`.
- Minor: audit targets for sign-up approve/reject show a UUID, not the email. Registration settings entries show the API path.
- Minor: the Viewer's Admin overview says "Review requests for products you own."
- Still open, rechecked: a Viewer still gets 200 from `GET /v1/admin/registrations`.

Linear was at its free limit, so both majors are under Deferred Linear in the spec. The failure
image stays local and is not attached. When the issue is created, attach it.

I set the registration settings back to off after testing (approval, private portal, domains, fields).
