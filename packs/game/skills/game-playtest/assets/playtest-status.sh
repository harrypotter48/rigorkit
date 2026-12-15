#!/bin/sh
# playtest-status.sh - the evidence record of a game slice and its overall state.
# Adapted from awesome-gamedev-agent-skills (Apache-2.0) playtesting practices; new POSIX sh implementation by rigorkit.
#
# usage: sh playtest-status.sh add    <file> <check> <route> <source> <state> <evidence> <untested>
#        sh playtest-status.sh status <file>
# source: automated | human     state: green | red | pending
# A human green or red needs the owner's words quoted ("...") and a date (a real YYYY-MM-DD) in the evidence; this script
# cannot tell who wrote them, so the station only records what the owner said in the conversation.
# The latest line of each check and source wins (a correction is a new line). Overall state:
# exit 0 green (every check green and the human playtest green) | 1 red (any red) | 2 pending or invalid.
# Missing, unrun or blocked evidence is pending, never green. Fields are data, never evaluated.

die() { echo "playtest-status: $1" >&2; exit 2; }
field() {
  [ -n "$2" ] || die "$1 is empty"
  case $2 in *'|'*) die "$1 contains '|'" ;; esac
  case $2 in *'
'*) die "$1 contains a newline" ;; esac
}

cmd=${1:-}
file=${2:-}
[ -n "$file" ] || die "usage: add|status <file> ..."
case $cmd in
  add)
    check=${3:-}; route=${4:-}; source=${5:-}; state=${6:-}; evidence=${7:-}; untested=${8:-}
    field check "$check"; field route "$route"; field evidence "$evidence"; field untested "$untested"
    case $source in automated | human) ;; *) die "source must be automated or human" ;; esac
    case $state in green | red | pending) ;; *) die "state must be green, red or pending" ;; esac
    if [ "$source" = human ] && [ "$state" != pending ]; then
      printf '%s' "$evidence" | grep -Eq '"[^"]+"' && printf '%s' "$evidence" | grep -Eq '[0-9][0-9][0-9][0-9]-(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])' ||
        die "a human $state needs the owner's words in quotes and a date (YYYY-MM-DD) in the evidence; otherwise record pending"
    fi
    [ -f "$file" ] || printf '# playtest record: check | route | source | state | evidence | untested\n' >"$file" || die "cannot write $file"
    printf -- '- %s | %s | %s | %s | %s | %s\n' "$check" "$route" "$source" "$state" "$evidence" "$untested" >>"$file" || die "cannot write $file"
    echo "playtest-status: $source $state recorded for '$check'"
    ;;
  status)
    if [ ! -f "$file" ]; then echo "playtest: pending - no record at $file"; exit 2; fi
    awk -F' [|] ' '
      { sub(/\r$/, "") }
      /^- / {
        if (NF != 6) { bad++; next }
        if (($3 != "automated" && $3 != "human") || ($4 != "green" && $4 != "red" && $4 != "pending")) { bad++; next }
        if ($3 == "human" && $4 != "pending" && !($5 ~ /"[^"]+"/ && $5 ~ /[0-9][0-9][0-9][0-9]-(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])/)) { bad++; next }
        key = $1 SUBSEP $3; st[key] = $4; src[key] = $3
      }
      END {
        for (k in st) {
          c[st[k]]++
          if (src[k] == "automated") na++
          if (src[k] == "human") { h++; if (st[k] == "red") hr++; else if (st[k] == "pending") hp++ }
        }
        printf "checks: green %d, red %d, pending %d\n", c["green"], c["red"], c["pending"]
        if (bad > 0) printf "invalid lines: %d (treated as pending; a human green or red needs the quote and a real date)\n", bad
        hs = (h == 0 || hp > 0) ? "pending" : (hr > 0 ? "red" : "green")
        print "human playtest: " hs
        if (na == 0) print "no automated check recorded: record one, or a pending line that says why"
        if (c["red"] > 0 || hs == "red") { print "playtest: red"; exit 1 }
        if (c["pending"] > 0 || hs != "green" || bad > 0 || na == 0) { print "playtest: pending"; exit 2 }
        print "playtest: green"; exit 0
      }
      ' "$file"
    exit $?
    ;;
  *) die "usage: add|status <file> ..." ;;
esac
