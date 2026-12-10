# Testing Guide

CineBook uses Vitest for unit and integration tests, Supertest for API requests, and React Testing Library for web components.

## Test layers
- Utility and service tests verify deterministic rules such as parameter normalization, audit persistence, and seat-lock operations.
- API route tests exercise request validation, authentication, Prisma interactions, response envelopes, and error paths.
- Web component tests verify loading, success, empty, and error states as well as user interactions.
- CI typechecks workspaces, runs automated tests, and builds production bundles.

## Writing API tests
Mock external dependencies at module boundaries. Keep authentication mocks complete when importing the application, including optional-auth exports used by other routers. Use valid UUIDs wherever request schemas require UUIDs. Assert the actual contract, not unrelated implementation details.

## Writing component tests
Prefer accessible roles and labels. Wait for asynchronous UI updates, clean up timers and listeners, and wrap state updates in testing-library interaction helpers.

## Before opening a pull request
Run the focused test first, then workspace test and typecheck commands. CI must pass before merging.

## Related guides
- [CI pipeline](ci-pipeline.md)
- [API error contract](error-contract.md)
- [Local development](local-development.md)
