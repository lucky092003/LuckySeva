"""Read-only compatibility checks before a Render revision accepts traffic."""
import json
from pathlib import Path


MIGRATIONS = Path(__file__).resolve().parents[1] / "supabase" / "migrations"


def verify_render_schema(client):
    manifests = sorted(MIGRATIONS.glob("*.deploy-check.json"))
    if not manifests:
        raise RuntimeError("Render schema checks are missing from the deployed package")
    for path in manifests:
        check = json.loads(path.read_text())
        result = client.rpc(check["rpc"], check["args"]).execute()
        if result.data is not check["expected"]:
            raise RuntimeError(f"Unexpected response for migration check {path.stem}")
        for table, columns in check.get("tables", {}).items():
            client.table(table).select(columns).limit(0).execute()
    if any(MIGRATIONS.glob("*_partner_support.sql")) or (MIGRATIONS / "20261121150000_provider_support_tickets.sql").is_file():
        client.table("provider_support_tickets").select("id,professional_id,message,status,created_at,reply").limit(0).execute()
