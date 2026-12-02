# Frozen test boundary — 027-devbooster-latest
> Status: frozen (B1..B4) · Delegated by the owner: "sigue autónomo hasta que todo esté terminado" after approving the spec and the plan ("Aprobada, al plan", 2026-12-02; "Aprobado, a construir", 2026-12-02). There was no separate reply approving the red; the red was observed by the agent.

- Confirmed base: `5a590d8c928d2222425790c03ea89214ae202e3f` (close of 026, on branch `feat/026-codex-opencode-harness`; 024 to 026 are not on main). The branch trace is checked against this base.
- Approved red: `3d2ad2d4cb5a856bcb2995d653e3d68f0bb59a57` (`test(red): 027-devbooster-latest B1..B4 ...`). 44 tests: 40 red, 4 passing as regression guards.
- The standard frozen checker is not applicable: `specs/constitution.md` declares no Test paths, as in changes 022 and 024 to 026. The boundary below is checked by hash.

| Path | SHA-256 in approved red | Now |
|---|---|---|
| `tools/test/027-devbooster-resolve.test.mjs` | `c5649900379bba8ab145d08722aeb54af551ada0e1ee15296a67ef4858105b9f` | unchanged |
| `tools/test/027-devbooster-wiring.test.mjs` | `e660726f9e4198c482065de7851666600ed7302f326fa33060d271caac8ebdc7` | amended once (AMEND-027-A): `9dcca7202be688984a17172820da37578bdbdbbcb5ad0d246396d34927a0f821` |
| `tools/test/027-devbooster-docs.test.mjs` | `eb543f6f074db27be6634c9e131ca4b407e476be101705a35a1725fbae4d75a7` | amended once (AMEND-027-A): `e9904845aeeab3490e84311d52c82e7b65512bb709837e6b602a81f933a7a6c6` |
| `tools/test/027-devbooster-fixture.mjs` | `9fbe5d8dece1e1c4c5a1b59418aa285dd69e120efed3f8b80fbee2d8d0d7c904` | amended once (AMEND-027-C): `95be73991503c95d6fca59ca8b3c874b7dc4099e85a559ac12e047e8e0606f01` |

## Amendment AMEND-027-A — owner-approved 2026-12-02 ("Sí, AMEND-027-A")
- Commit `50f4249`.
- Reason: the help text changed on purpose and two of the agent's own tests had defects. `tools/test/fixtures/021-terminal-colors/plain.json` pins `help install` and `help update`; only those two strings changed (SHA-256 after: see the file; it was `5c6402b87664b6b695b6358f4e33c6e2f3b6e4ed144073f185914af801730241` after change 026). In `027-devbooster-wiring.test.mjs` the fake launcher of RF-9.H1 is made executable (update only treats an executable launcher as installed). In `027-devbooster-docs.test.mjs` RF-10.H1 accepts the escaped hyphens of the man page. No other assertion changed.

## Amendment AMEND-027-B — owner-approved 2026-12-02 ("Sí, AMEND-027-B")
- Commit `f51aa00`.
- Reason: 6 tests for the defects the independent review found and the agent fixed in `2e7c802` (a missing option value, the tag record without a newline, a linked record, a malformed record line, an oversized version part, a leftover lock message). New file `tools/test/027-devbooster-review.test.mjs`, SHA-256 `7044d01aae23d50f4881bc0b574fd263d70e094e65584f322460fc0f961ae23c`; no earlier assertion changed.

## Amendment AMEND-027-C — owner-approved 2026-12-02 ("Sí, AMEND-027-C")
- Commit `45a453f`.
- Reason: the branch trace requires an RF or INV citation in every hunk with conditional lines; the shared fixture had none. One comment line was added to its header; no code or assertion changed.

Immutable for the rest of the change; a further amendment needs a new owner-approved test(amend).
