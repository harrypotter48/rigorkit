#!/usr/bin/env bash
# Optional DevBooster installation (change 027): the latest compatible release of the accepted major.
#   devbooster.sh [--dry-run] [--version X.Y.Z]
# Exit 0 installed or current, 1 not refreshed (the callers say so and go on), 2 usage.
# Keeps the previous release until its replacement is verified.
set -euo pipefail

min_version=2.1.0   # raise it by editing this line when rigorkit needs a newer DevBooster
default_remote=https://github.com/harrypotter48/dev-productivity-suite.git
base="$HOME/.dev-productivity-suite"
launcher="$base/bin/devbooster"
conf_file="$HOME/.config/rigorkit/config"

conf() { # key -> value (empty when absent); same reader as lib/notice.sh
  [ -r "$conf_file" ] || return 0
  awk -v k="$1" 'function t(x) { gsub(/^[ \t]+|[ \t]+$/, "", x); return x }
    /^[ \t]*#/ { next }
    { i = index($0, "="); if (!i) next; if (t(substr($0, 1, i - 1)) == k) { print t(substr($0, i + 1)); exit } }' "$conf_file" 2>/dev/null
}
usage_error() { echo "usage: devbooster.sh [--dry-run] [--version X.Y.Z]" >&2; exit 2; }
warn() { printf 'DevBooster: %s\n' "$*" >&2; }

dry=0; want=''
while [ $# -gt 0 ]; do
  case "$1" in
    --dry-run) dry=1; shift ;;
    --version) [ $# -ge 2 ] || usage_error; want="$2"; shift 2 ;;
    *) usage_error ;;
  esac
done
semver='^(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)$'
if [ -n "$want" ] && [[ ! "$want" =~ $semver ]]; then
  echo "error: the DevBooster version must look like X.Y.Z (digits separated by dots)" >&2
  exit 2
fi

ge() { # a >= b for X.Y.Z versions
  awk -v a="$1" -v b="$2" 'BEGIN { split(a, x, "."); split(b, y, ".")
    for (i = 1; i <= 3; i++) { if (x[i] + 0 != y[i] + 0) exit !(x[i] + 0 > y[i] + 0) }
    exit 0 }'
}

# Accepted major: the one recorded by the last install of a chosen version (RF-7), and never below the
# minimum's: a recorded major that has no usable release would stop every refresh (015 RF-14.E3).
floor=${min_version%%.*}
major=$floor
outgrown=0
if [ -f "$base/major" ] && [ ! -L "$base/major" ]; then
  m=$(head -n 1 "$base/major" 2>/dev/null || true)
  if [[ "$m" =~ ^[1-9][0-9]*$ ]]; then
    if [ "$m" -ge "$floor" ]; then major=$m; else outgrown=1; fi
  fi
fi
want_major=''
if [ -n "$want" ]; then
  want_major=${want%%.*}
  if ! ge "$want" "$min_version"; then
    echo "error: DevBooster $want is below the minimum $min_version" >&2
    exit 1
  fi
fi

if [ "$dry" -eq 1 ]; then   # no network and no write (RF-9)
  if [ -n "$want" ]; then
    printf 'Would install or refresh DevBooster at %s (exactly v%s, minimum %s)\n' "$base" "$want" "$min_version"
  else
    printf 'Would install or refresh DevBooster at %s (latest v%s.x, minimum %s)\n' "$base" "$major" "$min_version"
  fi
  exit 0
fi

