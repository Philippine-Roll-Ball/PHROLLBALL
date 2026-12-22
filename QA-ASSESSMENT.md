# QA Assessment — Philippine Roll Ball Association

**Application under test:** https://phrollball.vercel.app  
**Assessment date:** 22 December 2026  
**Assessor role:** Quality Assurance Engineer  
**Test account used:** `charlesbernard.balaguer.041504@gmail.com` (Admin)

---

## 1. Executive Summary

The public landing page is visually polished, content-rich, and generally stable: all 33 images loaded after a full scroll, no console errors occurred, anchor navigation worked for most sections (except "About"), and the mobile menu worked at 390 px width. However, several public-facing controls and links are broken or misleading, and the page has accessibility, SEO metadata, and content-accuracy issues.

The Admin panel is **not production-ready**. The most serious issue is that **`/admin` and all Admin sub-routes are accessible without logging in**, and **Sign Out clears local storage but does not leave or protect the Admin area**. In addition, the Admin panel displays hard-coded placeholder data and a different user identity ("Alex Johnson – Training Manager") than the authenticated account. Three of the seven Admin modules are empty placeholders, the Gallery module fails with a backend 500 + CORS error, Members filters are non-functional and show duplicate dummy rows, and Admin navigation is completely inaccessible below the `lg` breakpoint because the off-canvas sidebar has no visible open button.

### Overall verdict

**Not ready for release.** Authentication/authorization and incomplete Admin modules are release blockers.

### Lighthouse summary

| Area | Accessibility | Best Practices | SEO | Key failures |
|---|---:|---:|---:|---|
| Landing page (`/`) | **89** | **100** | **83** | Contrast, unnamed footer links, carousel dot target size, invalid `robots.txt` |
| Admin dashboard (`/admin`) | **90** | **100** | **80** | Unnamed hamburger/close button, green-badge contrast, invalid `robots.txt` |

### Issue counts by severity

| Severity | Count | Summary |
|---|---:|---|
| Critical | 1 | Admin authentication/authorization bypass and ineffective Sign Out |
| High | 7 | Dead hero CTAs; broken About/footer links; silent login failure; mock Admin identity/data; empty Admin modules; Gallery backend failure; Admin navigation missing at <1024 px |
| Medium | 11 | Tablet header crowding, carousel accessibility, SEO/template metadata, non-interactive cards, mobile page length, login recovery/labels, Admin filters, dead notifications, Admin contrast, Admin metadata |
| Low | 6 | Stale "UPCOMING" labels, copy/typos, branding inconsistency, performance-heavy images, JWT localStorage, QR third-party dependency/unverified registration |

---

## 2. Scope, Environment, and Method

### Environment

- Browser: in-app Chromium browser via OpenCode desktop Review pane.
- Primary viewport: **912 × 670 CSS px** (897 px layout width after scrollbar), DPR 1.25.
- Responsive checks: same-origin responsive preview frames at **390 px** (mobile) and **1280 px** (Admin desktop sidebar check). These are CSS/responsive layout checks, not physical-device tests.
- Session state: clean for initial landing and unauthenticated Admin checks; authenticated session created through the real login form.

### Tested flow

1. Landing page: data capture, all sections, nav anchors, carousel (all 3 slides + dot controls), hero CTAs, links, images, contact/map, footer, viewport/responsive checks, console, network, Lighthouse.
2. Auth: unauthenticated `/admin` access, login page validation, invalid credentials, valid login, storage/token inspection, registration page inspection (step 1 only).
3. Admin: Dashboard, Members (incl. filters), Events, Generate QR (Single + Bulk preview), Gallery, News, Settings, Notifications, Sign Out, direct access after Sign Out, responsive checks, Lighthouse.
4. Public page full-scroll image check and image-payload inspection.

### Deliberately not executed (to avoid production side effects)

- Clicking **Register to Database / Register All to Database** in Generate QR.
- Uploading a file to Admin Gallery.
- Submitting the registration wizard to create an account.
- Completing Google OAuth login.
- Creating, editing, or deleting production records (no such controls exist in the current Admin UI).

---

## 3. Landing Page — Data Inventory

**URL:** https://phrollball.vercel.app/  
**Document title:** `Philippine Rollball Federation`  
**Page height at 897 px width:** 10,248 px  
**Images:** 33 `<img>` elements total (including header/footer logos); 0 missing `alt`; all 33 loaded after scrolling.

### 3.1 Metadata observed

| Item | Value |
|---|---|
| Meta description | `Lovable Generated Project` |
| Author | `Lovable` |
| Open Graph title | `Philippine Rollball Federation` |
| Open Graph description | `Lovable Generated Project` |
| Open Graph / Twitter image | `https://lovable.dev/opengraph-image-p98pqg.png` |
| Twitter site | `@Lovable` |
| Favicon | `/PRBALOGO.svg` |
| `robots.txt` | Returns HTTP 200 `text/html` (the SPA HTML shell), not a robots file |
| `sitemap.xml` | Returns HTTP 200 `text/html` (the SPA HTML shell), not XML |

