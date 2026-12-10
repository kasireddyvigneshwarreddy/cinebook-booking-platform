# Real-Time Seat Updates

CineBook uses Socket.IO to broadcast seat state changes so customers viewing the same show can see availability updates without manually refreshing.

## Room model
Seat updates are scoped to a show room. A client should subscribe only while viewing that show's seat map and leave the room when navigating away.

## Consistency
The database remains the source of truth. Socket events are notifications that seat state changed; clients should reconcile with the API seat map after reconnecting, receiving an unexpected payload, or detecting a gap in updates.

## Client lifecycle
- Register listeners when the seat map mounts.
- Remove listeners during cleanup to prevent duplicate updates.
- Leave the show room when the active show changes.
- Handle disconnects and reconnects without assuming the previous seat map is current.

## Failure behavior
If real-time delivery is unavailable, keep the seat map usable through API refreshes and display a non-blocking connection status. Never let a socket event bypass server-side seat-lock validation.

## Related guides
- [Seat locking](seat-locking.md)
- [Booking flow](booking-flow.md)
- [Testing strategy](testing-guide.md)
