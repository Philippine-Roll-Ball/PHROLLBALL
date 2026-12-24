# PRBA Implementation Guide — Learn by Building It Yourself

> A self-training roadmap for implementing the updated SRS (`docs/SRS.md`) on top of the current PRBA codebase (`docs/PROJECT_ARCHITECTURE.md`).
> This guide deliberately gives you **goals, concepts, design constraints, task breakdowns, test plans, and hints** instead of copy-paste solutions. Write the code yourself; use the checkpoints to know when you are done.

---

## How to Use This Guide

1. **Read the requirement first.** Open the matching section of `docs/SRS.md` and understand *why* the feature exists.
2. **Inspect the existing code** listed under "Files to inspect." Notice existing patterns (controllers, services, hooks, UI components, styles).
3. **Plan on paper** (5–10 minutes): list inputs, outputs, data changes, permissions, and failure cases before typing code.
4. **Write small increments.** Implement one task, build, run, and test it. Do not code five tasks at once.
5. **Test manually and, where possible, automatically** using the "Test it yourself" section.
6. **Commit** with a clear message once the checkpoint passes.
7. **Only then** compare with any reference or ask for a review. Prefer asking for a hint or code review instead of a complete solution.

### Learning Rule of Thumb

- **Try for at least 30–45 minutes** before asking for help.
- When asking, provide: what you tried, the error, what you expected, and the relevant snippet.
- When you finish a task, explain it out loud or in one paragraph. If you can't explain it, revisit it.

---

## Suggested Schedule (8–10 Weeks)

| Week | Focus | SRS coverage |
|---|---|---|
| 1 | Setup, Phase 0 foundation, authz hardening, migrations recap | NFR-04, NFR-09 |
| 2 | Roles, organizations, applications, documents | FR-01..FR-07 |
| 3 | Approval flow, Player ID, membership monitoring | FR-07..FR-09 |
| 4 | Coaches, teams, training schedules, attendance | FR-10..FR-13 |
| 5 | Events, event registrations, news publishing | FR-15..FR-17 |
| 6 | Reports, public statistics, dynamic landing, contact, gallery unify | FR-18..FR-21, FR-25 |
| 7–8 | **QR content verification deep dive** | FR-22..FR-24, QR-AC-01..10 |
| 9 | Confirm FR-14/FR-19 if approved, tests, accessibility, polish | NFR-01..NFR-12 |
| 10 | Deployment checks, documentation update, retrospective | Definition of Done |

> Pace this to your availability. The phases are ordered so earlier work unlocks later work. Phase 0 and Phase 4 are mandatory; optional items are labeled.

---

## Before You Start

### Repo baseline you already have

- `client/` — React 19 + TypeScript + Vite SPA
- `server/` — ASP.NET Core 8 Web API + EF Core 8 + SQL Server + Firebase Admin
- `docs/PROJECT_ARCHITECTURE.md` — current architecture
- `docs/SRS.md` / `docs/SRS.html` — updated requirements

### Set up your workspace

- [ ] Create a feature branch for your work (for example `feature/srs-next-phase`) or per-task branches.
- [ ] Verify builds before changing anything:
  - client: `cd client` → `npm install` → `npm run lint` → `npm run build`
  - server: `cd server` → `dotnet restore` → `dotnet build`
- [ ] Confirm local backend launches and `/swagger` loads.
- [ ] Confirm frontend dev server launches at `http://localhost:8080`.
- [ ] Check that `.env.local` (frontend) and backend `appsettings.json` are working locally. **Never commit real secrets.**
- [ ] Take a backup/snapshot of the dev database before running new migrations.

### Tools and concepts to keep handy

- EF Core CLI (`dotnet ef`) installed as a global or local tool.
- Swagger UI for exploring API contracts.
- Browser dev tools (Network tab for API payloads, Application tab for localStorage/JWT).
- Git for small frequent commits.

### Commit style

Use descriptive conventional-style commits, one focused change per commit, for example:

```text
feat(api): add organization application endpoints
feat(qr): validate and store QR content payload
feat(client): show verified content on QR verification page
fix(auth): restrict role assignment to SuperAdmin
docs: update SRS status table
```

---

## Phase 0 — Foundation and Hardening (Prerequisite)

**Goal:** Make the existing codebase safe to extend. Do not skip this; every later feature depends on reliable auth, roles, migrations, and tests.

### Task 0.1 — Secrets and configuration cleanup

**Why:** Current `appsettings.json` contains sensitive values and credentials; NFR-04 requires secrets outside source control.

**Learn:** ASP.NET configuration providers, environment variables, user-secrets for local dev, secret managers in production, rotating exposed secrets.

**Do:**
- [ ] Identify every secret currently in `appsettings.json` (SQL connection string, JWT key, Firebase key path, `PING_SECRET`).
- [ ] Move local dev secrets to a safe local mechanism (user-secrets or environment variables) and ensure `appsettings.json` only has placeholders/safe defaults.
- [ ] Verify `server` still starts locally with the new configuration.
- [ ] Note in your own checklist that any real credential previously committed should be rotated by the owner.
- [ ] Confirm `.gitignore` excludes local secret files.

**Checkpoint:** `git diff` shows no real secret values in tracked config; backend runs locally; `/health` works with the secret header.

