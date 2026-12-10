# Payments and Verification

CineBook uses a payment adapter for checkout and a server-side verification step before confirming a booking.

## Checkout responsibilities
The API validates booking input, checks idempotency, and creates the payment order. The web client loads the Razorpay checkout script on demand and passes the order details returned by the API to the provider UI.

## Verification
After the provider handler returns, the client sends the order ID, payment ID, and signature to the API verification route. The server is responsible for validating the signature and updating booking/payment state. A browser callback alone is not proof of payment.

## Safe retries
Keep the original booking ID and payment reference when verification is pending. Retry verification only with the same provider result; do not create a second booking to recover a pending payment.

## Configuration
Payment credentials belong in environment configuration. The API reports a controlled error when online payment credentials are not configured. Never commit live credentials or include them in frontend bundles.

## Support diagnostics
When a customer reports a charged payment without a confirmed ticket, collect the booking reference and provider payment reference through the approved support process. Never ask for passwords, tokens, or full card details.

## Related guides
- [Booking flow](booking-flow.md)
- [Frontend checkout](frontend-checkout.md)
- [Email notifications](email-notifications.md)
