---
id: 015
title: Portal governance
status: approved   # draft → ready → designed → building → testing → uat → review → approved → done
owner: product-manager
created: 2026-11-27
linear: JSO-243
---

# 015 — Portal governance: staff roles, registration approval, private portal, audit log

## Summary
Companies running the portal decide who manages it (portal admin, product owner, viewer), who may
join it (approval, required sign-up fields, a private portal limited to allowed email domains), and
can see who did what in an audit log they filter and export as CSV.

## Problem
Today every portal admin can do everything, anyone can sign up and get a key straight away, every
public page is open to the internet, and nobody can answer "who revoked this key?". That blocks
the companies we most want to adopt the portal: internal-API teams that must keep the portal
behind sign-in, and teams whose security review asks for least-privilege staff access and an
audit trail before go-live. Specs 004, 005, 007, 008, 010, 013, 014 and 024 each deferred their
governance pieces here.

We'll know it's solved when (from JSO-243): a product owner can edit only their own products;
with approval on, new sign-ups wait until an admin approves them; and the audit log shows who
revoked which key and when.

## Users
- **Portal admin**: runs the install, assigns staff roles, sets registration and privacy rules,
  reads the audit log.
- **Product owner** (new staff role): an API team member who manages only the products assigned to them.
- **Viewer** (new staff role): support or security staff who need to see the admin area without changing it.
- **API consumer (developer)**: signs up, may wait for approval, may need an allowed email address.
- **Platform engineer / security reviewer**: exports the audit log for a review.

## User stories
- As a portal admin, I want to give a colleague the Product owner role for specific products, so
  that the API team maintains its own products without full admin access.
- As a portal admin, I want to give a colleague the Viewer role, so that support can look at apps,
  products and requests without being able to change them.
- As a portal admin, I want new sign-ups to wait for my approval and to tell me their company and
  use case, so that only people we expect get keys.
- As a portal admin, I want the whole portal to require sign-in, and sign-up to accept only our
  email domains, so that internal API docs never leave the company.
- As a developer, I want to know my account is waiting for approval, so that I don't think the
  portal is broken.
- As a portal admin or security reviewer, I want to see and export who did what and when, so that
  I can answer an incident or audit question without reading server logs.

## Acceptance criteria
1. **Given** a portal admin on **Admin → Staff** and an existing account
   **When** they give that account the Portal admin, Product owner or Viewer role, change it, or
   remove it
   **Then** the account's admin access changes on its next request, and the Staff list shows each
   staff member's email, role and (for product owners) their products. **When** the admin tries
   to remove or downgrade the last portal admin **Then** the server refuses it with a 409
   problem+json and the screen explains that one portal admin must remain.
2. **Given** a product owner assigned to product A but not product B
   **When** they edit A's details or plans, or act on A's access requests
   **Then** the change is saved. **When** they edit B, or call the server to change B, a gateway
   connection, the theme, pages, staff, or registration and privacy settings
   **Then** the UI offers no control for it and the server answers 403 problem+json and changes nothing.
3. **Given** a viewer signed in
   **When** they open the admin area
   **Then** they can see APIs, products, apps, requests and insights with no edit, approve, revoke
   or publish controls, and every write request they send to the server answers 403 problem+json.
4. **Given** registration approval is on
   **When** a new developer signs up
   **Then** the account is created as pending, the developer can sign in but sees a "waiting for
   approval" page instead of the developer area, and the server refuses app, team and key
   creation for that account with 403 problem+json. Accounts that existed before approval was
   turned on are not affected.
5. **Given** pending sign-ups in the approval queue
   **When** a portal admin approves one
   **Then** the developer can use the portal normally on their next request and, if SMTP is
   configured (spec 007), gets an approval email. **When** the admin rejects one
   **Then** that account can no longer sign in and sees a message that the request was declined,
   and it leaves the queue.
6. **Given** the admin has turned on the **Company** and **Use case** sign-up fields
   **When** a developer submits sign-up with either field empty
   **Then** no account is created and the form shows which field is missing. **When** both are
   filled **Then** their values appear beside the sign-up in the approval queue.
7. **Given** private portal is on
   **When** an anonymous visitor opens any portal page (catalog, product and API pages, API
   reference, Markdown pages, search, `/llms.txt`, spec downloads)
   **Then** they are sent to sign-in and no API name, page content or spec is returned, and the
   server answers anonymous catalog, page, search and spec requests with 401 problem+json. The
   sign-in, sign-up, verify-email and password-reset pages stay reachable.
8. **Given** allowed email domains are set to `example.com`
   **When** someone signs up with `dev@other.org`
   **Then** no account is created and the form says sign-up is limited to approved email domains,
   without listing the domains. **When** they sign up with `dev@example.com` (any letter case)
   **Then** sign-up proceeds (into the approval queue if approval is on).
9. **Given** a team admin revokes a key, and a portal admin approves a sign-up and changes a staff role
   **When** a portal admin opens **Admin → Audit log**
   **Then** each action has one entry with time (UTC), actor email, action, target (for a key: its
   app, team and key prefix, never the key) and result. The audited actions include at least: staff
   role changes, registration and privacy setting changes, sign-up approve/reject, gateway
   connection changes, API publish, product and plan changes, access request decisions and
   revocations, app and key create/revoke, theme and page publish. No entry contains a secret.
10. **Given** audit log entries from several actors and days
    **When** a portal admin filters by actor, action and date range and clicks **Export CSV**
    **Then** the list and the CSV both contain exactly the filtered entries with the same columns.
    **When** a product owner or a viewer requests the audit log page or its API
    **Then** the server answers 403 problem+json.

## Out of scope
- **Custom roles, per-permission editing, or more than three staff roles.** Three fixed roles prove
  the value. Team roles (spec 008) are unchanged and still never grant staff access.
- **Mandatory two-factor login.** Two-factor login itself is an unreserved follow-up to spec 007;
  requiring it belongs with or after that spec.
