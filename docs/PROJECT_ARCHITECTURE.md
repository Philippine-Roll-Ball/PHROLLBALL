# Philippine Roll Ball Association (PRBA) — Project Architecture

> High-level architecture overview for stakeholders and the client.
> It explains what the system does, how the pieces fit together, and the current state of each feature. Detailed implementation details are intentionally left out.

---

## 1. Purpose

The PRBA platform is the official web presence of the **Philippine Roll Ball Association**. It serves two main audiences:

- **Public visitors** — learn about Roll Ball, meet the officers, follow events and news, browse the photo gallery, contact the association, and register as a member.
- **PRBA administrators** — sign in to an internal Admin Portal to view site overview data, browse the member directory, generate and register verification QR codes, and manage gallery images.

The platform also provides a **public QR verification page** used to confirm whether a PRBA-issued QR code is authentic.

---

## 2. System at a Glance

```mermaid
flowchart LR
    subgraph Client["Frontend (React + Vite)"]
        Public["Public Website<br/>Landing, Register, Login, Verify QR"]
        Admin["Admin Portal<br/>Dashboard, Members, QR, Gallery"]
    end

    subgraph Backend["Backend API (ASP.NET Core 8)"]
        API["REST API<br/>JWT-protected endpoints"]
        Auth["Authentication Service"]
    end

    subgraph Data["Data & Cloud Services"]
        SQL[("Azure SQL<br/>Users, Teams, Tournaments,<br/>Matches, QR Codes, News")]
        FS[("Cloud Firestore<br/>Gallery metadata")]
        Storage[("Firebase Cloud Storage<br/>Gallery images")]
    end

    Firebase["Firebase Authentication<br/>Email/Password + Google"]

    Public --> API
    Admin --> API
    Public --> Firebase
    Admin --> Firebase
    Firebase -->|ID token| Auth
    API --> Auth
    Auth -->|JWT with role| Public
    Auth -->|JWT with role| Admin
    API --> SQL
    API --> FS
    API --> Storage
```

### High-level components

