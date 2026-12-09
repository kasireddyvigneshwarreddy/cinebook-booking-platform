# CineBook System Architecture

## Overview

CineBook is a full-stack movie and live event ticket-booking platform organized as an npm workspaces monorepo:

- `apps/web`: React + Vite + TypeScript + Tailwind CSS customer, theatre manager, and admin portals.
- `apps/api`: Node.js + Express + TypeScript REST API, Socket.IO real-time seat-locking engine, and Prisma ORM.
- `packages/shared`: Shared domain constants, pricing/tax calculators, Zod schemas, and TypeScript contracts.

## Core Data Flow

1. **Discovery**: Customer selects a city (`Hyderabad`, `Vijayawada`, `Guntur`, `Bengaluru`, `Chennai`, `Mumbai`) and browses movies, events, sports, and theatres via REST endpoints backed by PostgreSQL.
2. **Real-Time Seat Locking**: Selecting a show opens a Socket.IO room (`show:<showId>`). Seat lock requests execute inside Prisma serializable/row-locked database transactions, assigning a 10-minute `lockedUntil` timestamp and broadcasting live state updates to all connected clients.
3. **Booking & Payments**: Checkout computes ticket subtotal, convenience fee (8% or minimum ₹20), 18% GST on convenience fee, and coupon discounts. Payment orders are created via Razorpay test mode (or isolated mock payment adapter when keys are unconfigured), verified via HMAC signature / webhook, and finalized atomically.
4. **Digital Tickets & Entry Verification**: Confirmed bookings generate a unique booking code, embedded QR payload, and downloadable PDF ticket. Theatre managers scan/verify QR payloads at entry.
5. **Portals & Security**: JWT authentication with bcrypt password hashing, RBAC (`CUSTOMER`, `THEATRE_MANAGER`, `ADMIN`), rate limiting, Zod validation, and persistent `ActivityLog` auditing.
