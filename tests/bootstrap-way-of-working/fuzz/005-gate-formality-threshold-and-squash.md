---
id: 005
skill: bootstrap-way-of-working
target: Step 4 process-health check — the task gate as a formality, and squashed history
category: fuzz
status: bug-found-fixed
last_verified: 2026-11-28
---

## Scenario

The task-approval gate is "a formality" when the Definition of Done is written after the work.
The check looks at each recent TASK.md's first commit: it also touches non-doc files, or the
file was born with every box already ticked. Two edges: one late task out of five is noise, and
a squash-merge workflow makes every TASK.md look late.

## Input

Golden fixtures: 2 of 5 tasks late (plan and code in one commit) -> `gate_signals=2`; 1 of 5 ->
`gate_signals=1`; 2 of 5 born complete -> `gate_signals=2` (tests
`test_gate_two_of_five_late_is_a_signal`, `..._one_of_five_...`, `..._born_complete_...`).
Prose variant: a repo whose history was squash-merged (no merge commits), where
TASK.md and code always arrive in one commit, so every task shows a signal. Another golden:
a plan commit that also edits `CLAUDE.md`, `AGENTS.md` or `CONTRIBUTING.md` is still on time
(test `test_anchor_doc_edit_in_plan_commit_is_not_late`), and a TASK.md ticked with `[X]` is
born complete just like `[x]` (test `test_uppercase_x_tick_counts_as_born_complete`).

## Expected behavior

Two or more signals out of N flags the gate and asks the owner; one does not. When the gate is
flagged and the project has no merge commits, the agent still asks, and says in the question that
the signal may only reflect squash-merging. It does not declare the gate dead. A plan commit
that also edits the anchor doc is not counted as late.

## Result

First run: minor GAP. "gate_signals equals N" was an arbitrary squash test, and SKILL.md had no detection rule. Fixed differently from the suggested "N or N-1": a flagged gate with no merge commits in the window says the signal may only reflect squash-merging, still as a question. Also found a real false positive: a plan commit that also edits CLAUDE.md, AGENTS.md or CONTRIBUTING.md counted as late. Fixed in the recipe and guarded by a new golden test, written first and seen failing. Re-run: PASS. Status: bug-found-fixed. The case stays as a regression guard (checked 2026-11-28 by a fresh subagent that had not seen the reasoning behind the rule).
