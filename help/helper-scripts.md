# Helper scripts

## Find code references

```sh
rigorkit script code-context find createOrder src
```

Uses ripgrep to find literal whole-word matches. Output is one `path:line[,line...]` row per matching file. Omit the path to search the current directory. Exit status 1 means no matches, and 2 means invalid usage or a search error.

## Show change status

```sh
rigorkit script spec-status .
```

Prints each change ID, state and completed/total tasks. A completed two-file story is validated when its spec contains the exact `Artifacts: spec+tasks` line and its tasks contain `Validation: done`. Existing `validation.md` files still count for completed changes.

## Run the SDD checks

```sh
rigorkit script verify tests --base <confirmed-base> --red <approved-red>
rigorkit script verify trace --base <confirmed-base>
rigorkit script verify scenarios specs/changes/<id>/spec.md
```

DevBooster runs them, in the version the project pins. Exit status 0 means the check passed, 1 that it failed, and 2 that it could not be checked: DevBooster is missing or older than 2.1.0, or the pinned version does not have the check. Exit 2 is never a pass.

Projects set up with an older release may still hold copies of these checks in `specs/scripts/`. `rigorkit clean-checkers --dry-run` lists what it would remove; without `--dry-run` it asks before removing the copies you did not change.