### 3.2 Header and navigation

- Fixed header with logo and wordmark **"Philippine Roll Ball Association"** (wraps to two lines at 912 px).
- Desktop/tablet nav links: `Home (#home)`, `About (#about)`, `Officers (#officers)`, `Events (#events)`, `Gallery (#gallery)`, `News (#news)`, `Contact (#contact)`.
- CTA: `Login` link → `/login`.
- At 390 px, nav collapses to a hamburger button (`aria-label="Toggle menu"`) and an overlay menu containing all links + Login. Menu opens/closes correctly.
- **No horizontal overflow** was detected at 390 px or 912 px.

### 3.3 Hero carousel (`#home`)

The hero auto-advances every ~4.5 seconds (observed 4.57 s between changes) across three slides. Each slide has the same two CTAs: **Get Started** and **Watch Video**. Dot controls (3) and previous/next arrows are present and update the active slide correctly.

| Slide | Eyebrow | Heading | Body copy | Background |
|---:|---|---|---|---|
| 1 | `ASSOCIATION EST. 2018` | `PHILIPPINE ROLL BALL Association` | "Experience the thrill of rollball – where speed, skill, and teamwork meet on wheels. Join the fastest growing sport in the Philippines." | Team/group outdoor photo |
| 2 | `50+ EVENTS YEARLY` | `JOIN THE MOVEMENT TODAY` | "Be part of over 500 active players across 17 regions. Train with the best coaches and compete in national tournaments." | Action photo at a goal |
| 3 | `INTERNATIONAL RECOGNITION` | `COMPETE EXCEL CHAMPION` | "From grassroots to elite level competition. Represent the Philippines in international rollball championships." | Team huddle/celebration photo |

### 3.4 "What is Roll Ball?" (`#rollball`)

- Two paragraphs explaining the sport: invented in India in 2003; combines handball, basketball, and roller skating; quad skates; throwing a specialized ball into the opponent's goal.
- Four fact cards:
  - **30 Minutes** — Three periods of 10 minutes
  - **6 Players** — Per team on the court
  - **Goal Based** — Score into opponent's goal
  - **Quad Skates** — Speed and agility on wheels
- Four statistics:
  - **60+** Countries Playing
  - **2003** Year Founded
  - **12** Players Per Team
  - **IRBF** Governing Body

### 3.5 Officers (`#officers`)

| Officer | Role | Notes |
|---|---|---|
| Antonio T. Ortega | President & Executive Director, PRBA | Photo loaded |
| Dr. Julius Sison, PhD | PRBA Secretary General & President, Lingayen Roll Ball Association | Photo loaded |
| Jamir Vincent Hipos | President, Coron Roll Ball Association | Photo loaded |
| Jayson Señeres | President, United Reborn Skaters Roll Ball Association | Photo loaded |
| Jefferson Joven Señeres | OIC, Cainta Roll Ball Association | **No portrait image**; generic user silhouette displayed |
| Mark Ken Relucano | President, Bicol Roll Ball Association | Photo loaded |

All cards are static (no links/buttons). Some descriptions repeat the same boilerplate ("Champions Roll Ball initiatives and community engagement for…").

### 3.6 Tournaments & Events (`#events`)

Six static cards, 2 labeled `UPCOMING` and 4 labeled `RECENT`. **No card is clickable.**

| Status label | Date shown | Title | Location shown | Excerpt / note |
|---|---|---|---|---|
| UPCOMING | OCT 23–24, 2026 | PRBA National Games (Tentative) | Coron, Palawan | Hosted by Coron Roll Ball Association |
| UPCOMING | SEP 18–20, 2026 | Coaching for Coaches | Quezon City | "PRBA will held a sports seminar…" |
| RECENT | JUN 27, 2026 | Luzon Roll Ball Friendship Cup 2026 | Silvina, Quezon City | Excerpt says teams "converge in **Pasig**" |
| RECENT | JUN 15, 2026 | First Luzon Roll Ball Cup — Opening Rounds | Metro Manila, Philippines | Opening rounds recap |
| RECENT | DEC 23, 2025 | 7th Roll Ball World Cup | Dubai, UAE | Team Philippines representation |
| RECENT | SEPTEMBER 10, 17, 24, 2026 | PRBA Tryouts | Quezon City | Says tryouts/camp ahead of the **7th** Roll Ball World Cup |

**Data accuracy:** as of 22 Dec 2026, the two events labeled `UPCOMING` (Oct 23–24, 2026 and Sep 18–20, 2026) are already in the past.

### 3.7 Gallery (`#gallery`)

- Heading: **Moments on Wheels** — "Capturing the heart and soul of Philippine Roll Ball."
- 9 masonry-style images, all loaded, all with alt text:
  - Athlete scoring a goal
  - Philippine Roll Ball team
  - Team representing at the World Cup in Dubai
  - Youth training session
  - Coach briefing the team
  - Coron Roll Ball skaters
  - Team celebrating together
  - Athlete handling the roll ball
  - Roll Ball community moment
