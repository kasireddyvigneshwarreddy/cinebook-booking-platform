# API Error Response Contract

CineBook API errors use a consistent JSON envelope so the web application can present actionable feedback.

## Response shape
Errors use `success: false` and an `error` object containing a stable code and human-readable message. Validation errors may include flattened field details. Application errors include their configured status code and optional details.

## Error categories
- Validation errors: malformed request bodies or query values; HTTP 400.
- Application errors: known domain errors with an explicit status and code.
- Not found: unmatched routes or missing resources; HTTP 404.
- Unexpected errors: HTTP 500. Production responses use a generic message rather than exposing internal exception details.

## Client guidance
Use HTTP status and stable error code for control flow. Display messages as user-facing text only after normal UI escaping. Do not parse stack traces or depend on internal exception wording.

## Maintenance
When adding an application error, use the shared error classes and add a focused middleware test for status, code, message, and details behavior.

## Related guides
- [Testing strategy](testing-guide.md)
- [Local development](local-development.md)
- [Security checklist](security-checklist.md)
