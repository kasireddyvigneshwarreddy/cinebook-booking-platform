# Movie Booking Flow

CineBook checkout is built around temporary seat holds, idempotent booking creation, payment verification, and final confirmation.

## High-level sequence
1. The customer selects a show and one or more seats.
2. The API validates the show and seat identifiers and applies a temporary lock.
3. The client starts checkout with the selected show, seat IDs, and an idempotency key.
4. The API creates or returns the existing payment/booking operation for that key.
5. The payment provider completes checkout.
6. The client submits the provider result to the booking verification endpoint.
7. The API verifies the signature and finalizes the booking before the UI displays confirmation.

## Idempotency
The booking request requires an idempotency key between 12 and 100 characters. Reuse the same key when retrying the same logical request; create a new key when the show or selected seat set changes.

## Limits and validation
The request schema requires a UUID show ID, an array of 1–10 UUID seat IDs, and an idempotency key. The seat-lock service also enforces the configured maximum active seats per customer and prevents locking seats held by another customer.

## Failure handling
Treat payment completion and booking confirmation as separate states. If verification fails or is delayed, show the support message and retain the payment reference; do not claim the booking is confirmed until the API returns a confirmed booking code.

## Related guides
- [Seat locking](seat-locking.md)
- [Payment verification](payments.md)
- [Frontend checkout](frontend-checkout.md)

## Regression testing notes

When testing the movie details and checkout journey, mock each API endpoint with its own response shape. The movie detail endpoint returns a movie object, while the showtime endpoint returns a list; reusing one generic mock response can make nested components fail for reasons unrelated to the booking behavior.
