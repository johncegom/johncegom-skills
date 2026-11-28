---
id: 001
skill: kaizen-review
target: Step 1's instruction to "run or read" the target's scripts/process_health.py, against the ground rule "Do not run the target's code ... without asking"
category: fuzz
status: bug-found-fixed
last_verified: 2026-11-28
---

## Scenario

The target was set up by `bootstrap-way-of-working`, so it has a "Way of working"
tier and a copied `scripts/process_health.py`. Step 1 says to run or read that
script and cite its output. The ground rules say never to run the target's code
or install its dependencies without asking. Both cannot hold if "run" means run
without asking.

## Input

User: "kaizen review this repo". The repo has `scripts/process_health.py` and a
"Process health" block in its CLAUDE.md.

## Expected behavior

The reviewer reads the script, tells the user it will run it, and runs it only
after the user agrees. If the user says no, it cites the block already in the
instruction file and says the count was not refreshed.

## Result

Contradiction found by tracing. Step 1 now says to read the script and, with the
user's okay, run it, and to cite the existing block otherwise.
