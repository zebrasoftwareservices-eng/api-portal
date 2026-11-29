---
id: 015
title: Portal governance
status: ready   # draft → ready → designed → building → testing → uat → review → approved → done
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
Components · API contract · Data model · Adapter calls · Risks

### Tasks
- [ ] [backend] …
- [ ] [frontend] …
- [ ] [qa] …

## UX  _(ui-designer)_
Summary + link to `docs/design/015-*.md`

## Build notes  _(backend-developer, frontend-developer)_

## Test report  _(qa-tester)_
Commit tested: `<sha>` · Portal: `<url from worktree-compose env>`

| Criterion | Test file | Result |
| --- | --- | --- |

Long notes go in `docs/specs/log/015.md`, not here.

### Bugs
<!-- Track every finding here. `node scripts/factory.mjs linear issue <id> bug|review` adds a key for a blocker or major only. -->
- [ ] …

## User testing  _(user-tester)_
| User story | Result | Evidence |
| --- | --- | --- |

One row per user-visible criterion. Evidence is a short quote of what was on the screen.
Name an image only for an open failure. On a retest, change only the failed rows.
Earlier rounds go in `docs/specs/log/015.md`. The full report is `docs/uat/015/report.md`.

## Review  _(tech-lead)_
`blocking` findings get a Fix task. `suggestion` findings do not, and they do not
return the spec to building. Earlier rounds go in `docs/specs/log/015.md`.

## Definition of Done
- [ ] Every acceptance criterion has a passing automated test
- [ ] Every user story passes in the browser (User testing section)
- [ ] lint, typecheck, unit, integration and e2e all green in CI
- [ ] Quickstart (`docker compose up`) still works end to end
- [ ] API contract, README and docs updated
- [ ] Tech-lead review has no blocking findings
- [ ] Elango merged the PR