---

### Task 0.2 — Close existing authorization gaps

**Why:** SRS §11 and `PROJECT_ARCHITECTURE.md` list unprotected write endpoints: `PUT /api/role/assign`, News write routes, Tournament write routes, and registration trusting client input.

**Learn:** `[Authorize(Roles = "...")]`, claims-based roles, how JWT role claims map to `ClaimTypes.Role`, avoiding role checks only on the client, DTO validation, authorization tests.

**Files to inspect:**
- `server/controllers/RoleController.cs`
- `server/controllers/NewsController.cs`
- `server/controllers/TournamentController.cs`
- `server/controllers/UserController.cs`
- `server/Program.cs` (JWT configuration, `RoleClaimType`)
- `server/Services/AuthenticationService.cs` (what claims are issued)

**Do:**
- [ ] Decide the target role claim values (see Phase 1 task 1.1 if you want to do role migration first).
- [ ] Protect role assignment, news write operations, and tournament write operations with the appropriate `[Authorize]` attribute. Read endpoints expected to be public should stay public only if intended.
- [ ] Validate DTOs on write endpoints; avoid binding raw EF entities directly where mass-assignment is possible.
- [ ] In `UserController.Register`, do not blindly trust a client-supplied Firebase UID. Verify the Firebase ID token (or restructure registration so the backend derives the UID from the verified token) and validate required fields.
- [ ] Make error responses consistent and avoid returning raw exception messages.

**Test it yourself:**
- Call each protected endpoint without a token → expect `401`.
- Call with a Player/Coach token → expect `403` for admin-only operations.
- Call with an Admin token → expect success.
- Try an invalid/missing field payload → expect `400` with a helpful message.

**Checkpoint:** All sensitive write endpoints reject anonymous and wrong-role requests. No regressions in existing valid flows.

---

### Task 0.3 — Fix the migration baseline

**Why:** `News` entity/DbSet exists but the current migration snapshot lacks a News table; legacy `Admins` table/DbSet conflicts conceptually with the `User` hierarchy.

**Learn:** EF Core migrations (`Add-Migration`, `dotnet ef migrations add`, `dotnet ef database update`), inspecting generated migration files before applying, model snapshots, table-per-hierarchy discriminators.

**Files to inspect:**
- `server/Data/AppDbContext.cs`
- `server/Models/User.cs`, `Admin.cs`, `Coach.cs`, `Player.cs`, `News.cs`
- `server/Migrations/`

**Do:**
- [ ] Read `AppDbContext.OnModelCreating` carefully. Understand the User TPH discriminator and why there is also an `Admins` DbSet/table.
- [ ] Decide how to reconcile `Admin`: keep it as a TPH subtype of `User` and remove any redundant separate table/DbSet, or document a deliberate alternative.
- [ ] Create a migration that adds the missing `News` table and any reconciliation changes.
- [ ] Inspect the generated migration and snapshot diff before applying.
- [ ] Apply to your dev database and verify tables/columns in SQL.

**Test it yourself:** Drop/recreate a scratch dev database and run all migrations from scratch; confirm every model table exists and `dotnet build` passes.

**Checkpoint:** Clean migration history; no pending model changes (`dotnet ef migrations has-pending-model-changes` or equivalent for your EF version).

---

### Task 0.4 — Add a minimal automated test project

**Why:** NFR-09; you will need regression safety, especially for QR validation/verification.

**Learn:** xUnit (or NUnit) basics, testing controllers/services without hitting production DB (in-memory/SQLite or test doubles), running tests with `dotnet test`.

**Do:**
- [ ] Create a test project under `server/` (or separate solution folder) and add it to the solution/repo.
- [ ] Write one simple passing test and one example failing-then-passing scenario.
- [ ] Add a test step to the backend build workflow (or a separate CI workflow) once local tests work.
- [ ] Keep tests fast and independent of production credentials.

**Checkpoint:** `dotnet test` runs locally and passes in CI.

---

### Task 0.5 — Complete registration session flow

**Why:** `Register.tsx` creates the account and calls login but doesn't store the session or navigate; `PROJECT_ARCHITECTURE.md` flags this.

**Learn:** `useAuth().setAuthSession`, React Router navigation, async state/error handling, avoiding half-completed account states (Firebase created but backend save failed → design retry/cleanup handling).

**Files to inspect:**
- `client/src/pages/Register.tsx`
- `client/src/hook/utilizeUser.ts`
- `client/src/services/userService.ts`
- `client/src/hook/useAuth.tsx`
- `client/src/App.tsx`

**Do:**
- [ ] Review what happens if Firebase account creation succeeds but `POST /api/user/register` fails (orphaned Firebase user). Decide a safe behavior and document it.
- [ ] After successful registration + login, persist the session using the existing auth hook, show feedback, and navigate appropriately (player → home or dashboard; admin not self-registerable).
- [ ] Improve server validation error display instead of a generic message.
- [ ] Keep the existing role restrictions (no self-registering as Admin).

**Test it yourself:** Register a test player on a dev Firebase project; verify session is stored, redirect works, refresh keeps user logged in, and errors show readable messages.

---

## Phase 1 — Roles, Organizations, Registration, and Approvals

