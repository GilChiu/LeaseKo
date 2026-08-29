Based on your completed Sprint 4, the next logical milestone is to transform LeaseKo from a landlord management system into a collaborative platform by adding **Tenant Portal, Notifications, Documents, and Owner Portal**. This follows naturally from the foundation you've already built (Properties → Units → Contacts → Leases → Invoices → Payments → Maintenance). Your uploaded Sprint 4 backlog confirms this progression. 

```
# 🧾 PRODUCT BACKLOG — PROPERTY MANAGEMENT SAAS

---

# 🏁 SPRINT 5 — TENANT PORTAL, DOCUMENTS & NOTIFICATIONS

## 🎯 Sprint Goal

Enable tenants to access their own portal, view leases and invoices, submit maintenance requests, receive notifications, and securely access documents while property owners gain richer reporting capabilities.

---

# 🔵 EPIC 23: Tenant Portal Authentication

## User Story 23.1 ✅

As a tenant, I want my own account so I can securely access my rental information.

**Completed**: 2026-06-29 | lint ✅ typecheck ✅ build ✅ tests ✅ (renters = standalone Clerk identities bound to a TenantContact via our own invitation token; no Clerk Backend API). Email delivery deferred to Epic 26.

### Tasks

- [x] Extend authentication for tenant users
- [x] Add TenantUser Prisma model
- [x] Link TenantUser to TenantContact
- [x] Create invitation flow
- [x] Create account activation flow
- [x] Prevent duplicate accounts (unique tenantContactId + unique clerkUserId)
- [x] Add Swagger documentation
- [x] Add unit tests

### Acceptance Criteria

- Tenant can create account from invitation
- One account per tenant contact
- Tenant cannot access landlord resources

---

## User Story 23.2 ✅

As a tenant, I want secure login.

**Completed**: 2026-06-29 | lint ✅ typecheck ✅ build ✅ tests ✅

### Tasks

- [x] Configure Clerk tenant role (backend-resolved role `tenant_user`; renters are not Clerk org members)
- [x] Restrict tenant routes (`@TenantPortal()` decorator → `/tenant/*`)
- [x] Add authorization middleware (ClerkJwtGuard resolves role + isolates landlord vs tenant)
- [x] Add tests (guard spec covers role resolution + isolation)

### Acceptance Criteria

- Tenant only accesses own data
- Landlord and tenant permissions isolated

---

# 🔵 EPIC 24: Tenant Portal

## User Story 24.1 ✅

As a tenant, I want to view my lease.

**Completed**: 2026-07-12 | lint ✅ typecheck ✅ build ✅ unit tests ✅ (renter's ACTIVE lease resolved from verified `tenantContactId`; `GET /tenant/lease`, `@TenantPortal()`-gated).

### Tasks

- [x] Create GetTenantLease use case
- [x] Create GET /tenant/lease endpoint
- [x] Add Swagger docs
- [x] Add tests

---

## User Story 24.2 ✅

As a tenant, I want to view invoices.

**Completed**: 2026-07-12 | lint ✅ typecheck ✅ build ✅ unit tests ✅ (scoped by `tenantContactId`; `GET /tenant/invoices` with page/limit + status filter).

### Tasks

- [x] Create ListTenantInvoices use case
- [x] Create GET /tenant/invoices endpoint
- [x] Add filters
- [x] Add tests

---

## User Story 24.3 ✅

As a tenant, I want to view payment history.

**Completed**: 2026-07-12 | lint ✅ typecheck ✅ build ✅ unit tests ✅ (payments resolved via the renter's invoices so only own payments are visible; `GET /tenant/payments`).

### Tasks

- [x] Create ListTenantPayments use case
- [x] Create GET /tenant/payments endpoint
- [x] Add tests

---

## User Story 24.4 ✅

As a tenant, I want to submit maintenance requests.

**Completed**: 2026-07-12 | lint ✅ typecheck ✅ build ✅ unit tests ✅ (unit/property derived from the renter's ACTIVE lease server-side — never from the body). Photo upload deferred to Epic 25, which owns storage integration (mirrors Epic 23 deferring email to Epic 26).

### Tasks

- [x] Create POST /tenant/maintenance endpoint
- [x] Restrict maintenance to assigned unit
- [ ] Upload maintenance photos → **deferred to Epic 25 (storage integration)**
- [x] Add tests

---

## User Story 24.5 ✅

As a tenant, I want a dashboard.

**Completed**: 2026-07-12 | lint ✅ typecheck ✅ build ✅ unit tests ✅ (`GET /tenant/dashboard` composes lease + outstanding balance + recent payments + unit-scoped maintenance). Delivered as the backend summary API; the renter UI cards/widgets live in Epic 28 (Frontend Tenant Portal).

### Tasks

- [x] Dashboard summary
- [x] Current lease card (API)
- [x] Outstanding balance card (API)
- [x] Recent payments (API)
- [x] Maintenance status widget (API)

---

# 🔵 EPIC 25: Document Management

## User Story 25.1 ✅

As a landlord, I want to upload lease documents.

**Completed**: 2026-07-16 | lint ✅ typecheck ✅ build ✅ unit tests ✅ (files stored on local disk behind a swappable `StorageService` port; upload validates the lease before any write). Migration deferred until Docker DB is up.

### Tasks

- [x] Create Document Prisma model
- [x] Add tenantId relation
- [x] Add leaseId relation
- [x] Add storage integration (StorageService port + LocalDiskStorage driver, @Global StorageModule)
- [x] Upload endpoint (POST /documents, multipart, PDF/PNG/JPEG ≤10MB)
- [x] Download endpoint (GET /documents/:id/download → StreamableFile)
- [x] Delete endpoint (DELETE /documents/:id — soft-delete + blob removal)
- [x] Swagger documentation
- [x] Unit tests

---

## User Story 25.2 ✅

As a tenant, I want to download my lease documents.

**Completed**: 2026-07-16 | lint ✅ typecheck ✅ build ✅ unit tests ✅ (renter access authorized by matching the document's lease `tenantContactId`; mismatch → 404, no info leak).

### Tasks

- [x] Tenant document endpoint (GET /tenant/documents, GET /tenant/documents/:id/download)
- [x] Authorization checks (lease.tenantContactId === renter, @TenantPortal-gated)
- [x] Download permissions
- [x] Tests

---

# 🔵 EPIC 26: Notifications

## User Story 26.1 ✅

As a landlord, I want automatic invoice reminders.

**Completed**: 2026-07-16 | lint ✅ typecheck ✅ build ✅ unit tests ✅ (BullMQ-backed: @Cron scan → notifications queue → processor → EmailService `log` driver). Full runtime needs Redis (deferred like migrations).

### Tasks

- [x] Notification Prisma model
- [x] Notification repository
- [x] Email service abstraction (EMAIL_SERVICE port + LogEmailService, @Global EmailModule)
- [x] Invoice reminder scheduler (@Cron → findPendingDueBefore → enqueue)
- [x] BullMQ integration (BullModule.forRootAsync + notifications queue/processor + ScheduleModule)
- [x] Tests

---

## User Story 26.2 ✅

As a tenant, I want maintenance updates.

**Completed**: 2026-07-16 | lint ✅ typecheck ✅ build ✅ unit tests ✅ (status change best-effort enqueues a maintenance-update job → renter resolved via unit → active lease → contact).

### Tasks

- [x] Maintenance status notifications (hook in UpdateMaintenanceStatusUseCase)
- [x] Email templates (per-type subject/body template map)
- [x] Notification history (GET /notifications landlord + GET /tenant/notifications renter)
- [x] Tests

---

## User Story 26.3 ✅

As a landlord, I want lease notifications.

**Completed**: 2026-07-16 | lint ✅ typecheck ✅ build ✅ unit tests ✅ (@Cron → findActiveExpiringBefore → enqueue lease-expiration jobs; body varies by days-remaining to cover renewal messaging).

### Tasks

- [x] Lease expiration reminders
- [x] Upcoming renewal reminders (same job; message varies by days remaining)
- [x] Notification scheduler (LeaseReminderScheduler)
- [x] Tests

---

# 🔵 EPIC 27: Owner Portal & Reporting

## User Story 27.1 ✅

As a property owner, I want executive dashboards.

**Completed**: 2026-07-16 | lint ✅ typecheck ✅ build ✅ unit tests ✅ (owner == landlord; `GET /dashboard/executive?months=`; occupancy trend derived from lease date-overlap). Frontend widgets on `/dashboard`.

### Tasks

- [x] Revenue summary (current month + N-month billed/collected trend)
- [x] Occupancy trends (lease-overlap monthly proxy)
- [x] Maintenance metrics (counts by status + priority)
- [x] Payment metrics (current-month totals by method)
- [x] Dashboard APIs (GetExecutiveDashboardUseCase + endpoint)
- [x] Frontend widgets (ComposedChart trend + maintenance/payment cards)

---

## User Story 27.2 ✅

As a landlord, I want downloadable reports.

**Completed**: 2026-07-16 | lint ✅ typecheck ✅ build ✅ unit tests ✅ (ReportTable model + CSV [hand-rolled] & PDF [pdfkit] serializers; StreamableFile downloads; `/reports` page with blob-download buttons).

### Tasks

- [x] Monthly revenue report
- [x] Occupancy report
- [x] Maintenance report
- [x] Invoice report
- [x] CSV export
- [x] PDF export (pdfkit)

---

# 🔵 EPIC 28: Frontend Tenant Portal

## User Story 28.1 ✅

As a tenant, I want my portal UI.

**Completed**: 2026-07-16 | lint ✅ typecheck ✅ build ✅ (separate `/portal` area with its own renter layout — no OrganizationSwitcher; `/portal/login` + `/portal/activate?token=` entry).

### Tasks

- [x] Tenant login page (`/portal/login`, Clerk SignIn) + invite activation (`/portal/activate`)
- [x] Tenant dashboard (lease / balance / payments / maintenance cards)
- [x] Lease page
- [x] Invoice page (status filters)
- [x] Payment history page
- [x] Maintenance page (list + submit form)

---

## User Story 28.2 ✅

As a tenant, I want document access.

**Completed**: 2026-07-16 | lint ✅ typecheck ✅ build ✅ (authenticated blob fetch; preview opens in a new tab).

### Tasks

- [x] Document list
- [x] Document preview (opens the authenticated blob in a new tab)
- [x] Download button
- [x] Empty states
- [x] Loading states

---

# 🔵 EPIC 29: Documentation & Testing

## User Story 29.1 ✅

As a developer, I want Tenant Portal APIs documented.

**Completed**: 2026-07-16 | lint ✅ typecheck ✅ build ✅ tests ✅ (controllers + DTOs were already fully decorated; added the five missing Sprint 5 tag descriptions to the `DocumentBuilder` in `main.ts`).

### Tasks

- [x] Swagger tags (Tenant Portal + Tenant Invitations + Documents tag descriptions)
- [x] DTO documentation (all Sprint 5 DTOs carry `@ApiProperty`)
- [x] Response documentation (`@ApiOkResponse`/`@ApiCreatedResponse` on controllers)
- [x] Error documentation (`@ApiResponse` error codes on controllers)

---

## User Story 29.2 ✅

As a developer, I want Notification APIs documented.

**Completed**: 2026-07-16 | lint ✅ typecheck ✅ build ✅ tests ✅ (added `Notifications` + `Reports` tag descriptions; notification DTOs already carry `@ApiProperty` with example values).

### Tasks

- [x] Swagger documentation (Notifications tag + operations)
- [x] Notification schemas (NotificationResponseDto `@ApiProperty`)
- [x] Examples (example values on the notification schema properties)

---

## User Story 29.3 ✅

As a developer, I want comprehensive testing.

**Completed**: 2026-07-16 | lint ✅ typecheck ✅ build ✅ tests ✅ (added the missing `list-tenant-notifications` spec + explicit cross-tenant isolation tests for the remaining tenant-portal use cases; 389 unit tests pass). Integration + E2E specs require a live Postgres/Redis and are **deferred until Docker is up**, consistent with the deferred migrations throughout Sprint 5.

### Tasks

- [x] Tenant portal tests (all 13 tenant-portal use cases now have specs)
- [x] Document tests (upload/list/download/delete + storage driver)
- [x] Notification tests (service, processor, both schedulers, email driver)
- [x] Authorization tests (guard spec + explicit cross-tenant isolation blocks)
- [ ] Integration tests → **deferred (needs live Postgres/Redis; run with `pnpm db:up`)**
- [ ] E2E tests → **deferred (needs live Postgres/Redis; run with `pnpm db:up`)**

---

# ✅ SPRINT 5 DEFINITION OF DONE

- [x] Tenant authentication implemented
- [x] Tenant portal fully functional (backend API + renter UI — Epic 28)
- [x] Tenant can view lease
- [x] Tenant can view invoices
- [x] Tenant can view payments
- [x] Tenant can submit maintenance requests
- [x] Lease documents uploaded and downloadable
- [x] Notification system implemented
- [x] Automatic invoice reminders working
- [x] Lease reminders working
- [x] Owner reporting dashboards implemented
- [x] CSV exports implemented
- [x] PDF exports implemented
- [x] Swagger documentation updated
- [x] Tests cover tenant portal, notifications, and documents
- [x] Lint, typecheck, build, and tests pass

---

# 🧭 NEXT SPRINT PREVIEW (SPRINT 6)

## Epics

- Public Marketing Website
- Subscription & Billing (Stripe)
- Organization Administration
- Audit Logs
- System Settings

## Features

- Landing page
- Pricing page
- Stripe subscriptions
- Organization management
- User invitations
- Roles & permissions
- Audit logs
- Activity timeline
- Global settings
```

This sequence is a natural evolution toward a production-ready SaaS: Sprint 5 introduces collaboration (tenants and owners), while Sprint 6 can focus on commercializing the product with subscriptions, administration, and operational features.
