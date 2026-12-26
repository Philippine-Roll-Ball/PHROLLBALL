# Software Requirements Specification (SRS)

## Philippine Roll Ball Association (PRBA) Management System & Public Website

| Document field | Value |
|---|---|
| Document title | PRBA Management System — Updated Software Requirements Specification |
| Version | 2.0 |
| Status | Updated draft for the next implementation cycle |
| Date | 25 December 2026 |
| Supersedes | PRBA SRS (draft PDF, `PRBA SRS.pdf`) |
| Architecture reference | `docs/PROJECT_ARCHITECTURE.md` |
| Repository | `PHROLLBALL` (`client/` and `server/`) |

---

## Table of Contents

1. [Introduction](#1-introduction)
2. [System Context and Users](#2-system-context-and-users)
3. [Landing Page Features](#3-landing-page-features)
4. [Functional Requirements](#4-functional-requirements)
5. [QR Content Verification Requirements (Key Update)](#5-qr-content-verification-requirements-key-update)
6. [Non-Functional Requirements](#6-non-functional-requirements)
7. [Registration Process](#7-registration-process)
8. [Technology Stack and System Architecture](#8-technology-stack-and-system-architecture)
9. [Data Model and Database Design](#9-data-model-and-database-design)
10. [API and Interface Requirements](#10-api-and-interface-requirements)
11. [Security, Privacy, and Compliance](#11-security-privacy-and-compliance)
12. [Acceptance Criteria and Traceability](#12-acceptance-criteria-and-traceability)
13. [Current Implementation Baseline and Gap Analysis](#13-current-implementation-baseline-and-gap-analysis)
14. [Release Plan and Milestones](#14-release-plan-and-milestones)
15. [Open Questions and Items to Confirm](#15-open-questions-and-items-to-confirm)
16. [Glossary](#16-glossary)

---

## 1. Introduction

### 1.1 Purpose

This Software Requirements Specification (SRS) defines what the **Philippine Roll Ball Association (PRBA) Management System** must do and how well it must do it. The system consists of:

- a **public website** for visitors, organizations, players, coaches, and PRBA officials; and
- **private, role-based accounts** for managing organizations, players, coaches, teams, training schedules, attendance, events, news, reports, and verification QR codes.

This document updates and expands the draft PRBA SRS. It aligns the draft's requirements with the actual architecture and codebase documented in `docs/PROJECT_ARCHITECTURE.md`, and adds the next-implementation requirement that **QR verification must verify and display the content details associated with the record or file the QR code was issued for** (for example, Recipient, Date, and Subject for a document).

### 1.2 Scope

**In scope for the first three-month release (from the draft SRS):**

- User accounts and roles
- Organization and player registration, including required documents
- Application review, approval, and rejection
- Coaches and teams
- Membership monitoring
- Digital Player ID
- Basic training schedules and attendance
- Events
- News and announcements
- Reports and dashboard
- Public website

**Added/updated for the next implementation cycle:**

- Content-aware QR generation and registration (type-specific content fields)
- Content-aware public QR verification (verification of the record/file content and display of verified details)
- Real PRBA statistics and data-backed public landing sections (moving away from hard-coded content)
- Secure role expansion: Super Administrator, Organization Administrator, Coach/Trainer, Player/Athlete
- Hardening of existing endpoints, configuration, and gallery behavior as prerequisites for the above

**Out of scope unless separately confirmed:**

- Payment collection and online membership fees
- Native mobile applications
- Live scoring/streaming
- Full tournament bracket automation
- Advanced performance analytics (FR-14 is marked *To confirm*)
- Third-party federation-wide integrations

### 1.3 References

| Reference | Description |
|---|---|
| `PRBA SRS.pdf` | Original draft SRS supplied by the client |
| `docs/PROJECT_ARCHITECTURE.md` | High-level architecture of the current repository |
| Current `client/` | React + TypeScript + Vite frontend |
| Current `server/` | ASP.NET Core 8 Web API backend |
| `server/Entities.md` | Early entity notes for the sports domain |

### 1.4 Document Conventions

- **FR-xx** — Functional requirement
- **NFR-xx** — Non-functional requirement
- **RP-xx** — Registration process step
- **QR-** — QR content verification requirement / acceptance identifier
- **Release values**
  - **First** — included in the three-month development scope from the draft SRS
  - **Next** — added or updated for the next implementation cycle
  - **To confirm** — listed as a feature in the draft but not in the three-month scope
- **Current state values** in baseline tables reflect the repository as described in `docs/PROJECT_ARCHITECTURE.md`.

---

## 2. System Context and Users

### 2.1 System Overview

The PRBA Management System is a web platform with a public-facing site and a protected management area. It integrates:

- **Firebase Authentication** for identity (email/password and Google sign-in)
- an **ASP.NET Core 8 REST API** for business rules and data access
- **Azure SQL Server** (through Entity Framework Core) as the system of record for domain data
- **Google Cloud Firestore** for gallery metadata
- **Firebase/Google Cloud Storage** for uploaded files and gallery images
- a **public QR verification page** that validates QR codes and returns the registered content details for the associated record/file

```mermaid
flowchart LR
    subgraph Client["Frontend — React + Vite (client/)"]
        Public["Public Website<br/>Landing · Register · Login · Verify QR"]
        Admin["Admin Portal<br/>Dashboard · Members · QR · Gallery"]
        Portal["Role Portals (target)<br/>Super Admin · Organization · Coach · Player"]
    end

    subgraph Backend["Backend — ASP.NET Core 8 (server/)"]
        API["REST API<br/>JWT-protected endpoints"]
        AuthSvc["AuthenticationService<br/>Issue JWT with role"]
    end

    subgraph Data["Data & Cloud Services"]
        SQL[("Azure SQL Server<br/>Users · Organizations · Teams · Events<br/>Training · Attendance · QR Codes · News")]
        FS[("Cloud Firestore<br/>Gallery metadata")]
        Storage[("Firebase Cloud Storage<br/>Documents · Gallery images")]
    end

    Firebase["Firebase Authentication"]

    Public --> API
    Admin --> API
    Portal --> API
    Public --> Firebase
    Admin --> Firebase
    Portal --> Firebase
    Firebase -->|ID token| API
    API --> AuthSvc
    AuthSvc -->|JWT with role| Client
    API --> SQL
    API --> FS
    API --> Storage
```

### 2.2 Users and Roles

| User | What they can do | Current implementation equivalent |
|---|---|---|
| **Super Administrator** | Manages the whole system and sees all records. Approves organization/player applications, manages accounts and roles, manages events/news/coaches/teams, monitors activities, generates/manages QR codes and gallery content, and creates reports. | Existing `Admin` role (to be expanded/renamed to `SuperAdmin` or mapped as a transition alias) |
| **Organization Administrator** | Manages their own organization. Registers players, creates teams, assigns coaches, monitors memberships, and registers the organization and its players for PRBA events. | Not yet implemented; `User` currently has only Player, Coach, and Admin |
| **Coach / Trainer** | Manages assigned teams and players. Sets training schedules, records attendance, and monitors performance. | Existing `Coach` role; management features pending |
| **Player / Athlete** | Manages their own profile. Views membership status, Digital Player ID, team, schedules, attendance, and events. | Existing `Player` role; self-service features pending |
| **Public Visitor** | Views the public website without logging in and verifies QR codes. | Landing pages and `/verify` are public |

**Target role codes (implementation):** `SuperAdmin`, `OrganizationAdmin`, `Coach`, `Player`. Public visitors are unauthenticated. Existing `Admin` accounts/claims are migrated to `SuperAdmin`; during transition the API may treat `Admin` as an alias for `SuperAdmin`.

### 2.3 Role–Capability Matrix

| Capability | Super Admin | Organization Admin | Coach / Trainer | Player / Athlete | Public Visitor |
|---|---|---|---|---|---|
| View public website and verify QR codes | Yes | Yes | Yes | Yes | Yes |
| Log in and manage own profile | Yes | Yes | Yes | Yes | No |
| Register an organization | Yes (manage) | Yes (own org) | No | No | No (can start application from public form) |
| Register players | Yes | Yes (own org) | No | Yes (self) | No (can start application) |
| Review/approve applications | Yes | No | No | No | No |
| Manage organization records and documents | Yes | Own organization | No | No | No |
| Manage coaches and assign coaches to teams | Yes | Yes (own org) | No | No | No |
| Manage teams and assign players | Yes | Yes (own org) | Assigned teams | No | No |
| Set training schedules and record attendance | Yes (oversight) | View own org | Yes (assigned teams) | View own | No |
| Manage events and event registrations | Yes | Register own org/players | No | View | View |
| Publish news and announcements | Yes | No | No | No | View |
| View reports and dashboard | Yes | Own organization (limited) | Assigned teams (limited) | Own | No |
| Generate/register QR codes and content details | Yes | No (unless granted) | No | No | No |
| Manage gallery images | Yes | No | No | No | View |
| Manage accounts and roles | Yes | No | No | No | No |
| View audit logs (if confirmed) | Yes | No | No | No | No |

---

## 3. Landing Page Features

The landing page is the public website of PRBA. It provides information about the association and allows visitors to learn about Roll Ball in the Philippines, view real PRBA statistics and organizations, check events and announcements, register or log in, contact PRBA, and verify QR codes.

| Section | Required behavior | Target data source | Current baseline |
|---|---|---|---|
| **Home** | Displays the main introduction and highlights of PRBA; primary CTAs for registration, login, contact, and QR verification. | Static content + configuration | Existing hero carousel and header |
| **About PRBA** | Shows the background, mission, and vision of the association, plus the sport overview. | Static content | Existing About section |
| **PRBA Statistics** | Displays the total number of registered organizations, players, coaches, and events. Counts must come from the system of record and update as records change. | Backend public statistics API | Not yet data-backed; Dashboard uses static `SITE_STATS` |
| **Officers / Leadership** | Shows PRBA officers and their roles. *(Retained from current site.)* | Static content initially; management optional | Existing |
| **Organizations** | Shows the list of PRBA-affiliated organizations and key public details. | Organizations API (approved organizations) | Not present |
| **Events** | Shows upcoming and past events, including date, location, and description. | Events/Tournaments API | Static list in `EventSection.tsx` |
| **Gallery** | Shows public gallery images with accessible lightbox. | Gallery API (Firestore/Storage) | Static bundled assets; Admin gallery uses API |
| **News and Announcements** | Shows the latest published news and official announcements. | News API | Static list in `NewSection.tsx` |
| **Registration** | Allows organizations and players to access registration forms. | Links to registration flows | Existing player registration form; organization flow pending |
| **Login** | Allows registered users to access their respective accounts. | Existing login | Existing `/login` |
| **Contact Us** | Provides PRBA contact details and an inquiry form. | Contact API / configured destinations | Contact details and map exist; inquiry form pending |
| **Footer** | Brand, navigation, social links, and legal text. | Static content | Existing |

**Landing page acceptance criteria**

- When an event, news item, organization, or member record is approved/published, the corresponding landing section reflects it without rebuilding the frontend.
- PRBA Statistics match the counts returned by the public statistics API and are not hard-coded constants.
- Public visitors can reach Registration, Login, Contact Us, and QR verification from the public site without needing help (NFR-01).
- All public sections remain responsive and accessible.

---

## 4. Functional Requirements

### 4.1 Accounts, Roles, and Access

| Code | Feature | What the system must do | Who uses it | Release | Current baseline |
|---|---|---|---|---|---|
| **FR-01** | Login and accounts | Let registered users log in with Firebase (email/password or Google) and let the Super Administrator manage accounts (view, activate/deactivate, update role). | All registered users; Super Admin for management | First | Login works and exchanges a Firebase ID token for a PRBA JWT. Account management is not yet implemented. |
| **FR-02** | Roles and access | Show each user only what their role allows, both in the UI and in the API. Roles: Super Admin, Organization Admin, Coach, Player. | All registered users | First | Role claims exist for `Admin`, `Coach`, `Player`; Organization Admin and fine-grained authorization are not yet implemented. |
| **FR-03** | Organization registration | Accept registration forms and required documents from organizations. | Organizations; Super Admin reviews | First | Not implemented |
| **FR-04** | Organization management | Store and update organization information and documents; support approval status and public listing of approved organizations. | Super Admin, Organization Admin | First | Not implemented |
| **FR-05** | Player registration | Let players register on their own or through an organization, with required information and documents. | Players, Organization Admin | First | Player registration form and API exist; organization linkage and documents pending. |
| **FR-06** | Player records | Store and update player information. | Super Admin, Organization Admin, Player; Coach (view) | First | Basic `User`/`Player` entity exists; full management UI pending. |
| **FR-07** | Approval of applications | Let the Super Administrator review, approve, or reject organization and player applications, with a recorded decision and reason. | Super Admin | First | Not implemented |
| **FR-08** | Digital Player ID | Give each approved player a unique Player ID and show it digitally (including a QR code linked to the player record if adopted). | Player | First | Not implemented |
| **FR-09** | Membership monitoring | Show membership status (e.g., Active, Expired, Pending) and expiration date. | Super Admin, Organization Admin, Player | First | Not implemented |
| **FR-10** | Coach management | Store coach information and assign coaches to teams. | Super Admin, Organization Admin | First | `Coach` entity exists; management and assignment UI pending. |
| **FR-11** | Team management | Create teams and assign players to them. | Organization Admin, Coach | First | `Team` entity exists; management UI/API pending. |
| **FR-12** | Training schedules | Create and view training schedules. | Coach, Player (view) | First | Not implemented |
| **FR-13** | Attendance | Record and view training attendance. | Coach, Player (view) | First | Not implemented |
| **FR-14** | Player evaluation | Record and monitor player performance. | Coach | To confirm | Not implemented |
| **FR-15** | Event management | Manage tournaments, clinics, and other events. | Super Admin, Player (view) | First | `Tournament` model and CRUD API exist; richer event fields and UI pending. |
| **FR-16** | Event registration | Register an organization or its players for PRBA events. | Organization Admin | First | Not implemented |
| **FR-17** | News and announcements | Publish important PRBA news and announcements. | Super Admin | First | `News` entity/controller exists but is not migrated in the current snapshot and the Admin screen is hidden. |
| **FR-18** | Reports and dashboard | Show reports on organizations, players, memberships, and activities. | Super Admin | First | Admin Dashboard exists with static counts and demo data. |
| **FR-19** | Audit logs | Record important actions done by users. | Super Admin | To confirm | Not implemented |
| **FR-20** | Public website | Show Home, About PRBA, PRBA statistics, organizations, events, news, registration, and login. | Public Visitor | First | Landing page exists but most sections are static; statistics and organizations are missing. |
| **FR-21** | Contact Us | Show PRBA contact details and an inquiry form. | Public Visitor | First | Contact details and map exist; inquiry form and storage pending. |

### 4.2 QR and Verification Requirements (Next Implementation)

| Code | Feature | What the system must do | Who uses it | Release | Current baseline |
|---|---|---|---|---|---|
| **FR-22** | QR generation and content registration | Let the Super Administrator generate single or bulk QR codes, capture type-specific content details for each record/file, and register the QR code with its content in the backend before it is treated as valid. | Super Admin | Next | Single/bulk QR generation and registration exist, but only `entityType`, `data`, `securityToken`, and `createdByEmail` are stored. |
| **FR-23** | Public QR content verification | When a QR code is scanned, verify that the entity type, record identifier, and security token match a registered QR record, and display the registered content details for the associated record/file. | Public Visitor, Super Admin, any QR holder | Next | `/verify` calls the verification API and shows valid/invalid, but the API returns no content details beyond a message. |
| **FR-24** | QR content schema and validation | Define and enforce required content fields per entity type (for example, **Document: Recipient, Date, Subject**) on both client and server; store the content as structured data with the QR record. | System (Super Admin inputs) | Next | Not implemented |
| **FR-25** | Gallery management *(existing feature, to be unified)* | Let the Super Administrator upload, view, and delete gallery images, and show the same managed gallery on the public website. | Super Admin, Public Visitor | Next | Admin gallery uses Firestore/Storage; public gallery still uses bundled images. |

---

## 5. QR Content Verification Requirements (Key Update)

### 5.1 Purpose and Concept

A PRBA QR code is not only an authenticity marker for an ID or document; it must also prove **what the document or record actually contains**. When an administrator generates a QR for a record or file, the administrator must enter the content details that the QR is issued for. Those details are stored on the server with the QR record and are returned only after a successful verification match.

Key principles:

1. **Content is registered server-side.** Content details are attached to the QR record in the database. They are **never** placed in the QR URL, so a third party cannot forge or alter them by editing the link.
2. **The QR URL remains minimal.** The QR encodes only the verification URL with `type`, `data`, and `token` (for example, `/verify?type=document&data=DOC-2026-0001&token=<random-token>`).
3. **Verification checks all three identifiers.** The backend must match `entityType`, `data`, and `securityToken` together. Returning content for a mismatched type is a failure.
4. **The verification page displays the verified content** using human-readable labels appropriate to the entity type, so a reader can compare it with the document/record in hand.
5. **Existing QR records remain valid.** Records created before this feature have no content payload; they verify successfully but display a notice that no additional content details were registered.

### 5.2 Supported Entity Types and Content Fields

The current QR generator supports seven entity types. The following fields are required to be shown on the verification page and validated on registration. Fields marked **Required** must be non-empty; optional fields are shown when provided.

| Entity type | Content field | Type | Required | Notes / example |
|---|---|---|---|---|
| **Document** (`document`) | **Recipient** | Text | Yes | Person or organization receiving the document, e.g. `Juan Dela Cruz` |
| | **Date** | Date | Yes | Date shown on the document, ISO `YYYY-MM-DD` on the wire, displayed in readable format, e.g. `20 December 2026` |
| | **Subject** | Text | Yes | Subject or title of the document, e.g. `Certificate of Participation — PRBA National Games 2026` |
| **Certificate** (`certificate`) | **Recipient / Awardee** | Text | Yes | Name of the recipient |
| | **Date Issued** | Date | Yes | Date the certificate was issued |
| | **Subject / Title** | Text | Yes | Award, course, or certificate title |
| **Member** (`member`) | **Full Name** | Text | Yes | Registered member's full name |
| | **Membership Status** | Select | Yes | `Active`, `Inactive`, or `Expired` |
| | **Organization / Team** | Text | No | Affiliated organization or team |
| | **Valid Until** | Date | No | Membership expiry date, if applicable |
| **Player** (`player`) | **Full Name** | Text | Yes | Registered player's full name |
| | **Membership Status** | Select | Yes | `Active`, `Inactive`, or `Expired` |
| | **Organization / Team** | Text | No | Affiliated organization or team |
| | **Valid Until** | Date | No | Membership expiry date, if applicable |
| **Coach** (`coach`) | **Full Name** | Text | Yes | Registered coach's full name |
| | **Organization / Team** | Text | No | Assigned organization or team |
| | **Role / Title** | Text | No | e.g. `Head Coach` |
| **Team** (`team`) | **Team Name** | Text | Yes | Official team name |
| | **Organization** | Text | Yes | Organization the team belongs to |
| | **Coach** | Text | No | Assigned coach's name |
| | **Division / Season** | Text | No | e.g. `Open Division — 2026` |
| **Event** (`event`) | **Event Name** | Text | Yes | Official event name |
| | **Date** | Date | Yes | Event date; if a range is needed, use Start Date and optionally End Date |
| | **Location** | Text | Yes | Venue / city |

**Additional schema rules**

- The `data` value itself (e.g. `DOC-2026-0001`) is the record/document reference number; it does not need to be duplicated inside the content fields.
- The server owns the schema definition per entity type. Unknown entity types and unexpected fields are rejected.
- Text fields are trimmed, must not exceed 200 characters (Subject/Title may allow up to 300 characters), and must reject empty/whitespace-only values and control characters.
- Dates use strict `YYYY-MM-DD` in API payloads to avoid timezone shifts.
- The content schema is versioned (`contentVersion`) so future field changes can be handled without breaking existing records.

### 5.3 Admin QR Generation Experience

1. The administrator selects an **entity type**. The form dynamically displays the content fields for that type (for example, Document shows Recipient, Date, and Subject).
2. The administrator enters the record identifier (`data`) and the content details. For single mode, a secure random token (at least 128 bits) is generated by the browser using `crypto`.
3. The administrator may preview the QR code, but an unregistered preview must be clearly marked and cannot be downloaded as a verified PRBA QR.
4. On registration, the client sends the QR identifiers **and** the content details to the backend. The backend validates the payload against the entity-type schema and saves the QR record atomically.
5. Only after successful registration can the administrator download the QR image (for bulk mode, the ZIP of registered QR codes).
6. **Bulk mode:** every item must have content details. The UI may allow a shared default payload where all items share the same values (for example, the same event or team); otherwise per-item content can be entered in a table or imported from a CSV template. The server validates each item individually and reports per-item success/failure as it does today.
7. Duplicate `data` values inside a batch or already present in the database remain rejected with a clear message.

### 5.4 Storage Requirements

The existing `QrCode` record (keyed by `SecurityToken`, with `EntityType`, `Data`, and `CreatedByEmail`) is extended with:

| Field | Purpose |
|---|---|
| `ContentJson` (structured JSON / equivalent) | Stores the validated, type-specific content payload. |
| `ContentVersion` | Schema version used when the content was registered (initial value `1`). |
| `CreatedAt` | UTC timestamp when the QR was registered. |
| `UpdatedAt` | UTC timestamp of the last metadata change (if editing is later allowed). |

- New registrations must include valid content.
- Legacy rows may have `ContentJson` set to `NULL`; they remain verifiable.
- `Data` should be unique at the database level (in addition to application checks) so duplicate QR content cannot be registered under different tokens.
- The content payload should be immutable after registration in this release. If a document is corrected, the administrator issues a new QR code/record rather than silently changing what a previously issued QR verifies.

### 5.5 Verification API Contract

**Endpoint:** `GET /api/qr/verify?entityType={type}&data={data}&token={token}` (public)

**Matching rule:** the request is valid only if a QR record exists where the stored `Data` equals `data`, the stored `SecurityToken` equals `token`, and the stored `EntityType` matches `entityType` (normalized case-insensitively to lowercase).

**Success response — `200 OK`:**

```json
{
  "valid": true,
  "message": "QR code is valid.",
  "record": {
    "entityType": "document",
    "data": "DOC-2026-0001",
    "createdAt": "2026-12-25T08:00:00Z",
    "contentVersion": 1,
    "content": {
      "recipient": "Juan Dela Cruz",
      "date": "2026-12-20",
      "subject": "Certificate of Participation — PRBA National Games 2026"
    }
  }
}
```

**Legacy success response (registered without content):**

```json
{
  "valid": true,
  "message": "QR code is valid. No content details were registered for this code.",
  "record": {
    "entityType": "member",
    "data": "MEM-2026-0001",
    "createdAt": "2026-06-01T00:00:00Z",
    "contentVersion": 0,
    "content": null
  }
}
```

**Failure responses:**

| Situation | Status | Response expectation |
|---|---|---|
| Missing `entityType`, `data`, or `token` | `400 Bad Request` | `{ "valid": false, "message": "Missing verification parameters." }` |
| No matching record, token mismatch, or entity type mismatch | `400 Bad Request` | `{ "valid": false, "message": "Invalid QR code or verification data mismatch." }` — do not reveal which field failed |
| Unexpected server failure | `500 Internal Server Error` | `{ "message": "Internal Server Error" }` |

**Security/privacy rules for the response**

- Never return `securityToken`, `createdByEmail`, internal database IDs, or unrelated user records.
- Return only the registered content fields for the matched entity type.
- The response must be treated as read-only; verification must not mutate the QR record.

### 5.6 Public QR Verification Page (`/verify`)

1. The page reads `type`, `data`, and `token` from the query string. Missing parameters show the invalid/error state with a clear explanation.
2. While checking, the page shows a loading state and announces status to assistive technology.
3. On success, the page shows:
   - a clear **Verified Authentic** confirmation;
   - entity type label (e.g. `Document`), record/data reference, and registration date (when available);
   - a **Verified Content** section rendering each returned field with its human-readable label, in the order defined by the schema, using readable date formatting;
   - a note explaining that the content matches PRBA's registered record for that QR code.
4. For a legacy QR with no content, the page shows the authenticity confirmation plus a clear notice that no additional content details were registered, rather than showing an empty section.
5. On failure, the page shows **Verification Failed** with the backend message and a warning that the code may be invalid, altered, or revoked.
6. On network/server errors, the page shows **System Error** with a retry-friendly message.
7. Long text wraps without breaking the layout; all dynamically rendered values are safely escaped by React; the page remains keyboard- and screen-reader-accessible and responsive.

### 5.7 QR Acceptance Criteria

| ID | Given / When / Then |
|---|---|
| **QR-AC-01** | **Given** a Super Admin selects the Document entity type, **when** the form appears, **then** Recipient, Date, and Subject are shown as required fields with clear labels and validation messages. |
| **QR-AC-02** | **Given** valid document details, **when** the Super Admin registers the QR, **then** the backend stores the QR identifiers and the document content payload and returns success. |
| **QR-AC-03** | **Given** a registered document QR, **when** the public verification page loads with matching `type`, `data`, and `token`, **then** it shows Verified Authentic and displays the exact Recipient, Date, and Subject values. |
| **QR-AC-04** | **Given** the same QR, **when** `token` is altered, **then** verification fails and no content details are shown. |
| **QR-AC-05** | **Given** the same QR registered as `document`, **when** the URL claims `entityType=member`, **then** verification fails and no content details are shown. |
| **QR-AC-06** | **Given** the form has an empty required content field or an invalid date, **when** the Super Admin submits, **then** the client and server reject the request with a field-specific message and nothing is registered. |
| **QR-AC-07** | **Given** a legacy QR record with `content = null`, **when** it is verified with valid identifiers, **then** it still verifies and shows the no-content notice. |
| **QR-AC-08** | **Given** the verification response, **then** it does not include the security token, creator email, or unrelated personal data. |
| **QR-AC-09** | **Given** bulk QR registration, **when** one item has invalid content, **then** that item is reported as failed with a reason while other valid items are processed according to the documented batch behavior. |
| **QR-AC-10** | **Given** any registered entity type other than Document, **when** it is verified, **then** its own required content fields are displayed with type-appropriate labels. |

---

## 6. Non-Functional Requirements

| Code | Quality | Requirement | How it is verified |
|---|---|---|---|
| **NFR-01** | Easy to use | A first-time user can find the main pages without help. Labels and navigation are clear and consistent across public and private areas. | Usability walkthrough / task-based testing |
| **NFR-02** | Speed | Each page opens within 3 seconds on a normal internet connection. API requests for common reads and verification should complete promptly (target under 1–2 seconds under normal load). | Performance checks / Lighthouse |
| **NFR-03** | Works on any screen | Pages display properly on phones, tablets, and computers. | Responsive checks at mobile, tablet, desktop widths |
| **NFR-04** | Security | Users must log in to reach private pages; passwords are handled securely by Firebase Authentication; the API verifies identities and enforces role authorization server-side; sensitive endpoints require Admin/SuperAdmin roles; secrets are not stored in source control; traffic uses HTTPS. | Security review, authorization tests, secret scan |
| **NFR-05** | Privacy | Personal information and documents are seen only by authorized users. Public QR verification returns only the content fields needed to verify the document/record and never exposes private account data. | Access-control tests and response inspection |
| **NFR-06** | Availability | The system can be used at any time, except during scheduled maintenance. Database operations include retry behavior for transient failures. | Deployment monitoring / health endpoint |
| **NFR-07** | Easy to update | Content (news, events, organizations, statistics, gallery) can be updated through the system/admin without rebuilding or redeploying the frontend. | Content update test |
| **NFR-08** | Accessibility | Public and Admin interfaces target WCAG 2.1 AA: keyboard operability, visible focus, labeled controls, semantic headings, sufficient contrast, alt text, and accessible error/status messaging. | Manual keyboard/screen-reader checks and automated audits |
| **NFR-09** | Maintainability | Frontend passes TypeScript build and lint; backend builds cleanly; database changes are applied through versioned EF Core migrations; shared API models are typed; critical logic (auth, QR validation/verification) has automated tests. | CI build, lint, and test runs |
| **NFR-10** | Auditability | Important actions (approvals, role changes, QR registration, content publication) include actor, timestamp, and target record. Full audit log UI is subject to FR-19 confirmation. | Log/schema review |
| **NFR-11** | Compatibility | Supports current versions of major modern browsers (Chrome, Edge, Firefox, Safari) on desktop and mobile. | Cross-browser spot checks |
| **NFR-12** | Discoverability | Public pages have correct title, description, canonical, Open Graph/Twitter metadata; Admin pages are excluded from indexing; `robots.txt`, `sitemap.xml`, and SPA rewrites remain correct. | SEO/crawler checks |

---

## 7. Registration Process

### 7.1 Registration Steps

| Code | Step | Organization registration | Player registration |
|---|---|---|---|
| **RP-01** | Apply | The organization fills out the registration form with organization details and authorized representative information. | The player registers alone or through an organization. |
| **RP-02** | Send requirements | The organization submits required documents (e.g. letter of intent/recognition, officer list, valid contact details, and other PRBA-required attachments). | The player submits personal information and required documents (e.g. valid ID, birth date, contact details, organization affiliation if any). |
| **RP-03** | Review | The Super Administrator reviews the application and documents. | The Super Administrator reviews the application and documents. |
| **RP-04** | Decision | The application is approved or rejected, with the decision and reason recorded. | The application is approved or rejected, with the decision and reason recorded. |
| **RP-05** | Result if approved | The organization can access its Organization Administrator account and manage its organization. | The player receives a unique Player ID and can access the Player account. |

### 7.2 Registration Rules

- Applications have explicit statuses: `Draft` (optional save), `Submitted`, `Under Review`, `Approved`, `Rejected` (and optionally `Needs Revision`).
- Only a Super Administrator can change an application to `Approved` or `Rejected`; every decision records the reviewer, timestamp, and remarks.
- Required documents are stored in secured cloud storage with access restricted to authorized roles; metadata and links/records are stored in SQL.
- An approved player receives a unique, non-reusable Player ID. The ID format should be defined and validated (for example `PRBA-P-2026-000001`) and must not collide with existing IDs.
- Membership monitoring tracks membership status and expiration date. Expired memberships remain visible to authorized users but are not shown as active.
- Registration endpoints must validate all input server-side; the client-side validation is only a convenience.

```mermaid
sequenceDiagram
    participant A as Applicant (Org or Player)
    participant C as React Client
    participant F as Firebase Auth
    participant API as Backend API
    participant DB as SQL Server
    participant S as Cloud Storage
    participant SA as Super Admin

    A->>C: Complete registration form + upload documents
    C->>F: Create account / sign in
    F-->>C: Firebase ID token
    C->>API: Submit application + profile data
    API->>DB: Save application (Submitted) + profile draft
    C->>S: Upload required documents
    S-->>C: File reference
    C->>API: Attach document references
    API->>DB: Update application documents
    SA->>API: Review application
    alt Approved
        API->>DB: Status Approved, assign Player ID (if player) / Org Admin role (if org)
        API-->>A: Approval result and access
    else Rejected
        API->>DB: Status Rejected + reason
        API-->>A: Rejection reason
    end
```

---

## 8. Technology Stack and System Architecture

### 8.1 Final Technology Stack (Aligned with Current Architecture)

The draft SRS listed Next.js, ASP.NET, Firebase Database, and left hosting blank. This updated SRS aligns the stack with the actual repository and deployment documented in `docs/PROJECT_ARCHITECTURE.md`.

| Part | Technology used | Notes |
|---|---|---|
| **Frontend** | React 19 + TypeScript + Vite 7 | Single-page application with React Router 7, TanStack Query, Axios, Tailwind CSS, Radix/shadcn-style UI, Lucide icons, Firebase Web SDK. *(Replaces the draft's Next.js.)* |
| **Backend** | ASP.NET Core 8 Web API (C#) | REST controllers, JWT Bearer authentication, Swagger/OpenAPI, Mapster, EF Core 8. |
| **Primary database** | Azure SQL Server via Entity Framework Core | System of record for users, organizations, teams, events, training, attendance, QR codes, news, etc. *(The draft's "Firebase database" is retained for gallery metadata; SQL Server is the transactional store.)* |
| **Authentication** | Firebase Authentication + backend-issued JWT | Firebase verifies identity; the backend verifies the Firebase ID token and issues a 2-hour PRBA JWT carrying the user ID, email, and role. |
| **Gallery metadata** | Google Cloud Firestore | `gallery_images` collection. |
| **File storage** | Firebase / Google Cloud Storage | Gallery images today; planned for organization/player documents and other uploads. |
| **QR image rendering** | Third-party QR image service (`api.qrserver.com`) currently | Consider replacing with a local QR library in a later hardening phase. |
| **Hosting** | Vercel (frontend) + Azure Web App (backend) | Azure SQL Server; Google/Firebase cloud services. |
| **CI/CD** | GitHub Actions | Backend build workflow and Azure Web App deployment workflow; frontend deployed via Vercel. |
| **Container** | .NET 8 multi-stage Dockerfile | Optional container hosting on port 8080. |

### 8.2 Architecture Overview

- **Presentation layer (client):** public landing website, authentication pages, multi-step registration, public QR verification, and protected Admin/role portals.
- **API layer (server):** controllers expose REST endpoints; authentication middleware validates JWTs; authorization restricts roles; rate limiting protects the health endpoint.
- **Service/repository layer:** authentication token issuance and member service currently use services/repositories; new features should follow the same separation where business rules are non-trivial.
- **Data layer:** EF Core `AppDbContext` maps SQL entities; Firestore and Cloud Storage clients are registered as singletons for gallery/document storage.

### 8.3 Environment and Configuration Requirements

**Frontend environment variables:** `VITE_API_URL`, `VITE_CLIENT_URL`, and the Firebase web configuration variables (`VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_STORAGE_BUCKET`, `VITE_FIREBASE_MESSAGING_SENDER_ID`, `VITE_FIREBASE_APP_ID`, `VITE_FIREBASE_MEASUREMENT_ID`).

**Backend configuration:** SQL connection string, Firebase admin credential, Firebase project ID, JWT key/issuer/audience, and health-check secret (`PING_SECRET`). Production secrets must be supplied through environment variables or a secret manager, not committed `appsettings.json`.

**CORS:** allow local development origins (`http://localhost:8080`, `http://localhost:5173`) and the production frontend origin (`https://phrollball.vercel.app`), with credentials as needed.

---

## 9. Data Model and Database Design

### 9.1 Existing Entities (Baseline)

| Entity / Store | Key fields / notes |
|---|---|
| `User` (TPH: Player, Coach, Admin) | `UserID` (Firebase UID), email, contact number, name parts, full name (derived), birth date, address, sex, educational attainment, profile image URL, nationality, occupation, other sports, role, registration date, optional team assignment |
| `Admin`, `Player`, `Coach` | Role subclasses/derived entities; legacy `Admins` table exists and needs reconciliation with the User hierarchy |
| `Team` | Team ID, name, coach, creation date, wins/losses/matches/score/fouls, players, match/tournament links |
| `Match`, `MatchTeam` | Match date, duration, teams and scores |
| `Tournament`, `TournamentTeam` | Tournament name/type/location/duration/dates; team standings |
| `QrCode` | `SecurityToken` (key), `EntityType`, `Data`, `CreatedByEmail` |
| `News` | Headline, body, created/updated timestamps *(not yet present in the current migration snapshot)* |
| `gallery_images` (Firestore) | Image URL, storage path, uploader, timestamp, byte size, MIME type |
| Cloud Storage | `gallery/<guid><extension>` objects |

### 9.2 Target Data Model Changes

| Entity | Change / new fields | Purpose |
|---|---|---|
| `User` | Canonical roles `SuperAdmin`, `OrganizationAdmin`, `Coach`, `Player`; add `OrganizationID` (nullable FK); add membership fields (`MembershipStatus`, `MembershipExpiresAt`, `PlayerNumber` unique nullable). Migrate existing `Admin` → `SuperAdmin`. | Role expansion, organization ownership, membership tracking, Digital Player ID |
| `Organization` *(new)* | `OrganizationID`, name, acronym, address, contact email/phone, status (`Pending`/`Approved`/`Rejected`/`Inactive`), created/updated timestamps, approved by/at | Organization records and public directory |
| `Application` *(new)* | `ApplicationID`, type (`Organization`/`Player`), applicant user/org reference, status, submitted/reviewed timestamps, reviewed by, remarks | Registration review and approval workflow |
| `Document` / `ApplicationDocument` *(new)* | `DocumentID`, application/owner reference, document type, original file name, storage path/URL, uploaded by/at | Required documents for applications |
| `Team` | Add `OrganizationID` FK; keep coach/player assignments | Organization-managed teams |
| `TrainingSession` *(new)* | Session ID, team ID, coach ID, title/description, date/time, location, notes | Training schedules |
| `AttendanceRecord` *(new)* | Attendance ID, session ID, player ID, status (`Present`/`Absent`/`Excused`), recorded by/at | Attendance |
| `Event` (extend `Tournament`) | Event type (tournament/clinic/other), start/end date, location, description, status/published flag; maintain links to teams | Public events and event management |
| `EventRegistration` *(new)* | Registration ID, event ID, organization ID, status, registered by/at; optional registered player list | Organization/player event registration |
| `News` | Publish status, published at, author; apply migration | Public news and announcements |
| `ContactInquiry` *(new)* | Inquiry ID, name, email, subject, message, created at, status | Contact Us form |
| `QrCode` | Add `ContentJson` (validated structured payload), `ContentVersion`, `CreatedAt`, `UpdatedAt`; unique index on `Data` | **QR content verification key feature** |
| `AuditLog` *(if FR-19 confirmed)* | Log ID, actor user ID, action, entity type, entity ID, details, timestamp | Accountability |

### 9.3 Relationship Overview

```mermaid
erDiagram
    ORGANIZATION ||--o{ USER : "has members"
    ORGANIZATION ||--o{ TEAM : "owns"
    ORGANIZATION ||--o{ EVENTREGISTRATION : "registers"
    ORGANIZATION ||--o{ APPLICATION : "submits"
    USER ||--o{ APPLICATION : "submits"
    APPLICATION ||--o{ APPLICATIONDOCUMENT : "includes"
    TEAM ||--o{ USER : "assigns players/coach"
    TEAM ||--o{ TRAININGSESSION : "holds"
    TRAININGSESSION ||--o{ ATTENDANCERECORD : "records"
    USER ||--o{ ATTENDANCERECORD : "attends"
    EVENT ||--o{ EVENTREGISTRATION : "receives"
    EVENT ||--o{ EVENTTEAM : "includes teams"
    QRCODE ||--|| QRCODE : "stores content payload"
```

### 9.4 Migration and Data Integrity Notes

- Use EF Core migrations for every SQL schema change; never rely on manual database edits for production.
- The current migration snapshot does not include a `News` table; create the missing migration and verify all entities are covered.
- Reconcile the legacy `Admins` table/`DbSet<Admin>` with the unified `User` hierarchy so role checks and account management use one source of truth.
- Add database constraints/indexes for unique values (`Users.Email` as appropriate, `Users.PlayerNumber`, `QrCodes.Data`, `Organizations.Name`) and foreign keys with deliberate delete behavior.
- `QrCode.ContentJson` stores JSON for the validated content payload; also keep `ContentVersion` to support future evolution. For auditability, registration timestamps should be UTC and returned as ISO strings.

---

## 10. API and Interface Requirements

### 10.1 Existing Endpoints (Baseline)

| Area | Method & Route | Auth | Purpose |
|---|---|---|---|
| Auth | `POST /api/auth/login` | Public (Firebase ID token in body) | Verify Firebase token, look up user, issue PRBA JWT |
| User | `POST /api/user/register` | Public | Create Player/Coach account |
| Member | `GET /api/member/{id}` | Public (to review) | Fetch member by ID |
| Role | `PUT /api/role/assign` | Public currently — **must be hardened** | Assign role |
| News | `GET /api/news`, `GET /api/news/{id}` | Public | Read news |
| News | `POST /api/news/create`, `PATCH /api/news/update/{id}`, `DELETE /api/news/delete/{id}` | Public currently — **must require SuperAdmin** | Manage news |
| Tournament | `GET /api/tournament/all` | Public | List tournaments/events |
| Tournament | `POST /create`, `PATCH /update/{id}`, `DELETE /delete/{id}` | Public currently — **must require SuperAdmin** | Manage tournaments/events |
| Gallery | `GET /api/gallery/a` | Public | List gallery images |
| Gallery | `POST /api/gallery/upload`, `POST /api/gallery/delete-bulk` | Admin | Upload/delete gallery images |
| QR | `POST /api/qr/register`, `POST /api/qr/register-bulk` | Admin | Register single/bulk QR codes |
| QR | `GET /api/qr/verify` | Public | Verify QR identifiers (to be extended with content) |
| Test | `GET /api/test` | Public (development) | Connectivity check |
| Health | `GET /health` | Shared secret header `X-Ping-Secret` | Health check (rate limited) |

### 10.2 New / Updated Endpoints (Target)

| Area | Suggested route | Auth | Purpose |
|---|---|---|---|
| Public statistics | `GET /api/public/stats` | Public | Return counts of approved organizations, players, coaches, and published events |
| Public organizations | `GET /api/public/organizations` | Public | List approved organizations for the landing page |
| Public events | `GET /api/events` (or extend `/api/tournament/all`) | Public | List published events |
| Public news | `GET /api/news` (published only) | Public | List published news/announcements |
| Contact | `POST /api/contact/inquiries` | Public (rate limited) | Submit Contact Us inquiry |
| Applications | `POST /api/applications` and `GET/PATCH /api/applications/...` | Public create; SuperAdmin review | Organization/player application workflow |
| Organization management | `GET/POST/PUT /api/organizations` | SuperAdmin / OrganizationAdmin (own) | Manage organizations and documents |
| Players | `GET/POST/PUT /api/players` | Role-scoped | Manage player records |
| Teams | `GET/POST/PUT /api/teams` | SuperAdmin / OrganizationAdmin / Coach (scope) | Manage teams and assignments |
| Training / attendance | `GET/POST /api/training-sessions`, `/api/attendance` | Coach / authorized roles | Schedules and attendance |
| Event registration | `POST /api/events/{id}/registrations` | OrganizationAdmin | Register organization/players |
| Reports | `GET /api/reports/summary` | SuperAdmin | Dashboard/report aggregates |
| QR verify (updated) | `GET /api/qr/verify?entityType=&data=&token=` | Public | Return matching QR record with verified content payload |
| QR register (updated) | `POST /api/qr/register`, `POST /api/qr/register-bulk` | SuperAdmin/Admin | Accept and validate `content` payload per entity type |
| Gallery (public) | `GET /api/gallery/a` | Public | Unify public gallery with stored metadata |

### 10.3 QR Registration Request Contract (Updated)

**Single registration — `POST /api/qr/register` (Admin/SuperAdmin)**

```json
{
  "entityType": "document",
  "data": "DOC-2026-0001",
  "securityToken": "<random 32-char hex token>",
  "createdByEmail": "admin@example.com",
  "content": {
    "recipient": "Juan Dela Cruz",
    "date": "2026-12-20",
    "subject": "Certificate of Participation — PRBA National Games 2026"
  }
}
```

**Bulk registration — `POST /api/qr/register-bulk` (Admin/SuperAdmin)**

```json
{
  "items": [
    {
      "entityType": "certificate",
      "data": "CERT-LRBFC-2026-001",
      "securityToken": "<token>",
      "createdByEmail": "admin@example.com",
      "content": {
        "recipient": "Maria Santos",
        "dateIssued": "2026-06-27",
        "subject": "Luzon Roll Ball Friendship Cup 2026 — Participant"
      }
    }
  ]
}
```

**Contract requirements**

- Validation errors return `400 Bad Request` with a clear message indicating which field/item failed (for bulk, per-item results include success/error status).
- `createdByEmail` is stored for audit but never returned publicly.
- The server validates the content schema, date format, required fields, lengths, and entity type.
- Existing registration behavior for duplicates and max batch size (500) is retained.
- Ensure authorization requirements are enforced on both single and bulk endpoints; legacy compatibility for clients that do not send content should be considered only if deliberately supported (otherwise return a clear validation error requiring content).

### 10.4 Standard Response Behavior

- Use appropriate HTTP status codes (`200`, `201`, `400`, `401`, `403`, `404`, `409`, `429`, `500`).
- Use consistent JSON error shapes (`{ "message": "..." }` or documented validation detail) and never expose stack traces or internal exception messages in production.
- UTC ISO-8601 timestamps in API responses; date-only fields use `YYYY-MM-DD`.

---

## 11. Security, Privacy, and Compliance

1. **Authentication:** all identities are established through Firebase Authentication; the backend verifies Firebase ID tokens with the Admin SDK before issuing PRBA JWTs. Passwords are never stored by the PRBA backend.
2. **Authorization:** every protected endpoint must enforce role and ownership checks on the server. Client route guards are not a security boundary. At minimum:
   - Super Admin-only: application review, account/role management, news publishing, event management, user/organization management, reports, QR registration, gallery writes, audit logs.
   - Organization Admin: scoped to own organization's players, teams, coaches, and event registrations.
   - Coach: scoped to assigned teams, training sessions, attendance.
   - Player: own profile, membership, Digital Player ID, schedules, attendance.
3. **Existing authorization gaps to close:** role assignment, news write operations, tournament write operations, and user registration currently lack proper role protection; user registration trusts client-supplied profile/UID data; secrets are currently stored in `appsettings.json`; these must be addressed before expanding features.
4. **JWT handling:** tokens expire after 2 hours; the client validates expiry on load and periodically; production considerations include secure storage (consider httpOnly cookies or in-memory access tokens with refresh) and key rotation.
5. **QR content privacy:** the QR verification endpoint is public by design, so only the fields required to verify the document/record may be stored in the public content payload. Do not place confidential personal data, creator email, or internal IDs in QR payloads; treat QR verification responses as public disclosures.
6. **Document and upload security:** restrict file types and sizes, store files in private/controlled storage paths, serve via authorized access or signed URLs where appropriate, and never allow arbitrary file execution. Apply validation to filenames and content types.
7. **Transport and secrets:** enforce HTTPS in production; move database, Firebase, JWT, and health secrets out of source control into environment variables or a secret manager; rotate any credentials that have been committed historically.
8. **Input validation and output safety:** validate all inputs server-side, parameterize queries via EF Core, use React escaping for rendered text, and guard against XSS, injection, CSRF (if cookie auth is adopted), and open redirects.
9. **Rate limiting and abuse prevention:** protect public write endpoints (registration, contact inquiries, QR verification) with sensible rate limits/logging to prevent abuse; retain existing health-check rate limiting.
10. **Audit and monitoring:** log significant administrative actions (approvals, role changes, QR registration, content publishing) with actor, timestamp, and target; monitor errors and health checks.
11. **Privacy alignment:** design data collection and access around least privilege and the Philippine Data Privacy Act (RA 10173) principles; collect only necessary personal data and provide retention/deactivation procedures.
12. **Dependencies and configuration:** keep packages updated and audit known vulnerabilities; use HTTPS for external embed/content; remove debug test endpoints from production exposure.

---

## 12. Acceptance Criteria and Traceability

### 12.1 Requirement Traceability Matrix (Summary)

| Draft / SRS requirement | Current implementation anchor | Target implementation area | Verification |
|---|---|---|---|
| FR-01 / FR-02 Accounts & roles | `AuthController`, `AuthenticationService`, Firebase login, `ProtectedRoute` | Expand roles, authorization policies, account management | Login/role tests for each role |
| FR-03 / FR-04 Organization registration & management | — | New organization/application endpoints, admin & org portal | Application workflow tests |
| FR-05 / FR-06 / FR-07 Player registration & approval | `UserController`, `Register.tsx`, `User` entity | Application workflow, documents, review UI | Registration-to-approval end-to-end test |
| FR-08 / FR-09 Digital Player ID & membership | — | Player ID generation, membership fields/UI | Player sees ID/status/expiry |
| FR-10 / FR-11 Coaches & teams | `Coach`, `Team` models | Management APIs/UI | Team/coach assignment tests |
| FR-12 / FR-13 Training & attendance | — | New entities/endpoints/UI | Schedule + attendance tests |
| FR-14 Player evaluation | — | Confirm scope first | To confirm |
| FR-15 / FR-16 Events & registration | `Tournament` model/controller | Event extensions, event registration | Public event + registration tests |
| FR-17 News & announcements | `News` model/controller | Migration, publishing API/UI, public news | Publish → appears on landing |
| FR-18 Reports & dashboard | Admin Dashboard, `SITE_STATS` | Real aggregate APIs | Counts match database |
| FR-19 Audit logs | — | Confirm scope; add logging | To confirm |
| FR-20 Landing pages | Static landing sections, `/verify` | Data-backed sections & statistics | Landing content checks |
| FR-21 Contact Us | `ContactSection` (no form) | Inquiry API/UI | Submit → stored → visible to admin |
| FR-22 / FR-24 QR generation & content schema | `GenerateQr.tsx`, `QrController` | Content fields UI + server schema validation + storage | QR-AC-01/02/06/09 |
| FR-23 QR content verification | `VerifyQr.tsx`, `GET /api/qr/verify` | Content-aware verification endpoint + UI | QR-AC-03/04/05/07/08/10 |
| FR-25 Gallery unification | `Gallery.tsx`, `GallerySection.tsx` | Public gallery consumes stored images | Upload → appears publicly |
| NFR-01..NFR-12 | Architecture doc baseline | Cross-cutting | Audits, builds, tests |

### 12.2 Definition of Done (Per Feature)

- Frontend build (`npm run build`) and lint (`npm run lint`) pass; backend build passes.
- All new/changed API endpoints validate input and enforce authorization server-side.
- Database changes are delivered through EF Core migrations and verified against a fresh database.
- UI is responsive and accessible (keyboard, labels, focus, error messaging).
- Manual test scenarios and automated tests (where present) pass for happy path, validation failures, unauthorized access, and edge cases.
- Documentation (`docs/PROJECT_ARCHITECTURE.md`, API/Swagger descriptions, and this SRS if requirements change) is updated.
- No secrets or sensitive data are committed or exposed in public API responses.

---

## 13. Current Implementation Baseline and Gap Analysis

| Area | Current state (from `PROJECT_ARCHITECTURE.md`) | Gap to close for this SRS |
|---|---|---|
| Public landing | React landing with static hero/about/officers/events/gallery/news/contact | Add backend-driven PRBA stats, organizations, events, news, gallery, contact form, registration links |
| Authentication | Firebase login (email/Google) → backend JWT; client route guards and session expiry | Add role expansion; harden backend endpoints; account management; registration completion/redirect |
| Member registration | 4-step player form creates Firebase account + backend user record | Add organization registration, documents, application workflow, approval, Player ID, membership fields |
| Roles | `Admin`, `Coach`, `Player` only | Add `SuperAdmin`, `OrganizationAdmin`; scope data access by organization/team/ownership |
| Sports management | SQL entities for Teams, Matches, Tournaments, junction tables; minimal controllers | Add management APIs/UI, training sessions, attendance, event registrations |
| News | News model/controller exists; admin screen hidden; table missing in migration snapshot | Add migration, publishing workflow/UI, public news data |
| Dashboard/Reports | Static `SITE_STATS` + demo member directory | Real database aggregates and report APIs; connect member directory |
| Gallery | Admin gallery uses Firestore + Cloud Storage; public gallery uses bundled images; unused legacy component remains | Unify public gallery with stored data; clean up legacy component |
| QR | Single/bulk QR generation + registration; public verify checks data/token and returns message only; third-party QR image API | Add type-specific content fields, persistence, validation, verified-content response/UI, entity-type matching, legacy handling; consider local QR library |
| Contact | Contact details, social/email links, map | Add inquiry form + backend storage/notification |
| Security | Admin auth on gallery writes and QR registration; several write endpoints unprotected; secrets in config; JWT in localStorage | Apply authorization across all sensitive endpoints, move secrets, validate input, add tests, consider safer token storage |
| Tests/CI | GitHub Actions backend build/deploy; no automated tests | Add backend/frontend tests and CI test steps |
| Accessibility/SEO | Previous QA fixes; Lighthouse 100s reported; metadata/robots/sitemap present | Maintain and extend for all new pages and dynamic content |

---

## 14. Release Plan and Milestones

### Phase 0 — Foundation and Hardening (prerequisite)

- Clean up configuration/secrets and rotate exposed credentials.
- Add baseline tests and update CI.
- Harden existing endpoints (`User`, `Role`, `News`, `Tournament`) with authorization and validation.
- Resolve migration gap for `News`; reconcile legacy `Admins` model/table.
- Fix registration completion/session flow.

### Phase 1 — Accounts, Organizations, Registration, and Approvals (FR-01..FR-07)

- Role model expansion (`SuperAdmin`, `OrganizationAdmin`) and JWT claim updates.
- Organization entity, profile management, document uploads.
- Player self-registration and organization-sponsored registration.
- Application submission, review, approve/reject workflow with audit fields.
- Organization and player document handling and validation.

### Phase 2 — Membership, Digital Player ID, Teams, Training, Attendance (FR-08..FR-13, FR-14 if confirmed)

- Unique Player ID generation and Digital Player ID view.
- Membership status and expiration tracking.
- Coach management and assignment; team management and player assignment.
- Training schedules and attendance recording/viewing.
- Role-scoped dashboards/portals for Organization Admin, Coach, and Player.

### Phase 3 — Events, News, Reports, and Dynamic Public Site (FR-15..FR-21, FR-25)

- Event/Tournament extensions and event registration for organizations/players.
- News migration, publishing workflow, and Admin management screen.
- Real dashboard/report aggregates and public statistics API.
- Data-backed landing sections: statistics, organizations, events, news, gallery.
- Contact Us inquiry form + backend handling.
- Unify public gallery with managed gallery.

### Phase 4 — QR Content Verification (FR-22..FR-24) — Key Update

- Extend `QrCode` entity and database migration (`ContentJson`, `ContentVersion`, timestamps, unique `Data`).
- Define server-side content-field schemas and validators for all entity types (Document requires Recipient, Date, Subject).
- Update `POST /api/qr/register` and `/api/qr/register-bulk` to accept, validate, and store content.
- Update `GET /api/qr/verify` to match `entityType` + `data` + `token`, return verified content safely, preserve legacy behavior, and support legacy no-content notice.
- Update Admin Generate QR UI with dynamic content fields and validation; handle bulk content input.
- Update public `/verify` UI to display type-specific verified content with accessible/readable labels and dates.
- Complete QR acceptance tests (QR-AC-01..10) and security tests.

### Phase 5 — Optional Confirmations and Polish

- FR-14 Player evaluation and FR-19 Audit logs if confirmed.
- Hardening: local QR library, secure token storage, expanded automated tests, accessibility/performance audits.
- Update `docs/PROJECT_ARCHITECTURE.md` to reflect the implemented system.

---

## 15. Open Questions and Items to Confirm

1. **Notation / stack confirmation:** This SRS follows the actual repository stack (React + Vite frontend, ASP.NET Core backend, SQL Server + Firebase services) rather than the draft's Next.js/Firebase Database line items. Confirm this is accepted.
2. **Role naming:** Should existing `Admin` accounts be renamed to `SuperAdmin` in the database/claims, or should `Admin` remain as an alias? (Recommendation: migrate to `SuperAdmin` and support a temporary alias if needed.)
3. **FR-14 Player evaluation:** Exact evaluation criteria, rating scale, and who may view results.
4. **FR-19 Audit logs:** Required events, detail level, retention period, and whether an admin UI is required in the first release.
5. **Organization requirements:** Exact list of required registration documents, validation rules, and whether renewal/re-approval is needed.
6. **Membership rules:** Expiry duration, renewal process, grace periods, and status transitions.
7. **Digital Player ID:** ID format, card design, whether the digital ID includes a QR code, and whether offline saving/printing is required.
8. **File storage:** Confirm Google Cloud Storage for organization/player documents and certificates, including size/type limits and retention/deletion policy.
9. **Bulk QR content:** Preferred method for entering per-item content in bulk mode (editable table vs CSV import template).
10. **QR content immutability:** Confirm that registered content cannot be edited (corrections require issuing a new QR). If editing is required, define authorization and audit rules.
11. **QR privacy:** Confirm the exact fields that may be public for each entity type (especially member/player/coach personal details).
12. **Notifications:** Whether email/SMS notifications are required for application decisions, event registrations, or membership expiry, and which provider to use.
13. **Hosting/domains:** Confirm production domains and whether the backend remains on Azure Web App and frontend on Vercel.
14. **Retention and privacy:** Data retention and deletion policy for rejected applications, documents, and contact inquiries (aligned with RA 10173).

---

## 16. Glossary

| Term | Meaning |
|---|---|
| **PRBA** | Philippine Roll Ball Association |
| **Roll Ball** | Fast-paced team sport combining skating, handball, and basketball elements |
| **Super Administrator** | Highest-privilege user who manages the whole system and approvals |
| **Organization Administrator** | User who manages a single affiliated organization, its players, teams, and event registrations |
| **Coach / Trainer** | User who manages assigned teams, training schedules, and attendance |
| **Player / Athlete** | User who owns their profile, membership status, Digital Player ID, schedules, and attendance view |
| **Public Visitor** | Unauthenticated user of the public website and QR verification page |
| **JWT** | JSON Web Token issued by the backend after Firebase login; carries user ID, email, and role |
| **QR content payload** | Structured, type-specific details registered with a QR code (e.g. Document: Recipient, Date, Subject) and displayed after successful verification |
| **Legacy QR record** | A QR code registered before content verification existed; it verifies but has no content payload |
| **Firestore** | Google NoSQL document database used for gallery metadata |
| **Cloud Storage** | Firebase/Google object storage used for gallery images and planned document uploads |
| **EF Core migration** | Versioned code change that updates the SQL Server schema |

---

*End of document. This SRS is a living document: update it whenever requirements, APIs, data models, or release scope change.*