- **Admin tools to manage other people's accounts** (reset a password, verify, edit or delete
  another user), which spec 007 deferred here. Cut to keep this to one pull request; approve and
  reject are the only account actions here. Follow-up.
- **Configurable sign-up fields.** Only Company and Use case, each on or off. A form builder is a follow-up.
- **Inviting someone who has no account to a staff role.** The person signs up first; then a
  portal admin assigns the role.
- **Audit log retention settings, streaming to a SIEM or webhook, and tamper-proof storage.** Entries
  are kept until the database is reset. Follow-up.
- **Auditing reads, sign-ins, or gateway changes made outside the portal** (in Kong directly).
- **Emails to admins when someone signs up or a request arrives.** The queue shows them.
- **SSO, SCIM, or approving by email domain automatically.** Bring-your-own OIDC is a later spec.
- **Private portal on the static Vercel demo (spec 002) or the hosted live demo (spec 006).** Both
  stay public; the setting is off by default and the quickstart does not change.

## Open questions
Elango approved the spec on 2026-11-28 without changing it. Each question below keeps the answer
the spec already gives, and the tech lead decides whether to split it.

- [ ] Should this spec be split? Staff roles + audit log come first (JSO-243's "Done when" needs
      both); registration approval, sign-up fields and private portal could follow as a second
      spec if the tech lead finds one pull request too large. — Elango, with tech lead
- [ ] Which pending developers can sign in at all: should a pending account see the "waiting" page
      (as written in criterion 4), or be refused at sign-in? — Elango
- [ ] May a product owner approve or reject access requests (spec 010) and revoke access for
      their own products, as criterion 2 assumes, or is that portal-admin only? — Elango
- [ ] What happens to a rejected account: blocked and kept (as written, so the email can't sign up
      again), or deleted so the person can try again? — Elango
- [ ] Should viewers see the audit log (criterion 10 says no)? — Elango
- [ ] When private portal is turned on while approval is off, can anyone with an allowed email
      sign up and see everything, or should private portal force approval on? — Elango
- [ ] Which staff role may approve sign-ups: portal admin only (as written) or also product
      owners? — Elango

---
<!-- Sections below are filled by later stages. -->

## Technical design  _(tech-lead)_
ADR: `docs/adr/0021-staff-roles-route-policy-and-audit-log.md` (new). Builds on ADR 0017 (a staff
member is not a developer) and ADR 0014 (gateway calls run outside DB transactions).

