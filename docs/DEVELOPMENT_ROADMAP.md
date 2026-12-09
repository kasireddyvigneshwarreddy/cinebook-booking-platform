# CineBook Development Roadmap

## Phases

1. **Phase 1 — Initialization & Architecture**
   - Fresh repository, monorepo workspaces, `@cinebook/shared`, architecture & progress trackers, CI & Docker setup.
2. **Phase 2 — Database Schema & Migrations**
   - Normalized 24-model PostgreSQL schema with Prisma ORM (`User`, `Role`, `Movie`, `Genre`, `Cast`, `City`, `Theatre`, `TheatreManager`, `Screen`, `Seat`, `Show`, `ShowSeat`, `Booking`, `BookingSeat`, `Payment`, `Refund`, `Coupon`, `Event`, `EventCategory`, `EventTicket`, `Review`, `Wishlist`, `Notification`, `ActivityLog`), indexes, and idempotent seed script.
3. **Phase 3 — Backend API & Real-Time Engine**
   - Express app, security middleware, JWT auth & reset flow, movies/cities/theatres/screens/shows APIs, Socket.IO seat-locking & expiration worker, booking & payment adapters, QR/PDF tickets, events/sports, reviews/wishlist, notifications, manager & admin portals.
4. **Phase 4 — Customer, Manager & Admin Frontends**
   - Cinematic dark-red/charcoal design system, homepage carousels, movie discovery & details, interactive Silver/Gold/Premium seat map with Socket.IO, checkout & Razorpay/mock payment UI, QR/PDF digital ticket viewer, events & sports booking, user profile, theatre manager portal, and admin analytics dashboard.
5. **Phase 5 — Automated Testing**
   - Shared unit tests, backend API & concurrency integration tests (Supertest + Vitest), frontend component tests (React Testing Library), and Playwright E2E flows.
6. **Phase 6 — Deployment & Final Verification**
   - Production builds, Vercel & Render deployment configs, hosted PostgreSQL migration & seed, live verification, and final documentation.
