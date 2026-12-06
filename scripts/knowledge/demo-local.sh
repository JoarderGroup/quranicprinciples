#!/usr/bin/env bash
# QP-0202 local demo: Al-Mīzān sample import (stays unreviewed) plus the
# synthetic reviewed records and synthetic editorial workflow. Local stack only.
set -euo pipefail
cd "$(dirname "$0")/../.."
DB_URL="postgresql://postgres:postgres@127.0.0.1:54322/postgres"
case "${NEXT_PUBLIC_SUPABASE_URL:-http://127.0.0.1:54321}" in
  http://127.0.0.1:*|http://localhost:*) ;;
  *) echo "refusing: NEXT_PUBLIC_SUPABASE_URL is not local" >&2; exit 1 ;;
esac
supabase status >/dev/null || { echo "start the local stack first: supabase start" >&2; exit 1; }
# The local stack's service key is a fixed public demo value; read it from the CLI.
eval "$(supabase status -o env | grep -E '^(API_URL|SERVICE_ROLE_KEY)=')"
SUPABASE_URL="$API_URL" SUPABASE_SERVICE_ROLE_KEY="$SERVICE_ROLE_KEY" \
  node scripts/knowledge/import-archive.mjs --archive "${QP_ARCHIVE_DIR:-$HOME/HQ/20_Businesses/QP/Quranic-Principles/Qp-tree-archive}" --sample mizan --apply --report /dev/null
psql "$DB_URL" -v ON_ERROR_STOP=1 -q -f scripts/knowledge/demo-seed.sql >/dev/null
psql "$DB_URL" -v ON_ERROR_STOP=1 -q -f scripts/knowledge/demo-editorial.sql >/dev/null
echo "local demo data loaded"
