# CineBook — Movie & Event Ticket Booking Platform

CineBook is a full-stack, cinematic movie and live event ticket-booking platform built from scratch with React, TypeScript, Tailwind CSS, Node.js, Express, Prisma ORM, PostgreSQL, and Socket.IO.

## Key Capabilities

- **Customer Experience**: Cinematic discovery homepage, featured carousels, city-based theatre & showtime filtering, movie details, cast/crew, trailers, ratings, reviews, and wishlists.
- **Interactive Real-Time Seat Booking**: Multi-tier seating (Silver, Gold, Premium) with Socket.IO live seat locking, automatic lock expiration, and transactional double-booking prevention.
- **Bookings & Payments**: Dynamic fare breakdown (ticket total, convenience fee, GST), coupon discounts, Razorpay test mode + isolated mock payment adapter, webhook verification, and duplicate payment protection.
- **Digital Tickets**: Unique booking IDs, QR code generation, PDF ticket export, and theatre-entry QR validation.
- **Events & Sports**: Dedicated booking flow for Concerts, Sports, Comedy, Theatre, Festivals, and Special Events.
- **Role-Based Portals**: Customer profile & history, Theatre Manager portal (screens, seats, show scheduling, occupancy, QR verification), and Admin dashboard (analytics, entity management, audit logs).

## Tech Stack

- **Frontend**: React, Vite, TypeScript, Tailwind CSS, React Router, Axios, TanStack React Query, Lucide React, Socket.IO Client
- **Backend**: Node.js, Express.js, TypeScript, Prisma ORM, PostgreSQL, JWT, bcrypt, Socket.IO
- **Integrations**: Razorpay (test mode / isolated mock adapter), QRCode, PDFKit, Nodemailer, Cloudinary
- **Testing**: Vitest, React Testing Library, Supertest, Playwright

## Documentation

- [System Architecture](docs/ARCHITECTURE.md)
- [Development Roadmap](docs/DEVELOPMENT_ROADMAP.md)
- [GitHub Progress](docs/GITHUB_PROGRESS.md)
- [Commit Tracker](docs/COMMIT_TRACKER.md)
- [PR Tracker](docs/PR_TRACKER.md)
