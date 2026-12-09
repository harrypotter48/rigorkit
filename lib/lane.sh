#!/usr/bin/env bash
# rigorkit lane (029). Help: help/lane.txt.
# `rigorkit lane set <lane> --project <dir>` declares a project's lane in .rigorkit/project.yaml after showing the change.
set -uo pipefail
CODE="$(cd "$(dirname "$0")/.." && pwd -P)"
. "$CODE/lib/common.sh"
LANE_ROOT="$CODE"; LANE_CUSTOM="$HOME/.rigorkit/custom"
. "$CODE/lib/lane-def.sh"

usage() { rk_helpfile "$CODE/help/lane.txt"; exit "${1:-0}"; }
fail() { printf 'error: lane set: %s\n' "$1" | rk_present error >&2; exit "${2:-1}"; }

for arg in "$@"; do case "$arg" in -h|--help) usage 0 ;; esac; done
[ "${1-}" = set ] || { printf 'rigorkit lane: expected "set" (see rigorkit lane --help)\n' | rk_present error >&2; exit 2; }
shift
LANE=""; PROJECT=""
while [ $# -gt 0 ]; do
  case "$1" in
    --project) [ $# -ge 2 ] || fail "--project needs a folder" 2; PROJECT="$2"; shift 2 ;;
    -*) fail "unknown option: $1" 2 ;;
    *) [ -z "$LANE" ] || fail "one lane at a time" 2; LANE="$1"; shift ;;
  esac
done
[ -n "$LANE" ] || fail "missing the lane name" 2
[ -n "$PROJECT" ] || fail "missing --project <dir>" 2

lane_resolve "$LANE" || exit 1
[ -d "$PROJECT" ] || fail "project directory not found: $PROJECT"
PROJECT="$(cd "$PROJECT" && pwd -P)"
[ ! -L "$PROJECT/.rigorkit" ] || fail "$PROJECT/.rigorkit is a link; links are not followed"
FILE="$PROJECT/.rigorkit/project.yaml"
if [ -e "$FILE" ] || [ -L "$FILE" ]; then
  { [ -f "$FILE" ] && [ ! -L "$FILE" ] && [ -r "$FILE" ]; } || fail "$FILE cannot be read"
fi

WORK="$(mktemp -d)"; trap 'rm -rf "$WORK"' EXIT
NEW="$WORK/project.yaml"
if [ -f "$FILE" ]; then
  if grep -q '^lane:' "$FILE"; then
    awk -v l="$LANE" 'index($0, "lane:") == 1 && !done { print "lane: " l; done = 1; next } { print }' "$FILE" > "$NEW"
  else
    { cat "$FILE"; [ -z "$(tail -c1 "$FILE")" ] || echo; echo "lane: $LANE"; } > "$NEW"
  fi
  OLD="$FILE"
else
  printf 'schema: 1\nlane: %s\n' "$LANE" > "$NEW"
  OLD=/dev/null
fi

if cmp -s "$OLD" "$NEW"; then say_safe "lane: $FILE already declares $LANE; nothing to do"; exit 0; fi
say_safe "change to $FILE"
diff -u "$OLD" "$NEW" | tail -n +3 | rk_present_diff || true
printf 'write it? [y/N] ' >&2
ans=""; read -r ans || ans=""
case "$ans" in
  y|Y|yes|YES) ;;
  *) say_safe "nothing written"; exit 0 ;;
esac
mkdir -p "$PROJECT/.rigorkit" && cp "$NEW" "$FILE.tmp.$$" && mv -f "$FILE.tmp.$$" "$FILE" || fail "cannot write $FILE"
display_safe success "declared lane $LANE in $FILE"