**Goal:** Implement the expanded user model and organization/player application flow (FR-01..FR-07).

### Task 1.1 — Role model expansion

**Learn:** Role-based authorization policies, TPH discriminators vs role column, migrating existing values, keeping old tokens/sessions valid during rollout, claims refresh after role change.

**Files to inspect:** `server/Models/User.cs`, `AppDbContext.cs`, `AuthenticationService.cs`, `client/src/hook/useAuth.tsx`, `client/src/lib/jwt.ts`, `client/src/components/auth/ProtectedRoute.tsx`, `client/src/App.tsx`.

**Do:**
- [ ] Define canonical role values: `SuperAdmin`, `OrganizationAdmin`, `Coach`, `Player` (decide how `Admin` maps; recommend migrating existing `Admin` users to `SuperAdmin` and optionally accepting `Admin` as alias in checks during transition).
- [ ] Update the `User.Role` discriminator/values and database migration.
- [ ] Update backend authorization attributes/policies to accept `SuperAdmin` where `Admin` was used.
- [ ] Update seed/migration logic or SQL to convert existing Admin rows.
- [ ] Update client route guards so `/admin` is accessible to `SuperAdmin` (and decide whether OrgAdmin gets a separate portal route later).
- [ ] Write a helper on the server for "current user ID/email/role from claims" instead of repeating parsing everywhere.

**Test it yourself:** Log in as existing Admin → still reaches `/admin`; new SuperAdmin works; Player/Coach get `/unauthorized` on admin routes; expired/tampered token rejected.

---

### Task 1.2 — Organization entity and management

**Learn:** EF Core one-to-many relationships, ownership authorization (OrgAdmin can only edit own org), DTOs for create/update/read, soft status fields vs delete.

**Do:**
- [ ] Design `Organization` schema per SRS §9.2: name, acronym, address, contact email/phone, status, timestamps, approvedBy/At, optional description/logo if useful.
- [ ] Add `OrganizationID` nullable FK on `User` and `Team` (Team prepared for later).
- [ ] Add migration and inspect it.
- [ ] Create DTOs: create request, update request, admin response, public response. Keep public response limited to safe fields.
- [ ] Implement controller/service endpoints:
  - SuperAdmin can list all, view, update status, edit.
  - OrganizationAdmin can view/edit only own organization.
  - Public can list approved organizations (public endpoint following Phase 3).
- [ ] Add validation (required name/contact, unique name/acronym if appropriate).
- [ ] On client, build the organization management screens for SuperAdmin and later OrgAdmin.

**Test it yourself:** CRUD via Swagger with SuperAdmin; verify OrgAdmin scoping with a test account once login supports that role; invalid payloads return 400.

---

### Task 1.3 — Applications and document uploads

**Learn:** File upload with ASP.NET Core `IFormFile`, validating content type/size, storing files in Cloud Storage (or chosen storage) and metadata in SQL, application state machine, authorization on review actions, transactions.

**Do:**
- [ ] Design `Application` and `ApplicationDocument` tables per SRS §9.2.
- [ ] Define allowed statuses and allowed transitions (e.g., Submitted → Under Review → Approved/Rejected; optional Needs Revision).
- [ ] Implement applicant endpoints:
  - Create/submit application (org or player) — allow public/authenticated initiation consistent with chosen flow.
  - Upload required documents; validate MIME type and size; store metadata link.
  - View own application status/feedback.
- [ ] Implement SuperAdmin review endpoints:
  - List/filter applications by status/type.
  - View application details and documents.
  - Approve/reject with mandatory remarks; record reviewer and timestamp.
- [ ] On approval:
  - Organization: mark org Approved, create/promote its OrganizationAdmin user/role as designed.
  - Player: create/approved player record, assign Player ID, link organization if specified.
- [ ] Add frontend forms and review screens (or extend existing registration UI into organization vs player flows).
- [ ] Ensure files are not publicly readable; use authorized download or expiring URLs.

**Test it yourself:** Submit an org application with documents → see it in admin list → request changes/reject/approve paths; verify permissions; attempt uploading oversized/disallowed files → rejected; ensure a Player cannot approve.

---

### Task 1.4 — Player records management

**Learn:** Scoped queries (organization/team/coach/player), pagination/search, mapping entities to safe DTOs, preventing mass assignment.

**Do:**
- [ ] Implement list/detail/update endpoints for player records with role scoping per SRS matrix.
- [ ] Add search/filter/pagination; never return all users blindly.
- [ ] Connect the Admin Members page to real data (replace demo records) and clearly handle empty/loading/error states.
- [ ] Update player profile form; allow players to edit only allowed fields.
- [ ] Prepare fields for membership (task 2.1) and Player ID (task 2.2).

**Test it yourself:** Player can read/update own profile only; OrgAdmin sees only own org's players; Coach sees assigned teams' players (view); SuperAdmin sees all.

---

## Phase 2 — Membership, Digital Player ID, Teams, Training, Attendance

### Task 2.1 — Membership monitoring (FR-09)

