# Frontend Checkout Lifecycle

The movie checkout button coordinates booking creation, provider script loading, payment handoff, and server-side verification.

## Request identity
The component prevents duplicate clicks while checkout is starting. It fingerprints the show and sorted seat IDs and reuses the idempotency key for retries of the same selection. A changed show or seat set receives a new key.

## Provider loading
The Razorpay script is loaded on demand. If the script cannot be loaded, the component reports a recoverable error and releases its loading state so the customer can retry.

## Payment handler
The provider handler posts the returned order, payment, and signature values to the API verification route. The component calls the completion callback only after the API confirms a booking code.

## Dismissal and errors
Dismissing the provider modal resets loading state. Errors are passed to the parent through the error callback. Keep payment verification failures distinct from successful booking confirmation.

## Accessibility
Keep the button disabled while processing or when no seats are selected, and preserve clear button text that communicates the current action.

## Related guides
- [Booking flow](booking-flow.md)
- [Payment verification](payments.md)
- [Booking history UI](booking-history-ui.md)
