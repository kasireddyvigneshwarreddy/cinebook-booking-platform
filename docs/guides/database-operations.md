# Database Operations

The API uses Prisma ORM with PostgreSQL. The Prisma schema is the source for generated client types and database model mappings.

## Safe workflow
1. Update the Prisma schema for an intentional model or relation change.
2. Generate the Prisma client.
3. Create and review the appropriate migration for persistent schema changes.
4. Apply migrations to a disposable development database.
5. Update affected services, route contracts, and tests.
6. Run typecheck, automated tests, and production builds.

## Environment separation
Keep local, CI, staging, and production database URLs separate. Never point a local schema push or reset command at a production database.

## Data integrity
Booking and seat-lock operations rely on database constraints and transactions. Preserve transaction boundaries and conditional updates when modifying these flows. Add regression tests for concurrency-sensitive behavior.

## Recovery
Back up persistent data before production migrations and follow the deployment team's approved rollback procedure. Client generation alone does not prove a migration was safely applied.

## Related guides
- [Local development](local-development.md)
- [Environment configuration](environment-config.md)
- [Deployment runbook](deployment-runbook.md)