- [ ] Add membership fields to `User`/Player (`MembershipStatus`, `MembershipExpiresAt`) or a dedicated membership table if you need history. Justify your choice.
- [ ] Decide status derivation rules (e.g., Active until expiry date; Expired after; Pending until approved). Document them.
- [ ] Expose membership status in player profile, admin lists, and filters; show expiry dates clearly.
- [ ] Add a way for SuperAdmin to renew/extend or deactivate membership (audit it if FR-19 is in scope).
- **Checkpoint:** Expired dates display as Expired/Inactive consistently; date handling uses UTC/date-only rules correctly.

### Task 2.2 — Digital Player ID (FR-08)

- [ ] Decide ID format (example from SRS: `PRBA-P-2026-000001`). Generate collision-safe sequential or random-unique IDs; enforce uniqueness in DB.
- [ ] Create the Digital Player ID view/page for approved players showing ID, name, organization/team, membership status/expiry, and optionally a QR code that verifies the player.
- [ ] If adding a QR to the player ID, design how it links to the Phase 4 verified content payload (player content fields in SRS §5.2).
- [ ] Add print/download/accessible presentation if required.
- **Checkpoint:** Every approved player gets exactly one unique ID; unapproved players do not; page shows accurate data.

### Task 2.3 — Coaches and teams (FR-10, FR-11)

- [ ] Build coach management (SuperAdmin/OrgAdmin): list, view, assign/update team; coach account creation/invite flow.
- [ ] Build team management: create/update team under an organization; assign coach; add/remove players; prevent assigning players/coaches across organizations without permission.
- [ ] Enforce role scoping on every query and mutation.
- **Checkpoint:** OrgAdmin cannot edit another org's team; Coach sees assigned teams; removing a player updates relationships correctly.

### Task 2.4 — Training schedules and attendance (FR-12, FR-13)

- [ ] Create `TrainingSession` and `AttendanceRecord` entities/migration.
- [ ] Coach endpoints: create/update/delete sessions for assigned teams; record/update attendance (Present/Absent/Excused) with recordedBy/at.
- [ ] Player endpoint: view own upcoming/past sessions and own attendance.
- [ ] Build calendar/list UI for Coach and read-only view for Player; handle timezones consistently (store UTC or date+local timezone rule and document it).
- **Checkpoint:** Attendance cannot be recorded for a session/team the coach doesn't own; duplicate attendance rows for the same player+session prevented.

### Task 2.5 — Player evaluation (FR-14) — *To confirm first*

Do not start until scope is confirmed. When confirmed, define evaluation metrics, rating scale, viewer permissions, and reporting.

---

## Phase 3 — Events, News, Reporting, and Dynamic Public Site

### Task 3.1 — Events and registrations (FR-15, FR-16)

- [ ] Extend `Tournament` (or introduce `Event` if you decide a clean split is better — document the choice) to support event type, start/end date, location, description, published status.
- [ ] Implement SuperAdmin event management endpoints/UI with validation (dates, required fields, publish toggle).
- [ ] Implement public published-events endpoint; connect landing `EventSection` to it with loading/empty/error states.
- [ ] Implement OrganizationAdmin event registration (organization and optionally selected players) with status tracking and duplicate prevention.
- **Checkpoint:** Unpublished events are hidden publicly; published events appear without redeploy; OrgAdmin can only register own org/players.

### Task 3.2 — News migration and publishing (FR-17)

- [ ] Confirm the News migration from Phase 0 includes publish fields (status/publishedAt/author) you need and add a follow-up migration if not.
- [ ] Protect write endpoints with SuperAdmin role and validate payload (headline/body limits, required fields).
- [ ] Build Admin News management UI; remove the hidden placeholder redirect only once it works, and add it back to admin navigation with access control.
- [ ] Implement public news endpoint returning published items only, ordered appropriately; connect landing News section.
- **Checkpoint:** Draft news never appears publicly; published news appears on the landing page; update/delete reflected.

### Task 3.3 — Reports, Dashboard, Public Statistics (FR-18, FR-20)

- [ ] Implement aggregate queries/endpoints (database counts and grouped stats) for the Admin Dashboard: organizations, players, coaches, events/news, memberships, pending applications.
- [ ] Replace `SITE_STATS` and demo dashboard cards with real API data; keep clear loading/error states and remove the "demo" warnings once truly connected.
- [ ] Implement public statistics endpoint returning only public-safe aggregate counts; replace landing statistics placeholder with live data.
- [ ] Consider performance: count queries can be cached briefly if needed, but must be fresh enough for NFR-07.
- **Checkpoint:** Add/remove an approved record (in dev) → public count changes; dashboard counts match DB; no PII leaked in public stats.

### Task 3.4 — Contact Us inquiry form (FR-21)

- [ ] Create `ContactInquiry` entity/migration.
- [ ] Implement public submit endpoint with server-side validation and rate limiting/anti-spam consideration (honeypot or rate limiter).
- [ ] Build accessible form in `ContactSection` with labels, validation, success/error feedback.
- [ ] Add SuperAdmin list/view endpoint or simple inbox (if in scope) to read inquiries.
- **Checkpoint:** Invalid submissions rejected; valid submission stored with timestamp; form usable by keyboard/screen reader.

### Task 3.5 — Unify Gallery (FR-25)