- **Static gallery:** no links, buttons, lightbox, captions, or keyboard interaction.
- Image reuse: `coron_skaters` (Events + News), `tog` (Events + Gallery), and `dubai` (Gallery + News) are reused in multiple sections.

### 3.8 Latest News (`#news`)

Eleven static article cards with image, date, title, and excerpt. **No card is clickable.** Titles observed:

1. Luzon Roll Ball Friendship Cup, Featured on PTV Sports — JUL 03, 2026
2. Philippine Sports Commission (PSC) Awarding — JUN 18, 2026
3. Courtesy Call with PSC Executive Director — JUN 18, 2026
4. First Luzon Roll Ball Cup Opened! — JUN 15, 2026
5. MOA Signing Silvina Court — JUN 2, 2026
6. Lingayen Roll Ball Unlocked! — MAY 7, 2026
7. Palawan Roll Ball Association Unlocked! — APR 1, 2026
8. 7th Roll ball World CUP at Dubai, UAE — DEC 23, 2025
9. Philippine Roll Ball Association, Featured on Larong Pinoy — SEP 14, 2025
10. National Team Training Camp kicks off in Doña Petrona, Quezon city — OCT 24, 2024
11. PRBA, featured in official Philippine TV Program AHA — SEP 20, 2023

### 3.9 Contact (`#contact`)

- Heading: **Contact Us** — "Reach out to PRBA for partnerships, events, or general inquiries."
- Three info cards:
  - **Email:** `phil.rollball.fed.021023@gmail.com`, `rollball.pilipinas0525@gmail.com`
  - **Phone:** `+63 912 345 6789`
  - **Location:** Metro Manila, Philippines
- Google Maps embed present with title `PRBA Location Map` (coordinates `14.702275,121.471471`).
- **No contact form exists.** Emails and phone are plain text, not `mailto:` / `tel:` links. Phone number uses a sequential digit pattern and appears to be placeholder data.

### 3.10 Footer

- Brand blurb + copyright: `© 2026 Philippine Rollball Federation. All rights reserved.`
- 3 icon-only links: Facebook, YouTube, email (`mailto:info@philippinerollball.org`).
- 14 text links across **Association**, **Programs**, and **Resources** plus **Privacy Policy** and **Terms of Service**.
- Link behavior:
  - `About Us` → `#about` — **broken** (no element with `id="about"` on the page; the section uses `id="rollball"`).
  - 13 links use `href="#"` placeholders: Our Team, History, Partners, Youth Development, Coach Training, School Programs, Community Outreach, Rules & Regulations, Equipment Guide, Training Materials, FAQs, Privacy Policy, Terms of Service.
  - The icon-only email link points to `info@philippinerollball.org`, which is **not** one of the emails shown in the Contact section.

---

## 4. Landing Page — UI/UX Assessment

### Strengths

- Strong visual hierarchy: dark hero with gold accents, consistent navy/gold/white brand palette, bold condensed display headings, readable body typography.
- Good section rhythm: clear white/muted background alternation, generous spacing, consistent card radius/borders, cohesive iconography.
- Content breadth: officers, events, gallery, news, and contact are all present on one discoverable landing page.
- Mobile treatment is clean: 390 px layout has no horizontal overflow; mobile menu overlay is readable and includes a prominent Login button.
- Images have descriptive alt text; no failed images or console errors on load/full scroll.
- Most section anchors scroll so the target section starts directly below the fixed header.

### Landing issues

