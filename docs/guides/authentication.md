# Authentication and Account Lifecycle

This guide describes the authentication behavior implemented by the CineBook API.

## Registration and sign-in
- Registration accepts a trimmed name, normalized email, password, and optional phone, referral code, and preferred city ID.
- Passwords must be 8–128 characters. Duplicate email addresses are rejected with a conflict response.
- Sign-in normalizes email, rejects missing or inactive accounts, and verifies the password hash with bcrypt.
- Successful registration and sign-in return a bearer token and a limited user profile.

## Authenticated requests
Send the token in the standard `Authorization: Bearer <token>` header. Protected routes use authentication middleware; optional authentication is used by endpoints that can return public results while personalizing them for signed-in customers.

## Profile and password changes
The profile endpoint accepts name, phone, avatar URL, and preferred city fields. Password changes require the current password and a new password that meets the minimum length.

## Account recovery
Password-reset requests use a random token. The API stores a SHA-256 hash and an expiry timestamp, then sends the raw token through the email service. Treat reset links as secrets and do not log them.

## Security notes
- Keep JWT secrets and SMTP credentials out of source control.
- Use HTTPS in deployed environments.
- Never store or return password hashes.
- Keep login and recovery endpoints behind the configured rate limiter.
- Review audit records for account lifecycle events.
