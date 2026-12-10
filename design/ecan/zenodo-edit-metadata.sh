#!/usr/bin/env bash
# Edit metadata on the latest published Zenodo deposition (no new files / no new version).
# Usage: ./zenodo-edit-metadata.sh
set -euo pipefail
DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$DIR"

META="$DIR/zenodo-deposition-metadata.json"
RECORD_FILE="$DIR/zenodo-record.txt"
TOKEN_FILE="$DIR/.zenodo-token"

RECORD_ID="${ZENODO_RECORD_ID:-}"
if [[ -z "$RECORD_ID" ]] && [[ -f "$RECORD_FILE" ]]; then
  RECORD_ID="$(grep -E '^latest_version_record=' "$RECORD_FILE" | tail -1 | sed 's/.*records\///' | tr -d '\r')"
fi
if [[ -z "$RECORD_ID" ]]; then
  echo "Missing latest record id (zenodo-record.txt or ZENODO_RECORD_ID)." >&2
  exit 1
fi

if [[ -z "${ZENODO_ACCESS_TOKEN:-}" ]] && [[ -f "$TOKEN_FILE" ]]; then
  ZENODO_ACCESS_TOKEN="$(tr -d '[:space:]' < "$TOKEN_FILE")"
fi
if [[ -z "${ZENODO_ACCESS_TOKEN:-}" ]]; then
  echo "Missing Zenodo token (see zenodo-upload.md)." >&2
  exit 1
fi

API="https://zenodo.org/api"
UA="ECAN-Framework-Spec/metadata-edit (Ambient Technology Group; mike@ambienttechnologygroup.com)"
AUTH=(-H "Authorization: Bearer $ZENODO_ACCESS_TOKEN" -H "User-Agent: $UA")

echo "Unlocking deposition $RECORD_ID for metadata edit..."
curl -sf "${AUTH[@]}" -X POST \
  "$API/deposit/depositions/${RECORD_ID}/actions/edit" >/dev/null

echo "PUT metadata from $META..."
curl -sf "${AUTH[@]}" -X PUT -H "Content-Type: application/json" \
  --data-binary @"$META" \
  "$API/deposit/depositions/${RECORD_ID}" >/dev/null

echo "Publishing metadata update..."
PUBLISH_JSON="$(curl -sf "${AUTH[@]}" -X POST \
  "$API/deposit/depositions/${RECORD_ID}/actions/publish")"

DOI="$(printf '%s' "$PUBLISH_JSON" | python3 -c "import sys,json; print(json.load(sys.stdin).get('doi',''))")"
echo "Done. Record https://zenodo.org/records/${RECORD_ID} DOI=$DOI"
