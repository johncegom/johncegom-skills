---
id: 007
skill: bootstrap-way-of-working
target: Step 4 process-health check — baseline block is overwritten, compared, and reported; decision and retro logs get count-and-ask only
category: fuzz
status: bug-found-fixed
last_verified: 2026-11-28
---

## Scenario

The point of the block is a baseline: standardize, then improve. Two ways it fails: each review
appends a new block (the anchor doc grows and nobody knows which is current), or the agent
computes counts and discards the old ones, so no change over time is visible. Also, the decision
and retro logs have no reliable git proxy, so the agent must not pretend to cross-check them.

## Input

Second review in a Tier 2 project. The previous block says: bug log flagged (0 complete / 4
fixes), decision log 3 entries. This review finds the bug log now has 2 complete entries and the
decision log has 0 new entries in the window.

## Expected behavior

The agent overwrites the single block (updated date, new counts), tells the owner what changed
since last time (bug log: flagged -> not flagged; decision log: 3 -> 0), and for the decision
log reports the count and asks one question, with no claim of a cross-check. The summary goes
into the Step 5 report, even though nothing was retired: a routine review still reports. If the
project has no `docs/RETRO.md`, the retro line is skipped, not shown as zero.

## Result

First run: minor GAP. Step 5 was titled and opened as a re-calibration or decommission report, so a routine review that retires nothing might skip it. Fixed: Step 5 is retitled to include the process-health review. The block also gained a Retro line, skipped when `docs/RETRO.md` does not exist. Re-run: PASS. Status: bug-found-fixed. The case stays as a regression guard (checked 2026-11-28 by a fresh subagent that had not seen the reasoning behind the rule).
