#!/usr/bin/env bash
# Levanta un Postgres temporal, aplica la migración y corre las pruebas SQL.
# Requiere binarios de PostgreSQL 15+ (initdb, pg_ctl, psql) en el PATH.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
DIR="$(mktemp -d)"
PORT="${PGPORT_TEST:-5499}"
initdb -D "$DIR/data" -A trust >/dev/null
pg_ctl -D "$DIR/data" -o "-p $PORT -k $DIR" -l "$DIR/log" start >/dev/null
trap 'pg_ctl -D "$DIR/data" stop >/dev/null; rm -rf "$DIR"' EXIT
psql -h "$DIR" -p "$PORT" -d postgres -v ON_ERROR_STOP=1 -q \
  -f "$ROOT/supabase/tests/00_stub_supabase.sql" \
  -f "$ROOT/supabase/migrations/20261210000000_init.sql"
psql -h "$DIR" -p "$PORT" -d postgres -f "$ROOT/supabase/tests/10_sync_and_limits.sql"
psql -h "$DIR" -p "$PORT" -d postgres -v ON_ERROR_STOP=1 -q -f "$ROOT/supabase/migrations/20261210180000_library_cloud.sql"
psql -h "$DIR" -p "$PORT" -d postgres -f "$ROOT/supabase/tests/20_library.sql"
psql -h "$DIR" -p "$PORT" -d postgres -v ON_ERROR_STOP=1 -q -f "$ROOT/supabase/migrations/20261210183500_fix_media_upload_policy.sql" -f "$ROOT/supabase/migrations/20261210190000_folders_and_features.sql" -f "$ROOT/supabase/migrations/20261210230000_brand_kits.sql"
psql -h "$DIR" -p "$PORT" -d postgres -f "$ROOT/supabase/tests/30_folders.sql"
psql -h "$DIR" -p "$PORT" -d postgres -f "$ROOT/supabase/tests/40_brand.sql"
psql -h "$DIR" -p "$PORT" -d postgres -v ON_ERROR_STOP=1 -q -f "$ROOT/supabase/migrations/20261216190000_plan_table_v2.sql"
psql -h "$DIR" -p "$PORT" -d postgres -f "$ROOT/supabase/tests/50_plans_v2.sql"
psql -h "$DIR" -p "$PORT" -d postgres -v ON_ERROR_STOP=1 -q -f "$ROOT/supabase/migrations/20261217160000_design_templates.sql"
psql -h "$DIR" -p "$PORT" -d postgres -f "$ROOT/supabase/tests/60_design_templates.sql"
psql -h "$DIR" -p "$PORT" -d postgres -v ON_ERROR_STOP=1 -q -f "$ROOT/supabase/migrations/20261218170000_output_links.sql"
psql -h "$DIR" -p "$PORT" -d postgres -f "$ROOT/supabase/tests/70_output_links.sql"
psql -h "$DIR" -p "$PORT" -d postgres -v ON_ERROR_STOP=1 -q -f "$ROOT/supabase/migrations/20261226120000_assistant_quota.sql"
psql -h "$DIR" -p "$PORT" -d postgres -v ON_ERROR_STOP=1 -f "$ROOT/supabase/tests/80_assistant_quota.sql"
