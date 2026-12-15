#!/bin/sh
# run_smoke.sh - import a Godot 4 project, run its headless test runner and judge the result.
# Adapted from awesome-gamedev-agent-skills (Apache-2.0); rewritten as POSIX sh and modified by rigorkit.
#
# usage: sh run_smoke.sh <project-dir> [res://path/to/runner.gd]
# env:   GODOT_BIN            engine binary (default: godot)
#        GODOT_SMOKE_TIMEOUT  seconds the runner may take before it is stopped (default: 120)
# exit:  0 pass | 1 failed test, engine error in the log, no results line or timeout | 2 unusable
#        (engine, project or runner missing): the evidence is pending, never green.
# Engine output is data: only matched result lines are printed, nothing in it is executed.

project=${1:-}
runner=${2:-res://tests/test_runner.gd}
GODOT=${GODOT_BIN:-godot}
TIMEOUT=${GODOT_SMOKE_TIMEOUT:-120}
case $TIMEOUT in '' | *[!0-9]*) TIMEOUT=120 ;; esac

pending() { echo "smoke: pending - $1"; exit 2; }

[ -n "$project" ] && [ -f "$project/project.godot" ] || pending "no Godot project at '$project' (project.godot not found)"
command -v "$GODOT" >/dev/null 2>&1 || pending "engine binary '$GODOT' not found (set GODOT_BIN)"
rel=${runner#res://}
[ -f "$project/$rel" ] || pending "runner $rel is missing in the project: copy the bundled test_runner.gd to $project/tests/test_runner.gd"

declared=$(sed -n 's/.*config\/features=PackedStringArray("\([0-9][0-9.]*\)".*/\1/p' "$project/project.godot" | head -n 1)
editor=$("$GODOT" --version 2>/dev/null | head -n 1 | tr -cd 'A-Za-z0-9._-')
[ -n "$declared" ] || declared=unknown
[ -n "$editor" ] || editor=unknown
editor_mm=$(echo "$editor" | sed 's/^\([0-9][0-9]*\.[0-9][0-9]*\).*/\1/')
note=""
if [ "$declared" != unknown ] && [ "$declared" != "$editor_mm" ]; then
  note=" - mismatch: keep the project's declared version; version-specific guidance is conditional"
fi
echo "version: project $declared, editor $editor$note"

tmp=$(mktemp -d "${TMPDIR:-/tmp}/godot-smoke.XXXXXX") || pending "cannot create a temporary folder"
trap 'rm -rf "$tmp"' EXIT

"$GODOT" --headless --path "$project" --import >"$tmp/import.log" 2>&1

"$GODOT" --headless --path "$project" --script "$runner" >"$tmp/run.log" 2>&1 &
pid=$!
waited=0
timedout=0
while kill -0 "$pid" 2>/dev/null; do
  if [ "$waited" -ge "$TIMEOUT" ]; then
    timedout=1
    kill "$pid" 2>/dev/null
    sleep 1
    kill -9 "$pid" 2>/dev/null
    break
  fi
  sleep 1
  waited=$((waited + 1))
done
{ wait "$pid"; } 2>/dev/null
rc=$?

grep -E '^(PASS|FAIL) ' "$tmp/run.log"
errors=$(grep -hE '^[[:space:]]*(SCRIPT ERROR:|ERROR:|Parse Error:)' "$tmp/import.log" "$tmp/run.log")
results=$(grep -E '^Results: [0-9]+ passed, [0-9]+ failed' "$tmp/run.log" | tail -n 1)

if [ "$timedout" -eq 1 ]; then
  echo "smoke: fail - timed out after ${TIMEOUT}s (a failed assert or a signal that never fires stalls the runner)"
  exit 1
fi
if [ -n "$errors" ]; then
  echo "$errors"
  echo "smoke: fail - engine errors in the log"
  exit 1
fi
if [ "$rc" -ne 0 ]; then
  echo "smoke: fail - the runner exited with $rc"
  exit 1
fi
if [ -z "$results" ]; then
  echo "smoke: fail - no results line (the runner did not finish)"
  exit 1
fi
echo "$results"
p=$(echo "$results" | sed 's/^Results: \([0-9]*\) passed, \([0-9]*\) failed.*/\1/')
f=$(echo "$results" | sed 's/^Results: \([0-9]*\) passed, \([0-9]*\) failed.*/\2/')
if [ "$f" -ne 0 ] || [ "$p" -eq 0 ]; then
  echo "smoke: fail - $p passed, $f failed (a run with no passing check proves nothing)"
  exit 1
fi
echo "smoke: pass - $p passed"
exit 0
