#!/usr/bin/env bash
# rigorkit clean-checkers (015 RF-16..RF-20): remove the untouched copies of the SDD checkers that
# sdd-init used to put in specs/scripts/. Help: help/clean-checkers.txt. bash 3.2.
set -u -o pipefail
LC_ALL=C

# Before any program runs: a relative entry of PATH would run whatever the current folder holds.
clean=
IFS=: read -r -a entries <<<"${PATH-}"
for entry in ${entries[@]+"${entries[@]}"}; do
  [[ $entry == /* ]] && clean+=${clean:+:}$entry
done
PATH=$clean
unset GIT_DIR GIT_WORK_TREE GIT_INDEX_FILE GIT_COMMON_DIR GIT_OBJECT_DIRECTORY GIT_NAMESPACE \
  GIT_LITERAL_PATHSPECS GIT_GLOB_PATHSPECS GIT_NOGLOB_PATHSPECS GIT_ICASE_PATHSPECS
# A project's Git settings get no network: a missing object must not run its transport command.
export GIT_NO_LAZY_FETCH=1 GIT_ALLOW_PROTOCOL= GIT_OPTIONAL_LOCKS=0

ROOT="$(cd "$(dirname "$0")/.." && pwd -P)"
CODE=$ROOT
. "$ROOT/lib/common.sh"
PUBLISHED=packs/sdd/skills/sdd-init/scripts
# The first three go together: check-frozen-tests and check-branch-trace import factory-checks.
COPIES=(factory-checks.mjs check-frozen-tests.mjs check-branch-trace.mjs check-scenarios.mjs)
GROUP=3
# Bytes as they are, but for carriage returns and blanks at the end of a line (INV-4).
NORMALISE='const s=require("fs").readFileSync(0,"latin1");process.stdout.write(s.replace(/\r/g,"").replace(/[ \t]+(?=\n|$)/g,""),"latin1")'

say() { say_safe "$1"; }
err() { display_safe error "rigorkit: $1" >&2; }
stop() { err "$1: nothing removed"; exit 1; }
usage() { err "$1 (see 'rigorkit help clean-checkers')"; exit "$2"; }

DRY=0 target= named=0
for arg in "$@"; do
  case $arg in
    -h|--help) rk_helpfile "$ROOT/help/clean-checkers.txt"; exit 0 ;;
    --dry-run) DRY=1 ;;
    -*) usage "unknown option: $arg" 2 ;;
    *) [[ $named -eq 0 ]] || usage 'one folder at most' 2; target=$arg named=1 ;;
  esac
done
[[ $named -eq 1 ]] || target=$PWD
[[ -d $target ]] || usage "not a folder: $target" 3
target=$(cd -- "$target" && pwd -P) || exit 3

# The repository that holds the folder, found by its `.git`: what the repository's settings call its
# work tree (core.worktree) is not asked. A repository of dotfiles at HOME is not the project.
home=$(cd -- "${HOME:-/nonexistent}" 2>/dev/null && pwd -P) || home=
top=$target
while [[ -n $top && ! -e $top/.git ]]; do top=${top%/*}; done
isgit=0
# -ef, not text: on a disk that ignores case, HOME can be spelled in more than one way.
if [[ -n $top && ( ! $top -ef $home || $target -ef $home ) ]]; then isgit=1; fi

# Whether a folder has copies; a specs folder that cannot be looked into stops everything.
holds() {
  local folder name
  for folder in "$1/specs" "$1/specs/scripts"; do
    [[ ! -d $folder || ( -r $folder && -x $folder ) ]] || stop "$folder cannot be read"
  done
  [[ ! -L $1/specs && ! -L $1/specs/scripts ]] || linked=${linked:-$1}
  for name in "${COPIES[@]}"; do
    [[ -e $1/specs/scripts/$name || -L $1/specs/scripts/$name ]] && return 0
  done
  return 1
}
# The nearest folder with copies, from the named one up to the repository: a package of a monorepo.
project=$target found=0 linked=
until holds "$project" && found=1; do
  [[ $isgit -eq 1 && $project != "$top" ]] || break
  project=${project%/*}
done
dir=$project/specs/scripts
if [[ $found -eq 0 ]]; then say "nothing to remove: no checker copies in $dir"; exit 0; fi
[[ ! -L $project/specs && ! -L $dir ]] || stop "$dir is a link, or inside one"
[[ -z $linked ]] || stop "$linked/specs is a link, or holds one"

# RF-19: the copies go only when the three checks work without them.
for check in tests trace scenarios; do
  why=$(cd -- "$project" && "$ROOT/bin/rigorkit" script verify supports "$check" 2>&1)
  # The words are the confirmation: a zero status alone says nothing.
  [[ $why == devbooster-supports-v1 ]] && continue
  say_safe "${why:-verify: nothing confirmed that verify $check can run}" >&2
  stop 'the three checks must work before the copies go'
done

# RF-17, INV-4: what each release published under each name: the files of its tag.
unknown() { stop "cannot tell which versions rigorkit published ($1)"; }
normalised() { node -e "$NORMALISE" | git -C "$ROOT" hash-object --stdin; }
[[ $(git -C "$ROOT" rev-parse --show-toplevel 2>/dev/null) == "$ROOT" ]] || unknown "$ROOT is not a Git clone"
[[ $(git -C "$ROOT" rev-parse --is-shallow-repository 2>/dev/null) == false ]] || unknown 'the clone is shallow'
[[ -n $(git -C "$ROOT" tag -l 'v*') ]] || unknown 'the clone has no release tags'
releases=$'\n' shipped=
for tag in $(git -C "$ROOT" tag -l 'v*'); do
  listed=$(git -C "$ROOT" ls-tree "$tag" -- "$PUBLISHED/") || unknown "release $tag cannot be read"
  shipped+=$listed$'\n'
done
for name in "${COPIES[@]}"; do
  for blob in $(printf '%s' "$shipped" | awk -v path="$PUBLISHED/$name" -F '\t' '$2 == path { split($1, part, " "); print part[3] }' | sort -u); do
    sum=$(GIT_NO_LAZY_FETCH=1 git -C "$ROOT" cat-file blob "$blob" | normalised) || unknown 'an old version is missing'
    releases+="$name $sum"$'\n'
  done
done
[[ $releases != $'\n' ]] || unknown 'no release holds them'

# RF-18: state of each copy: an empty reason means it may go.
failed=0
there=() reason=() hash=()
for i in "${!COPIES[@]}"; do
  name=${COPIES[i]} file=$dir/${COPIES[i]}
  there[i]=0 reason[i]= hash[i]=
  [[ -e $file || -L $file ]] || continue
  there[i]=1
  if [[ -L $file ]]; then reason[i]='it is a link'
  elif [[ ! -f $file ]]; then reason[i]='it is not a regular file'
  elif [[ ! -r $file ]] || ! hash[i]=$(normalised <"$file"); then reason[i]='it cannot be read' failed=1
  elif [[ $releases != *$'\n'"$name ${hash[i]}"$'\n'* ]]; then reason[i]='changed: no release published this content'
  fi
done
for i in "${!COPIES[@]}"; do
  [[ -n ${reason[i]} && ! -L $dir/${COPIES[i]} && -f $dir/${COPIES[i]} && -r $dir/${COPIES[i]} ]] || continue
  for j in "${!COPIES[@]}"; do
    [[ $i -ne $j && ${there[j]} -eq 1 && -z ${reason[j]} ]] || continue
    if grep -a -F -q -- "${COPIES[j]}" "$dir/${COPIES[i]}"; then reason[j]="${COPIES[i]} names it"; fi
  done
done
stays=
for ((i = 0; i < GROUP; i++)); do
  [[ -z ${reason[i]} ]] || { stays=${COPIES[i]}; break; }
done
if [[ -n $stays ]]; then
  for ((i = 0; i < GROUP; i++)); do
    [[ ${there[i]} -eq 0 || -n ${reason[i]} ]] || reason[i]="it goes with $stays, which stays"
  done
fi

say "clean-checkers: $dir"
[[ $project == "$target" ]] || say "  $target has none of its own: these are the nearest above it."
removable=() patterns=() excluded=()
# Where the folder sits inside the repository, as Git spells its paths.
prefix=
[[ $isgit -eq 0 || $project == "$top" ]] || prefix=${project#"$top"/}/
for i in "${!COPIES[@]}"; do
  [[ ${there[i]} -eq 1 ]] || continue
  if [[ -n ${reason[i]} ]]; then say "  keep    specs/scripts/${COPIES[i]} (${reason[i]})"; continue; fi
  say "  remove  specs/scripts/${COPIES[i]}"
  removable+=("$i")
  patterns+=(-e "${COPIES[i]}")
  excluded+=(":(exclude,literal)${prefix}specs/scripts/${COPIES[i]}")
done

finish() {
  [[ $failed -eq 0 ]] || { err 'not everything was cleaned: see above'; exit 1; }
  exit 0
}
if [[ ${#removable[@]} -eq 0 ]]; then say 'nothing to remove'; finish; fi

# A copy in another folder says nothing about these when it uses only its own neighbours.
apart() {
  local file name text
  [[ $1 =~ (^|/)specs/scripts/(factory-checks|check-frozen-tests|check-branch-trace|check-scenarios)\.mjs$ ]] || return 1
  [[ $1 != "$prefix"specs/scripts/* ]] || return 1
  file=$top/$1
  [[ -f $file && ! -L $file && -r $file ]] || return 1
  [[ $releases != *$'\n'"${1##*/} $(normalised <"$file")"$'\n'* ]] || return 0
  text=$(cat -- "$file")
  for name in "${COPIES[@]}"; do text=${text//.\/"$name"/}; done
  for name in "${patterns[@]}"; do [[ $name == -e || $text != *"$name"* ]] || return 1; done
}

# RF-20: who still names a copy. Reads only, and runs nothing the project configures.
if [[ $isgit -eq 1 ]]; then
  # -a: what the project calls binary is searched too. Anything Git complains about makes the search partial.
  complaints=$(mktemp "${TMPDIR:-/tmp}/rigorkit-clean.XXXXXX") || complaints=/dev/null
  refs=$(git -c core.fsmonitor=false -c core.hooksPath=/dev/null -c core.quotePath=true -C "$top" \
    --work-tree="$top" grep -l -a -F --no-textconv --no-recurse-submodules "${patterns[@]}" \
    -- . ':(exclude,glob)**/specs/archive/**' "${excluded[@]}" 2>"$complaints")
  status=$?
  named_by=
  if [[ $status -eq 0 ]]; then
    while IFS= read -r line; do apart "$line" || named_by+=$line$'\n'; done <<<"$refs"
  fi
  if [[ -n $named_by ]]; then
    say 'These tracked files name a copy (they are not edited):'
    printf '%s' "$named_by" | sed 's/^/  /' | print_safe
  fi
  # A sparse checkout: Git passes over what is not on disk without a word.
  absent=$(git -c core.fsmonitor=false -C "$top" ls-files -t 2>/dev/null | grep -c '^S ')
  if [[ $status -gt 1 || -s $complaints ]]; then
    say 'Git failed on some files: could not search all of them for names of these copies.'
  elif [[ $absent != 0 ]]; then
    say 'Some files are not checked out: could not search all of them for names of these copies.'
  elif [[ -z $named_by ]]; then
    say 'No tracked file names these copies.'
  fi
  [[ $complaints == /dev/null ]] || rm -f -- "$complaints"
else
  say 'Not a Git repository: could not search for files that name these copies.'
fi
say "These checks now run with 'rigorkit script verify': the team and CI will need DevBooster 2.1.0 or newer."

[[ $DRY -eq 0 ]] || { say 'dry run: nothing removed'; finish; }
# The list must be in front of who answers, so stdout counts too.
[[ -t 0 && -t 1 && -t 2 ]] || stop 'no terminal to confirm'
count=${#removable[@]} noun=files
[[ $count -ne 1 ]] || noun=file
printf 'Remove %s %s? [y/N] ' "$count" "$noun" | rk_present question >&2
read -r answer || answer=
case $answer in
  [yY]|[yY][eE][sS]) ;;
  *) say 'nothing removed'; finish ;;
esac

# Last first: factory-checks goes after the copies that import it, and stays if one of them does.
removed=0 group_failed=0
for ((n = count - 1; n >= 0; n--)); do
  i=${removable[n]}
  name=${COPIES[i]} file=$dir/${COPIES[i]}
  if [[ $i -eq 0 && $group_failed -eq 1 ]]; then
    err "kept specs/scripts/$name: a copy that uses it is still there"
    continue
  fi
  # What was listed is what goes: a copy that changed while you decided stays.
  if [[ -L $project/specs || -L $dir || -L $file || $(normalised <"$file" 2>/dev/null) != "${hash[i]}" ]]; then
    err "kept specs/scripts/$name: it changed after it was listed"
  elif rm -f -- "$file" 2>/dev/null && [[ ! -e $file ]]; then
    removed=$((removed + 1))
    continue
  else
    err "could not remove specs/scripts/$name"
  fi
  failed=1
  [[ $i -ge $GROUP ]] || group_failed=1
done
noun=files
[[ $removed -ne 1 ]] || noun=file
say "removed $removed $noun"
finish
