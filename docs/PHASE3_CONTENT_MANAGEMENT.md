# Phase 3 — Unified Content Management (Implementation Notes)

This document records the Phase 3 implementation decisions for events, news, reports, public statistics, contact inquiries, and the unified gallery.

## Key decisions

- **Events reuse the `Tournaments` table.** `Tournament` was extended with publishing, schedule, category, image, and registration fields instead of introducing a parallel event table. The legacy `/api/tournament/*` endpoints remain available, while the new public/admin event APIs use `/api/events` and `/api/content/events`.
- **No hardcoded content taxonomies or statuses in the UI.** Administrators manage event categories, news categories, gallery categories, inquiry statuses, and event-registration statuses through `ContentOptions` in the **Content → Categories & Statuses** tab. Forms load these values from the API.
- **Gallery metadata is stored in SQL and image files in Azure Blob Storage.** `GalleryImages` stores title, caption, alt text, category, publish status, order, uploader, content type, size, and blob path/URL. Files are uploaded/deleted through `IGalleryImageStorage`, implemented by `AzureBlobGalleryImageStorage`.
- **Gallery is unified.** The admin gallery manager and the public landing gallery both read the same `GalleryImages` records. Only `Published` images are returned publicly. The legacy `/api/gallery/a` route now returns the same managed gallery for compatibility.
- **Public statistics are admin-configured cards resolved from live sources.** `PublicStatistics` stores label, description, source key, optional custom value, suffix, icon, order, and publish status. System sources (organizations, players, coaches, events, upcoming events, news, gallery images, active memberships) are computed from the database; `Custom` lets administrators add manually managed values. Default cards are seeded by the migration and are fully editable/deletable.
- **Contact details are admin-managed.** `ContactChannels` stores contact cards and the map embed (display type `Card` or `Map`). The public Contact section and footer read published channels from the API. Inquiries are stored in `ContactInquiries`, default to the first active `InquiryStatus` (preferring slug `new`), and are managed in the Content → Inquiries inbox.
- **Reports are real aggregates.** `GET /api/reports/summary` returns live counts and breakdowns for organizations, players/memberships, coaches, teams, events, news, gallery, applications, inquiries, and event registrations plus recent activity. The admin dashboard and Reports page no longer use `SITE_STATS` or demo data.

## Data model additions

| Entity | Purpose |
|---|---|
| `ContentOptions` | Admin-managed lookup values (`EventCategory`, `NewsCategory`, `GalleryCategory`, `InquiryStatus`, `EventRegistrationStatus`) with scope, name, slug, color, order, and active flag. |
| `Tournaments` (extended) | Event title/description, category, start/end dates, location, image, status (`Draft`/`Published`/`Archived`), published timestamp, registration toggle/deadline, creator, and update timestamp. |
| `EventRegistrations` / `EventRegistrationPlayers` | Organization event registrations with status option, notes, reviewer fields, and optional selected players. Unique per event + organization. |
| `News` (extended) | Excerpt, image, category, status, published timestamp, author, featured flag, and creator. Public reads return published rows only. |
| `GalleryImages` | SQL gallery metadata linked to an optional `GalleryCategory`; image files live in Azure Blob Storage. |
| `PublicStatistics` | Admin-managed public statistic cards with live source or custom value. |
| `ContactChannels` | Admin-managed public contact details and map embed. |
| `ContactInquiries` | Public contact form submissions with admin-managed status option, admin notes, and handler audit fields. |

## API summary

### Public

- `GET /api/events` — published events (upcoming first)
- `GET /api/events/{id}` — published event detail
- `GET /api/news` — published news list (`{ result: [...] }`)
- `GET /api/news/{id}` — published news detail (`{ result: ... }`)
- `GET /api/gallery` — published gallery images
- `GET /api/gallery/a` — legacy-compatible published gallery listing
- `GET /api/public/stats` — counts + configured public statistic cards
- `GET /api/public/contact-channels` — published contact cards/map
- `POST /api/contact/inquiries` — public inquiry submission (rate-limited, honeypot field)
- `GET /api/public/organizations` — approved organizations (existing)

