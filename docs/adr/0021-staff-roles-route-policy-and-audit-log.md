# ADR 0021 — Staff roles are a fail-closed route policy; the audit log is a table written with the change

- Status: Proposed (accept by merging)
- Date: 2026-11-28
- Spec: 015 Portal governance

## Context
Until spec 015 there was one staff role, `admin`, and each admin handler checked it with
`requireUser(auth, request, true)` (35 call sites). Spec 015 adds Product owner and Viewer, a
private-portal switch that closes every public read, and an audit log of every staff and
developer write. Checking roles in each handler would spread three roles across 35+ handlers,
and a new admin route that forgets its check would be open to every staff member. The same is
true of private portal: a new public endpoint that forgets the check would leak content.

## Decision
1. **Portal role values.** `user.role` is one of `developer`, `admin` (shown as "Portal admin"),
   `product-owner`, `viewer`. The value `admin` is kept so existing installs need no data change.
   Product ownership is a separate table, `product_owners(product_id, user_id)`.
2. **Every staff role is an operator** (extends ADR 0017). `requireDeveloper` refuses all three
   staff roles with 403 `/problems/admin-not-developer`. Team roles still never grant staff access.
3. **One route policy, declared on the route, failing closed.** Every `/v1/admin/*` route declares
   `config.staff` as one of:
   - `read` — any staff role may call it (viewer, product owner, portal admin);
   - `product` — portal admin, or a product owner of the product the request targets; the handler
     resolves the product id and calls `requireProductWrite(staff, productId)` before any write;
   - `admin` — portal admin only.
   A single Fastify `preHandler` on `/api/v1/admin/*` reads the session, refuses non-staff (403
   `/problems/forbidden`), and applies the policy. A route with no `config.staff` is treated as
   `admin`. A unit test lists every registered `/v1/admin/*` route and fails if one has no
   declared policy, so adding a route forces the choice. `requireUser(…, true)` is removed.
4. **Private portal is an allowlist.** When the setting is on, one `onRequest` hook answers 401
   `/problems/unauthenticated` to any `/api/v1/*` request without an active session, except a
   fixed allowlist (health, setup, `/v1/registration`, theme, token-gated links and Kong ingest).
   A new public endpoint is closed by default. The portal's Next.js middleware redirects pages, but
   the server hook is the control. Settings are read from Postgres on each request, so a change
   takes effect on the next request on every replica.
5. **The audit log is an append-only Postgres table** (`audit_events`), written by one helper,
   `recordAudit`, in the same transaction as the change it records. Where a gateway call happens
   outside the transaction (ADR 0014), the entry is written after the gateway outcome is known,
   with `result = failure` if the gateway call failed. Targets are built by typed functions from
   allowlisted columns (names, ids, `keyHint`), never from request bodies, so no secret can reach
   an entry. Actor email and role are copied into the row so entries survive account deletion.
   The API never updates or deletes entries. No retention, streaming or tamper-proofing (spec
   015 out of scope).

## Consequences
- Adding an admin route means choosing `read`, `product` or `admin`; review checks the choice.
- Adding a public read endpoint means deciding whether it joins the private-portal allowlist.
- A demoted or removed staff member loses access on their next request; Better Auth's cookie
  cache is off, so the session read sees the new role.
- Promoting a developer to any staff role blocks their future key writes (ADR 0017); existing
  apps keep working until revoked.
- Audit rows grow without bound until a retention follow-up; the table is indexed by time,
  actor and action, and the list is cursor-paginated.
- Writes that fail validation or authorization are not audited; only authorized changes are.
