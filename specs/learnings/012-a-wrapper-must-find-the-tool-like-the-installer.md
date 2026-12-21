---
type: learning
status: current
tags: [tooling]
source: "specs/archive/034-devbooster-doctor-init/"
updated: 2026-12-20
---
# A hook that redirects to a tool must locate it the way the installer does

> A guard that steers commands to a helper must look in the same places the installer puts it, not only in PATH. Otherwise it silently falls back to the old behavior on machines where the helper is installed but not in PATH.

## Symptom
The redirect worked in tests and on the author's machine, but did nothing where the helper lived in a managed folder outside PATH.

## Cause
Other scripts tried the managed location first and PATH second; the new hook looked only in PATH.

## Solution
Share one lookup order (managed path, then PATH), run the first candidate that answers a capability probe, and test the case "installed, not in PATH".

## How to detect it
Search for every place that resolves the helper and compare their lookup order; add a test with PATH stripped.
