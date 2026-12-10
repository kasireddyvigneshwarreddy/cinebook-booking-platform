# Seat Locking Lifecycle

The seat-lock service protects a show from conflicting selections while a customer completes checkout.

## Lock operation
The service rejects an empty selection and selections above the configured maximum. Duplicate seat IDs are removed before the transaction begins. The transaction checks that the show exists and is active, releases expired locks for that show, and confirms every requested seat belongs to the show.

A customer may not exceed the configured active-seat limit for a show. Booked seats, blocked seats, and seats locked by another customer are unavailable.

## Concurrency protection
The update is conditional on each seat still being available or already locked by the same customer. If the number of updated rows differs from the requested unique seat count, the operation fails with a concurrency conflict. The transaction uses serializable isolation.

## Unlock operation
Unlocking is scoped by show ID, seat IDs, locked status, and owner user ID. An empty unlock request is a no-op.

## Expiration
The maintenance function finds locks whose expiry is at or before the current time, releases them, increments seat versions, and groups released seat IDs by show. The seat-map endpoint also releases expired locks before returning the current map.

## Client behavior
Refresh the seat map after conflicts, keep the lock expiry visible during checkout, and never treat a client-side countdown as authoritative over the API.

## Related guides
- [Booking flow](booking-flow.md)
- [Real-time seat updates](realtime-events.md)
- [Payment verification](payments.md)