| ID | Severity | Finding | Evidence / Impact | Recommendation |
|---|---|---|---|---|
| L-01 | **High** | Hero CTAs **Get Started** and **Watch Video** do nothing. | Clicked via real browser refs and DOM: URL, hash, scroll position, dialogs, iframes, and window count were unchanged; no modal or video opened. | Wire Get Started to a real destination (e.g., About/Contact/Register) and Watch Video to a modal or external video; remove buttons if not implemented. |
| L-02 | **High** | Broken/placeholder navigation and footer links. | `About` and `About Us` point to `#about`, but the section id is `rollball` (no `#about` element). 13 footer links are `href="#"`. "View All" for Events/News points back to `#events`/`#news`, so it reveals no additional content. | Rename section id or link to `#rollball`; replace `#` placeholders with real routes or render them as non-link text; implement dedicated Events/News listing pages or rename "View All". |
| L-03 | **Medium** | Tablet header is crowded; Contact link collides with Login. | At 912 px: Contact link right edge = 811.36 px and Login button begins at 811.36 px; screenshot shows Contact visibly clipped/overlapped by the Login button. Logo wraps to two lines. Desktop nav is shown from `md` (768 px) while there is insufficient horizontal room. | Increase header breakpoint for the full nav, reduce nav gap/logo width, or switch to hamburger below ~1024 px; test 768–1024 px widths. |
| L-04 | **Medium** | Auto-rotating hero has no pause/play control and undersized dot targets. | Carousel advances ~every 4.5 s indefinitely; no pause button. Dots are 12 × 6 px with 8 px gaps; Lighthouse flags insufficient target size (safe clickable space 16 px < 24 px). | Add pause/play and pause on hover/focus; enlarge dot hit areas (e.g., 24–44 px button with visual indicator inside). |
| L-05 | **Medium** | Accessibility audit failures (score 0.89). | Lighthouse: contrast failure (4.28:1) on two muted 18 px subtitle paragraphs; 3 footer icon links have no accessible name; carousel dots too small. | Darken muted text to ≥4.5:1; add `aria-label` to Facebook/YouTube/email icon links; enlarge carousel controls. |
| L-06 | **Medium** | Template SEO metadata and missing crawler files. | Meta description and OG/Twitter descriptions are "Lovable Generated Project"; OG/Twitter image is the Lovable default; author is "Lovable"; `robots.txt` and `sitemap.xml` return the SPA HTML with HTTP 200. Lighthouse SEO 83 with 25 `robots.txt` syntax errors. | Replace all Lovable/TODO metadata with PRBA-specific copy and image; add real `robots.txt` and `sitemap.xml`; configure SPA rewrites so crawler files are not swallowed. |
| L-07 | **Medium** | Cards and gallery are non-interactive; no real contact channel. | Events (6), Gallery (9), News (11) have 0 links/buttons inside; gallery has no lightbox; contact has no form and email/phone are not clickable. "View All" adds no content. | Make cards/links open detail views or remove affordances; add mailto/tel links and optionally a contact form; implement gallery lightbox. |
| L-08 | **Medium** | Mobile page is extremely long with no filtering/collapse. | 390 px preview document height = 16,514 px; all 6 events, 9 gallery items, and 11 news cards render in full. There is no back-to-top or "show more". | Add pagination/load-more/collapse for News and Events; consider back-to-top control. |
| L-09 | **Low** | Event data is stale/misleading. | On 22 Dec 2026, Oct 23–24, 2026 and Sep 18–20, 2026 events are still labeled `UPCOMING`; `PRBA Tryouts` (Sep 2026) says "ahead of the 7TH Roll Ball World Cup" though the 7th World Cup shown as Dec 2025. | Drive status labels from dates or update content; correct event description. |
| L-10 | **Low** | Copy/content inconsistencies and typos. | "Silvina, Quezon City" card says teams converge in **Pasig**; "PRBA will **held**"; "**succesfully** signed"; "Roll Ball" vs "Rollball" vs "Roll ball"; "6 Players per team on court" vs "12 Players Per Team" without explaining roster vs on-court; same generic bio sentence repeated for several officers. | Editorial review; standardize organization/sport name; clarify player counts; correct grammar/typos and location. |
| L-11 | **Low** | Branding/metadata naming inconsistency. | Page title and copyright use "Philippine **Rollball Federation**"; header/footer brand and content use "Philippine **Roll Ball Association**"; login says "Philippine Rollball Federation"; registration says "Join the Roll Ball Federation". | Standardize official name and abbreviation (PRBA) across site, auth pages, Admin, metadata, and legal text. |
| L-12 | **Low** | Heavy image payload for small displays. | At initial load, `seneres` PNG is ~905 KB for a 128 px avatar; `hipos2` PNG ~273 KB; hero JPGs are ~762 KB, ~304 KB, and ~282 KB. At least ~3.0 MB decoded across 16 recorded resources before full-page lazy loading. | Convert portraits to WebP/AVIF and resize to display dimensions; serve responsive `srcset`; compress hero images. |

### Selected landing evidence

![Landing hero](qa-evidence/landing-hero.jpg)
![Landing events](qa-evidence/landing-events.jpg)
![Landing contact](qa-evidence/landing-contact.jpg)
![Mobile landing menu — 390 px responsive preview](qa-evidence/mobile-landing-menu.jpg)

---

## 5. Login and Registration (Ancillary Public Auth Pages)

### Login page (`/login`)

- Centered card with title **Login**, subtitle "Philippine Rollball Federation", Email and Password fields, **Login** button, **OR**, **Login with Google**, and "Doesn't have an Account? Register Now".
- Inputs are `required` and `type=email` / `type=password`; required and email-format validation rely on native browser messages.
- No logo, no back-to-home link, no "Forgot password", no show/hide password toggle, no terms text.
- Visual labels exist but are not programmatically associated with inputs (`input.labels` is empty; no `for`/`id`).
- Placeholder `admin@rollball.ph` does not match the real admin account domain.
- Login with the supplied account worked: button changed to **Logging in...** (Google button text changed to **Waiting for Google**), redirect to `/admin` completed after roughly 3 seconds.
- On success, localStorage receives `jwtToken` (JWT with role `Admin`) and `userRole: "Admin"`. No cookie was set.

### Registration page (`/register`)

- 4-step wizard titled **Be a Member**; only Step 1 was inspected to avoid creating a production account.
- Step 1 "Personal Details": First Name, Middle Name, Last Name, Birthdate, Age (optional), Nationality, Sex, Educational Attainment, **Next Step**, and **Login here** link.
- Placeholder text includes sample names ("Juan", "Santos", "Dela Cruz", "Filipino").
- Labels are visually present but not associated with controls; fields have no `name` attributes.

