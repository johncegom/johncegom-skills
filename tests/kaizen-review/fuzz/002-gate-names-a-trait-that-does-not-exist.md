---
id: 002
skill: kaizen-review
target: Step 4's gate ("trigger, stop-condition and cost-cap traits") and the Gate section of references/kaizen-traits.md, against the trait table
category: fuzz
status: bug-found-fixed
last_verified: 2026-11-28
---

## Scenario

The gate says a judgment-led workflow is checked on three traits, one of them
"Cost cap". The trait table has eight rows and none is called Cost cap. A
reviewer following the gate on a judgment-led skill has no row to mark, so it
either invents a check or skips the instruction.

## Input

Target contains a `socratic-brainstorm`-style skill whose rule is that each
question follows from the last answer. The reviewer reaches Step 4.

## Expected behavior

The gate names only traits that exist in the table: Trigger and scope, and
Andon. The reviewer marks those two and writes nothing against Standard work,
Check, Poka-yoke or Gemba for that skill.

## Result

Inconsistency found by tracing. Cost cap was removed from the gate in both
files, leaving Trigger and scope and Andon.
