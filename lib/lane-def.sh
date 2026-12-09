# rigorkit lane definitions (029). Bash; sourced by install.sh, lib/doctor.sh and lib/lane.sh, never run.
# Needs LANE_ROOT (clone or staged release root) and LANE_CUSTOM (~/.rigorkit/custom), and lib/output.sh sourced.
# A definition is a restricted YAML subset: scalar lines, one-line lists and a `departments:` block (see lanes/software/lane.yaml).

LANE_DEPARTMENTS="understand design build verify learn"
LANE_NAME_RE='^[a-z][a-z0-9-]*$'

lane_name_ok() { [[ "$1" =~ $LANE_NAME_RE ]]; }
lane_error() { printf 'error: lane %s: %s\n' "$1" "$2" | rk_present error >&2; }

lane_file() { # name -> path of its definition, the owner's custom lane first; status 1 when there is none
  local n=$1 c="$LANE_CUSTOM/lanes/$1"
  if [ -e "$c/lane.yaml" ] || [ -L "$c/lane.yaml" ] || [ -L "$c" ] || [ -d "$c" ]; then printf '%s\n' "$c/lane.yaml"; return 0; fi
  if [ -f "$LANE_ROOT/lanes/$n/lane.yaml" ]; then printf '%s\n' "$LANE_ROOT/lanes/$n/lane.yaml"; return 0; fi
  return 1
}
lane_names() { # every available lane name, official then custom-only, one per line
  local d n
  for d in "$LANE_ROOT"/lanes/*/; do [ -d "$d" ] && basename "$d"; done
  for d in "$LANE_CUSTOM"/lanes/*/; do n="$(basename "$d")"; [ -d "$d" ] && [ ! -d "$LANE_ROOT/lanes/$n" ] && lane_name_ok "$n" && echo "$n"; done
  return 0
}
lane_scalar() { # file key -> value of a top-level `key: value` line
  awk -v k="$2" 'index($0, k ": ") == 1 { sub(/^[^:]*: */, ""); sub(/[[:space:]]+$/, ""); print; exit }' "$1"
}
lane_list() { # file key [indent] -> the items of `key: [a, b]`, one per line
  awk -v k="$2" -v ind="${3-}" 'index($0, ind k ": [") == 1 && substr($0, length(ind) + 1, 1) != " " {
    s = $0; sub(/^[^[]*\[/, "", s); sub(/\][[:space:]]*$/, "", s); n = split(s, a, ",")
    for (i = 1; i <= n; i++) { gsub(/^[[:space:]]+|[[:space:]]+$/, "", a[i]); if (a[i] != "") print a[i] }
    exit }' "$1"
}
lane_dept_keys() { # file -> every key under `departments:`
  awk '/^departments:/ { f = 1; next } f && /^  [^ :]+:/ { k = $1; sub(/:$/, "", k); print k; next } f && /^[^ ]/ { f = 0 }' "$1"
}
lane_pack_dir() { # pack -> its folder (custom replaces official), status 1 when absent or not a plain name
  lane_name_ok "$1" || return 1
  if [ -d "$LANE_CUSTOM/packs/$1" ]; then printf '%s\n' "$LANE_CUSTOM/packs/$1"; return 0; fi
  [ -d "$LANE_ROOT/packs/$1" ] && printf '%s\n' "$LANE_ROOT/packs/$1"
}

lane_validate() { # name file -> status 0 when valid; otherwise every problem on stderr, one `lane <name>: <cause>` each
  local n=$1 f=$2 bad=0 v p d st k found pd packs=() known
  problem() { lane_error "$n" "$1"; bad=1; }
  if [ -L "$f" ] || [ -L "$(dirname "$f")" ]; then problem "the definition is a link; links are not followed"; return 1; fi
  [ -f "$f" ] && [ -r "$f" ] || { problem "the definition cannot be read ($f)"; return 1; }
  [ "$(lane_scalar "$f" schema)" = 1 ] || problem "schema must be 1"
  v="$(lane_scalar "$f" name)"; [ "$v" = "$n" ] || problem "name must be $n"
  [ -n "$(lane_scalar "$f" description)" ] || problem "description is missing"
  while IFS= read -r p; do packs+=("$p"); done < <(lane_list "$f" packs)
  [ "${#packs[@]}" -gt 0 ] || problem "packs is missing or empty"
  for p in ${packs[@]+"${packs[@]}"}; do lane_pack_dir "$p" >/dev/null || problem "pack $p does not exist"; done
  for k in $(lane_dept_keys "$f"); do
    case " $LANE_DEPARTMENTS " in *" $k "*) ;; *) problem "department $k is not one of ${LANE_DEPARTMENTS// /, }" ;; esac
  done
  for d in $LANE_DEPARTMENTS; do
    found=0
    while IFS= read -r st; do
      found=1
      known=0
      if lane_name_ok "$st"; then
        for p in ${packs[@]+"${packs[@]}"}; do
          pd="$(lane_pack_dir "$p")" || continue
          [ -f "$pd/skills/$st/SKILL.md" ] && { known=1; break; }
        done
      fi
      [ "$known" -eq 1 ] || problem "station $st (department $d) is not provided by the packs of the lane"
    done < <(lane_list "$f" "$d" "  ")
    [ "$found" -eq 1 ] || problem "department $d has no stations"
  done
  return "$bad"
}

lane_resolve() { # name -> sets LANE_FILE; prints the error and returns 1 when it is invalid, unknown or broken
  lane_name_ok "$1" || { printf 'error: invalid lane name: %s (lowercase letters, digits and hyphens)\n' "$1" | rk_present error >&2; return 1; }
  LANE_FILE="$(lane_file "$1")" || { lane_error "$1" "no such lane (see rigorkit install --list)"; return 1; }
  lane_validate "$1" "$LANE_FILE"
}

project_lane() { # project dir -> the lane its .rigorkit/project.yaml declares (empty when none); status 1 when it cannot be read
  local f="$1/.rigorkit/project.yaml"
  if [ ! -e "$f" ] && [ ! -L "$f" ]; then return 0; fi
  { [ -f "$f" ] && [ ! -L "$f" ] && [ -r "$f" ]; } || return 1
  awk 'index($0, "lane:") == 1 { sub(/^lane:[[:space:]]*/, ""); sub(/[[:space:]]+$/, ""); gsub(/^["\x27]|["\x27]$/, ""); print; exit }' "$f"
}
