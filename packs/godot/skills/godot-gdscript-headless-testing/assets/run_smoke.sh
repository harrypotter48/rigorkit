#!/bin/sh
# run_smoke.sh - import a Godot 4 project, run its headless test runner and judge the result.
# Adapted from awesome-gamedev-agent-skills (Apache-2.0); rewritten as POSIX sh and modified by rigorkit.
#
# usage: sh run_smoke.sh <project-dir> [res://path/to/runner.gd]
# env:   GODOT_BIN            engine binary (default: godot); a wrapper script may leave the real
#                             engine running when it is stopped, so point this at the binary itself
#        GODOT_SMOKE_TIMEOUT  seconds each engine step (import, runner) may take (default: 120)
# exit:  0 pass | 1 failed test, engine error in a log, no results line, no passing check or timeout
#        | 2 unusable (engine, project or runner missing): the evidence is pending, never green.
# Engine output is data: only matching result and error lines are printed, nothing in it is executed.

project=${1:-}
runner=${2:-res://tests/test_runner.gd}
GODOT=${GODOT_BIN:-godot}
TIMEOUT=${GODOT_SMOKE_TIMEOUT:-120}
case $TIMEOUT in
  '' | *[!0-9]* | 0)
    echo "note: GODOT_SMOKE_TIMEOUT is not a positive number of seconds; using 120"
    TIMEOUT=120
    ;;
esac

pending() { echo "smoke: pending - $1"; exit 2; }

[ -n "$project" ] && [ -f "$project/project.godot" ] || pending "no Godot project at '$project' (project.godot not found)"
command -v "$GODOT" >/dev/null 2>&1 || pending "engine binary '$GODOT' not found (set GODOT_BIN)"
case $runner in res://*) ;; *) pending "the runner must be a res:// path inside the project" ;; esac
rel=${runner#res://}
[ -f "$project/$rel" ] || pending "runner $rel is missing in the project: copy the bundled test_runner.gd to $project/tests/test_runner.gd"

declared=$(sed -n 's/.*config\/features=PackedStringArray("\([0-9][0-9.]*\)".*/\1/p' "$project/project.godot" | head -n 1)
editor=$("$GODOT" --version 2>/dev/null | head -n 1 | tr -cd 'A-Za-z0-9._-')
[ -n "$declared" ] || declared=unknown
[ -n "$editor" ] || editor=unknown
editor_mm=$(echo "$editor" | sed 's/^\([0-9][0-9]*\.[0-9][0-9]*\).*/\1/')
case $editor_mm in [0-9]*.[0-9]*) ;; *) editor_mm=unknown ;; esac
note=""
if [ "$declared" != unknown ] && [ "$editor_mm" != unknown ] && [ "$declared" != "$editor_mm" ]; then
  note=" - mismatch: keep the project's declared version; version-specific guidance is conditional"
fi
echo "version: project $declared, editor $editor$note"

tmp=$(mktemp -d "${TMPDIR:-/tmp}/godot-smoke.XXXXXX") || pending "cannot create a temporary folder"
child=""
cleanup() {
  [ -n "$child" ] && kill "$child" 2>/dev/null
  rm -rf "$tmp"
}
trap cleanup EXIT
trap 'cleanup; exit 130' INT TERM

# run_guarded <log> <command...>: run in the background with a watchdog; sets rc and timedout.
run_guarded() {
  log=$1
  shift
  "$@" >"$log" 2>&1 &
  child=$!
  waited=0
  timedout=0
  while kill -0 "$child" 2>/dev/null; do
    if [ "$waited" -ge "$TIMEOUT" ]; then
      timedout=1
      kill "$child" 2>/dev/null
      sleep 1
      kill -9 "$child" 2>/dev/null
      break
    fi
    sleep 1
    waited=$((waited + 1))
  done
  { wait "$child"; } 2>/dev/null
  rc=$?
  child=""
}

run_guarded "$tmp/import.log" "$GODOT" --headless --path "$project" --import
if [ "$timedout" -eq 1 ]; then
  echo "smoke: fail - import timed out after ${TIMEOUT}s"
  exit 1
fi

run_guarded "$tmp/run.log" "$GODOT" --headless --path "$project" --script "$runner"

grep -E '^(PASS|FAIL) ' "$tmp/run.log"
errors=$(grep -hE '^[[:space:]]*(SCRIPT ERROR:|USER SCRIPT ERROR:|USER ERROR:|SHADER ERROR:|ERROR:|Parse Error:)' "$tmp/import.log" "$tmp/run.log")
results=$(grep -E '^Results: [0-9]+ passed, [0-9]+ failed' "$tmp/run.log" | tail -n 1)

if [ "$timedout" -eq 1 ]; then
  echo "smoke: fail - timed out after ${TIMEOUT}s (a failed assert or a signal that never fires can stall the runner)"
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
