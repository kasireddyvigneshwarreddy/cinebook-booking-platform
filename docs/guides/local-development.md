# Local Development Setup

CineBook is an npm workspaces monorepo with a React web application, Express API, and shared package.

## Prerequisites
- A supported Node.js runtime and npm.
- PostgreSQL for local API integration and Prisma operations.
- Git and a code editor.

## Initial setup
1. Clone the repository and install dependencies from the repository root.
2. Configure the API environment using the variable names documented by the API configuration module and your local deployment setup.
3. Start PostgreSQL and create a development database.
4. Generate the Prisma client and apply the project's migrations or schema workflow.
5. Seed development data when needed.
6. Start the API and web workspaces using their package scripts.

## Validation commands
The API workspace exposes build, typecheck, test, Prisma generate, migrate, push, and seed scripts. The web workspace has its own test and build scripts. The root CI workflow is the authoritative combined validation.

## Safe practices
Use local-only credentials, never commit environment files, and avoid running destructive schema commands against shared databases. Verify the active workspace before running package commands.

## Related guides
- [Environment configuration](environment-config.md)
- [Database operations](database-operations.md)
- [Testing strategy](testing-guide.md)