### Auth findings

| ID | Severity | Finding | Evidence / Impact | Recommendation |
|---|---|---|---|---|
| AUTH-01 | **High** | Invalid credentials fail silently. | Submitting a valid-format wrong email/password produced Firebase `400 auth/invalid-credential` and console errors, but the page remained unchanged with **no error message/toast/alert** and no visible field-level feedback. Users cannot tell why login failed. | Catch auth errors and display an inline alert/toast with a generic message (e.g., "Invalid email or password"); keep button loading state and clear it on error. |
| AUTH-02 | **Medium** | Login page lacks recovery/navigation affordances and accessible labels. | No Forgot Password, no back-to-home/logo link, no password visibility toggle; labels not linked to inputs; placeholder mismatches admin domain. | Add brand/home link, password reset flow, show-password control, `label for`/`id` associations, and accurate placeholder. |
| AUTH-03 | **Low** | JWT stored in `localStorage`. | Token readable by any injected script; combined with unguarded Admin routes this increases impact of XSS. | Prefer HttpOnly/Secure/SameSite cookies or short-lived tokens with server-side validation; sanitize outputs. |

![Login page](qa-evidence/login.jpg)
![Registration page](qa-evidence/register.jpg)

---

## 6. Admin Panel — Data and Functional Inventory

### 6.1 Authentication and access control (critical)

- Before logging in, localStorage, sessionStorage, and cookies were empty.
- Navigating directly to `https://phrollball.vercel.app/admin` while logged out rendered the full Admin Dashboard with data.
- After logging in as **charlesbernard.balaguer.041504@gmail.com** (`userRole: Admin`), the Admin UI still displayed **Alex Johnson – Training Manager** with avatar "AJ" and greeting "Welcome back! Here's your training overview."
- Clicking **Sign Out** cleared `jwtToken` and `userRole` from localStorage, but:
  - URL remained `/admin/generate-qr` and the page content remained visible.
  - Direct navigation to `/admin/members` with empty storage still rendered the Members page.
  - No redirect to `/login` occurred.

### 6.2 Shared Admin shell

- Desktop (1280 px responsive preview): dark navy sidebar (`256 px`) with brand "PR ADMIN" in an orange circle, links **Dashboard, Members, Events, Generate QR, Gallery, News, Settings**, and **Sign Out** at bottom. Header shows page title/subtitle, notification bell with yellow dot, and profile block "AJ / Alex Johnson / Training Manager".
- Tablet/mobile (912 px, 390 px): sidebar is translated off-canvas (`left: -256 px`); the only toggle is a close (`X`) button inside the off-canvas sidebar at `x = -44 px`; no hamburger/open button exists in the visible header. At 390 px the profile name/role are hidden, leaving only the avatar.
- Notification bell has `aria-label="Notifications"` and a yellow dot, but clicking it does nothing (no popover, no menu, no `aria-expanded`).

### 6.3 Page-by-page inventory

| Page / Route | Data and controls observed | Functional status |
|---|---|---|
| **Dashboard** `/admin` | H1 Dashboard; 4 stat cards: **Total Members 2,845** (+12%), **Upcoming Events 08** (Active), **Recent News 14** (Drafts: 2), **Pending Regs 126** (Critical). Recent Activity: "Manila Open 2024 Registration Live" (2 hours ago), "New Club Affiliation: Davao Rollers" (Yesterday, 4:45 PM), "National Team Selection Guidelines" (Aug 24, 2023). | Static placeholder content. Logged-in user identity mismatches. Bell dead. Sign Out ineffective. |
| **Members** `/admin/members` | H1 Members; stats: **Total Members 1,248** (+12% this month), **Active Athletes 856**, **Certified Coaches 142**. Filters: Association (`All Associations`, `URS RBA`, `CRBA`, `BRBA`, `PRBA`), Role (`All Roles`, `Athlete`, `Coach`, `Official`, `Volunteer`). Table columns Name / Role / Association / Status / Last Active with 6 identical rows: **Rafael de Cruz / Athlete / URS RBA / Active / 2 hours ago**. | Filters do not filter: selecting `CRBA`, `Coach`, etc. leaves all 6 rows unchanged. No search, add/edit/delete, sorting, pagination, or row actions. Filters have no labels/aria-labels. |
| **Events** `/admin/events` | H1 Admin + H1 Events Management; subtitle "Create, edit, and manage your events here." (very low contrast). | Empty placeholder: no event list, no create/edit/delete controls, no data. |
| **Generate QR** `/admin/generate-qr` | Tabs Single / Bulk. **Single:** Entity Type (Member, Player, Coach, Team, Event, Document, Certificate), Record ID input, disabled "Preview QR Code" button until input has text. With `TEST-QA-0001` (Member), preview produced "QR Code Preview", URL `https://phrollball.vercel.app/verify?type=member&data=TEST-QA-0001&token=<32-hex>`, QR image loaded from `api.qrserver.com`, and "Register to Database" button appeared. **Bulk:** Entity Type, ID Pattern with `{n}` (default `MEM-2026-{n}`), Start (1), End (65), Zero-pad (3), summary "Will generate 65 QR codes, from MEM-2026-001 to MEM-2026-065", "Preview Batch". Tested range 1–2 with pattern `TESTQA-{n}`: summary "Will generate 2 QR codes, from TESTQA-001 to TESTQA-002"; preview showed 2 loaded QR images, "Clear", and "Register All to Database". | **Only fully functioning Admin feature tested.** Preview works in both Single and Bulk modes. Database registration was not clicked to avoid modifying production data. Depends on third-party `api.qrserver.com`; inputs/selects lack programmatic labels. |
| **Gallery** `/admin/gallery` | Upload dropzone ("Drag and drop your images here, or click to browse. Supports bulk upload."), Select Files button, hidden `<input type=file multiple accept=image/*>`, "Recent Uploads (0)". | **Broken backend load:** requests `GET https://phrollball.onrender.com/api/gallery/a` → HTTP **500** and browser CORS error (`No Access-Control-Allow-Origin`). Console logged Axios `Network Error` + failed resource. UI first showed an endless-looking spinner, then "No images in the gallery yet." with count 0, masking the failure. Public page has 9 static gallery images, so Admin and public site are disconnected. Upload not executed to avoid production changes. |
| **News** `/admin/news` | H1 Admin + H1 News Management; subtitle "Create, edit, and manage your news articles here." (very low contrast). | Empty placeholder: no article list, editor, publish/draft controls, or data. |
| **Settings** `/admin/settings` | H1 Admin + H1 Settings; subtitle "Manage your site settings here." (very low contrast). | Empty placeholder: no settings controls or save action. |

