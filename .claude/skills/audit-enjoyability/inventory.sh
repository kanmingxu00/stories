#!/usr/bin/env bash
# String inventory for audit-enjoyability (step 2). Read-only.
# Prints every line that carries (or may carry) user-facing copy as  path:line:<source line>.
# It is a deliberate superset: some code lines slip in; that is harmless because the
# inventory is only used to confirm a quoted string exists.
#
# Sources:
#   - every screen under src/app (Expo Router)
#   - every non-test .tsx/.ts under src/ui and src/domain (components, composer, book HTML,
#     draft and date validation messages)
#   - src/api/supabase.ts (client-side error sentences such as "Can't reach the server...")
#   - server error sentences raised by app.deny/app.invalid/app.not_found in supabase/migrations;
#     screens show these raw through `error.message`. A later migration may redefine the same
#     function, so check the newest migration before citing one.
#
# Usage: .claude/skills/audit-enjoyability/inventory.sh > "$SCRATCH/strings.txt"
# Then: every finding's quoted_text must be found with
#   grep -F -- "<quoted_text>" "$SCRATCH/strings.txt"
# Strings that are split across lines in JSX (text on one line, {interpolation} on the next)
# appear as separate lines: quote only one literal fragment.
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"

# Copy-carrying props, Alert text, JSX text (with or without {interpolation} on the same line),
# whole-line JSX text children, quoted sentences, template literals with words.
PATTERN='(label|title|body|placeholder|hint|subtitle|accessibilityLabel|accessibilityHint|text)=|Alert\.alert|'
PATTERN+='^[[:space:]]*[A-Z][^<>{}=;]{3,}$|^[[:space:]]*[a-z]+( [a-z]+){2,}[.,]?$|^[[:space:]]*[A-Z][a-z]+( [a-z]+)*:? \{|'
PATTERN+='>[^<>{}]*[A-Za-z]{3,}[^<>{}]*[<{]|\}[^{}<>;=()]*[A-Za-z]{2,} [A-Za-z]{2,}|'
PATTERN+="'[A-Z][^']{3,}'|\"[A-Z][^\"]{3,}\"|\`[^\`]*[A-Za-z]{3,} [A-Za-z]{2,}[^\`]*\`|\`[A-Z][a-z]+ [$]\{"

{
  find src/app -name '*.tsx'
  find src/ui src/domain \( -name '*.tsx' -o -name '*.ts' \) -not -path '*/__tests__/*' -not -name 'theme.ts' -not -name 'types.ts'
  echo src/api/supabase.ts
} | sort -u | tr '\n' '\0' \
  | xargs -0 grep -HnE "$PATTERN" \
  | grep -vE ':[0-9]+:[[:space:]]*(import |export type|//|\*|/\*)' \
  | grep -vE "testID=\"[^\"]*\"[[:space:]]*$" \
  || true

# Server-side sentences that reach the screen through error.message.
grep -rHnE "app\.(deny|invalid|not_found)\('" supabase/migrations || true
