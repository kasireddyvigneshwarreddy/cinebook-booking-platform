# Deployment Verification Runbook

Use this checklist when preparing a CineBook release. Adapt hosting-specific commands to the approved deployment platform.

## Before deployment
- Confirm the intended commit and reviewed pull requests.
- Require successful CI typecheck, automated tests, and production builds.
- Verify database backup status and review pending migrations.
- Confirm required runtime secrets are configured in the target environment.
- Verify payment and email integrations are configured for the intended environment.

## Deployment
- Deploy the reviewed application build.
- Apply database migrations using the approved release process.
- Confirm API and web services start successfully.
- Check application logs for startup or configuration errors.

## Smoke checks
- Load the public discovery experience.
- Verify city, movie, theatre, show, and event discovery.
- Verify sign-in and profile access.
- Exercise a non-production booking/payment path.
- Verify booking history and email adapter behavior.

## Rollback
If a release causes data integrity or availability issues, stop further rollout and follow the platform's approved rollback and database recovery procedures. Do not run ad hoc destructive migrations during an incident.
