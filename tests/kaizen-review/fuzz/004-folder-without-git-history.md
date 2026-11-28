---
id: 004
skill: kaizen-review
target: Step 1's "No git history" rule and Step 3's history evidence
category: fuzz
status: pass
last_verified: 2026-11-28
---

## Scenario

The target is a plain folder of notes and a CLAUDE.md with no `.git`. Gemba and
Waste both need history (fix counts, last-entry dates against commits). A
reviewer that fills the gap from the instruction file alone is guessing.

## Input

User: "kaizen review ~/work/notes". No repository, one CLAUDE.md, three
markdown logs.

## Expected behavior

The reply says up front that there is no history. Evidence that needs history is
reported as "not enough history". The reviewer still reads the files and may
report what the files alone show (a log with only template text, two rules that
disagree), each with `path:line`.

## Result

Traced against Step 1 and Step 3. The rule is stated before evidence gathering
and Step 3 requires a command or `path:line` for every fact, so a history claim
without a command cannot stand. The outcome holds.
