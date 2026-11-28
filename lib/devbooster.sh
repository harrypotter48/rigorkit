#!/usr/bin/env bash
# Optional DevBooster installation. Keep the previous release until its replacement is verified.
set -euo pipefail

# Set the commit after publishing the tag for this release.
version=1.0.0
revision=21331c0ce91f81a0c5e6c68a675871c0a26bd7cd
tag="v$version"
remote=git@github.com:harrypotter48/dev-productivity-suite.git
base="$HOME/.dev-productivity-suite"
launcher="$base/bin/devbooster"
release="$base/releases/$revision"

case "${1:-}" in
  --dry-run)
    printf 'Would install or refresh DevBooster at %s (%s, commit %s)\n' "$base" "$tag" "${revision:-pending}"
    exit 0 ;;
  '') ;;
  *) exit 2 ;;
esac

if [[ ! "$revision" =~ ^[0-9a-f]{40}$ ]]; then
  printf 'DevBooster %s has no pinned release commit yet.\n' "$tag" >&2
  exit 1
fi

tools=(node)
[ -d "$release" ] || tools+=(git yarn)
for tool in "${tools[@]}"; do
  if ! command -v "$tool" >/dev/null 2>&1; then
    printf 'DevBooster requires %s in PATH\n' "$tool" >&2
    exit 1
  fi
done

umask 077
mkdir -p "$base/bin" "$base/releases"
if ! mkdir "$base/install.lock" 2>/dev/null; then
  printf 'DevBooster installation is already locked: %s\n' "$base/install.lock" >&2
  exit 1
fi
stage=''
cleanup() {
  [ -z "$stage" ] || rm -rf -- "$stage"
  rmdir "$base/install.lock"
}
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM

matches_version() {
  [ "$(node -p 'require(process.argv[1]).version' "$1/package.json")" = "$version" ]
}

compatible() {
  matches_version "$1" &&
    [ "$(node "$1/dist/main.js" --version)" = "$version" ] &&
    [ "$(node "$1/dist/main.js" supports code-context)" = devbooster-supports-v1 ] &&
    [ "$(node "$1/dist/main.js" supports git-compact)" = devbooster-supports-v1 ]
}

stage=$(mktemp -d "$base/.install.XXXXXX")
if [ ! -d "$release" ]; then
  git init --quiet --template= "$stage/source"
  if ! GIT_TERMINAL_PROMPT=0 GIT_ALLOW_PROTOCOL=ssh \
    GIT_SSH_COMMAND="${GIT_SSH_COMMAND:-ssh -o BatchMode=yes}" \
    git -C "$stage/source" -c core.hooksPath=/dev/null \
    fetch --quiet --depth=1 --no-tags --no-recurse-submodules -- "$remote" "refs/tags/$tag" </dev/null; then
    printf 'Cannot fetch DevBooster %s; confirm the tag exists and your SSH account can read it.\n' "$tag" >&2
    exit 1
  fi
  if [ "$(git -C "$stage/source" rev-parse --verify 'FETCH_HEAD^{commit}')" != "$revision" ]; then
    printf 'DevBooster tag %s does not point to the pinned commit.\n' "$tag" >&2
    exit 1
  fi
  git -C "$stage/source" -c core.hooksPath=/dev/null checkout --quiet --detach "$revision"
  if ! matches_version "$stage/source"; then
    printf 'DevBooster tag %s does not match package.json.\n' "$tag" >&2
    exit 1
  fi
  (cd "$stage/source" && yarn install --immutable && yarn build)
  if ! compatible "$stage/source"; then
    printf 'DevBooster %s did not pass the CLI compatibility checks.\n' "$tag" >&2
    exit 1
  fi
  mv -- "$stage/source" "$release"
else
  compatible "$release"
fi

cat >"$stage/devbooster" <<EOF
#!/bin/sh
exec node "\$HOME/.dev-productivity-suite/releases/$revision/dist/main.js" "\$@"
EOF
chmod 700 "$stage/devbooster"
mv -f -- "$stage/devbooster" "$launcher"

# Preserve a separately installed command. Rigorkit's helpers also know the managed path.
if mkdir -p "$HOME/.local/bin" && [ ! -e "$HOME/.local/bin/devbooster" ] && [ ! -L "$HOME/.local/bin/devbooster" ]; then
  ln -s "$launcher" "$HOME/.local/bin/devbooster" || true
fi
printf 'DevBooster is ready: %s\n' "$launcher"