- [ ] Connect public `GallerySection` to `GET /api/gallery/a` (via service) with loading/empty/error fallback, preserving accessible lightbox behavior.
- [ ] Decide what to do with bundled fallback assets (use only if API fails, or remove).
- [ ] Remove or archive unused `GalleryAdmin.tsx` if nothing imports it.
- [ ] Double-check admin upload/delete flows still work and image URLs are safe.
- **Checkpoint:** Upload image in Admin → appears publicly after refresh; delete → disappears; empty/error states are graceful.

---

## Phase 4 — QR Content Verification Deep Dive (Key Update)

**Goal:** Implement FR-22..FR-24 and satisfy QR-AC-01..10 from `docs/SRS.md` §5. This is the feature the client specifically requested: each QR verifies and displays the content of the document/record it was issued for (for example, **Document → Recipient, Date, Subject**).

### Mental Model First

- A QR code encodes a **URL** like `https://<client>/verify?type=document&data=DOC-2026-0001&token=<random>`.
- The URL carries **identifiers only** — never the Recipient/Date/Subject text.
- The server stores the verified content against that QR record.
- When someone scans the QR, `/verify` calls the backend; the backend checks `type + data + token`; on success it returns the stored content; the page shows it with readable labels.
- If `type`, `data`, or `token` is wrong, nothing is returned.

Sketch the flow yourself before coding:

```text
Admin selects type + enters data + content fields
        │
        ▼
Client validates ──► POST /api/qr/register { type, data, token, createdByEmail, content }
        │
        ▼
Server validates schema (type-specific) ──► save QrCode row with ContentJson + ContentVersion
        │
        ▼
QR image generated for /verify?type&data&token ──► download only after registration succeeds

Public scans QR ──► /verify?type&data&token
        │
        ▼
GET /api/qr/verify?entityType&data&token
        │
        ├─ mismatch / missing ──► 400 { valid:false, message } ──► "Verification Failed"
        └─ match ──► 200 { valid:true, record:{ entityType, data, createdAt, contentVersion, content } }
                              ──► "Verified Authentic" + "Verified Content" fields
```

### Task 4.1 — Design the content schema module (server-side source of truth)

**Learn:** Data-driven validation, keeping schema/definitions in one place, normalization (lowercasing entity type), date validation, DTO vs domain models.

**Decide and write down (in a new markdown note or code comments):**
- The exact camelCase field keys for each entity type (see SRS §5.2 table).
- Required vs optional, field type (`text`, `date`, `select`), max lengths, select options.
- Error message wording for missing/invalid fields.
- Behavior for unknown fields and unknown entity types.

**Constraint:** Document content fields are required: `recipient`, `date`, `subject`. Other types follow the SRS table. Decide if optional fields may be omitted or sent empty (recommend omitting or trimming then validating).

**Suggested structure (choose your own names):**
- `QrEntityTypes` constants.
- A schema map: entity type → list of field definitions (key, label, type, required, maxLength, options).
- A validator function/service that takes `entityType` and a dictionary/JSON object of content and returns either normalized content or a list of validation errors.

**Test it yourself (write unit tests first if you can!):**
- Valid document content passes; missing recipient fails; invalid date `2026-02-30` fails; unknown field rejected; extra-long subject rejected; whitespace-only rejected; unknown entity type rejected; optional field rules behave as specified.

---

### Task 4.2 — Extend the database model and migration

**Learn:** Adding columns with EF Core, nullable vs required for backward compatibility, unique indexes, JSON stored in `nvarchar(max)`/string property, avoiding breaking old rows.

**Files to inspect:** `server/Models/QrCode.cs`, `server/Data/AppDbContext.cs`, existing migrations.

**Do:**
- [ ] Add properties to `QrCode`: `ContentJson` (nullable string), `ContentVersion` (int, default 0 or 1 — think about legacy rows), `CreatedAt`, `UpdatedAt`.
- [ ] Configure max length/type for `ContentJson` (e.g., `nvarchar(max)` or reasonable cap) and unique index on `Data` if existing data is clean; verify duplicates before applying.
- [ ] Consider confirming `SecurityToken` uniqueness/key constraints and what happens if data duplicate exists.
- [ ] Generate migration; inspect it; apply to dev DB.
- [ ] Verify existing QR rows still load and have `ContentJson = null`, `ContentVersion = 0` (or your chosen legacy value).

**Pitfalls to watch:** EF might not detect changes if you only edit the migration; edit model first then generate. Existing duplicate `Data` rows will break a unique index migration — check data first.

**Checkpoint:** Migration applies cleanly on a fresh DB and on a copy of existing dev DB.

---

### Task 4.3 — Update single QR registration endpoint

**Learn:** Request DTO binding, model validation vs custom validation, transaction/atomicity, authorization, not exposing internals.

**Files to inspect:** `server/controllers/QrController.cs`, `server/Models/QrCode.cs`, `server/Program.cs`.