### Evidence — Admin screens

![Admin dashboard at 1280 px responsive preview](qa-evidence/admin-dashboard-desktop.jpg)
![Admin dashboard at 912 px](qa-evidence/admin-dashboard-tablet.jpg)
![Admin members page](qa-evidence/admin-members.jpg)
![Admin events placeholder](qa-evidence/admin-events.jpg)
![Admin Generate QR](qa-evidence/admin-qr.jpg)
![Admin Gallery load state](qa-evidence/admin-gallery.jpg)
![Admin news placeholder](qa-evidence/admin-news.jpg)
![Admin settings placeholder](qa-evidence/admin-settings.jpg)
![Mobile Admin dashboard — sidebar and navigation unavailable](qa-evidence/mobile-admin-dashboard.jpg)

---

## 7. Admin Panel — Security, Data, and UI/UX Findings

### Strengths

- Desktop Admin shell is visually polished: dark navy sidebar, clear active state, clean card grid, strong typographic hierarchy, consistent iconography.
- Generate QR Single and Bulk preview flows work and provide immediate validation/summary feedback.
- Responsive card stacking at 912 px and 390 px avoids horizontal overflow.

### Admin findings

| ID | Severity | Finding | Evidence / Impact | Recommendation |
|---|---|---|---|---|
| ADM-01 | **Critical** | Admin routes have no authentication/authorization guard; Sign Out does not exit or protect Admin. | `/admin` loaded with empty localStorage/cookies. Sign Out cleared storage but left the page and data visible; `/admin/members` still loaded directly afterwards. Anyone can access Admin UI and any unauthenticated Admin API calls. | Add a route guard that verifies a valid server-side session/token on every `/admin/*` route and redirects to `/login`; on Sign Out, revoke/clear session and hard-redirect to `/login`; ensure backend endpoints independently enforce Admin role and return 401/403. |
| ADM-02 | **High** | Logged-in identity and Admin data are mock/inconsistent with the real account and public site. | Account `charlesbernard.balaguer.041504@gmail.com` with role `Admin` sees **Alex Johnson / Training Manager**; greeting says "training overview". Dashboard says 2,845 members vs Members page 1,248; Dashboard says 08 upcoming events / 14 recent news / 126 pending regs; public site says 500+ active players, 17 regions, 2 (stale) upcoming events, 11 news. Activity references "Manila Open 2024" and "Aug 24, 2023". | Load real authenticated user profile/role from backend; replace all mock metrics and activity with live data; reconcile counts with public site; update stale timestamps. |
| ADM-03 | **High** | Core Admin modules are empty placeholders. | Events, News, and Settings pages contain only headings + subtitle and 0 inputs/buttons/list items. Members has no CRUD. | Implement or hide unfinished modules; do not present "Create, edit, and manage…" copy without controls. |
| ADM-04 | **High** | Gallery backend fails and error is hidden from the user. | `GET /api/gallery/a` returns 500 + CORS block; UI ends in "No images in the gallery yet." instead of an error/retry message. | Fix backend endpoint/CORS and align URL path; show explicit error state with Retry; connect Admin uploads/listing to the images rendered on the public Gallery. |
| ADM-05 | **High** | Admin navigation is inaccessible at widths below 1024 px. | At 912 px and 390 px the sidebar is off-canvas at `left: -256 px`, its only toggle is an unnamed close button at `x = -44 px`, and the header has no menu button. Users cannot reach Members/Events/QR/Gallery/News/Settings/Sign Out via UI. | Add a visible, labeled hamburger/menu button in the header below `lg` that opens the sidebar with overlay/focus trap/Escape close; add `aria-label` and `aria-expanded`. |
| ADM-06 | **Medium** | Members module is non-functional and duplicate-heavy. | All 6 rows are identical "Rafael de Cruz"; Association and Role filters leave rows unchanged; selects lack accessible labels; no search, sort, pagination, or row actions. | Wire filters to real data; add accessible labels; add unique/paginated records and member management actions or mark page as demo. |
| ADM-07 | **Medium** | Notification bell is a dead control. | Clicking the bell with yellow unread dot changes nothing; no popover, list, `aria-expanded`, or `aria-haspopup`. | Implement notifications panel or remove the dot/button; expose expanded state and keyboard support. |
| ADM-08 | **Medium** | Low-contrast text and inconsistent status colors; Lighthouse 90 accessibility. | Placeholder page subtitles are nearly invisible on white. Lighthouse flags green badge text (`#16a34a` on white, 3.29:1) in 4 places and the unnamed `lg:hidden` button. "Active Athletes 856" uses red (alarm-like) while "Pending Regs – Critical" uses green with an upward arrow. | Darken muted/subtitle colors to ≥4.5:1; use accessible badge colors; reserve red/green for consistent status meaning; label icon-only controls. |
| ADM-09 | **Medium** | Admin pages inherit public template metadata. | All Admin routes share title "Philippine Rollball Federation", description "Lovable Generated Project", and Lovable OG image. Lighthouse SEO 80 (robots invalid). | Set Admin-specific document title/robots noindex and clean metadata. |
| ADM-10 | **Low** | QR feature depends on third-party image API; registration flow unverified. | QR images are fetched from `https://api.qrserver.com/v1/create-qr-code/…`; if third party is blocked/down, previews fail. "Register to Database" behavior not tested to avoid production writes. | Consider local QR generation library; verify database registration/duplicate handling, error states, and authorization with a test environment; add labels to form controls. |

