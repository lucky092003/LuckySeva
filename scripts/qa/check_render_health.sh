#!/usr/bin/env bash
set -euo pipefail

curl --silent --show-error --fail --max-time 120 --retry 3 --retry-delay 10 \
  --retry-all-errors --write-out '\n%{http_code}' "${BASE_URL%/}/health" |
  python3 -c '
import json
import sys

body, _, status = sys.stdin.read().rpartition("\n")
if status != "200":
    raise SystemExit(f"Health probe returned HTTP {status}")
try:
    result = json.loads(body)
except ValueError:
    raise SystemExit("Health probe did not return valid JSON") from None
if not isinstance(result, dict) or result.get("ok") is not True:
    raise SystemExit("Health probe did not confirm ok:true")
print("Alive.")
'
