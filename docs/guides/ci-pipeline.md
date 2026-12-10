# Continuous Integration

The repository's GitHub Actions workflow is defined in `.github/workflows/ci.yml`.

## Verification stages
The workflow checks out the repository, installs dependencies, prepares the Prisma client, typechecks the workspaces, runs automated tests, and builds production bundles. The database service used by integration tests is provisioned as part of the workflow.

## Interpreting failures
- Install failures usually indicate lockfile, registry, or package configuration problems.
- Prisma generation failures usually indicate schema/client mismatch.
- Typecheck failures should be fixed before test debugging.
- Test failures should be grouped by failing suite and root cause; a shared mock or fixture defect may cause many suites to fail at once.
- Build failures can expose issues not covered by typechecking or tests.

## Pull request policy
Keep PRs focused, include a clear summary and validation notes, and wait for the required workflow to finish. Do not merge based only on a green local test or an in-progress GitHub Actions run.

## Related guides
- [Testing strategy](testing-guide.md)
- [Database operations](database-operations.md)
- [Deployment runbook](deployment-runbook.md)