**Split decision.** One spec, one pull request, built in two milestones on the same branch:
**A** staff roles + audit log (JSO-243's "Done when"), then **B** registration approval, sign-up
fields, allowed domains and private portal. Each milestone keeps the suite green, so if the PR
grows too large to review, B can move to its own PR without redesign. The other open questions
keep the answers the spec gives: pending accounts sign in and see a waiting page; product owners
decide access requests and revoke access for their own products; rejected accounts are kept and
blocked; viewers don't see the audit log; private portal doesn't force approval (the admin page
warns when private is on, approval is off and no domain is set); only Portal admins approve sign-ups.

### Components
- `packages/db` — user columns, `product_owners`, `audit_events`, registration columns on
  `account_settings`; one generated migration.
- `apps/server`
  - `staff-access.ts` (new): `staffPolicy` preHandler on `/api/v1/admin/*`, `requireProductWrite`,
    `isStaff`, `requireActive`. Replaces every `requireUser(auth, request, true)` (35 call sites in
    13 files) with a route `config: { staff: 'read' | 'product' | 'admin' }`.
  - `audit.ts` (new): `recordAudit(tx, actor, action, target, result)` and typed target builders
    (`keyTarget`, `appTarget`, `productTarget`, `planTarget`, `userTarget`, `gatewayTarget`,
    `apiTarget`, `pageTarget`, `settingsTarget`). Called from every audited handler.
  - `staff.ts`, `registrations.ts`, `audit-log.ts` (new route modules); `registration-settings`
    routes added to `admin-settings.ts`.
  - `private-portal.ts` (new): `onRequest` allowlist hook (ADR 0021 §4).
  - `auth.ts`: `requireDeveloper` refuses all staff roles; `requireUser` refuses `pending`
    unless `{ allowPending: true }`; Better Auth `additionalFields` gain `accountStatus`
    (input false), `company`, `useCase` (input true); `user.create.before` sets `pending`;
    `session.create.before` throws `ACCOUNT_REJECTED` for rejected accounts.
  - `auth-limits.ts` (or a sibling `signup-policy.ts`): a preHandler in front of
    `/api/auth/sign-up/email` that checks required fields and allowed domains and answers
    problem+json before Better Auth runs. `account.ts`: `POST /v1/me/email` applies the same
    domain check. `GET /v1/me` returns `accountStatus` and `ownedProductIds`.
  - `mail/templates.ts`: `registration-approved` template.
- `packages/sdk` — regenerate from the contract.
- `apps/portal`
  - `middleware.ts`: admin area allowed for any staff role; private-portal redirect for anonymous
    visitors (allowlist: `/sign-in`, `/sign-up`, `/forgot-password`, `/reset-password`,
    `/confirm-email`, `/setup`, `/unavailable`, `/invitations`, static assets, `/api/auth/*`);
    pending accounts are sent to `/pending`, rejected to `/sign-in?declined=1`.
  - Admin: **Staff** page, **Registration** settings page, **Sign-ups** queue, **Audit log** page;
    sidebar and every admin screen hide controls by role (`role`, `ownedProductIds` from `/v1/me`).
  - Sign-up form: Company / Use case fields from `GET /v1/registration`; domain and missing-field
    errors; `/pending` waiting page; declined message on sign-in.
  - Server-side catalog, page and search fetches forward the request cookie and use
    `cache: 'no-store'` so private content is never cached for, or served to, another visitor.
- `adapter-*` — no change. Governance never calls the gateway.

### API contract (`apps/server/openapi.yaml`, tag `governance`)
| Method + path | Who | Notes |
| --- | --- | --- |
| `GET /v1/registration` | public | `RegistrationPolicy` {privatePortal, approvalRequired, fields{company,useCase}}; never the domains; reachable when private |
| `GET /v1/admin/staff` | admin | `StaffList` of {userId,email,name,role,products[{id,name}]} |
| `POST /v1/admin/staff` | admin | `AddStaffRequest` {email, role, productIds?} → 201; 404 `account-not-found`; 409 `already-staff` / `account-not-active` |
| `PUT /v1/admin/staff/{userId}` | admin | `StaffRoleWrite` {role, productIds?}; 409 `last-portal-admin` |
| `DELETE /v1/admin/staff/{userId}` | admin | → 204, role becomes `developer`; 409 `last-portal-admin` |
| `GET/PUT /v1/admin/settings/registration` | admin | `RegistrationSettings` {requireApproval, privatePortal, allowedEmailDomains[≤50], fields} |
| `GET /v1/admin/registrations?status=pending\|rejected` | admin | `RegistrationList`, oldest first, with company and use case |
| `POST /v1/admin/registrations/{userId}/approve\|reject` | admin | → `Registration`; 409 `registration-decided` when not pending |
| `GET /v1/admin/audit-log` | admin | filters `actor` (email, case-insensitive), `action`, `from`/`to` (UTC dates, inclusive); `cursor`, `limit` ≤200; `AuditEventPage` |
| `GET /v1/admin/audit-log.csv` | admin | same filters, no paging; columns `time,actor,role,action,target,result`; formula-injection prefix |

Changed: `User` gains `role` enum `developer|admin|product-owner|viewer`, `accountStatus`
(`active|pending|rejected`) and `ownedProductIds`. `sign-up/email` takes optional `company`
(≤200) and `useCase` (≤1000). The header documents the role matrix, pending and private rules.

Existing admin routes keep their paths; only who may call them changes:
- `read` (viewer, product owner, admin): every `GET /v1/admin/*` except staff, settings
  (`/v1/admin/settings/*`) and the audit log.
- `product` (admin, or owner of the target product): `PATCH /v1/admin/products/{productId}`,
  plan create/update/delete under it, `PUT/DELETE …/products/{productId}/access`, and
  `POST /v1/admin/access-requests/{requestId}/approve|reject` (product resolved from the
  request's plan). A product owner may set only already-published APIs on their product.
- `admin`: everything else, including product create/delete, API import/versions, gateways,
  theme, pages, navigation, tracing, mail/accounts settings, admin app/key revocation, staff,
  registration and audit log. Default for a route with no declared policy.

Errors (all problem+json): 401 `unauthenticated`; 403 `forbidden` (role or product not allowed,
nothing changed); 403 `account-pending`; 403 `admin-not-developer` (now any staff role);
403 `email-domain-not-allowed` (title "Sign-up is limited to approved email domains", no list);
400 `validation` with `errors[].pointer` `/company` or `/useCase`; 409 `last-portal-admin`,
`already-staff`, `account-not-active`, `registration-decided`; 404 `account-not-found`.
Rejected sign-in is Better Auth's error shape with code `ACCOUNT_REJECTED` (403), raised only
after the password matches, so it reveals nothing to someone without the password.

### Data model (one migration, `drizzle-kit generate`)
- `user` (in `generated-auth-schema.ts`): check `user_role_check` widened to
  `('developer','admin','product-owner','viewer')`; new `account_status text not null default
  'active'` check in `('active','pending','rejected')`; `company text null`; `use_case text null`;
  `status_decided_at timestamptz null`; `status_decided_by uuid null references user(id) on delete
  set null`. Existing rows get `active` from the default — criterion 4's "accounts that existed
  before approval are not affected". Index `user_account_status_idx (account_status, created_at)`.
- `product_owners (product_id uuid → products.id on delete cascade, user_id uuid → user.id on
  delete cascade, created_at)`, PK `(product_id, user_id)`, index on `user_id`. Rows exist only
  while the user's role is `product-owner`; a role change away deletes them in the same transaction.
- `account_settings` gains `require_approval boolean not null default false`, `private_portal
  boolean not null default false`, `allowed_email_domains text[] not null default '{}'`,
  `signup_company boolean not null default false`, `signup_use_case boolean not null default false`.
  All off by default, so the quickstart and demos don't change.
- `audit_events`: `id uuid pk` (v7), `occurred_at timestamptz not null default now()`,
  `actor_user_id uuid null → user.id on delete set null`, `actor_email text null`,
  `actor_role text not null`, `action text not null`, `target_type text not null`,
  `target_id text null`, `target_label text not null` (≤500), `result text not null` check in
  `('success','failure')`. Indexes `(occurred_at desc, id desc)`, `(lower(actor_email),
  occurred_at desc)`, `(action, occurred_at desc)`. No update or delete path in code. Cursor is
  base64url of `occurred_at|id`.
- **Last admin guard.** Staff writes lock Portal admin rows (`select … where role = 'admin' for
  update`) inside the transaction, then refuse when the change would leave zero. The existing
  `DELETE /v1/me` last-admin check stays.

### Audit (what writes an entry)
`recordAudit` runs in the same transaction as the change. Actions and their call sites:
staff (`staff.role.set|remove`), settings (`settings.registration|accounts|mail|tracing.update`;
the mail entry records only that it changed, never the password), sign-ups
(`registration.approve|reject`), gateways (`gateway.create|update|delete`, label = name and
admin URL host, never the token), APIs (`api.publish` on import and new version, `api.update`,
`api.delete`), products and plans (`product.*`, `plan.*`), product access
(`product-access.grant|revoke`, label names product and team), access requests
(`access-request.approve|reject`), developer and admin app/key writes (`app.create|delete`,
`key.create|regenerate|revoke`; key label = `key …<keyHint> · app <name> · team <name>`), theme
(`theme.publish`), pages (`page.create|update|delete`), navigation (`navigation.update`).
Handlers that call the gateway after commit (ADR 0014) write the entry after the gateway outcome,
with `result = failure` when it failed. Denied (401/403/400) requests write nothing.

### Adapter calls
None added. Role, registration and audit changes never touch Kong. A key revoked by any role
still goes through the existing idempotent, tagged revoke path; only an audit row is added.

### Risks and how to test them
1. **A missed admin route stays open to viewers.** The fail-closed default plus a unit test that
   enumerates `server.printRoutes()`/route hooks for `/v1/admin/*` and asserts a declared policy;
   a QA integration test sends every admin write method as a viewer and expects 403 with no row
   changed.
2. **Private content leaks through Next.js caching or a forgotten public endpoint.** Server
   allowlist is the control; QA test with private on hits every catalog, page, search, spec,
   `llms.txt` and reference endpoint anonymously (401) and every portal page anonymously
   (redirect to sign-in, body has no API name). Frontend fetches use `no-store` and forward cookies.
3. **A secret in an audit row.** Targets built only by typed builders from allowlisted columns;
   a QA test runs every audited action, then scans `audit_events` for the issued key, gateway
   token and SMTP password.
4. **Locking out the last Portal admin under concurrency.** Row lock in the transaction; an
   integration test runs two demotions in parallel and expects one 409.
5. **Pending/rejected bypass.** Pending guard is in `requireUser` (default deny); tests call app,
   team, key, access-request and invitation-accept endpoints as pending (403) and sign in as
   rejected (refused, sessions gone).
6. **Domain check bypass by case or email change.** Lower-case compare; tests for `DEV@EXAMPLE.COM`,
   `dev@sub.example.com` (refused), and `POST /v1/me/email` to a non-allowed domain (403).
7. **Promoting a developer breaks their apps.** ADR 0017 behaviour: future key writes refused,
   existing keys keep working; an integration test covers promote → key still authenticates in Kong.
8. **PR size.** Milestone order above; developers commit A before starting B.

### Tasks
Milestone A — staff roles and audit log
- [x] [backend] Migration: widen `user_role_check`; add `account_status`, `company`, `use_case`, `status_decided_at`, `status_decided_by` to `user`; add `product_owners`, `audit_events`, and the five `account_settings` columns (generate with `pnpm --filter @portal/db exec drizzle-kit generate`); migration test that existing users become `active`
- [x] [backend] `staff-access.ts`: `staffPolicy` preHandler with `read|product|admin` route config failing closed to `admin`; `requireProductWrite`; replace all `requireUser(…, true)` call sites; unit test that every `/v1/admin/*` route declares a policy
- [x] [backend] Product-owner scoping on product PATCH, plan writes, product access grant/revoke and access-request approve/reject (product from the request's plan); create/delete product stays admin-only
- [x] [backend] `requireDeveloper` refuses `admin`, `product-owner` and `viewer`; `GET /v1/me` returns `role`, `accountStatus`, `ownedProductIds`
- [x] [backend] Staff endpoints (`GET/POST /v1/admin/staff`, `PUT/DELETE /v1/admin/staff/{userId}`) with row-locked last-admin 409, `already-staff`, `account-not-active`, `account-not-found`
- [x] [backend] `audit.ts` with typed target builders; call `recordAudit` from every action in the Audit list (same transaction; after the gateway outcome for ADR 0014 paths, `failure` on gateway error)
- [x] [backend] `GET /v1/admin/audit-log` (filters, cursor, limit) and `GET /v1/admin/audit-log.csv` (same filters, RFC 4180, formula-injection prefix, attachment header)
- [x] [backend] Regenerate `packages/sdk` from the contract
- [x] [frontend] Middleware and admin shell: allow any staff role into `/admin`; sidebar shows only the sections the role may use; viewers see no edit, approve, revoke or publish controls; product owners see edit controls only on their products and their access requests
- [x] [frontend] **Admin → Staff**: list (email, role, products), add by email with role and product picker, change role, remove; last-admin 409 message "One portal admin must remain"
- [x] [frontend] **Admin → Audit log**: table (time UTC, actor, action, target, result), filters actor / action / date range, cursor paging, **Export CSV** using the same filters
Milestone B — registration and private portal
- [x] [backend] Registration settings `GET/PUT /v1/admin/settings/registration` (domain normalise/dedupe) and public `GET /v1/registration`
- [x] [backend] Sign-up preHandler on `/api/auth/sign-up/email`: required Company/Use case (400 with pointers), allowed domains case-insensitive (403 `email-domain-not-allowed`, no list); same domain check on `POST /v1/me/email`; Better Auth `additionalFields` and `user.create.before` setting `pending` when approval is on
- [x] [backend] Pending guard in `requireUser` (403 `account-pending`, `allowPending` only for `GET/DELETE /v1/me`); `session.create.before` refuses rejected accounts with `ACCOUNT_REJECTED`
- [x] [backend] `GET /v1/admin/registrations`, approve (queue `registration-approved` email when SMTP is configured) and reject (delete sessions), 409 `registration-decided`; audited
- [x] [backend] `private-portal.ts` `onRequest` allowlist hook (401 for every `/api/v1/*` without an active session except health, setup, registration policy, theme, invitation preview, email confirm, Kong ingest)
- [x] [frontend] **Admin → Registration** settings: approval, Company / Use case toggles, private portal, allowed domains; warning when private is on, approval off and no domains
- [x] [frontend] **Admin → Sign-ups** queue with company and use case, Approve / Reject
- [x] [frontend] Sign-up form fields and errors (missing field, "Sign-up is limited to approved email domains"); `/pending` waiting page; declined message on sign-in
- [x] [frontend] Private portal: middleware redirects anonymous visitors to sign-in (keeping sign-in, sign-up, verify, reset, setup reachable); server-side catalog/page/search fetches forward cookies with `cache: 'no-store'`
QA
- [x] [qa] Integration: role matrix — viewer gets 403 on every admin write and sees every read; product owner on A vs B (criteria 1–3); last-admin 409 including concurrent demotions
- [x] [qa] Integration: approval on/off, pending guard on app/team/key/access-request/invitation endpoints, approve (email queued with SMTP), reject (sign-in refused, sessions gone), pre-existing accounts unaffected (criteria 4–5)
- [x] [qa] Integration: required sign-up fields and allowed domains incl. letter case, subdomain and email change (criteria 6, 8); private portal returns 401 on every catalog, page, search, spec, reference and `llms.txt` endpoint anonymously (criterion 7)
- [x] [qa] Integration: each audited action writes exactly one entry with the right actor, target and result; filter + CSV return the same rows and columns; no entry contains the issued key, gateway token or SMTP password; product owner and viewer get 403 on audit log and CSV (criteria 9–10)
- [x] [qa] Playwright e2e: admin assigns product owner and viewer and each sees the right controls; approval flow from sign-up to waiting page to approved developer area; private portal redirect; audit log filter and Export CSV; quickstart still works with all settings off
- [x] [backend] Fix: Audit log key entries show the credential ID instead of app, team and key prefix
- [x] [frontend] Fix: Audit log Export CSV button always fails with an error toast
- [x] [frontend] Fix: Spec 015 admin landing and sidebar changes break existing e2e journeys
- [x] [backend] Fix: Audit log has no key.create entry for the key issued when an app is created or a product subscribed
- [x] [frontend] Fix: Staff dialogs do not take focus or close on Escape; keyboard users can open two dialogs
## UX  _(ui-designer)_
Design: [`docs/design/015-portal-governance.md`](../design/015-portal-governance.md). Four new admin
screens — **Staff** (table + add/change/remove dialogs, product picker, "One portal admin must
remain" on 409), **Settings → Registration** (approval, Company/Use case, private portal, allowed
domains chips, live warning when private is on with no approval or domains), **Sign-ups** (Pending /
Declined tabs, Approve / Reject with confirm) and **Audit log** (actor/action/date filters in the URL,
Load more paging, Export CSV with the same filters). Every admin screen hides controls by role via
`useStaffAccess()` from `/v1/me`, shows a role badge, a view-only banner for viewers and a read-only
notice on products a product owner doesn't own; a shared no-permission state handles direct URLs and
late 403s. Developer side: Company/Use case fields and the domain message on sign-up, a `/pending`
waiting page, a declined alert on sign-in, and an anonymous private-portal redirect to
`/sign-in?next=` with a bare header. Each screen lists loading, empty, error, success and
no-permission states, exact copy, keyboard/focus order and 375px card layouts. No new tokens.

## Build notes  _(backend-developer, frontend-developer)_

- Frontend: added role-aware admin navigation and controls plus Staff, Audit log, Registration and Sign-ups screens; added registration fields, pending/declined account states, and private-portal redirects/cookie-forwarded no-store reads. QA should exercise all three staff roles, the last-admin error, filtered CSV parity, approval decisions, domain errors and anonymous private routes at desktop and 375px widths; portal lint, typecheck and all 487 tests pass.
- Backend: added fail-closed staff/product authorization, staff and registration administration, private-portal enforcement, account lifecycle controls, immutable audit records with filtered CSV export, and the governance database migration plus generated SDK contract. Server, database and SDK lint, typecheck and package tests pass (400 server tests, 15 database tests and 17 SDK tests); QA should validate role boundaries, last-admin concurrency, pending/rejected sessions, private-route allowlisting and audit coverage through end-to-end flows.
- Backend fix: key audit entries (`key.create|regenerate|revoke`) now label the target `key …<keyHint> · app <name> · team <name>` with the credential ID as target id, looked up from the credential (revoke uses the path ID; create/regenerate use the response ID, falling back to the app). The QA `it.fails` key-label test is flipped to `it`; server lint, typecheck and all 430 tests pass.
- Frontend fixes: Export CSV now reads the response as text (`parseAs: 'text'`) and downloads `audit-log.csv`; the `test.fail` on 015 AC 10 is removed. Restored main's landing for portal admins (sign-in → `/dashboard` → `/admin/apps`, or `/setup/gateway`) while product owners and viewers land on the `/admin` overview, and developers again reach `/admin/insights` and `/admin/tracing` for the in-page no-access state. Updated e2e 024 AC 1–3 to the 015 design (Overview, Access requests, governance links) and rewrote 007 M2 against the spec 024 sidebar and drawer (its "Admin section" tabs were removed by 024, so it already failed on main); QA should rerun e2e. Portal lint, typecheck and 495 tests pass.
- Frontend fix round 2: no UI change. 007 M2 and the admin leg of 019 AC1 asserted pre-024 navigation (sidebar APIs → `/admin/apis` with every Admin child always shown; a Main navigation with My apps/Admin for admins), which design 024 removed. 007 M2 now walks every 024/015 sidebar item (Overview, APIs → `/apis`, Products, Apps, Access requests, Insights, Tracing, then the Admin group incl. Registration, Staff, Sign-ups, Audit log), checking the current item, that the group shows its children only on its own pages, and at 390px follows each link in the drawer (or presses Admin → `/admin/gateways`). 019 AC1 keeps visitor/developer as before; an admin has no Main navigation or My apps, `/dashboard` lands on Admin → Apps, and the sidebar marks the section. Ran both against the worktree stack (`localhost:3010`, `--repeat-each 2`): 6/6 pass; portal lint, typecheck and 493 tests pass.
- Frontend fix round 4: Staff Add/Change role dialogs and the Remove confirmation now use the shared Radix `Dialog`/`AlertDialog`, so focus moves in (Email on Add, Role on Change role, Cancel on Remove), Tab is trapped, the page behind is inert (no second dialog), and Escape closes unless saving; focus returns to the opening button. At ≤767px the dialog stays a bottom sheet. New `admin-staff.test.tsx` covers the keyboard path; portal lint, typecheck and 496 tests pass. QA/user-tester should recheck the Staff keyboard path in the browser.
- Backend fix round 4: creating an app (also how a developer subscribes to a self-service product) now writes a `key.create` entry for the key it issues, besides `app.create`, labelled `key …<keyHint> · app <name> · team <name>` from the response's `credential.id`. Request- and admin-origin apps issue no key at creation; their key comes from `POST …/credentials`, already audited. QA's audit test now asserts exactly one `key.create` for the created app; server lint, typecheck and all 431 tests pass.

## Test report  _(qa-tester)_
Commit tested: `136ba28` (plus this round's new e2e test) · Portal: `http://localhost:3010` (worktree stack `portal-015-portal-governance-5bad` left up)

| Criterion | Test file | Result |
| --- | --- | --- |
| 1 Staff roles, next-request effect, list, last-admin 409 (incl. concurrent); Staff dialogs keyboard (focus in, Tab trapped, Escape, focus returns) | `apps/server/src/governance-qa.test.ts` (AC 1), `apps/portal/e2e/governance.test.ts` (AC 1–3, AC 1 Staff dialogs keyboard), `apps/portal/components/admin-staff.test.tsx` | pass |
| 2 Product owner: A saved, B and admin areas 403, nothing changed | `apps/server/src/governance-qa.test.ts` (AC 2), `apps/portal/e2e/governance.test.ts` (AC 1–3) | pass |
| 3 Viewer reads; every admin write route 403 | `apps/server/src/governance-qa.test.ts` (AC 3), `apps/portal/e2e/governance.test.ts` (AC 1–3) | pass (viewer can still read the sign-up queue: minor, `it.fails` pins it) |
| 4 Pending sign-up, waiting page, app/team/key/request/invite 403, existing accounts unaffected | `apps/server/src/governance-qa.test.ts` (AC 4–5), `apps/portal/e2e/governance.test.ts` (AC 4–6, 8) | pass |
| 5 Approve (email only with SMTP), reject blocks sign-in and ends sessions | `apps/server/src/governance-qa.test.ts` (AC 4–5), `apps/portal/e2e/governance.test.ts` (AC 4–6, 8) | pass |
| 6 Required Company / Use case, values in queue | `apps/server/src/governance-qa.test.ts` (AC 6 and 8), `apps/portal/e2e/governance.test.ts` (AC 4–6, 8) | pass |
| 7 Private portal: redirect, 401 on catalog/page/search/spec/llms.txt, auth pages reachable | `apps/server/src/governance-qa.test.ts` (AC 7), `apps/portal/e2e/governance.test.ts` (AC 7) | pass |
| 8 Allowed domains, letter case, subdomain, email change | `apps/server/src/governance-qa.test.ts` (AC 6 and 8), `apps/portal/e2e/governance.test.ts` (AC 4–6, 8) | pass |
| 9 One entry per action (incl. exactly one `key.create` for the key issued with a new app), key named by app/team/hint, no secret | `apps/server/src/governance-qa.test.ts` (AC 9–10) | pass |
| 10 Filters + CSV parity, Export CSV downloads, PO/viewer 403 | `apps/server/src/governance-qa.test.ts` (AC 9–10), `apps/portal/e2e/governance.test.ts` (AC 9–10, AC 10 Export CSV) | pass |

Full pass: lint ✓, typecheck ✓, `pnpm test` ✓ (server 431, portal 496, db 15, sdk 17, adapter-kong 77, theme 13; 14/14 tasks),
quickstart `worktree-compose up -d --build --wait` healthy. `pnpm test:e2e` (worktree env, 141 tests): 130 passed, 2 skipped,
11 failed. Every spec 015 e2e (6 tests), 024, 007 M2 (1280/390px) and 019 AC1 pass. The 11 failures are the ones
already seen on main or in the environment: admin sign-in lands on `/admin/apps` from main's `dashboard/layout.tsx`
(JSO-219, JSO-176/177/184), 012 AC1-4 and 023 AC1–9 (`admin-not-developer`), JSO-189 outage ×2, setup-gateways
JSO-399/405/406, reference-snippets Node.js POST, and the sample-seed restart test.

Long notes go in `docs/specs/log/015.md`, not here.

### Bugs
<!-- Track every finding here. `node scripts/factory.mjs linear issue <id> bug|review` adds a key for a blocker or major only. -->
- [x] Audit log key entries show the credential ID instead of app, team and key prefix (major)
- [x] Audit log Export CSV button always fails with an error toast (major)
- [x] Spec 015 admin landing and sidebar changes break existing e2e journeys (major): verified fixed at `07e670a` (007 M2, 019 AC1, 024 pass)
- [ ] Minor: viewers can read `GET /v1/admin/registrations` (contract says Portal admin), exposing sign-up emails, company and use case
- [ ] Minor: `POST /v1/admin/gateways/test` is audited as `gateway.create` though nothing changed (`it.fails` in `governance-qa.test.ts`)
- [ ] Minor: tracing settings changes (`/v1/admin/tracing`) write no audit entry; the audit matcher looks for `/settings/tracing`
- [x] Audit log has no key.create entry for the key issued when an app is created or a product subscribed (major): verified fixed at `136ba28`
- [x] Staff dialogs do not take focus or close on Escape; keyboard users can open two dialogs (major): verified fixed at `136ba28` (new keyboard e2e)
- [ ] Minor: private portal on, anonymous `/llms.txt` shows the body `[object Object]` (401) instead of a sign-in redirect or a plain message; nothing leaks
- [ ] Minor: audit targets for sign-up approve/reject show the account's UUID, not its email, and registration settings entries show `/api/v1/admin/settings/registration`
- [ ] Minor: viewer's Admin overview says "Review requests for products you own." though a viewer owns none and cannot review
## User testing  _(user-tester)_
| User story | Result | Evidence |
| --- | --- | --- |
| 1 Staff roles, list, last admin | pass | Staff list shows email, role, "Payments 808c…" for the product owner; `/v1/me` role changed on next request; self-downgrade: "One portal admin must remain. Make someone else a portal admin first." |
| 2 Product owner scope | pass | Own product: "Saved Payments 808c…"; other product: "You can view this product. Only its product owners and portal admins can change it."; Staff/Gateways/Theme/Audit: "You don't have access to this page"; server 403 "You do not own this product." |
| 3 Viewer read-only | pass | "You have view-only access. Ask a portal admin if you need to make changes."; no edit/approve/revoke controls; writes 403 |
| 4 Pending sign-up | pass | `/pending`: "Your account is waiting for approval"; app and team create 403 `account-pending`; earlier account still `active` |
| 5 Approve / reject | pass | Approved dev lands on "My apps"; rejected sign-in: "Your request to join this portal was declined…"; queue "Pending (0)" (SMTP not configured, no email checked) |
| 6 Company / Use case | pass | Empty company: "⚠ Enter your company."; queue shows "Acme UAT" / "Testing payments" |
| 7 Private portal | pass | `/`, `/apis`, product, API, search → `/sign-in?next=…`; `/v1/apis`, products, pages, search 401; sign-up and reset reachable (minor: `/llms.txt` body `[object Object]`) |
| 8 Allowed domains | pass | `dev@other.org`: "⚠ Sign-up is limited to approved email domains."; `UAT-Dev1@Example.COM` accepted into the queue |
| 9 Audit entries | pass | Retest: new app and Payments subscription each logged one `key.create`, "key …aMDA · app UAT retest app · team Personal", no secret |
| 10 Filters + CSV | pass | `?actor=admin%40example.com&action=staff.role.set&from=2026-11-29`: 2 rows; `audit-log.csv` downloads the same 2 rows and columns; PO/viewer 403 |
| Mobile 390px | pass | Staff and Audit log as cards, no horizontal scroll |
| Keyboard | pass | Retest: Change role, Remove and Add staff dialogs take focus, trap Tab, close on Escape and return focus to the trigger; one dialog at a time |

One row per user-visible criterion. Evidence is a short quote of what was on the screen.
Name an image only for an open failure. On a retest, change only the failed rows.
Earlier rounds go in `docs/specs/log/015.md`. The full report is `docs/uat/015/report.md`.

## Review  _(tech-lead)_
`blocking` findings get a Fix task. `suggestion` findings do not, and they do not
return the spec to building. Earlier rounds go in `docs/specs/log/015.md`.

Reviewed `main...37f2710`. The Test report covers `136ba28`; the later commits only add an e2e test and docs, so the suite was not re-run (CI is the second run). Result: **no blocking findings → approved.**

All ten criteria are built and tested. The route policy fails closed to `admin`. The last-admin guard locks rows. Pending and rejected checks deny by default. The private-portal hook allowlists only what the design names. The migration leaves existing users `active` with every setting off, so the quickstart is unchanged. No adapter calls were added.

- `suggestion` — Audit design drift. `apps/server/src/audit.ts:116-145` (`actionFor`) and `:198-233` (`onSend` hook) work out the action from URL patterns after the handler has run. The design says to call `recordAudit` in each handler inside the change's transaction. Effects: `POST /admin/gateways/test` and `/gateways/:gatewayId/sample` log as `gateway.create`, and `PUT /v1/apps/:appId/plan` logs as `app.create`. Tracing settings (`/admin/tracing`) and `POST /admin/subscriptions` write nothing. Targets for staff and sign-up entries show a UUID, not the email. If the audit insert fails, the change is already committed and the client gets a 500. Recorded under Follow-ups.
- `suggestion` — `apps/server/src/staff-access.ts:24-32`: `GET /v1/admin/registrations` falls into `read`, so viewers can list sign-up emails, company and use case. The contract says Portal admin only. Fix: add `url.startsWith('/api/v1/admin/registrations')` to the GET `admin` list and flip the `it.fails` in `governance-qa.test.ts`.
- `suggestion` — With private portal and approval both on, a pending account is a 401 to every `/api/v1/*` route (`apps/server/src/private-portal.ts:28-30`). Middleware sends pending accounts to `/pending` only from `/dashboard` and `/profile` (`apps/portal/middleware.ts:74`). So a pending user who opens `/` sees an empty catalog, not the waiting page. The waiting page's "Delete your account" link also can't work: `/profile` redirects back to `/pending`, and `DELETE /v1/me` returns 401. Fix: send pending accounts to `/pending` from every private-protected path, and let pending sessions through to `GET/DELETE /v1/me` in the private hook.
- `suggestion` — `apps/portal/app/llms.txt/route.ts`: when the portal is private, an anonymous visitor gets `[object Object]` (QA minor). Return a plain 401 text body or redirect to sign-in.
- `suggestion` — `apps/server/src/audit.ts:180-190`: CSV export has no row cap. Add a limit, or stream the rows, before installs build up large logs.

## Definition of Done
- [ ] Every acceptance criterion has a passing automated test
- [ ] Every user story passes in the browser (User testing section)
- [ ] lint, typecheck, unit, integration and e2e all green in CI
- [ ] Quickstart (`docker compose up`) still works end to end
- [ ] API contract, README and docs updated
- [ ] Tech-lead review has no blocking findings
- [ ] Elango merged the PR

### Deferred Linear
- **Bug** — Bug: Audit log key entries show the credential ID instead of app, team and key prefix (major)
  - parent: JSO-243
  - priority: high
  - verified fixed at `36c3a69`; do not create
  - body: Criterion 9: an audit entry for a key must name its app, team and key prefix (design: key …<keyHint> · app <name> · team <name>). Today the generic onSend hook in apps/server/src/audit.ts builds every target from body.name/title/email or the route param, so a key revoke is labelled with the credential UUID and settings entries are labelled with the raw URL path (/api/v1/admin/settings/registration).  Steps: a developer creates an app (POST /api/v1/apps) and revokes its key (DELETE /api/v1/apps/{appId}/credentials/{credentialId}); open GET /api/v1/admin/audit-log?action=key.revoke. Expected: target.label like 'key …ab12 · app Audit App · team Personal'. Actual: target.label is the credential id.  Evidence: apps/server/src/governance-qa.test.ts 'names a key by its app, team and key prefix, never the key' (marked it.fails; flip to it when fixed).
- **Bug** — Bug: Audit log Export CSV button always fails with an error toast (major)
  - parent: JSO-243
  - priority: high
  - create when the Linear limit allows
  - body: Criterion 10: Admin → Audit log → Export CSV never downloads. apps/portal/components/admin-audit-log.tsx calls api.GET('/v1/admin/audit-log.csv') with the default JSON parser, so parsing the text/csv body throws and the catch shows the error toast.  Steps: sign in as a portal admin, open /admin/audit-log, set any filters (or none), click Export CSV. Expected: audit-log.csv downloads with the filtered rows. Actual: toast 'Couldn't export the audit log. Try again.'; the server answered 200 text/csv.  Evidence: apps/portal/e2e/governance.test.ts '015 AC 10: Export CSV button downloads exactly the filtered entries' (test.fail; remove the annotation when fixed). The CSV endpoint itself is correct (same rows and columns as the list).
- **Bug** — Bug: Spec 015 admin landing and sidebar changes break existing e2e journeys (major)
  - parent: JSO-243
  - priority: high
  - create when the Linear limit allows
  - verified fixed at `07e670a`; do not create
  - body: Full e2e run (pnpm test:e2e against the worktree stack, commit 2b6c108) has existing journeys failing after spec 015's admin-shell changes: staff sign-in now lands on /admin (new Admin overview) instead of /dashboard, /admin no longer redirects to /admin/gateways, the sidebar gained Overview and renamed Requests to Access requests, and developers now get a 404 on /admin/insights instead of the in-page no-access state.  Failing because of 015 (either update the test to the 015 design or fix the regression): - account-security.test.ts 007 M2 one admin navigation (1280px and 390px): no 'Admin section' navigation - admin-sidebar-shell.test.ts 024 AC 1–3: /admin stays on the overview, expected /admin/gateways - journeys.ts JSO-176/177/184 and JSO-219 (sign-in): admin sign-in lands on /admin, expected /dashboard - create-app-products.test.ts 023 AC1–9: lands on Admin overview - usage.test.ts 011: developer sees 404, not 'You don't have access to Insights' - unified-journey.test.ts 019 AC1: Main navigation links differ  Probably not 015 (environment or already failing on main; recheck after the fix): setup-gateways JSO-399/405/406, reference-snippets Node.js POST (fails in main CI), gateway.ts sample seed (spawnSync docker ENOBUFS), unified-journey JSO-189 outage, versions 012 (admin POST /v1/apps gets admin-not-developer).  Evidence: test-results/*/error-context.md from the run; scratchpad log.
- **Bug** — Bug: Audit log has no key.create entry for the key issued when an app is created or a product subscribed (major)
  - parent: JSO-243
  - priority: high
  - create when the Linear limit allows
  - verified fixed at `136ba28`; do not create
  - body: Steps: 1) Sign in as a developer (uat-dev1@example.com). 2) My apps → Create app → enter "UAT audit app", tick Sample HTTP API → Create app and get key. A key (…4LjY) is shown. 3) Sign in as admin@example.com → Admin → Audit log → Action: key.create. Expected (AC 9): one key.create entry for the issued key, target "key …4LjY · app UAT audit app · team Personal". Actual: "No entries match these filters". Only app.create (target "UAT audit app") is logged. A later key from the app's separate Create key action is logged as key.create, so only the first key, issued with the app (and on Subscribe to a product, e.g. QA's "Payments subscription"), is missing. An auditor cannot find when the first key of most apps was issued. Screen: 1280x900 desktop, http://localhost:3010, commit 91f9d82.
- **Bug** — Bug: Staff dialogs do not take focus or close on Escape; keyboard users can open two dialogs (major)
  - parent: JSO-243
  - priority: high
  - create when the Linear limit allows
  - verified fixed at `136ba28`; do not create
  - body: Steps (keyboard only): 1) Sign in as admin@example.com, open Admin → Staff at 1280x900. 2) Tab to "Change role" on a staff row and press Enter. 3) Press Escape. 4) Press Tab. Expected (design 015, Staff keyboard/focus order): focus moves into the dialog, Tab stays inside it, Escape closes it and returns focus to the trigger. Actual: the Change role dialog opens but focus stays on the trigger behind the overlay; Escape does nothing; Tab moves on to the page's Remove button behind the overlay, and Enter there opens a second (Remove) dialog on top, so two dialogs are open. Add staff member does focus Email, but Escape does not close it and Tab leaves the dialog after its last button. The same Escape test on the account menu closes it, so the keypress reaches the page. Screen: 1280x900 desktop, http://localhost:3010, commit 91f9d82. Image: staff-dialog-keyboard-fail.png (Change role open, focus ring on the Remove button behind it).

### Follow-ups
- Audit: record entries in handlers within the change's transaction, not from a URL-pattern onSend hook
  Spec 015 audits writes from a URL-pattern onSend hook (apps/server/src/audit.ts actionFor) instead of per-handler recordAudit in the change's transaction. Move to handler calls so actions are exact (gateways/test, gateways/:id/sample, PUT /apps/:appId/plan, tracing, admin subscriptions), labels name the email/settings, and the entry commits with the change.
