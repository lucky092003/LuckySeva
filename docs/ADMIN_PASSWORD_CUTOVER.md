# Admin password cutover

Deploy PR #160 and verify its live commit before applying this change. The intermediate backend rejects admin login if the legacy setting has been removed. Older revisions can fall back to the historical shared password, so keep them out of service during cutover and roll forward if a release fails.

Apply `20261122180000_admin_credentials.sql` then `20261124100000_admin_login_limiter.sql` and `20261125120000_admin_login_client_limits.sql` in the target Supabase project, or let the configured deployment migration step apply both. If the credential migration is already applied, apply the remaining limiter migrations before deploying this revision. Verify that the ASGI server resolves the source client IP through the trusted proxy chain and that two independent networks receive separate sign-in budgets. The API uses the ASGI client address and does not read forwarding headers directly. Coordinate a brief admin maintenance window while switching to the matching backend and admin frontend. Customized passwords are migrated to salted bcrypt hashes of SHA-256 digests. The shared default is retired. Historical password-setting audit details are redacted while their IDs and timestamps are retained.

After deployment, sign in with the existing custom password and change it. Verify the old password is rejected and the new credential works. Database backups and previously exported logs may still contain older credentials. Existing signed admin sessions retain their expiry.

## Bootstrap an empty or default-only installation

From the backend directory in a trusted environment with the target service-role settings loaded, run:

```sh
python - <<'PY'
from getpass import getpass
from app.db import db
password = getpass("Initial admin password (12–1024 characters): ")
if password != getpass("Confirm password: "):
    raise SystemExit("Passwords do not match")
result = db().rpc("rotate_admin_password", {"p_current": None, "p_new": password}).execute()
print("Initialized" if result.data is True else "Refused: check length or existing credential")
PY
```

Bootstrap succeeds only when the credential store is empty. The HTTP rotation endpoint requires the current password.
