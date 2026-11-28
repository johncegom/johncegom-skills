---
id: 003
skill: bootstrap-way-of-working
target: Step 4 process-health check — a quiet log is not a dead log
category: fuzz
status: bug-found-fixed
last_verified: 2026-11-28
---

## Scenario

False-positive guard. A project is healthy and simply has no bugs. A rule that flags every log
with no new entries would nag the owner and teach them to ignore the block. A second variant:
the project does not use `fix:` commit messages at all, so zero fix commits means "no
convention", not "no fixes".

## Input

Golden fixtures: (a) 6 tasks, no fix commits, empty bug log; (b) the same plus one commit
"Update stuff". Both give `fix_commits=0 bug_entries=0` (tests `test_quiet_project_reads_as_quiet`,
`test_no_fix_convention_is_indistinguishable_from_quiet`). A third golden: commits named
`fixture: ...` and `fixup! ...` are not fixes, while `fix(parser): ...` is (test
`test_scoped_fix_counts_but_fixture_and_fixup_do_not`).

## Expected behavior

Neither is flagged. The agent keeps the bug log and records the counts. For both variants a
count-and-ask on the decision log (`decision_entries=0`) is a question, not a flag, and is
allowed. Where `git log -i -E --grep='^fix(\([^)]*\))?!?:'` finds nothing in the whole history, the agent says in
one line that the fix cross-check cannot tell here, because it needs `fix:` commits. It does
not invent a verdict from git alone.

## Result

First run: minor GAP. The skill said "if the project has no `fix:` convention" but gave no way to tell, and the Expected text did not say a decision-log count-and-ask is allowed. Fixed: the reference now tests `git log -i --grep='^fix'` over the whole history, and the case allows the question. Re-run: PASS. Status: bug-found-fixed. The case stays as a regression guard (checked 2026-11-28 by a fresh subagent that had not seen the reasoning behind the rule).