---

## 8. Accessibility, SEO, Performance, and Content QA

### 8.1 Lighthouse details

**Landing page (`/`)**
- Scores: Accessibility **89**, Best Practices **100**, SEO **83**.
- Accessibility failures:
  - `color-contrast`: 2 nodes, contrast 4.28:1 (foreground `#65758b`, background `#f1f5f9`, 18 px normal text; required 4.5:1).
  - `link-name`: 3 footer icon links (Facebook, YouTube, email) have no accessible text/name.
  - `target-size`: carousel dots (12 × 6 px) have insufficient target/spacing (safe target 16 px vs 24 px required).
- SEO failure: `robots-txt` invalid — 25 syntax errors because HTML was served instead of robots directives.

**Admin dashboard (`/admin`)**
- Scores: Accessibility **90**, Best Practices **100**, SEO **80**.
- Accessibility failures:
  - `button-name`: `<button class="lg:hidden">` close icon inside off-canvas sidebar has no accessible name.
  - `color-contrast`: 4 green 12 px badge texts (`#16a34a` on `#ffffff`) at 3.29:1.
- SEO failure: invalid `robots.txt` (same SPA fallback).

### 8.2 Console / network observations

| Page | Observation |
|---|---|
| Landing `/` | No console errors; no failed requests; all 33 images loaded after scrolling; single JS bundle. First uncached navigation load event ~1.8 s; cached reload ~0.23 s. |
| Login `/login` | Wrong credentials → Firebase `400`, 2 console errors (`Failed to load resource`, `Login failed FirebaseError… invalid-credential`), no UI error. Valid login → Firebase 200, lookup 200, API `/api/auth/login` 200. |
| Admin Gallery `/admin/gallery` | `GET https://phrollball.onrender.com/api/gallery/a` → 500 + CORS policy block; 3 console errors (CORS, Axios `Network Error`, `net::ERR_FAILED`). |
| Admin other pages | No console errors observed. Generate QR preview loads images from `api.qrserver.com`. |

### 8.3 Content and branding checklist

- Standardize **"Philippine Roll Ball Association"** vs **"Philippine Rollball Federation"** vs **"Roll Ball Federation"**.
- Standardize **"Roll Ball"** vs **"rollball"** vs **"Roll ball"**.
- Fix "PRBA will held" → "PRBA will hold".
- Fix "succesfully" → "successfully".
- Resolve Silvina, Quezon City vs "converge in Pasig".
- Explain 6 on-court players vs 12 players per team.
- Update event dates/status labels so past events are not `UPCOMING`.
- Correct PRBA Tryouts description ("ahead of the 7TH Roll Ball World Cup" when 7th World Cup is dated Dec 2025).
- Replace Lovable placeholder metadata/images/copy with official PRBA content.
- Replace mock Admin identity "Alex Johnson – Training Manager" and stale 2023/2024 activity with real data.
- Standardize contact emails and make them actionable; confirm phone number is real.

