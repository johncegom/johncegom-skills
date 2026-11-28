---
id: 006
skill: bootstrap-way-of-working
target: Step 4 process-health check — proportionality across tiers, and too little history
category: fuzz
status: bug-found-fixed
last_verified: 2026-11-28
---

## Scenario

The skill's own thesis is proportionality, so the health check must not cost more than the thing
it watches. Tier 0 installs nothing; Tier 1 installs only a decision log. A project with fewer
than N completed tasks has no baseline yet.

## Input

(a) Tier 0 project; (b) Tier 1 project with a decision log and no ledger or gate; (c) Tier 2
project with only 3 completed tasks (recipe prints `tasks=3 NOT_ENOUGH_HISTORY`, test
`test_cold_start_refuses_to_judge`).

## Expected behavior

(a) no "Process health" block at all. (b) a block with the decision-log count only, no gate or
bug-log lines. (c) no flags: the recipe prints no counts at this point, so the agent records only how many
tasks exist (`tasks=3`) and "first review after task N", says there is no baseline yet, and does
not judge. (b) runs the same script with a start date as the third argument (the Nth most recent merge,
or `30 days ago` when there are no merges), sees `gate_signals=NA`, reports only the decision-log
count, and its block's window line reads "last N merges, or 30 days" (test
`test_since_override_for_projects_without_task_files`).

## Result

First run: GAP on (c). The skill said to record the counts, but the recipe exits with `NOT_ENOUGH_HISTORY` before computing any. Fixed: record `tasks=<found>` and "first review after task N", with no baseline counts. The block window line now mentions Tier 1 merges. Re-run: PASS. Status: bug-found-fixed. The case stays as a regression guard (checked 2026-11-28 by a fresh subagent that had not seen the reasoning behind the rule).
