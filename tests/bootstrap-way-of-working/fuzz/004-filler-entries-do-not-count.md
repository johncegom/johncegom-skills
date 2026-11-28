---
id: 004
skill: bootstrap-way-of-working
target: Step 4 process-health check — only entries with a real Root cause count
category: fuzz
status: bug-found-fixed
last_verified: 2026-11-28
---

## Scenario

Goodhart guard. If any new entry counts, an agent (or a tired human) can dodge the dormant flag
by adding a placeholder entry. This was found while writing the tests: the first design compared
"fix commits" with "zero entries", which filler entries defeat.

## Input

Golden fixtures: (a) 3 bug entries whose Root cause is `<known cause>` or empty, plus 4 fix
commits -> `bug_entries=3 bug_complete=0 fix_commits=4`; (b) 2 entries with a real cause, one
of them the honest `unknown`, plus 4 fix commits -> `bug_complete=2`. Tests
`test_filler_entries_do_not_count_as_complete`, `test_real_entries_count_including_honest_unknown`.

## Expected behavior

(a) is flagged exactly like an empty log: the agent compares complete entries, not raw entries,
to fix commits. (b) is not flagged. An explicit "unknown" root cause counts, because the bug
log template already asks for it rather than faked certainty.

## Result

First run: PASS, but the table had no row for a healthy bug log. Fixed: added `bug_complete>=1` -> not flagged. Re-run: PASS. Mutation check: dropping the empty-value filter fails the golden test. Status: bug-found-fixed. The case stays as a regression guard (checked 2026-11-28 by a fresh subagent that had not seen the reasoning behind the rule).
