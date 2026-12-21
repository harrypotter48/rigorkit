#!/usr/bin/env bash
# rigorkit doctor (018, HU-12). Help: help/doctor.txt.
# Read-only health report of the clone, the global record and every registered project. The only write is
# `chmod u+x` on official helper scripts of the clone (008 answer 24). Exit 0 = nothing needs attention, 1 otherwise.
set -uo pipefail
CODE="$(cd "$(dirname "$0")/.." && pwd -P)"
. "$CODE/lib/common.sh"
LANE_ROOT="$CODE"; LANE_CUSTOM="$CODE/custom"
. "$CODE/lib/lane-def.sh"   # 029: project lanes and custom lane shadows
STATE="$HOME/.local/state/rigorkit"
REC="$STATE/global"
ISSUES=0
# 034: does a DevBooster (managed first, then PATH) answer `supports run`?
DB_RUN=0
for c in "$HOME/.dev-productivity-suite/bin/devbooster" devbooster; do
  if [ "$c" = devbooster ]; then command -v devbooster >/dev/null 2>&1 || continue; else [ -x "$c" ] || continue; fi
  if "$c" supports run >/dev/null 2>&1; then DB_RUN=1; break; fi
done

case "${1-}" in
  -h|--help) rk_helpfile "$CODE/help/doctor.txt"; exit 0 ;;
  '') ;;
  *) echo "usage: rigorkit doctor" | rk_present error >&2; exit 2 ;;
esac
say() { say_safe "$*"; }
issue() { display_safe warning "$*"; ISSUES=1; }
failure() { display_safe error "$*"; ISSUES=1; }
export GIT_OPTIONAL_LOCKS=0   # git status never rewrites the clone's index (INV-1)
G() { git --no-pager -C "$CODE" -c core.hooksPath=/dev/null -c core.fsmonitor=false -c core.fileMode=false "$@"; }

# --- clone (RF-1, RF-2) ------------------------------------------------------------------------------------
display_safe heading "clone $(tr -d ' \t\r\n' < "$CODE/VERSION" 2>/dev/null) ($CODE)"
if [ "$(G rev-parse --show-toplevel 2>/dev/null)" = "$CODE" ]; then   # the clone itself, never a parent repository   # mode-only changes are ignored: official script bits are repaired below
  [ -z "$(G status --porcelain --untracked-files=no -- . ':(exclude)custom' 2>/dev/null)" ] ||
    issue "local changes in $CODE (move your edits to $CODE/custom; rigorkit update refuses them)"
fi
for f in "$CODE"/packs/*/scripts/*; do
  [ -f "$f" ] && [ ! -L "$f" ] && [ ! -x "$f" ] || continue
  d="${f%/*}"; [ -L "$d" ] || [ -L "${d%/*}" ] && continue   # never chmod through a linked pack or scripts folder
  if chmod u+x "$f" 2>/dev/null; then display_safe success "made executable: ${f#"$CODE"/}"; else failure "cannot make ${f#"$CODE"/} executable"; fi
done
c="$CODE/custom"
if [ -d "$c" ]; then
  for f in "$c"/scripts/*; do
    [ -e "$f" ] || continue
    n="$(basename "$f")"
    ls "$CODE"/packs/*/scripts/"$n" >/dev/null 2>&1 && issue "custom script $n shadows the official one"
    [ -f "$f" ] && [ ! -x "$f" ] && issue "custom/scripts/$n is not executable (custom scripts are only reported)"
  done
  for f in "$c"/packs/*/; do
    [ -d "$f" ] || continue
    n="$(basename "$f")"
    [ -d "$CODE/packs/$n" ] && issue "custom pack $n shadows the official one"
  done
  for f in "$c"/lanes/*/; do
    [ -d "$f" ] || continue
    n="$(basename "$f")"
    [ -d "$CODE/lanes/$n" ] && issue "custom lane $n shadows the official one"
  done
fi

shipped() { [ -d "$CODE/packs/$1" ] || [ -d "$c/packs/$1" ]; }
copies() { # record -> "edited: <path>" / "missing: <path>" lines for its copies with a recorded fingerprint
  awk -F'\t' '$1=="copy" && $6!="-" && $6!="" { print $2 "\t" $5 "\t" $6 }' "$1" | awk -F'\t' '!s[$2]++' |
    while IFS="$TAB" read -r kind path fp; do
      if [ ! -e "$path" ] && [ ! -L "$path" ]; then echo "missing: $path"
      elif [ "$(fp_path "$kind" "$path")" != "$fp" ]; then echo "edited: $path"; fi
    done
}

