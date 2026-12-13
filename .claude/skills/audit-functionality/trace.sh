#!/usr/bin/env bash
# Traceability matrix for audit-functionality (step 2). Read-only.
# Usage: .claude/skills/audit-functionality/trace.sh [outdir]
# Writes TSV files to outdir (default: $TMPDIR/stories-trace) and prints a summary.
# "it" in tests.tsv means any line of a .ts test file that mentions the ID (usually the it(...) title).
#   catalogue.tsv  ID<TAB>catalogue line<TAB>heading text      (docs/user-stories.md "#### US-" headings)
#   tests.tsv      ID<TAB>file:line<TAB>kind (it|todo|sql|flow)  (every US-ID found in a test or flow)
#   coverage.tsv   ID<TAB>coverage.md line<TAB>behaviour<TAB>file<TAB>status
#   matrix.tsv     ID<TAB>in_catalogue<TAB>real_tests<TAB>todo_tests<TAB>in_coverage_md<TAB>mark<TAB>flow_refs
#                  real_tests counts jest (it) and pgTAP (sql) mentions; Maestro flow mentions are flow_refs only.
# Marks: MATCH | ORPHAN (tested, not in catalogue) | UNTESTED (in catalogue, no real test)
#        | TODO-GAP (only it.todo) | NOT-IN-COVERAGE (real test, no coverage.md row)
#        | CLIENT-ONLY (only Maestro flows) | COVERAGE-ONLY (coverage.md row, no test, not in catalogue).
# COLLISION (same ID, different behaviour) cannot be decided by a script: compare
# coverage.tsv behaviour with catalogue.tsv heading by hand for every MATCH row.
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"
out="${1:-${TMPDIR:-/tmp}/stories-trace}"
mkdir -p "$out"
ID='US-[A-Z0-9]+-[0-9]+'

grep -nE "^#### $ID" docs/user-stories.md \
  | sed -E "s/^([0-9]+):#### ($ID)[^A-Za-z0-9]*(.*)$/\2\t\1\t\3/" | sort -u -k1,1 > "$out/catalogue.tsv"

{
  for f in tests/e2e/*.e2e.ts tests/integration/*.itest.ts; do
    { grep -nE "$ID" "$f" || true; } | while IFS= read -r line; do
      n="${line%%:*}"; text="${line#*:}"
      kind=it; [[ "$text" == *it.todo* ]] && kind=todo
      for id in $(grep -oE "$ID" <<<"$text" | sort -u); do printf '%s\t%s:%s\t%s\n' "$id" "$f" "$n" "$kind"; done
    done
  done
  for f in supabase/tests/database/*.sql; do
    { grep -noE "$ID" "$f" || true; } | awk -F: -v f="$f" '{printf "%s\t%s:%s\tsql\n", $2, f, $1}'
  done
  for f in e2e/flows/*.yaml e2e/flows/common/*.yaml; do
    { grep -noE "$ID" "$f" || true; } | awk -F: -v f="$f" '{printf "%s\t%s:%s\tflow\n", $2, f, $1}'
  done
} | sort > "$out/tests.tsv"

grep -nE "^\| $ID \|" tests/e2e/coverage.md \
  | sed -E 's/^([0-9]+):\| ([^|]+) \| ([^|]+) \| ([^|]+) \| ([^|]+) \|.*$/\2\t\1\t\3\t\4\t\5/' > "$out/coverage.tsv"

cut -f1 "$out/catalogue.tsv" "$out/tests.tsv" "$out/coverage.tsv" | sort -u | while read -r id; do
  cat_=$(awk -F'\t' -v i="$id" '$1==i{print "yes"; exit}' "$out/catalogue.tsv"); cat_=${cat_:-no}
  real=$(awk -F'\t' -v i="$id" '$1==i && ($3=="it" || $3=="sql")' "$out/tests.tsv" | wc -l | tr -d ' ')
  flow=$(awk -F'\t' -v i="$id" '$1==i && $3=="flow"' "$out/tests.tsv" | wc -l | tr -d ' ')
  todo=$(awk -F'\t' -v i="$id" '$1==i && $3=="todo"' "$out/tests.tsv" | wc -l | tr -d ' ')
  cov=$(awk -F'\t' -v i="$id" '$1==i{print "yes"; exit}' "$out/coverage.tsv"); cov=${cov:-no}
  if [ "$cat_" = no ] && [ $((real + todo + flow)) -gt 0 ]; then mark=ORPHAN
  elif [ "$cat_" = no ]; then mark=COVERAGE-ONLY
  elif [ "$real" -gt 0 ] && [ "$cov" = no ]; then mark=NOT-IN-COVERAGE
  elif [ "$real" -gt 0 ]; then mark=MATCH
  elif [ "$todo" -gt 0 ]; then mark=TODO-GAP
  elif [ "$flow" -gt 0 ]; then mark=CLIENT-ONLY
  else mark=UNTESTED; fi
  printf '%s\t%s\t%s\t%s\t%s\t%s\t%s\n' "$id" "$cat_" "$real" "$todo" "$cov" "$mark" "$flow"
done > "$out/matrix.tsv"

echo "catalogue IDs: $(wc -l < "$out/catalogue.tsv" | tr -d ' ')"
echo "test it/it.todo entries in tests/e2e: $(grep -cE '^\s*it(\.todo)?\(' tests/e2e/*.e2e.ts | awk -F: '{s+=$2} END{print s}')"
echo "coverage.md rows: $(wc -l < "$out/coverage.tsv" | tr -d ' ')"
echo "files in tests/e2e missing from coverage.md table:"
for f in tests/e2e/*.e2e.ts; do b=$(basename "$f"); grep -qF "\`$b\`" tests/e2e/coverage.md || echo "  $b"; done
echo "marks:"; cut -f6 "$out/matrix.tsv" | sort | uniq -c
echo "UNTESTED includes Planned/New stories; join with docs/user-stories.md section 8 (State = Built) before counting."
echo "output: $out"
