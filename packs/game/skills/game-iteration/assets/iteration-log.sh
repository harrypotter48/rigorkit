#!/bin/sh
# iteration-log.sh - the iteration journal of a game slice: entries, pass count, budget and last kept build.
# Adapted from awesome-gamedev-agent-skills (Apache-2.0) game-loop practices; new POSIX sh implementation by rigorkit.
#
# usage: sh iteration-log.sh init   <journal> <budget>
#        sh iteration-log.sh add    <journal> <decision> <change> <evidence> <build> [next]
#        sh iteration-log.sh status <journal> [--budget N]
# decision: baseline (pass 0, once, first) | kept | kept-pending-playtest | discarded | restored (same pass as its discard)
# exit:  0 ok | 3 status: budget spent | 2 invalid use, nothing written (also a budget that differs from the approved one)
# The budget is the owner's approved pass budget; this script never raises it. Fields are data: they are stored
# with printf and never evaluated; they may not be empty or contain `|` or a newline. The journal is append-only.

die() { echo "iteration-log: $1" >&2; exit 2; }
field() { # field <name> <value>
  [ -n "$2" ] || die "$1 is empty"
  case $2 in *'|'*) die "$1 contains '|'" ;; esac
  case $2 in *'
'*) die "$1 contains a newline" ;; esac
}
number() { case $1 in '' | 0* | *[!0-9]*) return 1 ;; esac; [ "${#1}" -le 6 ]; }

cmd=${1:-}
file=${2:-}
[ -n "$file" ] || die "usage: init|add|status <journal> ..."
case $file in -*) file=./$file ;; esac
header='^# iterations \(budget: [0-9]+\)$'
read_budget() { sed -n 's/^# iterations (budget: \([0-9][0-9]*\))$/\1/p' "$file" | head -n 1; }
max_pass() { awk -F' [|] ' '/^- pass [0-9]+ [|]/ { split($1, a, " "); if (a[3] + 0 > m) m = a[3] + 0 } END { print m + 0 }' "$file"; }
count_of() { awk -F' [|] ' -v d="$1" '/^- pass [0-9]+ [|]/ && $2 == d { n++ } END { print n + 0 }' "$file"; }

case $cmd in
  init)
    number "${3:-}" || die "budget must be a positive whole number"
    [ ! -e "$file" ] || die "$file already exists (the journal is append-only)"
    printf '# iterations (budget: %s)\n' "$3" >"$file" || die "cannot write $file"
    echo "iteration-log: journal created, budget $3"
    ;;
  add)
    decision=${3:-}; change=${4:-}; evidence=${5:-}; build=${6:-}; next=${7:--}
    [ -f "$file" ] && grep -Eq "$header" "$file" || die "no journal at $file: run init first"
    case $decision in baseline | kept | kept-pending-playtest | discarded | restored) ;; *) die "decision must be baseline, kept, kept-pending-playtest, discarded or restored" ;; esac
    field change "$change"; field evidence "$evidence"; field build "$build"; field next "$next"
    budget=$(read_budget); number "$budget" || die "the journal budget is not a positive number without leading zeros"
    used=$(max_pass); has_base=$(count_of baseline)
    case $decision in
      baseline)
        [ "$has_base" -eq 0 ] && [ "$used" -eq 0 ] || die "the baseline is pass 0 and is recorded once, first"
        pass=0 ;;
      restored)
        [ "$has_base" -gt 0 ] && [ "$used" -ge 1 ] || die "a restore follows a discarded pass"
        awk -F' [|] ' -v p="- pass $used" '$1 == p { last = $2 } END { exit last == "discarded" ? 0 : 1 }' "$file" || die "pass $used does not end in a discard: nothing to restore"
        pass=$used ;;
      *)
        [ "$has_base" -gt 0 ] || die "record the baseline (pass 0) before the first pass"
        [ "$used" -lt "$budget" ] || die "budget spent ($used of $budget): ask the owner; this script never raises it"
        pass=$((used + 1)) ;;
    esac
    printf -- '- pass %s | %s | %s | %s | %s | %s\n' "$pass" "$decision" "$change" "$evidence" "$build" "$next" >>"$file" || die "cannot write $file"
    echo "iteration-log: pass $pass $decision recorded"
    ;;
  status)
    [ -f "$file" ] && grep -Eq "$header" "$file" || die "no journal at $file"
    budget=$(read_budget); number "$budget" || die "the journal budget is not a positive number without leading zeros"
    used=$(max_pass)
    if [ "${3:-}" = "--budget" ]; then
      number "${4:-}" || die "--budget needs a positive whole number"
      [ "$4" -eq "$budget" ] || die "discrepancy: the approved budget is $4 and the journal says $budget; the approved plan wins, tell the owner"
    fi
    left=$((budget - used))
    echo "passes: used $used of $budget, remaining $left"
    awk -F' [|] ' '/^- pass [0-9]+ [|]/ && ($2 == "baseline" || $2 == "kept" || $2 == "kept-pending-playtest") { split($1, a, " "); p = a[3]; b = $5; d = $2 }
      END { if (d == "") print "last kept: none"; else print "last kept: pass " p " build " b (d == "kept-pending-playtest" ? " (pending playtest)" : "") }' "$file"
    if [ "$left" -le 0 ]; then echo "budget spent: hand over the best kept build"; exit 3; fi
    ;;
  *) die "usage: init|add|status <journal> ..." ;;
esac