**Do:**
- [ ] Create request DTOs (don't bind raw `QrCode` entity if avoidable) for single registration: identifiers + `content` object/dictionary.
- [ ] Keep `[Authorize]` with correct role(s) per Phase 1 decisions.
- [ ] Validate:
  - identifiers non-empty, entity type known;
  - content schema (reuse Task 4.1 validator);
  - duplicate `Data` → clear `400`/`409` as per your contract;
  - token format/size sanity.
- [ ] Serialize normalized content to `ContentJson`; set `ContentVersion` (new registrations version 1), timestamps.
- [ ] Ensure nothing is saved if validation fails.
- [ ] Decide whether to accept legacy payloads without `content` (SRS says new registrations must include valid content; if you choose to reject missing content, return a clear message).
- [ ] Remove noisy debug `Console.WriteLine` where appropriate, keep useful structured logs.

**Test it yourself via Swagger/curl:**
- Valid document payload → 200 and DB row contains JSON + version 1.
- Missing content → 400 with clear field message; no row inserted.
- Invalid date → 400.
- Duplicate data → rejected.
- No token / Player token → 401/403.

---

### Task 4.4 — Update bulk QR registration endpoint

**Learn:** Batch validation, per-item result reporting, keeping partial success semantics consistent, transaction behavior, performance with up to 500 items.

**Files to inspect:** existing `QrRegisterBulk` action in `QrController.cs`.

**Do:**
- [ ] Extend bulk item request shape with `content`.
- [ ] Validate each item's content using the same validator; report per-item failure with reason (`QrBulkResultItem` extension).
- [ ] Keep duplicate-within-batch and already-existing checks; add content validation to those checks so invalid items aren't inserted.
- [ ] Ensure only valid items are inserted; batch transaction still safe.
- [ ] Ensure response messages remain clear and don't leak sensitive info.
- [ ] Guard max batch size and empty batch as currently implemented.

**Test it yourself:**
- Mixed batch with one valid, one missing content, one duplicate data → valid inserted; failures reported individually.
- Large batch near max size → acceptable performance.
- Unauthorized call rejected.

---

### Task 4.5 — Update verification endpoint

**Learn:** Query normalization, matching multiple fields, returning safe DTOs, backward compatibility, avoiding information leaks, read-only endpoints.

**Files to inspect:** `QrController.Verify`, `QrCode` model, client `VerifyQr.tsx` expectations.

**Do:**
- [ ] Normalize incoming `entityType` (trim, lowercase) and compare with stored normalized entity type. (Decide whether to normalize stored values on write and/or compare case-insensitively in query.)
- [ ] Require `entityType`, `data`, `token` non-empty.
- [ ] Find record matching **all three**: `Data == data`, `SecurityToken == token`, and entity type matches.
- [ ] Return `200` with a response DTO containing `valid: true`, `message`, and `record`:
  - `entityType`, `data`, `createdAt`, `contentVersion`, `content` (parsed object or `null`).
  - Parse stored `ContentJson` safely: if malformed/null → treat as legacy/no content rather than crashing.
- [ ] Never include `SecurityToken`, `CreatedByEmail`, internal IDs in response.
- [ ] Legacy records: return valid with no content and a clear message/notice.
- [ ] Failure: uniform message for missing vs mismatch where appropriate per SRS (missing params vs invalid/mismatch); `500` generic for unexpected server error; log details server-side only.
- [ ] Ensure repeated calls don't modify the row.

**Test it yourself:**
- Valid document QR → 200 with exact Recipient/Date/Subject.
- Wrong token → 400, no content.
- Wrong type (registered document, query says member) → 400.
- Wrong data → 400.
- Legacy row (`ContentJson = null`) with valid identifiers → 200 with `content: null` and notice.
- Malformed stored JSON → still safe response/error (no crash, no stack trace).
- Inspect raw JSON response → no token/email/internal IDs.

---

### Task 4.6 — Admin Generate QR UI (dynamic content fields)

**Learn:** Controlled forms in React, dynamic field rendering from configuration, client/server validation alignment, FormData/fetch/axios patterns, preserving state across mode switches, accessible form labels/errors.

**Files to inspect:**
- `client/src/pages/admintab/GenerateQr.tsx`
- `client/src/hook/useAuth.tsx` (current admin email)
- `client/src/services/apiClient.ts`

**Do:**
- [ ] Create a client-side content-field config matching the server schema (keys, labels, types, required, options). Keep labels and field ordering consistent with SRS §5.2. (Manual duplication is acceptable; consider a comment noting both places must be updated together, or a small test that checks both lists match.)
- [ ] In single mode:
  - Render dynamic fields based on selected entity type (for Document: Recipient, Date, Subject with proper input types: text/date/select).
  - Validate on submit/preview: required, date format, max lengths; show field-level accessible errors.
  - When entity type changes, handle previously entered values deliberately (clear or keep only compatible fields — avoid stale keys in the payload).
  - Include `content` in the `POST /api/qr/register` body.
  - Ensure frontend validation matches server (server remains authoritative); surface server validation errors clearly.
  - Keep preview/download gating: download only after successful registration.
- [ ] In bulk mode:
  - Decide MVP: require content fields per item. Simplest first version: shared content defaults applied to all items where values are truly shared; then add per-item editing (table or CSV) as an extension if required.
  - If per-item values differ (e.g., multiple recipients), implement a way to capture each item's content (e.g., editable rows or CSV import with clear template/validation errors).
  - Register all items with their content; display per-item success/failure messages from backend.
  - Ensure ZIP download only includes registered QRs.
- [ ] Accessibility: labels for every field, error messages associated (`aria-describedby` / alert roles), keyboard-friendly controls.
- [ ] Avoid typing content state as `any`; define a TypeScript type for content payload.

**Test it yourself (manual scenarios):**
- Select Document → see Recipient, Date, Subject; submit empty → inline errors, no request.
- Enter valid values → preview → register → download enabled; verify payload in Network tab contains `content`.
- Switch entity type → fields update; no leftover fields from old type sent.
- Server returns validation error (e.g., temporarily disable client check or send bad date via devtools) → UI shows meaningful error.
- Bulk with shared content → items registered with same content; per-item errors displayed if mixed.

---

### Task 4.7 — Public Verify QR page (display verified content)

**Learn:** Async data fetching in React `useEffect`, state machines, safe rendering of dynamic objects, date-only formatting without timezone shift, accessibility (`role="status"`, headings, contrast), defensive rendering against malformed data.

**Files to inspect:** `client/src/pages/VerifyQr.tsx`, `client/src/App.tsx` (route `/verify`).

**Do:**
- [ ] Define a TypeScript type for the verification response and entity content (or a `Record<string, string>` with schema-driven labels).
- [ ] Fetch using the backend response fields; handle loading/valid/invalid/error states cleanly.
- [ ] On valid with content:
  - Show Verified Authentic, entity type label, record ID (`data`), registration date if present, and a **Verified Content** section.
  - Render fields in schema order with human-readable labels (e.g., Document: **Recipient**, **Date**, **Subject**).
  - Format date-only fields (`YYYY-MM-DD`) without timezone shifting (do not parse as UTC timestamp that could shift a day). Show readable date (e.g., `20 December 2026` or locale-consistent).
  - Only display schema-known fields; ignore unknown extra keys defensively.
- [ ] Valid with `content: null` (legacy): show authenticity confirmation plus a clear notice that no content details were registered.
- [ ] Invalid/missing parameter states: clear message; no content section.
- [ ] Network/server errors: System Error with retry guidance; keep existing visual style.
- [ ] Accessibility: loading/status announced; headings structured; text wraps; color contrast; keyboard users can read everything.
- [ ] Security: rely on React escaping; never use `dangerouslySetInnerHTML` for content values.
- [ ] Test with long recipient/subject strings and special characters (`<script>`, `&`, emoji) to confirm safe rendering.

**Test it yourself (end-to-end):**
1. Register a Document QR in Admin with known Recipient/Date/Subject.
2. Open the verification URL (copy link from QR or construct `/verify?type=document&data=...&token=...`).
3. Confirm exact values appear under Verified Content with correct labels and date.
4. Tamper with token → Verification Failed, no content.
5. Change `type` in URL → failure (type mismatch).
6. Remove a query param → error state.
7. Verify a certificate/member/team/event QR → correct fields/labels for each type.
8. Mock legacy response (`content: null`) or verify an old row → notice shown.
9. Run a keyboard-only pass and Lighthouse/axe check.

---

### Task 4.8 — QR tests, QA matrix, and polish

**Learn:** Manual QA matrices, automated unit/integration tests, boundary testing, security regression checks.

**Do:**
- [ ] Add automated tests for schema validation and verification behavior (controller/service level). At minimum cover: valid/invalid content, mismatched type/token/data, legacy null content, no leakage of secrets in response.
- [ ] Execute and record the full QR-AC-01..10 matrix from `docs/SRS.md` §5.7 (attach screenshots/notes if helpful).
- [ ] Review `GenerateQr.tsx` and `VerifyQr.tsx` for lint/type cleanliness and removed debug logs.
- [ ] Consider follow-ups only after core works: local QR generation library instead of third-party API, rate limiting on verify, admin editing/reissue flow (only if requirements change).

**Checkpoint:** All QR-AC items pass; tests green; build/lint clean; no secrets exposed.

---

## Phase 5 — Optional Confirmations, Documentation, and Launch

### Task 5.1 — FR-14 Player evaluation and FR-19 Audit logs (only if confirmed)

- Gather confirmed requirements first; write acceptance criteria before coding.
- For audit logs: decide events to log (approvals, role changes, QR registration, content publishes), log shape, retention, and whether UI is required. Implement a simple audit writer helper and use it consistently.

### Task 5.2 — Accessibility and performance pass

- Run keyboard-only walkthroughs of public site, registration, admin QR generation, verification page.
- Run Lighthouse on landing, verify page, and admin pages; fix contrast/focus/label issues.
- Check responsive layouts at small mobile and tablet widths.
- Review API latency for landing stats, gallery, and QR verify.

### Task 5.3 — Update documentation and deploy safely

- Update `docs/PROJECT_ARCHITECTURE.md` to match what you built (routes, entities, endpoints, roles).
- Update Swagger summaries/descriptions for new endpoints.
- Deploy backend first (migrations! ensure backup and rollback plan), then frontend; verify environment variables/secrets in hosting.
- Smoke-test production: landing sections, login, a test QR registration (dev/test data only if approved), verify page, gallery.

---

## Cross-Cutting Study List

You will learn these repeatedly. When stuck on a task, revisit the concept rather than jumping to an answer.

### Backend (ASP.NET Core / C# / EF Core)

- Controllers vs services vs repositories; DTOs and why not to expose entities.
- `[Authorize]`, role claims, policy-based authorization, ownership scoping.
- EF Core: `DbContext`, `DbSet`, TPH discriminators, relationships, migrations, snapshots, `AsNoTracking`, projection to DTOs.
- Model validation: DataAnnotations vs manual validation vs FluentValidation (choose one consistent approach).
- Transactions and `CreateExecutionStrategy` with SQL retries.
- JSON serialization: camelCase settings, date-only handling, `JsonSerializer`.
- Cloud Storage/Firestore usage and keeping credentials out of source.
- Testing controllers/services with xUnit and a test database/doubles.

### Frontend (React / TypeScript / Vite)

- Component state, controlled inputs, derived validation, accessible error messaging.
- `useEffect` dependency rules and cleanup for fetch/Router param changes.
- React Query for server state; Axios interceptors and error normalization.
- Route guards and auth context; token expiry; role-aware rendering.
- TypeScript: avoid `any`; model API request/response types; strict null handling.
- Tailwind/shadcn conventions already in the repo; consistent responsive design.
- Date-only strings: format with `new Date(year, month-1, day)` or `Intl.DateTimeFormat` with UTC avoidance to prevent off-by-one-day bugs.

### Security & Quality

- Never trust client validation; mirror rules server-side.
- Least privilege for every query, not just routes.
- Never return tokens/emails/internal fields in public verification responses.
- Safe rendering (React escapes by default; avoid `dangerouslySetInnerHTML`).
- Keep secrets out of git; rotate leaked credentials.
- Accessibility: labels, focus management, keyboard operability, contrast.

---

## Self-Review Checklist Before Asking an AI or Peer

Run through this before requesting help:

- [ ] I can state the requirement and acceptance criteria I am implementing.
- [ ] I wrote down the expected request/response or database change.
- [ ] I checked the browser Network tab / Swagger response / server log for the actual behavior.
- [ ] I can reproduce the problem consistently and isolated the smallest failing step.
- [ ] I tried one deliberate debugging experiment (breakpoint/log, SQL query, unit test).
- [ ] My code builds and lints (or I know the exact new error).
- [ ] I am asking a specific question (hint vs explanation vs review), not "make it work."

### Good questions to ask instead of requesting code

- "Here is my validation design for QR content fields. What edge cases am I missing?"
- "My verify endpoint returns 400 for a valid record; here is the query and the DB row. How should I debug the predicate?"
- "Review this React form state update for stale fields when entity type changes."
- "Give me a hint about how EF Core maps a nullable JSON string column, not the full solution."

---

## Common Pitfalls and Hints

| Pitfall | Hint |
|---|---|
| Migration doesn't include a model change | Save model files, rebuild, then generate migration; inspect snapshot; remember `News` is currently missing from migrations. |
| QR URL contains Recipient/Date/Subject | That breaks security — keep content server-side and return it only after verification match. |
| Verify checks only `data` + `token` | Must also match `entityType`; normalize case consistently. |
| Legacy QRs crash verification | Handle `ContentJson = null`/malformed JSON gracefully and show no-content notice. |
| Date shows one day earlier/later | Date-only fields parse as UTC in JS; format without timezone shift. |
| Stored entity returned from verify | Risk of leaking token/creator email; map to a safe response DTO. |
| Client-only validation | Bypassable; always validate server-side with the same schema. |
| Old JWT role not recognized after role migration | Decide alias handling or force re-login; update backend authorize attributes and client guards together. |
| `register-bulk` partial failures hard to reason about | Keep per-item result semantics clear; only insert valid items; test mixed batches. |
| Admin gallery works but public gallery unchanged | Unify public gallery with stored data (FR-25). |
| Secrets appear in git history | Moving them now is not enough — plan credential rotation with the owner. |
| CORS errors after adding endpoints | Ensure new requests come from allowed origins; check preflight if custom headers. |
| 401 on frontend after token expiry | Existing interceptor clears storage and redirects to `/login`; make sure new flows use `apiClient`. |

---

## Milestone Checklist (Printable)

- [ ] **M0:** Secrets moved; existing write endpoints authorized; News migration added; test project runs; registration redirect works.
- [ ] **M1:** Roles `SuperAdmin`/`OrganizationAdmin` working; organizations CRUD; applications + documents; approval flow; player records accessible.
- [ ] **M2:** Membership status/expiry; unique Digital Player ID view; coaches/teams; training schedules; attendance.
- [ ] **M3:** Events + registrations; News publishing; real dashboard/reports; public stats; dynamic landing sections; contact inquiries; unified gallery.
- [ ] **M4 (Key):** QR content schema + DB migration; single/bulk registration accept content; verify returns safe verified content; Generate QR dynamic fields; `/verify` shows verified content + legacy notice; QR-AC-01..10 pass.
- [ ] **M5:** Optional FR-14/FR-19 decided/implemented; accessibility + performance pass; docs updated; deployment verified.

---

## Final Note

The goal is not just to ship the features — it is to be able to explain and maintain them. If you can describe **why** each table, endpoint, validation rule, and authorization check exists, you have learned the architecture and can extend it confidently.

*Companion documents: `docs/SRS.md`, `docs/SRS.html`, `docs/PROJECT_ARCHITECTURE.md`.*
