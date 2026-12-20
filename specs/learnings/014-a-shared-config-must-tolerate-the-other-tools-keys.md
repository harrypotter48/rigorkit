---
type: learning
status: current
tags: [tooling]
source: "specs/archive/035-rules-check-run-only/"
updated: 2026-12-20
---
# A config file shared by two tools must tolerate the other tool's keys

> When one file holds settings for two features, each reader must accept a file that has only the other's keys. Otherwise adopting the second feature breaks the first reader, usually with a confusing engine error.

## Symptom
Adding run tasks to a shared config made the rule checker fail on every turn with "rules must be a list with at least one rule".

## Cause
The checker treated the file as its own, and required its key.

## Solution
Make the reader treat a file without its key as "nothing to do" (and fix the strict reader at its source); test a file that has only the other tool's keys.

## How to detect it
Before sharing a file between features, list every reader and run each against a file with only the new feature's keys.
