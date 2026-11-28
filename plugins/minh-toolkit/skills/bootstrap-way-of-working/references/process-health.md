# Process health: the counts, the script, the baseline block

Read this from Step 4 when running the process-health check. It turns "is this
log or gate still earning its place?" into a few counts you can compare over
time. The counts are evidence for a question to the owner, never a verdict: a
flag asks, it does not retire anything.

## When to run it

At the end of every Nth completed task (default N=5), and whenever Step 1's
re-calibration triggers fire. Scale it to the tier: Tier 0 has nothing to
check; Tier 1 counts the decision log only; Tier 2+ counts everything below.

## Running it

`scripts/process_health.py` (next to this skill's SKILL.md) is copied into the
project at install (Step 2), because a later session in that project will not
have this skill loaded and may be on another harness. It needs Python 3 and
git, and runs the same on Linux, macOS and Windows. Run it from the project
root as `python3 scripts/process_health.py . <N>` (`python` on Windows). It
prints one line and changes nothing. Its docstring lists the optional `SINCE`
argument and the environment variables (`DECISIONS`, `RETRO`, `BUGS`,
`TASK_GLOB`) for projects that named their files differently from
`templates.md`.

The window is "since the Nth most recent TASK.md was added". With fewer than N
tasks the script prints `NOT_ENOUGH_HISTORY` and no counts.

**Tier 1** has no TASK.md files, so pass a start date as the third argument:
the date of the Nth most recent merge (the last line of
`git log --merges -n <N> --format=%cI`), or `30 days ago` when the project
squash-merges and has no merge commits. The output then shows
`gate_signals=NA`, and only the decision line applies.

## Reading the output

| Output | Reading | Do |
|---|---|---|
| `NOT_ENOUGH_HISTORY` | Fewer than N tasks yet, so no counts exist | Flag nothing. Record only `tasks=<found>` and "first review after task N"; there is no baseline yet. |
| `bug_complete>=1` | The bug log is being used | Not flagged, whatever `fix_commits` says. |
| `bug_complete=0` and `fix_commits>0` | Bugs are being fixed without being logged | Flag the bug log. Ask whether to restore the habit or retire the log. |
| `bug_complete=0` and `fix_commits=0` | Quiet, or the project does not write `fix:` commits | Do not flag. If `git log -i -E --grep='^fix(\([^)]*\))?!?:' --oneline` finds nothing in the whole history, say the cross-check cannot tell. |
| `bug_entries` above `bug_complete` | Placeholder entries (filler) | Count only `bug_complete`. Mention the filler once. |
| `decision_entries=0` or `retro_entries=0` | No reliable git proxy for these logs | Report the count and ask one question, which is not a flag. Do not claim a cross-check. Skip the retro line if the project has no `docs/RETRO.md`. |
| `gate_signals` of 2 or more | The plan is written with, or after, the work | Flag the gate and ask. 0 or 1 is noise. |
| `gate_signals=NA` | No TASK.md files, so no gate to check | Skip the gate line. |

What counts as a gate signal: a TASK.md whose first commit also touches files
outside `docs/` and the anchor doc (`CLAUDE.md`, `AGENTS.md`,
`CONTRIBUTING.md`), or that was born with every box already ticked. A complete
bug entry has a real `Root cause:` value; `unknown` counts, a `<placeholder>`
or an empty value does not.

**Squashed history.** A squash-merge workflow puts the plan and the code in one
commit, so tasks look late even when the plan came first. When you flag the
gate, check `git log --merges -n 1 --oneline`; if it prints nothing the
project squash-merges, so say in the question that the signal may only reflect
that, and the owner can discount it.

## The baseline block

One block in the anchor doc, overwritten at each review, never appended. Its
shape, with the command and the flag rules a session without this skill needs,
is the "Process health" section in `templates.md`. Show the owner what changed
since the last block, and carry the same text into the Step 5 report. Include
only the lines the tier installed.
