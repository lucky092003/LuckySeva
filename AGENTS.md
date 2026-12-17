# LuckySeva agent guide

LuckySeva is a home-services marketplace. The React/Vite frontend builds for
customer, provider or admin. FastAPI owns data access and uses Supabase Postgres.

## Start here

| Task | Read first |
|---|---|
| Project structure, conventions and role boundaries | [Agent context](AGENT_CONTEXT.md) and [architecture](docs/ARCHITECTURE.md) |
| Local environment setup | [Setup](docs/SETUP.md) |
| Booking, provider matching and other user flows | [Features](docs/FEATURES.md) |
| API, auth or database changes | [API](docs/API.md), [security](docs/SECURITY.md) and [database](docs/DATABASE.md) |
| UI and theme changes | [UI theme](docs/UI_THEME.md) |
| Cross-role verification | [QA smoke tests](docs/QA_SMOKE_TESTS.md) |
| Third-party services | [Integrations](docs/INTEGRATIONS.md) |
| Checks and pull requests | [Contributing](CONTRIBUTING.md#local-checks) |
| Deployment and native releases | [Deployment](docs/DEPLOYMENT.md), [publishing](PUBLISHING.md) and [release workflow](docs/RELEASE.md) |

## Work through a change

1. Identify which roles and platforms the task affects. For a change that crosses
   layers, trace the screen through `frontend/src/services/api.ts`, the FastAPI
   router in `backend/app/routers/` and the relevant queries or migrations.
2. Keep service-role credentials on the backend. Preserve role guards and resource
   ownership or eligibility checks when changing data access.
3. Run the relevant checks in the [contributor guide](CONTRIBUTING.md#local-checks).
   Use a development Supabase project for local work and verify the affected role
   in its own build when behaviour changes.
4. Update the affected documentation when a contract or workflow changes. Report
   which checks ran and which runtime behaviours still need verification.

Confirm current behaviour against the implementation, migrations and CI
configuration when a reference differs from the code.

## Git commit attribution

When authorized to commit on behalf of the repository owner, use the owner's
existing GitHub commit identity, Lucky Patel
(`123616270+lucky092003@users.noreply.github.com`). Preserve the identities of
other human contributors. Check the effective author and committer before
committing. Omit Codex, Copilot, and other AI tool identities from commit authors,
committers, and `Co-authored-by` trailers. If the environment forces a bot
identity or trailer, leave the changes uncommitted for the authorized human to
commit. Preserve the existing Git history.
