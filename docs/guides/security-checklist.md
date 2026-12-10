# Security Review Checklist

Use this checklist when changing authentication, booking, payment, or administrative behavior.

## Identity and access
- Protect private routes with authentication middleware.
- Enforce role checks for privileged operations.
- Scope customer-owned records by the authenticated user ID.
- Avoid exposing password hashes, reset tokens, or private profile fields.

## Input and output
- Validate request bodies with the shared validation middleware.
- Normalize and constrain query parameters.
- Escape user-controlled values inserted into HTML email templates.
- Return generic unexpected-error messages in production.

## Booking and payment
- Keep idempotency checks on booking creation.
- Perform payment signature verification on the server.
- Keep seat updates conditional and transactional.
- Do not trust client-side seat availability or payment callbacks as authoritative.

## Operations
- Keep secrets in environment configuration.
- Apply rate limits to sensitive authentication endpoints.
- Avoid storing secrets or unnecessary personal data in audit metadata.
- Review dependency and CI alerts before release.
