# Email Notifications

The email service provides a single adapter for application messages and currently supports booking confirmation and password-reset messages.

## Delivery modes
When SMTP host, user, and password are configured, the service creates an SMTP transport and sends messages using the configured sender address. Without SMTP configuration, the service uses a mock adapter and returns a successful mock delivery result. In non-test environments the mock adapter writes a concise informational log.

## Template safety
Dynamic values inserted into HTML are escaped with the service's HTML escaping helper. Continue to escape all user-controlled values before adding them to markup. URL query values must be encoded before they are placed in a link.

## Message content
Booking confirmations include the booking code, show or event, venue, time, seats or pass, and total. Password-reset emails include a one-hour reset link.

## Local testing
Use mock mode for local tests. Do not use real customer addresses or production SMTP credentials in automated tests. Keep HTML and plain-text versions aligned when changing a template.

## Related guides
- [Authentication](authentication.md)
- [Payment verification](payments.md)
- [Audit logging](audit-logging.md)