# --- global record (RF-3) ------------------------------------------------------------------------------------
if [ -e "$REC" ]; then
  if ! record_valid "$REC"; then failure "the global record $REC cannot be read (rigorkit install --global starts a new one)"
  else
    v="$(awk -F'\t' '$1=="version"{print $2; exit}' "$REC")"
    if [ -n "$v" ]; then display_safe heading "global $v"; else issue "global record without a version"; fi
    while IFS= read -r l; do issue "  $l"; done < <(copies "$REC")
    while IFS="$TAB" read -r pack agent; do
      shipped "$pack" || issue "  pack $pack ($agent) is recorded but no longer shipped"
    done < <(awk -F'\t' -v OFS='\t' '$1=="pair"{print $2, $3}' "$REC" | awk '!s[$0]++')
  fi
else
  say "global: no record (rigorkit install --global records it)"
fi

# --- projects (RF-4) -----------------------------------------------------------------------------------------
cur="$(tr -d ' \t\r\n' < "$CODE/VERSION" 2>/dev/null)"
if [ -d "$STATE/projects" ] && [ ! -L "$STATE/projects" ]; then
  for f in "$STATE/projects"/*; do
    n="${f##*/}"; [[ $n =~ ^[0-9a-f]{16}$ ]] && [ -f "$f" ] && [ ! -L "$f" ] || continue
    record_valid "$f" "rigorkit-project-record 1" || { failure "project record $f cannot be read"; continue; }
    p="$(awk -F'\t' '$1=="path"{print $2; exit}' "$f")"; v="$(awk -F'\t' '$1=="version"{print $2; exit}' "$f")"
    dev="$(awk -F'\t' '$1=="dev"{print $2; exit}' "$f")"
    line="project $p $v"
    if [ ! -d "$p" ]; then issue "$line missing (rigorkit update offers to remove its record)"; continue; fi
    attn=0
    [ -n "$v" ] && valid_version "$cur" && newer "$cur" "$v" && { line="$line outdated"; attn=1; }
    [ -n "$dev" ] && line="$line dev $dev"
    [ -n "$v" ] || { line="$line (no version)"; attn=1; }
    cs="$(copies "$f")"
    ne="$(printf '%s\n' "$cs" | grep -c '^edited:' || true)"; nm="$(printf '%s\n' "$cs" | grep -c '^missing:' || true)"
    [ "$ne" -gt 0 ] && { line="$line $ne edited"; attn=1; }
    [ "$nm" -gt 0 ] && { line="$line $nm missing copies"; attn=1; }
    if [ "$attn" -eq 1 ]; then issue "$line"; else display_safe heading "$line"; fi
    # 034 RF-3..RF-5: DevBooster run tasks and harness hooks; warnings only, never an exit status, never a write.
    if [ "$DB_RUN" -eq 1 ]; then
      q="$p"; case "$p" in *[!A-Za-z0-9/._-]*) q="'$(printf '%s' "$p" | sed "s/'/'\\''/g")'" ;; esac
      if ! awk '/^run:[[:space:]]*$/{r=1;next} /^[^[:space:]]/{r=0} r&&/^[[:space:]]+[A-Za-z]/{f=1} END{exit !f}' "$p/.devbooster/config.yaml" 2>/dev/null; then
        display_safe warning "  no DevBooster run tasks declared · propose them: run the core-init skill (configuration only) in $q"
      else
        for a in claude:.claude/settings.json codex:.codex/hooks.json; do
          dir="${a#*:}"; dir="${dir%%/*}"
          if [ -d "$p/$dir" ] && ! grep -q 'rigorkit script harness-hook' "$p/${a#*:}" 2>/dev/null; then
            display_safe warning "  harness hooks missing for ${a%%:*} · rigorkit install --harness --agent ${a%%:*} --project $q"
          fi
        done
      fi
    fi
    # 029 RF-7: a project that declares no lane is treated as software; say so, give the command, never change anything.
    if lane="$(project_lane "$p")"; then
      if [ -z "$lane" ]; then
        q="$p"; case "$p" in *[!A-Za-z0-9/._-]*) q="'$(printf '%s' "$p" | sed "s/'/'\\\\''/g")'" ;; esac
        display_safe warning "  no lane declared, assuming software · declare it: rigorkit lane set software --project $q"
      fi
    else
      issue "  $p/.rigorkit/project.yaml cannot be read"
    fi
  done
fi

# --- DevBooster: a higher major than the accepted one, from the note `rigorkit update` left (027 RF-6) ----
newer_line="$(devbooster_newer_line)"
[ -z "$newer_line" ] || display_safe warning "$newer_line"

exit "$ISSUES"