remote=$(conf devbooster_remote)
remote=${remote:-$default_remote}
case "$remote" in
  https://*) proto=https ;;
  /*) proto=https:file ;;   # a local path (a mirror, or the tests)
  *) echo "error: devbooster_remote must be an https URL or an absolute local path" >&2; exit 1 ;;
esac
export GIT_TERMINAL_PROMPT=0 GIT_ALLOW_PROTOCOL="$proto"

for tool in node git; do
  command -v "$tool" >/dev/null 2>&1 || { printf 'DevBooster requires %s in PATH\n' "$tool" >&2; exit 1; }
done

# --- resolve: strict vX.Y.Z tags and the commit each one points to (INV-3) ---------------------------------
if ! listing=$(git ls-remote --tags -- "$remote" 2>/dev/null); then
  warn "cannot read the DevBooster releases from the remote."
  exit 1
fi
tags=$(printf '%s\n' "$listing" | awk -F'\t' '
  $1 ~ /^[0-9a-f]+$/ && length($1) == 40 && length($2) <= 40 && $2 ~ /^refs\/tags\/v(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)(\^\{\})?$/ {
    name = substr($2, 11); if (name ~ /\^\{\}$/) { sub(/\^\{\}$/, "", name); p[name] = $1 } else o[name] = $1; seen[name] = 1 }
  END { for (n in seen) { v = substr(n, 2); split(v, q, "."); if (length(q[1]) > 9 || length(q[2]) > 9 || length(q[3]) > 9) continue   # exact numbers only
        print q[1], q[2], q[3], n, (n in p ? p[n] : o[n]) } }' | sort -k1,1n -k2,2n -k3,3n)

pick=''      # "tag commit"
if [ -n "$want" ]; then
  pick=$(printf '%s\n' "$tags" | awk -v t="v$want" '$4 == t { print $4, $5; exit }')
  if [ -z "$pick" ]; then echo "error: DevBooster v$want was not found in the remote" >&2; exit 1; fi
  eff_major=$want_major
else
  eff_major=$major
  pick=$(printf '%s\n' "$tags" | awk -v m="$eff_major" -v mn="$min_version" '
    BEGIN { split(mn, y, ".") }
    function ok(a, b, c) { if (a != y[1] + 0) return a > y[1] + 0; if (b != y[2] + 0) return b > y[2] + 0; return c >= y[3] + 0 }
    $1 + 0 == m + 0 && ok($1 + 0, $2 + 0, $3 + 0) { last = $4 " " $5 }
    END { if (last != "") print last }')
fi

# The note a newer major leaves for `rigorkit update` and `doctor` (RF-6); only when the remote was read.
newer=$(printf '%s\n' "$tags" | awk -v m="$eff_major" '$1 + 0 > m + 0 { last = $4 } END { if (last != "") print last }')
if [ -n "$newer" ]; then
  umask 077; mkdir -p "$base"
  printf '%s\n' "$newer" > "$base/newer-major"
else
  rm -f "$base/newer-major" 2>/dev/null || true
fi

if [ -z "$pick" ]; then
  warn "no DevBooster release of major $eff_major at $min_version or newer in the remote."
  exit 1
fi
tag=${pick%% *}; commit=${pick##* }; version=${tag#v}

# --- the tag record (RF-5) -------------------------------------------------------------------------------
recorded=''
if [ -f "$base/tags" ] && [ ! -L "$base/tags" ]; then
  recorded=$(awk -v t="$tag" '$1 == t && NF == 2 && length($2) == 40 && $2 ~ /^[0-9a-f]+$/ { print $2; exit }' "$base/tags" 2>/dev/null || true)
fi
if [ -n "$recorded" ] && [ "$recorded" != "$commit" ]; then
  warn "the tag $tag moved (it was $recorded, it now points to $commit); not installing it."
  exit 1
fi

release="$base/releases/$commit"
matches_version() {
  [ "$(node -p 'require(process.argv[1]).version' "$1/package.json" 2>/dev/null)" = "$version" ]
}
failed_check=''
compatible() { # sets failed_check to the first step that does not pass
  failed_check=''
  matches_version "$1" || { failed_check="package.json does not match $tag"; return 1; }
  [ "$(node "$1/dist/main.js" --version 2>/dev/null)" = "$version" ] || { failed_check="dist/main.js does not report $version"; return 1; }
  local name
  for name in check code-context git-compact verify-tests verify-trace verify-scenarios; do
    [ "$(node "$1/dist/main.js" supports "$name" 2>/dev/null)" = devbooster-supports-v1 ] || { failed_check="it does not answer supports $name"; return 1; }
  done
}
record() { # tag record and accepted major, after a successful install or when current
  umask 077
  mkdir -p "$base"
  if [ -z "$recorded" ] && [ ! -L "$base/tags" ]; then
    if [ -s "$base/tags" ] && [ -n "$(tail -c 1 "$base/tags" 2>/dev/null)" ]; then printf '\n' >> "$base/tags"; fi
    printf '%s %s\n' "$tag" "$commit" >> "$base/tags"
  fi
  if [ -n "$want" ] || [ ! -f "$base/major" ] || [ "$outgrown" -eq 1 ]; then printf '%s\n' "${version%%.*}" > "$base/major"; fi
}
write_launcher() {
  mkdir -p "$base/bin"
  local tmp
  tmp=$(mktemp "$base/bin/.launcher.XXXXXX")
  printf '#!/bin/sh\nexec node "$HOME/.dev-productivity-suite/releases/%s/dist/main.js" "$@"\n' "$commit" > "$tmp"
  chmod 700 "$tmp"
  mv -f -- "$tmp" "$launcher"
  # Preserve a separately installed command. Rigorkit's helpers also know the managed path.
  if mkdir -p "$HOME/.local/bin" && [ ! -e "$HOME/.local/bin/devbooster" ] && [ ! -L "$HOME/.local/bin/devbooster" ]; then
    ln -s "$launcher" "$HOME/.local/bin/devbooster" || true
  fi
}

if [ -d "$release" ] && compatible "$release"; then
  write_launcher
  record
  printf 'DevBooster %s is current: %s\n' "$tag" "$launcher"
  exit 0
fi

command -v yarn >/dev/null 2>&1 || { printf 'DevBooster requires yarn in PATH\n' >&2; exit 1; }
umask 077
mkdir -p "$base/bin" "$base/releases"
if ! mkdir "$base/install.lock" 2>/dev/null; then
  warn "another installation is running, or a previous one was killed; if none is running, remove $base/install.lock and the .install.* folders next to it"
  exit 1
fi
stage=''
cleanup() {
  [ -z "$stage" ] || rm -rf -- "$stage"
  rmdir "$base/install.lock" 2>/dev/null || true
}
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM

stage=$(mktemp -d "$base/.install.XXXXXX")
git init --quiet --template= "$stage/source"
if ! git -C "$stage/source" -c core.hooksPath=/dev/null \
  fetch --quiet --depth=1 --no-tags --no-recurse-submodules -- "$remote" "refs/tags/$tag" </dev/null 2>/dev/null; then
  warn "cannot fetch $tag from the remote."
  exit 1
fi
if [ "$(git -C "$stage/source" rev-parse --verify 'FETCH_HEAD^{commit}' 2>/dev/null)" != "$commit" ]; then
  warn "the tag $tag changed while it was fetched; not installing it."
  exit 1
fi
git -C "$stage/source" -c core.hooksPath=/dev/null checkout --quiet --detach "$commit"
if ! matches_version "$stage/source"; then
  warn "$tag does not match the version in package.json."
  exit 1
fi
if ! (cd "$stage/source" && yarn install --immutable && yarn build) >/dev/null 2>&1; then
  warn "the build failed for $tag; the previous release stays."
  exit 1
fi
if ! compatible "$stage/source"; then
  warn "$tag did not pass the compatibility checks: $failed_check; the previous release stays."
  exit 1
fi
if [ -d "$release" ]; then mv -- "$release" "$stage/replaced"; fi
mv -- "$stage/source" "$release"
write_launcher
record
printf 'DevBooster is ready: %s\n' "$launcher"
