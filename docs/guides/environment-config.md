# Environment Configuration

Runtime configuration is centralized in the API configuration module. Keep environment-specific values outside source code and validate required settings at application startup.

## Secret handling
Never commit API keys, JWT signing secrets, SMTP passwords, database credentials, or payment provider secrets. Use the deployment platform's secret manager for hosted environments and local untracked environment files for development.

## Integration settings
The application may use PostgreSQL, Razorpay, SMTP, and other external services. Some integrations have explicit mock or unconfigured behavior for development and tests; production readiness must be verified separately.

## Configuration changes
1. Add new variables to the centralized environment schema.
2. Document purpose and whether each variable is required.
3. Provide a safe development default only when appropriate.
4. Add tests for invalid or missing values where practical.
5. Update deployment configuration through the approved secret-management workflow.

Do not expose server-only secrets through Vite client variables.

## Related guides
- [Local development](local-development.md)
- [Database operations](database-operations.md)
- [Security checklist](security-checklist.md)
