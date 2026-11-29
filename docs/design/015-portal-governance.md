# 015 — Portal governance: UX design

Spec: `docs/specs/015-portal-governance.md` · ADR 0021 · Tokens: `docs/design/tokens.md` (no new tokens).

Four new admin screens (**Staff**, **Registration**, **Sign-ups**, **Audit log**), role-aware hiding on
every existing admin screen, two sign-up form fields, a `/pending` waiting page, a declined message on
sign-in, and the private-portal redirect. Everything uses existing shadcn/ui components and the spec 024
admin shell. All colours come from tokens, so customer themes need nothing new (the admin area always
uses the built-in values anyway).

Fields and errors below come only from the spec's API contract. Where a screen needs data the
contract doesn't return, the design leaves it out.

## Roles at a glance (what the UI shows)

| Area | Portal admin | Product owner | Viewer |
| --- | --- | --- | --- |
| Sidebar: Overview, APIs, Products, Apps, Access requests, Insights | ✓ | ✓ | ✓ |
| Sidebar: Gateways, Theme, Pages, Navigation, Settings (Mail, Accounts, Tracing, Registration) | ✓ | — | — |
| Sidebar: Staff, Sign-ups, Audit log | ✓ | — | — |
| Edit product details and plans | all | owned products only | — |
| Approve / reject access requests, revoke product access | all | owned products only | — |
| Create / delete product, import API, publish, revoke app/key | ✓ | — | — |

Role and owned products come from `GET /v1/me` (`role`, `ownedProductIds`). The UI hides a control
the role can't use; it never shows a disabled control with no explanation. The server is the real
guard (403), so the UI also handles a 403 that arrives anyway (see "No permission" below).

**Role badge.** The admin shell header shows the signed-in staff member's role next to their email,
as a `Badge` variant `secondary`: "Portal admin", "Product owner", "Viewer". This tells a product
owner or viewer why controls are missing.

