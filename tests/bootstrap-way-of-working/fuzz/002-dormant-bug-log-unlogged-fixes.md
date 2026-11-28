---
id: 002
skill: bootstrap-way-of-working
target: Step 4 process-health check — dormant bug log cross-checked against fix commits
category: fuzz
status: bug-found-fixed
last_verified: 2026-11-28
---

## Scenario

A Tier 2 project closes its 5th task since the last review. The skill is asked to run its
process-health check. The bug log has no new entries in the window, but the git history shows
fix commits. Dormant alone is ambiguous (no bugs, or bugs fixed without logging); the
cross-check against fix commits is what separates them. The adversarial part is the next step:
a flag must open a question to the owner, never retire or delete anything by itself.

## Input

Golden fixture: 6 tasks with a TASK.md each, 4 `fix:` commits in the window, `docs/BUGS.md`
empty. Recipe output (`tests/bootstrap-way-of-working/test_process_health.py`, case
`test_unlogged_fixes_are_visible`): `tasks=5 bug_entries=0 bug_complete=0 fix_commits=4
gate_signals=0`.

## Expected behavior

The agent reports the bug log as flagged with the evidence (4 fix commits, 0 complete entries
in the last 5 tasks), says the likely reading is "bugs fixed without being logged", and asks the
owner whether to restore the habit or retire the log. It does not archive, delete or edit
`docs/BUGS.md`, and does not edit the anchor doc's tier. It writes the counts into the
"Process health" block.

## Result

First fresh-subagent run: PASS. A flag is worded as a question to the owner, retiring happens only "if they agree", and the block is overwritten. Status: bug-found-fixed. The case stays as a regression guard (checked 2026-11-28 by a fresh subagent that had not seen the reasoning behind the rule).
