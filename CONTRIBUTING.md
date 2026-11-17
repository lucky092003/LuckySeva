# Contributing to LuckySeva

Use [the setup guide](docs/SETUP.md) to run the app with a development Supabase
project. The [README](README.md#documentation) links to the API, schema, deployment,
and product references.

## Branch and pull request

1. Update your local `master` and create a branch for the change.
2. Run the checks for the affected components and update the relevant docs when
   setup, API behaviour, migrations or deployment steps change.
3. Open a pull request targeting `master`. Describe what changed, which roles or
   platforms are affected, and how you verified it. Include screenshots or a
   preview link for UI changes.
4. Check the [CI run](.github/workflows/ci.yml) and the affected Vercel preview
   before merging. The [deployment guide](docs/DEPLOYMENT.md) covers rollout.

## Local checks

From `frontend/`, with the dependencies installed using `npm ci`:

```sh
npm run lint
npm run typecheck
npm run test:unit
npm run build
```

From `backend/`, with the Python virtual environment activated:

```sh
python -m pip install -r requirements.txt -r requirements-dev.txt
ruff check app tests
python -m pytest tests -q
```

From `backend/supabase/functions/`, with Deno 2 installed:

```sh
deno task lint
deno task check
deno task test
```

For SQL changes, CI applies the migrations in order twice against a temporary
Postgres instance. For native changes, CI builds debug APKs for customer and
provider and a customer iOS simulator build. Check the relevant role and device
behaviour separately when the change affects runtime behaviour.