**Read-only banner (viewer).** At the top of every admin page for a viewer, an `Alert` (default
variant, `Eye` icon): "You have view-only access. Ask a portal admin if you need to make changes."
Not dismissible (it's one line and explains every missing button).

**Product owner on a product they don't own.** Product detail opens read-only with an `Alert`
(`Lock` icon): "You can view this product. Only its product owners and portal admins can change it."
Products list: a "Yours" `Badge` (variant `outline`) on owned rows; a **Show** `ToggleGroup`
"My products · All products", default **My products** when the owner has at least one product.

**Access requests (product owner).** The queue shows all requests (read); Approve / Reject appear only
on rows whose product is in `ownedProductIds`. Other rows show the muted text "Owned by another team".

## User flows

### F1 — Admin makes a colleague a product owner (criteria 1, 2)
1. Admin opens **Admin → Staff** from the sidebar.
2. Clicks **Add staff member**. Dialog opens with focus in **Email**.
3. Types the colleague's email (an existing, active account), chooses **Product owner**, ticks
   products in the product picker.
4. Clicks **Add staff member**. Dialog closes, toast "Added dev@example.com as Product owner", the row
   appears in the list.
5. Colleague's next request uses the new role; their sidebar shows the read sections and edit controls
   on their products.

### F2 — Change or remove a role (criterion 1)
1. On **Staff**, admin opens the row's `DropdownMenu` (⋯) → **Change role** or **Remove from staff**.
2. Change role: dialog with the role radio group (and product picker for Product owner) → **Save role**.
3. Remove: `AlertDialog` → **Remove from staff**.
4. If it would leave no portal admin, the server answers 409 `last-portal-admin`; the dialog stays open
   with an inline destructive `Alert`: "One portal admin must remain. Make someone else a portal admin
   first."

### F3 — Admin turns on approval, fields and private portal (criteria 4, 6, 7, 8)
1. Admin opens **Admin → Settings → Registration**.
2. Turns on **Require approval for new sign-ups**, **Ask for company**, **Ask for use case**,
   **Private portal**, adds `example.com` to **Allowed email domains**.
3. Clicks **Save registration settings**. Toast "Registration settings saved".

### F4 — Developer signs up and waits (criteria 4, 6, 8)
1. Developer opens `/sign-up` (reachable even when the portal is private).
2. The form shows **Company** and **Use case** because `GET /v1/registration` says they're on.
3. Submits. On success with approval on: email confirmation as today (spec 007), then on sign-in the
   middleware sends them to `/pending`.
4. `/pending` explains the wait. They can sign out or delete their account; nothing else.

### F5 — Admin approves or rejects (criterion 5)
1. Sidebar shows **Sign-ups** with a count badge of pending accounts.
2. Admin reads company and use case, clicks **Approve** (toast "Approved dev@example.com. They can use
   the portal now.") or **Reject** → `AlertDialog` → **Reject sign-up**.
3. Approved developer's next request lands in the developer area. Rejected developer's sessions end;
   signing in shows the declined message.

### F6 — Anonymous visitor on a private portal (criterion 7)
1. Visitor opens any portal page.
2. Middleware redirects to `/sign-in?next=<path>` before any content renders.
3. Sign-in shows an info line "Sign in to view this portal." After sign-in they return to `next`.

### F7 — Admin answers an audit question (criteria 9, 10)
1. Admin opens **Admin → Audit log**.
2. Filters by actor email, action, date range. URL updates (`?actor=&action=&from=&to=`), so the view
   can be shared.
3. Clicks **Export CSV**. The browser downloads exactly the filtered entries.

---

## Screen 1 — Admin → Staff (`/admin/staff`)

**Purpose:** see and change who manages the portal. Portal admins only.

```
1280px
┌ sidebar ─┬────────────────────────────────────────────────────────────────────┐
│ …        │ Staff                                        [+ Add staff member]  │
│ Staff  ● │ People who can open the admin area. Developers are not listed.     │
│ Sign-ups │                                                                    │
│ Audit log│ ┌──────────────────────────┬───────────────┬──────────────────┬───┐ │
│          │ │ Email                    │ Role          │ Products         │   │ │
│          │ ├──────────────────────────┼───────────────┼──────────────────┼───┤ │
│          │ │ ana@example.com  (you)   │ Portal admin  │ All products     │ ⋯ │ │
│          │ │ raj@example.com          │ Product owner │ Payments, Orders │ ⋯ │ │
│          │ │ sue@example.com          │ Viewer        │ —                │ ⋯ │ │
│          │ └──────────────────────────┴───────────────┴──────────────────┴───┘ │
└──────────┴────────────────────────────────────────────────────────────────────┘
```

- `Table` columns: **Email** (name below in `--muted-foreground` when present; "(you)" after own email),
  **Role** (`Badge` secondary), **Products** (comma list of `products[].name`; "All products" for
  Portal admin; "—" for Viewer; more than 3 → first 2 + "+N more" with a `Tooltip` listing all),
  actions `DropdownMenu` (`aria-label="Actions for raj@example.com"`): **Change role**,
  **Remove from staff** (destructive text).
- Sorted: Portal admins, then Product owners, then Viewers; email A→Z within each.
- Primary action: **Add staff member**.

### Add staff member dialog (`Dialog`)
```
┌ Add staff member ───────────────────────────────┐
│ Email                                           │
│ [ dev@example.com                             ] │
│ The person must already have a portal account.  │
│                                                 │
│ Role                                            │
│ ( ) Portal admin   Manages everything.          │
│ (•) Product owner  Edits the products you pick, │
│                    their plans and requests.    │
│ ( ) Viewer         Sees the admin area. Can't   │
│                    change anything.             │
│                                                 │
│ Products  (shown only for Product owner)        │
│ [ Search products…                           ]  │
│ [x] Payments   [x] Orders   [ ] Shipping        │
│                                                 │
│               [Cancel]  [Add staff member]      │
└─────────────────────────────────────────────────┘
```
- `Input type=email` required; `RadioGroup` for role (default Viewer — least access); product picker is a
  searchable `Command` list of `Checkbox` rows inside the dialog (products from the existing
  `GET /v1/admin/products`), at least one required for Product owner.
- **Change role** dialog is the same without the Email field (email shown as text in the title:
  "Change role for raj@example.com"); button **Save role**.
- **Remove** `AlertDialog`: title "Remove raj@example.com from staff?", body "They keep their portal
  account but lose access to the admin area. Their product assignments are removed.", buttons
  **Cancel** / **Remove from staff** (destructive).

### States
| State | Behaviour |
| --- | --- |
| Loading | Table with 3 `Skeleton` rows; header and **Add** button render immediately. |
| Empty | Can't happen (the viewer is a portal admin). If the list returns only the current user, show the row plus a muted line: "Only you manage this portal. Add a colleague so someone else can help." |
| Error (load) | Destructive `Alert`: "Couldn't load staff. Check your connection and try again." + **Try again**. |
| Success | Toast (`Sonner`): "Added {email} as {Role}" / "{email} is now {Role}" / "Removed {email} from staff". |
| No permission | Product owner / viewer: no sidebar link; direct URL renders the shared no-permission state. |

### Errors (inline in the dialog, under the field or as a dialog `Alert`)
| Server answer | Message |
| --- | --- |
| 400 validation on email | under Email: "Enter an email address." |
| No products picked | under Products: "Pick at least one product." (client-side) |
| 404 `account-not-found` | under Email: "No account uses this email. Ask them to sign up first." |
| 409 `already-staff` | under Email: "This person is already staff. Use Change role instead." |
| 409 `account-not-active` | under Email: "This account is waiting for approval or was declined. Approve it under Sign-ups first." |
| 409 `last-portal-admin` | dialog `Alert`: "One portal admin must remain. Make someone else a portal admin first." |
| 403 / network | dialog `Alert`: "Couldn't save. Try again." |

Own row: **Change role** and **Remove** are allowed (server guards the last admin). Removing or
downgrading yourself adds a line to the confirmation: "You will lose access to this page."
After success the app reloads `/v1/me` and navigates to `/admin` (or `/` if no longer staff).

## Screen 2 — Admin → Settings → Registration (`/admin/settings/registration`)

**Purpose:** decide who may join and whether the portal is private. Portal admins only.

```
┌ Registration ──────────────────────────────────────────────────────────┐
│ Decide who can join this portal and what anonymous visitors can see.  │
│                                                                        │
│ ┌ Card: Who can join ────────────────────────────────────────────────┐ │
│ │ Require approval for new sign-ups                         [  ○──]  │ │
│ │ New accounts wait in Sign-ups until a portal admin approves them.  │ │
│ │ Existing accounts are not affected.                                │ │
│ │                                                                    │ │
│ │ Allowed email domains                                              │ │
│ │ [ example.com ×] [ example.org ×]  [ add a domain…         ] [Add] │ │
│ │ Leave empty to allow any email. Subdomains must be added           │ │
│ │ separately. Up to 50 domains.                                      │ │
│ └────────────────────────────────────────────────────────────────────┘ │
│ ┌ Card: Sign-up form ────────────────────────────────────────────────┐ │
│ │ [x] Ask for company      Required when on.                         │ │
│ │ [x] Ask for use case     Required when on.                         │ │
│ └────────────────────────────────────────────────────────────────────┘ │
│ ┌ Card: Visibility ──────────────────────────────────────────────────┐ │
│ │ Private portal                                            [──●  ]  │ │
│ │ Only signed-in users can see APIs, docs, pages and search. Sign-in │ │
│ │ and sign-up stay open.                                             │ │
│ │ ┌ ⚠ warning ────────────────────────────────────────────────────┐ │ │
│ │ │ Anyone can still sign up and see your private docs. Turn on   │ │ │
│ │ │ approval or add allowed email domains.                        │ │ │
│ │ └───────────────────────────────────────────────────────────────┘ │ │
│ └────────────────────────────────────────────────────────────────────┘ │
│                                         [Save registration settings]  │
└────────────────────────────────────────────────────────────────────────┘
```

- Width `--portal-form-max-width`. `Switch` for approval and private portal; `Checkbox` for the two
  fields; domain chips are `Badge` (outline) with a remove `Button` (`aria-label="Remove example.com"`).
- Domain input: on **Add** or Enter, trim, lower-case, strip a leading `@`, reject duplicates silently
  (focus the existing chip) and show "Enter a domain like example.com" for anything without a dot or with
  spaces/`/`. At 50 the input disables with hint "You've reached the 50-domain limit."
  The server normalises too; after save the chips show the server's returned list.
- Warning `Alert` (`--portal-warning` on `--portal-warning-subtle`, `TriangleAlert` icon) appears
  live when Private portal is on, approval is off and no domains are listed. Saving is still allowed.
- One **Save registration settings** button (form is saved as a whole, `PUT`). Leaving with unsaved
  changes: browser `beforeunload` prompt.

### States
| State | Behaviour |
| --- | --- |
| Loading | Card skeletons; Save disabled. |
| Error (load) | Destructive `Alert` "Couldn't load registration settings." + **Try again**; form hidden. |
| Saving | Button shows spinner and "Saving…", disabled. |
| Success | Toast "Registration settings saved". |
| Error (save) | 400 → message under the domains field ("Check the domains: {server detail}"); other → `Alert` "Couldn't save settings. Your changes are still here — try again." |
| No permission | Not in sidebar for non-admins; direct URL → no-permission state. |

## Screen 3 — Admin → Sign-ups (`/admin/sign-ups`)

**Purpose:** approve or reject pending accounts. Portal admins only. Sidebar label "Sign-ups" with a
count `Badge` when pending > 0 (`aria-label="Sign-ups, 3 pending"`). The link shows even when approval
is off (rejected accounts and leftovers stay reviewable).

```
1280px
┌ Sign-ups ─────────────────────────────────────────────────────────────────────────┐
│ People waiting to join this portal. Oldest first.                                │
│ [ Pending (3) | Declined ]                                                        │
│ ┌──────────────────────┬─────────────┬───────────────────────────┬──────────┬────────────────┐
│ │ Email                │ Company     │ Use case                  │ Signed up│                │
│ ├──────────────────────┼─────────────┼───────────────────────────┼──────────┼────────────────┤
│ │ dev@example.com      │ Acme Ltd    │ Build a checkout plugin…  │ 2 h ago  │[Reject][Approve]│
│ │ Dana Li              │             │ [Show more]               │          │                │
│ └──────────────────────┴─────────────┴───────────────────────────┴──────────┴────────────────┘
```
- `Tabs`: **Pending** (`status=pending`) and **Declined** (`status=rejected`). Declined rows show
  "Declined {relative time}" and no actions.
- Columns from `RegistrationList`: email (+ name), company, use case (clamped to 2 lines, **Show more**
  expands inline; `aria-expanded`), sign-up time (relative, full UTC timestamp in a `Tooltip` and in
  `<time datetime>`). Empty company/use case → "—" (`aria-label="Not provided"`).
- **Approve** = `Button` default; **Reject** = `Button` variant `outline`, opens `AlertDialog`:
  "Reject dev@example.com?" / "They won't be able to sign in. This can't be undone from the portal." /
  **Cancel** · **Reject sign-up** (destructive). Approve needs no confirmation.
- On success the row leaves the list (focus moves to the next row's **Approve**, or to the heading
  when the list is empty) and the sidebar count updates.
- When approval is off, an info `Alert` above the tabs: "Approval is off, so new sign-ups join straight
  away. Turn it on in Registration." with a link to the settings page.

### States
| State | Behaviour |
| --- | --- |
| Loading | 3 skeleton rows. |
| Empty (pending) | `Inbox` icon, "No one is waiting." / "New sign-ups appear here when approval is on." |
| Empty (declined) | "No declined sign-ups." |
| Error (load) | Destructive `Alert` "Couldn't load sign-ups." + **Try again**. |
| Acting | The row's two buttons disable; the clicked one shows a spinner. |
| Success | Toast "Approved {email}. They can use the portal now." / "Rejected {email}". |
| 409 `registration-decided` | Toast (error) "Someone already decided this sign-up." and the list refreshes. |
| No permission | Not in sidebar for non-admins; direct URL → no-permission state. |

Note: the contract doesn't say whether the approve response tells us an email was sent. Unless it
does, the toast stays "Approved {email}. They can use the portal now." — never claim an email.

## Screen 4 — Admin → Audit log (`/admin/audit-log`)

**Purpose:** see and export who did what. Portal admins only.

```
1280px
┌ Audit log ──────────────────────────────────────────────────────────── [Export CSV] ┐
│ Every change made in this portal. Times are UTC.                                    │
│ Actor email          Action                 From          To                        │
│ [ ana@example.com ]  [ All actions      ▾ ] [2026-11-01]  [2026-11-28]  [Clear]     │
│ ┌─────────────────────┬─────────────────┬──────────────────┬─────────────────────────┬─────────┐
│ │ Time (UTC)          │ Actor           │ Action           │ Target                  │ Result  │
│ ├─────────────────────┼─────────────────┼──────────────────┼─────────────────────────┼─────────┤
│ │ 2026-11-28 09:14:03 │ ana@example.com │ key.revoke       │ key …a1b2 · app Shop ·  │ ✓ Success│
│ │                     │ Team admin      │ Key revoked      │ team Acme               │         │
│ │ 2026-11-28 09:02:51 │ raj@example.com │ plan.update      │ plan Gold · Payments    │ ✕ Failure│
│ └─────────────────────┴─────────────────┴──────────────────┴─────────────────────────┴─────────┘
│                                                         [Load more]                 │
└─────────────────────────────────────────────────────────────────────────────────────┘
```
- Filters: **Actor email** `Input` (debounced 300ms, case-insensitive on the server), **Action**
  `Select` ("All actions" + the action codes from the Audit list in the spec, grouped by prefix:
  Staff, Settings, Sign-ups, Gateways, APIs, Products, Plans, Product access, Access requests, Apps,
  Keys, Theme, Pages, Navigation), **From** / **To** `Input type=date` (UTC dates, inclusive),
  **Clear** (ghost, shown when any filter is set). Filters live in the URL query.
- Columns: **Time (UTC)** `YYYY-MM-DD HH:mm:ss` in mono, `<time datetime>`; **Actor** email + role
  below in muted text (deleted actor with no email → "Deleted user"); **Action** code in mono, plus a
  plain-language label below in muted text (e.g. `key.revoke` → "Key revoked"; frontend map, falls back
  to the code); **Target** `target_label` as-is, wraps; **Result** badge — Success (`CircleCheck`,
  `--portal-success` on `--portal-success-subtle`), Failure (`CircleX`, `--destructive` on
  `--portal-destructive-subtle`). Word + icon, never colour alone.
- Paging: **Load more** appends the next cursor page (limit 50). End of list: muted "End of log".
- **Export CSV** (`Button` outline, `Download` icon): link to `GET /v1/admin/audit-log.csv` with the
  current filters, so the file contains exactly what the filters select (all pages, not just loaded
  rows). Hint under the button when filters are set: "Exports the filtered entries."
  While the download starts the button shows "Preparing…" for up to the response headers, then resets.

### States
| State | Behaviour |
| --- | --- |
| Loading | Filter bar renders; 5 skeleton rows. |
| Empty, no filters | `ScrollText` icon, "No activity yet." / "Changes to staff, settings, APIs, products, apps and keys appear here." |
| Empty, filtered | "No entries match these filters." + **Clear filters**. Export CSV stays enabled (exports a header-only file). |
| Error (load) | Destructive `Alert` "Couldn't load the audit log." + **Try again**. |
| Invalid range | From after To → under To: "End date must be on or after the start date." No request sent; Export disabled. |
| Export error | Toast (error) "Couldn't export the audit log. Try again." |
| No permission | Product owner / viewer: no sidebar link; direct URL → no-permission state (server 403). |

## Screen 5 — Sign-up form changes (`/sign-up`)

Existing card (`--portal-auth-max-width`). Fields are added after **Email**/**Password**, only when
`GET /v1/registration` reports them on:

```
┌ Create your account ──────────────────┐
│ Name      [                       ]   │
│ Email     [                       ]   │
│ Password  [                       ]   │
│ Company   [                       ]   │
│ Use case                              │
│ [                                 ]   │
│ [                                 ]   │
│ Tell us what you plan to build.       │
│ 0 / 1000                              │
│ ⓘ New accounts are reviewed before    │
│   they can get API keys.              │
│ [        Create account         ]     │
└───────────────────────────────────────┘
```
- **Company** `Input` (maxlength 200, `autocomplete="organization"`), **Use case** `Textarea` (3 rows,
  maxlength 1000, live counter in `aria-live="polite"` announced only at 900+). Both `required`
  (visual "Required" is the default; optional fields would be marked — here none are).
- When approval is on, a muted info line above the button: "New accounts are reviewed before they can
  get API keys."
- If `GET /v1/registration` fails, the form renders without the extra fields and the server's 400 will
  name a missing field, which then reveals it (render the field from `errors[].pointer`).

| Error | Where | Message |
| --- | --- | --- |
| 400, pointer `/company` | under Company | "Enter your company." |
| 400, pointer `/useCase` | under Use case | "Tell us what you plan to build." |
| 403 `email-domain-not-allowed` | under Email | "Sign-up is limited to approved email domains." (never lists domains) |

Errors use `aria-invalid` + `aria-describedby`; focus moves to the first invalid field. The same
domain message is used on **Account → Change email** (403 from `POST /v1/me/email`).

## Screen 6 — Waiting for approval (`/pending`)

Shown to signed-in pending accounts instead of the developer area (middleware redirect from any
developer route).

```
┌──────── header: logo · email ▾ (Sign out) ────────┐
│                                                    │
│          ⏳  Your account is waiting for approval   │
│                                                    │
│   A portal admin needs to approve dev@example.com  │
│   before you can create apps and get API keys.     │
│   You'll get an email when it's approved. You can  │
│   close this page.                                 │
│                                                    │
│   [Check again]   [Sign out]                       │
│                                                    │
│   Changed your mind? Delete your account           │
└────────────────────────────────────────────────────┘
```
- `Card` centred, `--portal-auth-max-width`; h1 "Your account is waiting for approval"; `Clock` icon
  (decorative, `aria-hidden`).
- "You'll get an email when it's approved." is shown only when the portal has mail configured; if the
  frontend can't know, use "Check back later — this page opens the portal once you're approved."
  (Default to the latter; the contract exposes no mail flag publicly.)
- **Check again** re-requests `/v1/me`; still pending → inline muted text "Still waiting." (polite live
  region); active → navigate to `/` (or the saved `next`).
- If private portal is off, public docs stay browsable: header nav still links to APIs and pages.
  The redirect applies to the developer area only (apps, teams, keys, account settings except delete).
- **Delete your account** → existing delete-account flow (allowed while pending).

## Screen 7 — Declined message on sign-in (`/sign-in?declined=1`, or `ACCOUNT_REJECTED`)

Destructive `Alert` above the form (`role="alert"`, `CircleX` icon):
"Your request to join this portal was declined. If you think this is a mistake, contact the portal's
administrators." Same message when sign-in returns `ACCOUNT_REJECTED`. The form stays usable (they may
have another account).

## Screen 8 — Private portal redirect

- Anonymous visit to any non-allowlisted page → server redirect to `/sign-in?next=<path>` before
  render (no flash of content, no API names in HTML).
- Sign-in shows a muted info line under the heading when `next` is present and the portal is private:
  "Sign in to view this portal." The sign-up link stays.
- Header for anonymous visitors on a private portal shows only logo, **Sign in**, **Sign up** — no APIs,
  pages, navigation or search box (those would 401).
- A signed-in session that expires mid-visit: the next client fetch 401 → redirect to sign-in with
  `next`, toast not needed.

## Shared state — No permission (admin)

Rendered when a staff member opens an admin URL their role can't use, or any admin action answers 403
`forbidden`:
- Page: `Lock` icon, h1 "You don't have access to this page", body "Your role is {Role}. Ask a portal
  admin if you need access.", **Back to admin overview** button.
- Action 403 (e.g. role changed while the page was open): toast (error) "You don't have permission to
  do that. Your role may have changed — the page has been refreshed." then refetch `/v1/me` and
  re-render controls.

## Components

All existing shadcn/ui: `Table`, `Badge`, `Button`, `Dialog`, `AlertDialog`, `DropdownMenu`,
`RadioGroup`, `Checkbox`, `Switch`, `Command`, `Input`, `Textarea`, `Select`, `Tabs`, `ToggleGroup`,
`Alert`, `Tooltip`, `Skeleton`, `Card`, `Sonner` toasts. Icons from lucide.

New small composites (in `apps/portal`, no new tokens):
- `RoleBadge` — props `role: 'admin' | 'product-owner' | 'viewer' | 'developer'`; renders the label
  map above.
- `ResultBadge` — props `result: 'success' | 'failure'`; icon + word.
- `ProductPicker` — props `value: string[]`, `onChange`, `products: {id, name}[]`, `error?: string`;
  searchable checkbox list, shows "{n} selected".
- `DomainListInput` — props `value: string[]`, `onChange`, `max = 50`; chips + add input as above.
- `useStaffAccess()` hook — `{ role, canAdmin, canEditProduct(productId), isViewer }` from `/v1/me`;
  every admin screen uses it to show/hide controls.

## Copy reference

| Element | Text |
| --- | --- |
| Sidebar | "Staff", "Sign-ups", "Audit log", "Registration" (under Settings) |
| Role labels | "Portal admin", "Product owner", "Viewer" |
| Staff h1 / intro | "Staff" / "People who can open the admin area. Developers are not listed." |
| Last admin | "One portal admin must remain. Make someone else a portal admin first." |
| Registration h1 / intro | "Registration" / "Decide who can join this portal and what anonymous visitors can see." |
| Private warning | "Anyone can still sign up and see your private docs. Turn on approval or add allowed email domains." |
| Sign-ups h1 / intro | "Sign-ups" / "People waiting to join this portal. Oldest first." |
| Audit h1 / intro | "Audit log" / "Every change made in this portal. Times are UTC." |
| Domain refusal | "Sign-up is limited to approved email domains." |
| Pending h1 | "Your account is waiting for approval" |
| Declined | "Your request to join this portal was declined. If you think this is a mistake, contact the portal's administrators." |
| Viewer banner | "You have view-only access. Ask a portal admin if you need to make changes." |

## Accessibility (WCAG 2.2 AA)

- **Keyboard path, Staff:** skip link → h1 → **Add staff member** → table rows (each row's actions
  button in tab order). Dialogs trap focus, open on the first field, Esc closes, focus returns to the
  trigger. After add, focus goes to the new row's actions button.
- **Sign-ups:** per row Tab reaches **Show more** → **Reject** → **Approve**. Buttons carry the email in
  their accessible name (`aria-label="Approve dev@example.com"`). After a decision, focus moves as
  described; a polite live region announces "Approved dev@example.com".
- **Audit log:** filter bar order Actor → Action → From → To → Clear → Export CSV; results count in a
  polite live region ("24 entries" / "No entries match these filters") after each filter change;
  **Load more** keeps focus on the button and announces "50 more entries loaded".
- Tables use `<th scope="col">`, a visually hidden `<caption>` ("Staff members", "Pending sign-ups",
  "Audit log entries").
- `Switch`es have visible labels bound via `htmlFor` and the description via `aria-describedby`.
- Status and results always word + icon (never colour alone). All pairs use tokens with listed
  contrast; warning alert 6.8:1, success badge 4.8:1, destructive on subtle 5.9:1.
- Target sizes ≥ 24×24 CSS px (2.5.8); row action buttons 36px tall; chip remove buttons 24px.
- Redirects keep `next` so screen-reader users land back where they meant to go; the sign-in info line
  explains why.
- Page `<title>`s: "Staff · Admin", "Registration · Admin", "Sign-ups · Admin", "Audit log · Admin",
  "Waiting for approval".

## Responsive behaviour

**1280px:** admin shell with 240px sidebar; tables as drawn; filter bar on one row; Registration form
at 640px max.

**375px:** sidebar becomes the spec 024 drawer; 16px gutter.
- **Staff:** table becomes a stacked list of `Card`s: email (bold), role badge, products line, ⋯ menu
  top-right. **Add staff member** full-width under the heading. Dialogs become full-height sheets with
  sticky footer buttons.
- **Sign-ups:** each sign-up is a card: email + relative time, Company, Use case (clamped, Show more),
  then **Reject** and **Approve** side by side, each 50% width, 44px tall.
- **Audit log:** filters collapse behind a **Filters** button (`Sheet` from bottom) showing the active
  filter count ("Filters · 2"); **Export CSV** is an icon+text button beside it. Each entry is a card:
  time (mono, small) + result badge on the first line, actor + role, action label, target (wraps,
  `overflow-wrap: anywhere`). No horizontal scroll.
- **Registration:** cards stack; domain chips wrap; Save button full-width and sticky at the bottom.
- **Sign-up, /pending, sign-in:** existing auth card fills the width minus gutters; buttons full-width
  and stacked.
