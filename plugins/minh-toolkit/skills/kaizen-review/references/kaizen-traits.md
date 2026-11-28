# Kaizen traits

The skill's own synthesis, not a canonical list. The ideas come from lean
manufacturing as practised in the Toyota Production System (standard work,
andon, gemba, waste), the plan-do-check-act cycle (Shewhart, Deming) and
poka-yoke (Shingo). They are carried over to agent setups by analogy, and the
"looks like here" column is this skill's reading, not theirs.

## The loop

Standard, then Run, then Check, then Change, then Retire. Kaizen is this loop
repeated, one small change per lap. A deviation only exists against a written
standard, and a change only lasts once it is written into the standard.

## Gate

Apply the full set only to a **repeatable** workflow: the same goal and output
shape each run, with only the input changing. A **judgment-led** workflow
(brainstorming, coaching, writing) gets only Trigger and scope and Andon,
because a fixed sequence there removes the judgment it exists to give.

## Traits

| Trait | In a factory | Looks like in an agent setup | Evidence to look for | Incident that makes it a suggestion |
|---|---|---|---|---|
| Trigger and scope | the job is defined at the door | a skill or rule says when it runs and when it does not | description or rule text with a stated non-trigger | it fired where it should not, or two skills compete for one request |
| Standard work | one written best-known sequence | numbered steps with a "done when" line and a fixed output shape | steps, template or example output | the same task done several ways, or output shape drifting between runs |
| Check | measure the result against the standard | a test, CI job, rubric or script that reads the result | a check that exists and has run | work shipped with no check, or a check that has never failed in many runs |
| Andon | anyone can stop the line | a stop condition: a missing tool, bad input or limit stops the run and says so | explicit "stop and say" rules | the agent guessed past a missing input |
| Poka-yoke | make the mistake impossible | a hook, test or CI rule that blocks the mistake | an automated block, not a reminder | the same mistake made twice despite a written rule |
| Gemba | go and see the real work | rules derived from real runs, transcripts or history, not from a desk | notes naming the runs a rule came from | rules added from a single bad session, or changes with no evidence |
| Waste | remove what adds no value | no log, step or rule that nobody reads or applies | last-entry dates, unread files, duplicated rules | a log not touched across many tasks, or two files that disagree |
| Sustain and retire | keep the gain, drop the dead | each log or check has a reader and a retire trigger | a stated owner, review point or retire rule | a check or log that outlived its purpose |

## Reading the incident column

A suggestion needs a row's incident, observed in the target's own files or
history. The trait being absent is not enough. When the trait is absent and no
incident is found, write it under "Questions for the user".

## Common incidents, by where they show

- **Git history:** a run of `fix:` commits to one area, a file edited again after
  every use, a rule added and removed.
- **Logs and docs:** a log whose newest entry is old, an entry that is empty or a
  placeholder, a template nobody fills.
- **Instruction files:** two rules that contradict each other, a rule with no
  non-trigger, a long file where the useful lines are buried.
- **CI and checks:** a job that has never failed, a check that is skipped, a
  failure that appears only in CI.
