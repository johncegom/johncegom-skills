# Mistake watch list

First occurrences of a mistake. If a second one matches a row, promote it to a
line in `CLAUDE.md` under "Recurring mistakes" and delete the row here. Delete a
row with a last-seen date more than 3 months old.

| Last seen | What happened | Check that would have caught it |
|---|---|---|
| 2026-11-28 | A scripted edit to a test file removed about 30 tests; the count dropped from 60 to 29 before it was noticed | Compare the test count before and after any scripted edit to a test file |
| 2026-11-28 | Reported tests as run under three machine time zones, but the sandbox is always UTC | State what a test environment cannot cover before reporting coverage |
| 2026-11-28 | Local Claude Code was newer than CI's pin, so a `<Button>` label failure showed up only in CI | Read the pin in `.github/workflows/validate-plugin.yml`; a local pass does not prove CI will pass |