| Component | Technology | Responsibility |
|---|---|---|
| Public website | React + TypeScript + Vite | Marketing/information pages, member registration, login, QR verification |
| Admin Portal | React + TypeScript + Vite | Internal management tools, restricted to the **Admin** role |
| Backend API | ASP.NET Core 8 Web API (C#) | Business logic, authentication, data access, file/QR handling |
| Primary database | Azure SQL Server via Entity Framework Core | Member accounts, teams, tournaments, matches, QR codes, news |
| Secondary datastore | Google Cloud Firestore | Gallery image metadata |
| File storage | Firebase Cloud Storage | Uploaded gallery images |
| Identity provider | Firebase Authentication | Email/password and Google sign-in |
| Hosting | Vercel (frontend), Azure Web App (backend) | Production deployment |

---

## 3. Monorepo Layout

```text
PHROLLBALL/
├─ client/                     # React + TypeScript frontend
│  ├─ public/                  # Static SEO files (robots.txt, sitemap.xml, og-image)
│  ├─ src/
│  │  ├─ assets/               # Hero, gallery, news, officer images
│  │  ├─ components/           # Landing sections, registration steps, Admin shell, UI primitives
│  │  ├─ config/               # Firebase client initialization
│  │  ├─ data/                 # Site content stats
│  │  ├─ hook/                 # Auth, forms, address, members, toast hooks
│  │  ├─ lib/                  # JWT helpers, utility functions
│  │  ├─ pages/                # Route-level pages (public + Admin)
│  │  │  └─ admintab/          # Admin portal pages
│  │  ├─ providers/            # React Query provider
│  │  ├─ services/             # API clients and Firebase-backed services
│  │  ├─ types/                # Shared TypeScript models
│  │  ├─ App.tsx               # Route definitions and providers
│  │  └─ main.tsx              # Application entry point
│  ├─ index.html               # HTML shell and SEO/Open Graph metadata
│  └─ vercel.json              # SPA rewrites for Vercel deployment
│
├─ server/                     # ASP.NET Core 8 Web API backend
│  ├─ controllers/             # REST API endpoints
│  ├─ Services/                # Business services (auth token issuance, member service)
│  ├─ Repositories/            # Data-access abstraction for members
│  ├─ Data/                    # Entity Framework DbContext
│  ├─ Models/                  # Database and Firestore entity definitions
│  ├─ DTOs/                    # Request/response data transfer objects
│  ├─ Migrations/              # EF Core database migrations
│  ├─ Program.cs               # Service registration, middleware, auth, CORS
│  ├─ appsettings.json         # Configuration (database, Firebase, JWT settings)
│  └─ .dockerfile              # Container build definition
│
├─ docs/                       # Project documentation
├─ qa-evidence/                # QA screenshots and evidence
├─ .github/workflows/          # CI/CD workflows (backend build + Azure deploy)
└─ README.md
```

---

## 4. Frontend Architecture (Client)

### 4.1 Technology stack

- **React 19** with **TypeScript**
- **Vite 7** build tool and dev server
- **React Router 7** for client-side routing
- **TanStack Query** for server-state management
- **Axios** for API communication
- **Firebase Web SDK** for authentication
- **Tailwind CSS** + **Radix UI / shadcn-style components** for styling and accessibility
- **Lucide React** for icons
- **JSZip** for bulk QR download packaging
- **select-philippines-address** for Philippine region/province/city/barangay dropdowns

### 4.2 Application shell and routing

`client/src/App.tsx` composes the global providers:

- React Query (`QueryClientProvider`)
- Tooltip provider
- Authentication context (`AuthProvider`)
- Toast notifications
- Browser router

**Route map**

| Route | Page | Access |
|---|---|---|
| `/` | Landing page | Public |
| `/login` | Login (email/password, Google, password reset) | Public |
| `/register` | Four-step member registration | Public |
| `/verify` | QR verification result page | Public |
| `/unauthorized` | Access-denied page | Public |
| `/admin` | Admin Dashboard | Admin only |
| `/admin/members` | Member directory (demo data) | Admin only |
| `/admin/generate-qr` | QR generation and registration | Admin only |
| `/admin/gallery` | Gallery upload/delete management | Admin only |
| `/admin/*` | Redirects to `/admin` | Admin only |
| `*` | 404 Not Found | Public |

**Route protection**

- `ProtectedRoute` checks authentication and role from the auth context.
- Unauthenticated visitors are redirected to `/login`.
- Signed-in users without the `Admin` role are redirected to `/unauthorized`.
- Admin routes additionally render inside the shared `AdminLayout` (sidebar + header shell).

### 4.3 Public website

The landing page (`pages/LandingPage.tsx`) is composed of independent sections:

| Section | Purpose | Content source |
|---|---|---|
| Header | Anchor navigation, responsive mobile menu, Login button | Static configuration |
| Hero | Rotating image carousel with pause/play, CTAs, YouTube link | Static configuration + local assets |
| About | Explains Roll Ball, key facts, and sport stats | Static content |
| Officers | President feature plus officer profiles | Static content + local images |
| Events | Upcoming/past event cards with date-based status and show more/less | Static content + local images |
| Gallery | Image grid with accessible lightbox (keyboard navigation) | Local assets |
| News | News article cards with show more/less | Static content + local images |
| Contact | Email links, Facebook link, location, embedded map | Static content |
| Footer | Brand info, section links, social/email links | Static content |

> **Current state:** all public landing content (events, news, gallery, officers) is curated in the frontend as static data and assets. It does not yet read from the backend database or gallery storage.

### 4.4 Authentication flow (client)

1. User signs in with email/password or Google through **Firebase Authentication**.
2. Firebase returns an **ID token**.
3. The client sends the ID token to `POST /api/auth/login`.
4. The backend verifies the token with Firebase Admin and returns a **PRBA-issued JWT** containing the user's role.
5. The client decodes the JWT (`lib/jwt.ts`), stores it (`jwtToken`, `userRole` in `localStorage`), and updates the auth context.
6. Every API request automatically includes `Authorization: Bearer <token>` via an Axios request interceptor.
7. A `401 Unauthorized` response clears the stored session and redirects to `/login`.
8. `AuthProvider` validates token structure, role, and expiry on load, syncs across tabs, and periodically expires stale sessions (backend tokens last 2 hours).

**Password reset** is handled directly through Firebase Authentication from the Login page.

> **Current state:** the registration flow creates the Firebase account, saves member details through `POST /api/user/register`, and attempts an automatic login, but does not yet redirect or persist the new session after registration. The app also stores JWTs in `localStorage`, which is a known future hardening item.

### 4.5 Member registration

A four-step form (`pages/Register.tsx`) collects:

1. Personal details (name, birth date, contact, nationality, sex, education, occupation)
2. Philippine address (region → province → city → barangay cascading dropdowns)
3. Role selection
4. Account credentials (email/password/confirm)

The client derives the full address string and sends the profile data to the backend after creating the Firebase account.

### 4.6 QR verification (public)

The `/verify` page reads `type`, `data`, and `token` from the URL query string and calls the public backend verification endpoint. It renders one of four states: loading, valid, invalid, or system error.

### 4.7 Admin Portal

The Admin Portal uses a shared `AdminLayout`:

- Responsive off-canvas sidebar on smaller screens with overlay, Escape-to-close, focus trapping, and focus restoration.
- Header with page title/subtitle, notifications popover, and the signed-in administrator's identity decoded from the JWT.
- Page titles are set per route and `noindex, nofollow` is applied while in Admin.
- Navigation includes **Dashboard**, **Members**, **Generate QR**, and **Gallery**, plus **Sign Out**.

| Admin page | Current capability | Data source |
|---|---|---|
| Dashboard | Content overview cards, status notice, quick links | Static site counts (`SITE_STATS`) and demo member status |
| Members | Searchable/filterable member directory | Clearly labeled **demo records** |
| Generate QR | Single and bulk QR generation, preview, download (ZIP for bulk), register with backend | QR image service + backend QR endpoints |
| Gallery | List gallery images, upload new images, select and bulk delete, error/retry states | Backend gallery endpoints (Firestore + Cloud Storage) |

**Hidden / unfinished modules:** Events, News, and Settings management screens exist in the codebase as placeholders but are not routed or shown in navigation. Any `/admin/*` path outside the active routes redirects to `/admin`. The Dashboard includes an on-screen notice explaining this.

> **Current state:** the public gallery is still driven by bundled frontend assets, while the Admin gallery reads and writes the Firestore-backed gallery service. The two are not yet unified. The Members directory is demo data until a member-list API is connected.

### 4.8 Frontend services and shared modules

| Module | Responsibility |
|---|---|
| `services/apiClient.ts` | Configured Axios instance, JWT injection, global 401 handling |
| `services/userService.ts` | Firebase registration, email/Google login, password reset, backend token exchange |
| `services/galleryService.ts` | Gallery list/upload/delete API calls |
| `services/memberService.ts` | Placeholder member fetch (mock data, not yet wired to API) |
| `services/apiService.ts`, `testService.ts` | Legacy/experimental API helpers |
| `hook/useAuth.tsx` | Session state, role, user identity, sign-out, expiry handling |
| `hook/utilizeUser.ts` | Registration mutation and login hooks with friendly error messages |
| `hook/useRegion.tsx` | Cascading Philippine address selector logic |
| `hook/usePersonalDetails.ts` | Age calculation from birth date |
| `hook/useMembers.tsx` | Member-fetch hook (currently unused by the demo directory page) |
| `lib/jwt.ts` | JWT decoding, expiry checks, role/email/name extraction, initials |
| `components/admin.tsx` | Admin sidebar navigation and Sign Out |
| `components/GalleryAdmin.tsx` | Unused legacy gallery component |
| `data/siteStats.ts` | Publishes public content counts shown on the Dashboard |

### 4.9 Styling and accessibility

- Tailwind CSS with a custom theme using Philippine-inspired colors (blue, red, gold), plus display/body fonts.
- Reusable UI primitives under `components/ui` (button, tooltip, toast, table, sonner).
- Accessibility measures across the app include semantic landmarks, skip/scroll offsets, visible focus styles, labeled form controls, keyboard-operable menus/carousel/lightbox/sidebar, ARIA attributes, and contrast-compliant muted text.

### 4.10 SEO and static assets

- `client/index.html` defines PRBA title, description, canonical URL, Open Graph and Twitter card metadata.
- `client/public/` contains `robots.txt`, `sitemap.xml`, and `og-image.jpg`.
- `client/vercel.json` rewrites SPA routes to `index.html` while preserving crawler files and static assets.
- Admin pages are excluded from indexing via `noindex, nofollow`.

---

## 5. Backend Architecture (Server)

### 5.1 Technology stack

- **ASP.NET Core 8 Web API** (C#)
- **Entity Framework Core 8** with **SQL Server**
- **Firebase Admin SDK** for ID-token verification
- **Google Cloud Firestore** for gallery metadata
- **Google Cloud Storage** for gallery objects
- **JWT Bearer authentication** with role claims
- **Swagger/OpenAPI** for API exploration
- **Mapster** for DTO → entity mapping
- **ASP.NET Core Rate Limiting** for the health endpoint

### 5.2 Layered structure

```mermaid
flowchart TD
    HTTP["HTTP Request"] --> MW["Middleware<br/>CORS → Authentication → Authorization → Rate Limiter"]
    MW --> C["Controllers<br/>REST endpoints"]
    C --> S["Services<br/>AuthenticationService, MemberService"]
    C --> EF["AppDbContext (EF Core)"]
    C --> FC["FirestoreDb"]
    C --> GS["Cloud Storage Client"]
    S --> R["Repositories<br/>IMemberRepository → MemberRepository"]
    R --> EF
    S --> DTO["DTOs"]
    EF --> SQL[("Azure SQL Server")]
    FC --> FDB[("Cloud Firestore")]
    GS --> BUCKET[("Firebase Cloud Storage")]
```

**Notable design points**

- Controllers handle many simple CRUD operations directly through `AppDbContext`.
- The member feature follows a fuller **Controller → Service → Repository → DbContext** pattern with interfaces.
- `AuthenticationService` issues application JWTs after Firebase authentication succeeds.
- Firestore and Cloud Storage are registered as singletons and used by the gallery controller.
- No automated test project is currently present; verification has been manual/build-based.

### 5.3 Startup and middleware pipeline

`server/Program.cs` configures:

1. **SQL Server DbContext** with retry-on-failure and command timeout.
2. **Fixed-window rate limiter** (`HealthCheckLimit`: 5 requests per minute) applied to the health check.
3. **Firebase Admin credentials** loaded from inline JSON or a configured key file.
4. **Firestore** and **Cloud Storage** clients from the same Google credential.
5. **JWT Bearer authentication** validating issuer, audience, lifetime, signing key, and role claim type.
6. **CORS policy** allowing the local development origins and the production Vercel frontend.
7. **Swagger UI** enabled.
8. **Authentication, Authorization, and Rate Limiter** middleware.
9. Controller routing plus a protected `/health` endpoint requiring a configured `X-Ping-Secret` header.

### 5.4 Security model

- **Firebase Authentication** handles user sign-in and identity proof.
- The backend **verifies the Firebase ID token** before issuing its own JWT.
- The application JWT contains subject (user ID), email, role, unique token ID, issuer, audience, and a 2-hour expiry.
- Endpoints can require authenticated users and specific roles using `[Authorize(Roles = "Admin")]`.
- Currently, **Admin** protection is applied to gallery write operations and QR registration endpoints.
- QR verification and gallery image listing are intentionally public.
- The public `/health` endpoint requires a shared secret header and is rate-limited.

> **Current state / gaps:** several management endpoints (role assignment, news write operations, tournament write operations, user registration) do not yet have role-based authorization attributes. `UserController.Register` trusts the submitted Firebase UID and profile data, so it should be hardened before broader production use. Secrets currently live in `appsettings.json` and should be moved to secure deployment secrets/environment variables. These are recommended follow-up items, not completed features.

### 5.5 Data model (SQL Server)

#### User hierarchy (table-per-hierarchy)

`User` is an abstract base entity mapped to a single `Users` table with a `Role` discriminator:

- **Player** — role `Player`
- **Coach** — role `Coach`
- **Admin** — role `Admin`

Common user fields include: user ID (Firebase UID), email, contact number, name parts, full name (derived), birth date, address, sex, educational attainment, profile image URL, nationality, occupation, other sports, role, registration date, and optional team assignment.

#### Domain entities

| Entity | Purpose | Key relationships |
|---|---|---|
| `Team` | Roll Ball team | One coach, many players, many match entries, many tournament entries |
| `Match` | A game between teams | Many `MatchTeam` rows (team + score) |
| `MatchTeam` | Match–team junction with score | Match + Team |
| `Tournament` | Tournament/event record | Many `TournamentTeam` rows |
| `TournamentTeam` | Tournament–team junction with standing | Tournament + Team |
| `QrCode` | Registered verification QR record | Stores entity type, data value, security token, creator email |
| `News` | News article entity | Headline, body, created/updated timestamps |

Entity Framework migrations create the SQL tables for Admins, Users, Teams, Matches, MatchTeams, Tournaments, TournamentTeams, and QrCodes. A `News` entity and `DbSet` exist in code, but the current migration snapshot does not include a News table; the `CoachController` is also an empty placeholder.

#### Gallery data (Firestore + Cloud Storage)

Gallery images are not stored in SQL. Each gallery document in the `gallery_images` collection contains:

- `image_url` — public Firebase Storage URL
- `storage_path` — object path in Cloud Storage
- `uploaded_by` — uploader label
- `uploaded_at` — Firestore timestamp
- `byte_size` — file size
- `mime_type` — content type

Uploaded files are stored under `gallery/<guid><extension>` in the configured Firebase Storage bucket.

### 5.6 API overview

| Area | Method & Route | Auth | Purpose |
|---|---|---|---|
| Auth | `POST /api/auth/login` | Public (Firebase ID token in body) | Verify Firebase ID token, look up user, issue PRBA JWT |
| User | `POST /api/user/register` | Public | Create Player/Coach account from registration form |
| Member | `GET /api/member/{id}` | Public | Fetch a member by ID |
| Role | `PUT /api/role/assign` | Public (needs hardening) | Assign a role to a user |
| News | `GET /api/news` | Public | List news |
| News | `GET /api/news/{id}` | Public | Get one news item |
| News | `POST /api/news/create` | Public (needs hardening) | Create news |
| News | `PATCH /api/news/update/{id}` | Public (needs hardening) | Update news |
| News | `DELETE /api/news/delete/{id}` | Public (needs hardening) | Delete news |
| Tournament | `GET /api/tournament/all` | Public | List tournaments |
| Tournament | `POST /api/tournament/create` | Public (needs hardening) | Create tournament |
| Tournament | `PATCH /api/tournament/update/{id}` | Public (needs hardening) | Update tournament |
| Tournament | `DELETE /api/tournament/delete/{id}` | Public (needs hardening) | Delete tournament |
| Gallery | `GET /api/gallery/a` | Public | List gallery images from Firestore |
| Gallery | `POST /api/gallery/upload` | **Admin** | Upload one or more images to Storage and record metadata |
| Gallery | `POST /api/gallery/delete-bulk` | **Admin** | Delete selected images from Storage and Firestore |
| QR | `POST /api/qr/register` | **Admin** | Register a single QR code |
| QR | `POST /api/qr/register-bulk` | **Admin** | Register up to 500 QR codes with duplicate checks/transaction |
| QR | `GET /api/qr/verify` | Public | Verify a QR code by entity type, data, and token |
| Test | `GET /api/test` | Public | Development connectivity check |
| Health | `GET /health` | Shared secret header | Health check with rate limiting |
| Docs | `/swagger` | Public (development) | Interactive API documentation |

### 5.7 Key backend workflows

**Login and role issuance**

```mermaid
sequenceDiagram
    participant U as User
    participant C as React Client
    participant F as Firebase Auth
    participant A as AuthController
    participant S as AuthenticationService
    participant DB as SQL Users

    U->>C: Enter credentials / choose Google
    C->>F: Authenticate
    F-->>C: Firebase ID token
    C->>A: POST /api/auth/login { firebaseUserToken }
    A->>F: Verify ID token
    A->>DB: Find user by verified email
    DB-->>A: User record with role
    A->>S: IssueJwt(userId, email, role)
    S-->>A: Signed JWT (2h expiry)
    A-->>C: { token }
    C->>C: Decode role, store session, redirect (Admin → /admin, others → /)
```

**QR generation and verification**

1. An Admin selects an entity type (member, player, coach, team, event, document, certificate).
2. For single mode, the client generates a random security token and builds a verification URL pointing to `/verify`.
3. For bulk mode, the client builds IDs from a pattern/range and generates items with tokens.
4. A QR image is produced through a third-party QR image service (`api.qrserver.com`).
5. After optional registration into SQL via `POST /api/qr/register` or `/register-bulk`, the Admin can download the QR image(s), including a ZIP for bulk.
6. Anyone scanning the code opens `/verify?type=...&data=...&token=...`; the frontend calls `GET /api/qr/verify`, and the backend checks that the data/token pair exists in the `Qrcodes` table.

**Gallery management**

1. Admin page loads images via `GET /api/gallery/a`.
2. Upload sends multipart form data to `POST /api/gallery/upload`.
3. Backend stores each file in Cloud Storage, builds its public URL, and writes metadata to Firestore.
4. Bulk delete sends Firestore document IDs to `POST /api/gallery/delete-bulk`; the backend deletes the Storage object and Firestore document.

---

## 6. Deployment and Operations

### Environments

| Environment | Frontend | Backend |
|---|---|---|
| Local development | Vite dev server on port `8080` | ASP.NET Core (`http://localhost:5079` or HTTPS profile), Swagger enabled |
| Production | Vercel (`https://phrollball.vercel.app`), SPA rewrites | Azure Web App `prbf`, SQL Server on Azure, Firebase/Firestore/Cloud Storage |

### Configuration

**Frontend (`client/.env.local`)** — public Vite variables only (names shown, values omitted):

- `VITE_API_URL` — backend API base URL
- `VITE_CLIENT_URL` — public site base URL used in QR verification links
- `VITE_FIREBASE_API_KEY`
- `VITE_FIREBASE_AUTH_DOMAIN`
- `VITE_FIREBASE_PROJECT_ID`
- `VITE_FIREBASE_STORAGE_BUCKET`
- `VITE_FIREBASE_MESSAGING_SENDER_ID`
- `VITE_FIREBASE_APP_ID`
- `VITE_FIREBASE_MEASUREMENT_ID`

**Backend (`server/appsettings.json`)** — configuration sections:

- `ConnectionStrings:DefaultConnection` — Azure SQL connection
- `Firebase:AdminKeyPath` — Firebase service account credential (file path or inline JSON)
- `Firebase:ProjectId` — Firestore project
- `Jwt:Key`, `Jwt:Issuer`, `Jwt:Audience` — JWT signing and validation
- `PING_SECRET` — shared secret for `/health`

> Configuration values are intentionally not reproduced in this document. Move production secrets into environment variables or a secret manager.

### CI/CD and containers

- **`.github/workflows/azure-functions-app-dotnet.yml`** — restores and builds the backend on pushes/PRs touching `server/**`.
- **`.github/workflows/deploy-backend-yml`** — on pushes to `main` under `server/**` (or manual dispatch), builds, publishes, and deploys to the Azure Web App using a publish profile secret.
- **`server/.dockerfile`** — multi-stage .NET 8 SDK build/runtime image exposing port `8080`, suitable for container hosting.
- **`client/vercel.json`** — serves the SPA while allowing crawler files and static assets through.

---

## 7. Local Development Quick Start

### Frontend

```bash
cd client
npm install
npm run dev      # http://localhost:8080
npm run build    # type-check + production build
npm run lint     # ESLint
```

### Backend

```bash
cd server
dotnet restore
dotnet run       # Swagger opens at /swagger (see launchSettings.json for ports)
```

Ensure the backend `appsettings` credentials point to valid Firebase/SQL resources for authenticated and data-backed features.

---

## 8. Current State, Limitations, and Roadmap

### What works today

- Public landing website with responsive navigation, hero carousel, officers, events, gallery lightbox, news, contact, and footer.
- Firebase email/password and Google login with backend-issued JWT including role.
- Client-side route protection and session expiry; server-side Admin authorization for gallery writes and QR registration.
- Admin portal with responsive sidebar, identity display, notifications panel, Dashboard, demo Members directory, QR generator/registration, and Gallery management.
- Public QR verification page.
- SEO metadata, crawler files, and SPA rewrite configuration.
- EF Core schema and migrations for core sports entities; Firestore/Storage integration for gallery.

### Known gaps and recommended next steps

| Area | Current state | Recommended next step |
|---|---|---|
| Public content management | Landing events, news, officers, and gallery are static frontend content | Connect landing sections to backend APIs or a CMS |
| Admin Events / News / Settings | Placeholder screens; hidden and redirected | Implement backend + UI, then re-enable navigation |
| Member directory | Admin Members page uses demo records; `memberService` is mocked | Expose a paginated, authorized member-list endpoint and connect the UI |
| Gallery consistency | Public gallery is bundled assets; Admin gallery uses Firestore/Storage | Unify the public gallery with the stored gallery data |
| Registration completion | Account is created but post-registration session/navigation is incomplete | Persist session and redirect appropriately; add validation feedback |
| API authorization | News, tournament, role, and user-registration write endpoints are not role-protected | Add proper `[Authorize]` rules and server-side validation |
| News table | Entity exists but is missing from current migration snapshot | Add and apply an EF Core migration |
| Secrets management | Sensitive values live in `appsettings.json` | Move to environment variables/secret store and rotate exposed credentials |
| QR image generation | Relies on third-party QR image API | Consider self-hosted/local QR generation for reliability/privacy |
| JWT storage | Tokens stored in `localStorage` | Evaluate secure cookie or in-memory strategy as hardening |
| Automated testing | No automated test suite | Add unit/integration and end-to-end tests, especially for auth and Admin flows |

---

## 9. Glossary

| Term | Meaning |
|---|---|
| **PRBA** | Philippine Roll Ball Association |
| **Roll Ball** | Fast-paced team sport combining skating, handball, and basketball elements |
| **JWT** | JSON Web Token issued by the backend after Firebase login; carries user ID, email, and role |
| **Role** | User type: `Player`, `Coach`, or `Admin` |
| **Admin Portal** | Protected management interface under `/admin` |
| **QR verification** | Public page that validates a QR code's entity data and security token |
| **Firestore** | Google NoSQL document database used for gallery metadata |
| **Cloud Storage** | Firebase/Google object storage used for gallery image files |

---

*Document generated from the current `client/` and `server/` source code. Update this file whenever routes, data flows, or major features change.*