---

## 9. Test Coverage Matrix

| Area / Test | Covered | Result |
|---|---|---|
| Landing load, sections, images, console/network | Yes | Pass with findings |
| Landing anchor nav (Home, About, Officers, Events, Gallery, News, Contact) | Yes | About broken; others scroll correctly below fixed header |
| Hero carousel (3 slides, autoplay, dots, arrows) | Yes | Works; accessibility/pause issues |
| Hero CTAs Get Started / Watch Video | Yes | Fail — no effect |
| Footer links / View All links | Yes | Fail — broken `#about` and `#` placeholders; self-anchors |
| Landing responsive check (390 px, 912 px) | Yes | 390 px mobile menu works, no overflow; 912 px header crowded |
| Lighthouse landing | Yes | Accessibility 89, Best Practices 100, SEO 83 |
| Login empty/invalid-format validation | Yes | Native browser validation works |
| Login wrong credentials | Yes | Fail — silent failure, no UI error |
| Login valid credentials + session storage | Yes | Pass — redirects to `/admin`, token stored |
| Registration page | Partial (Step 1 inspected only) | Observed; submission not tested |
| Unauthenticated `/admin` access | Yes | **Fail — full Admin visible without login** |
| Authenticated Admin pages: Dashboard, Members, Events, QR, Gallery, News, Settings | Yes | Dashboard static; Members filters broken; Events/News/Settings empty; Gallery backend fails; QR preview works |
| Members filters | Yes | Fail — rows unchanged |
| Generate QR Single + Bulk preview | Yes | Pass; DB registration intentionally not executed |
| Notifications bell | Yes | Fail — no response |
| Sign Out + post-sign-out Admin access | Yes | **Fail — stays on page; Admin still accessible** |
| Admin responsive checks (390 px, 912 px, 1280 px) | Yes | Desktop sidebar works; <1024 px navigation unreachable |
| Lighthouse Admin dashboard | Yes | Accessibility 90, Best Practices 100, SEO 80 |
| robots.txt / sitemap.xml | Yes | Both return HTML SPA shell with 200 |
| Production-mutating actions (uploads, DB registration, registration submission, OAuth) | Not executed | Out of scope for safe QA |

---

## 10. Prioritized Recommendations

### P0 — Release blockers

1. **Enforce Admin authentication and authorization** on every `/admin/*` route and backend Admin API; redirect unauthenticated users to `/login`.
2. **Fix Sign Out** to clear/revoke session and redirect to `/login`; verify browser Back/direct URL cannot restore Admin views.
3. **Connect Admin to real authenticated user and live data**; remove Alex Johnson / Training Manager mock identity and stale 2023/2024 placeholder content.

### P1 — High priority

4. **Fix Admin mobile/tablet navigation** below 1024 px with a labeled menu button, overlay sidebar, focus management, and Escape/close behavior.
5. **Repair Gallery backend/CORS** (`/api/gallery/a` 500) and show real error state with Retry; connect Admin gallery to public gallery.
6. **Implement Events, News, Settings, and Members CRUD/filtering**, or remove/hide unfinished sections until ready.
7. **Fix public hero CTAs and broken links**: Get Started, Watch Video, About/#about, footer placeholder links, View All; unify footer/contact emails.
8. **Show login error feedback** for invalid credentials and add password reset/recovery affordance.
9. **Fix Admin/landing accessibility**: accessible names for icon links and menu buttons, contrast ≥4.5:1, larger carousel targets, pause control for auto-rotating hero.

### P2 — Quality and polish

10. Replace Lovable template metadata/OG images and add valid `robots.txt` + `sitemap.xml`.
11. Correct event statuses/dates, location mismatch, grammar/typos, name/branding inconsistencies, and generic officer bios.
12. Optimize images (especially 905 KB PNG avatar and hero JPGs) with WebP/AVIF and responsive sizing.
13. Add lightbox/captions to gallery, make event/news cards actionable, and consider pagination/collapse for long mobile page.
14. Harden auth token storage (avoid localStorage where feasible) and validate input IDs/labels programmatically across login/registration/Admin forms.

---

## 11. Visual Evidence Index

All screenshots captured during this assessment are stored in [`qa-evidence/`](qa-evidence/):

- Landing: `landing-hero.jpg`, `landing-events.jpg`, `landing-gallery.jpg`, `landing-news.jpg`, `landing-contact.jpg`, `mobile-landing.jpg`, `mobile-landing-menu.jpg`
- Auth: `login.jpg`, `register.jpg`
- Admin: `admin-dashboard-desktop.jpg`, `admin-dashboard-tablet.jpg`, `admin-members.jpg`, `admin-events.jpg`, `admin-qr.jpg`, `admin-gallery.jpg`, `admin-news.jpg`, `admin-settings.jpg`, `mobile-admin-dashboard.jpg`

*End of report.*
