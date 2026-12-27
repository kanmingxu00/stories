#!/usr/bin/env bash
# Usage: pgtest.sh <name> <worktree> [test files...]   Throwaway network-less Postgres: applies all migrations, runs pgTAP.
# Exits non-zero on failure. Container r5-<name> is always removed. KEEP=1 leaves it running for probes.
set -uo pipefail
N="r5-$1"; W="$2"; shift 2
docker rm -f "$N" >/dev/null 2>&1
[ "${KEEP:-}" = 1 ] || trap 'docker rm -f "$N" >/dev/null 2>&1' EXIT
docker run -d --name "$N" --network none -e POSTGRES_PASSWORD=postgres -e JWT_SECRET=throwaway-local-secret-000000000000 -e JWT_EXP=3600 \
  public.ecr.aws/supabase/postgres:17.11.0.006 postgres -c config_file=/etc/postgresql/postgresql.conf -c fsync=off -c cron.database_name=postgres >/dev/null || exit 2
for i in $(seq 1 60); do docker logs "$N" 2>&1 | grep -q "PostgreSQL init process complete" && docker exec "$N" pg_isready -q -U postgres -h localhost && break; sleep 0.5; done
sleep 1
# auth/storage tables as the real services create them (schema only, from the local dev stack)
docker exec supabase_db_stories pg_dump -U supabase_admin -d postgres --schema-only -n auth --no-publications 2>/dev/null > "/tmp/$N-auth.sql"
docker exec "$N" psql -U supabase_admin -d postgres -qc 'drop schema if exists auth cascade' >/dev/null 2>&1
docker exec -i "$N" psql -U supabase_admin -d postgres -q < "/tmp/$N-auth.sql" 2>&1 | grep ERROR | head -5; rm -f "/tmp/$N-auth.sql"
docker exec -i "$N" psql -U supabase_admin -d postgres -q < "$W/supabase/scripts/storage-standin.sql" 2>&1 | grep -E 'ERROR|FATAL' | head -5
P=(docker exec -i "$N" psql -U postgres -d postgres -q -v ON_ERROR_STOP=1)
for m in "$W"/supabase/migrations/*.sql; do "${P[@]}" -1 < "$m" > /tmp/$N.out 2>&1 || { echo "MIGRATION FAILED $(basename "$m")"; grep -A4 ERROR /tmp/$N.out; exit 3; }; done
"${P[@]}" -c 'create extension if not exists pgtap with schema extensions' >/dev/null
[ $# -gt 0 ] || set -- "$W"/supabase/tests/database/*.sql
bad=0
for t in "$@"; do out=$(docker exec -i "$N" psql -U postgres -d postgres -qAt -c 'set search_path=public,extensions' -f - < "$t" 2>&1)
  if echo "$out" | grep -qE '^not ok|ERROR|Looks like'; then bad=1; echo "FAIL $(basename "$t")"; echo "$out" | grep -E -A3 '^not ok|ERROR|Looks like' | head -25; else echo "ok   $(basename "$t") ($(echo "$out" | grep -c '^ok'))"; fi; done
exit $bad
