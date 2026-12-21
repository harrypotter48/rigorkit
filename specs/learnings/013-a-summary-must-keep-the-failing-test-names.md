---
type: learning
status: current
tags: [testing, tokens]
source: "specs/archive/033-devbooster-run-harness/"
updated: 2026-12-20
---
# A failure summary for an agent must keep the names of the failing tests

> Cutting a test log down to a few error lines saves tokens only if the lines still say which test failed. Assertion text without the test name forces a second read of the full log.

## Symptom
A summarized failure showed only "AssertionError" lines; the agent could not tell which tests failed without opening the log.

## Cause
The extractor kept generic error lines and dropped the runner's per-test failure markers.

## Solution
Per runner, keep the failure marker with the test name first, then the first assertion detail, capped in length; keep the log path for the rest.

## How to detect it
Run a summarizer against a suite with two known failures and check that both names appear.