### SuperAdmin content management

- `GET /api/content/meta` — statuses, option scopes, statistic sources, contact icons/display types
- `GET/POST/PUT/DELETE /api/content/options...` — manage categories/statuses
- `GET/POST/PUT/DELETE /api/content/events...` + `PATCH /api/content/events/{id}/status`
- `GET/POST/PUT/DELETE /api/content/news...` + `PATCH /api/content/news/{id}/status`
- `GET/POST/PUT/DELETE /api/content/gallery...` + `PATCH /api/content/gallery/{id}/status`
- `POST /api/content/media` — upload event/news cover images to the same Azure Blob container
- `GET/POST/PUT/DELETE /api/content/stats...` + `PATCH /api/content/stats/{id}/status`
- `GET/POST/PUT/DELETE /api/content/contact-channels...` + `PATCH /api/content/contact-channels/{id}/status`
- `GET/PATCH/DELETE /api/content/inquiries...` — inquiry inbox and status/notes updates
- `GET /api/reports/summary` — dashboard/report aggregates

### OrganizationAdmin / SuperAdmin event registrations

- `GET /api/events/registrations` — SuperAdmin sees all; OrgAdmin sees own organization only
- `GET /api/events/{id}/registrations` — scoped registrations for an event
- `POST /api/events/{id}/registrations` — OrgAdmin registers own organization/players (SuperAdmin may specify `organizationID`); duplicates are rejected
- `PATCH /api/events/registrations/{registrationId}/status` — SuperAdmin only
- `DELETE /api/events/registrations/{registrationId}` — SuperAdmin or owning OrgAdmin

## Azure Blob Storage configuration

Add to backend configuration (environment variables or user secrets; never commit real values):

```json
"AzureBlobStorage": {
  "ConnectionString": "<storage-account-connection-string>",
  "ContainerName": "prba-gallery"
}
```

The storage implementation creates the container with public blob read access if it does not exist. The container should be dedicated to public gallery/content images. If Azure storage is not configured, the server still starts, but gallery/content image uploads return a clear configuration error. Existing gallery files should be uploaded through the Content → Gallery tab after switching; the previous Firestore-backed gallery metadata is not read by the new unified gallery.

## Seeded defaults

The `Phase3UnifiedContentManagement` migration seeds editable defaults:

- Event/news/gallery categories, inquiry statuses, and event registration statuses
- Four public statistic cards (organizations, players, coaches, events)
- Existing contact details and map embed as `ContactChannels`
- The previously static public events (6) and news stories (11) as published records
- Supporting event/news images copied to `client/public/content/` and referenced by root-relative URLs

All seeded records can be edited, unpublished, reordered, or deleted by a SuperAdmin.

## Frontend

- `/admin/content` — unified Content Management workspace with tabs: Events, News, Gallery, Public Stats, Inquiries, Contact Channels, Event Registrations, Categories & Statuses.
- `/admin/reports` — detailed live reports; `/admin` dashboard uses the same aggregate API.
- `/admin/events` — OrganizationAdmin event registration page (SuperAdmin redirects to Content → Event Registrations).
- Public landing sections now load events, news, gallery, statistics, organizations, contact channels, and the contact form from the backend with loading/empty/error states.
- Removed unused legacy `GalleryAdmin.tsx`, static `siteStats.ts`, legacy gallery page/service, and placeholder Events/News/Settings pages.

## Verification

- Backend: `dotnet build server/server.csproj` succeeds.
- Backend tests: `dotnet test server.Tests/server.Tests.csproj` — 105 passing tests (including Phase 3 content, authorization, gallery storage fake, stats, contact, reports).
- Frontend: `npm run lint` and `npm run build` pass (Vite chunk-size warning only).
- Migration `20261225194146_Phase3UnifiedContentManagement` applied to the dev Azure SQL database; `dotnet ef migrations has-pending-model-changes` reports no pending model changes.
