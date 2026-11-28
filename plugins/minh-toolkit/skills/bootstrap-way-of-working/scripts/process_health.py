#!/usr/bin/env python3
"""Process-health counts for a project that installed bootstrap-way-of-working.

Read-only: prints one line and changes nothing. Python 3.8+, standard library
only, plus git on PATH. Works the same on Linux, macOS and Windows.

Usage: python process_health.py [REPO] [N] [SINCE]
  REPO   project root (default: current directory)
  N      how many recent tasks make the window (default: 5)
  SINCE  optional window start, any date git accepts ("2026-10-01", "30 days
         ago"). Use it when there are no TASK.md files (Tier 1); it replaces
         the task window.

Paths default to the names in references/templates.md. Override with
environment variables if the project named its files differently:
  DECISIONS=docs/DECISIONS.md  RETRO=docs/RETRO.md  BUGS=docs/BUGS.md
  TASK_GLOB='docs/tasks/*/TASK.md'

Output (one line):
  tasks=<n> decision_entries=<n> retro_entries=<n> bug_entries=<n>
  bug_complete=<n> fix_commits=<n> gate_signals=<n|NA>
or, with fewer than N tasks and no SINCE:  tasks=<found> NOT_ENOUGH_HISTORY
"""
import os
import re
import subprocess
import sys

ANCHOR_DOCS = {"CLAUDE.md", "AGENTS.md", "CONTRIBUTING.md"}
# conventional-commit "fix:", "fix(scope):" or "fix!:"; not "fixture" or "fixup!"
FIX_PATTERN = r"^fix(\([^)]*\))?!?:"
# a real Root cause: non-empty and not a <placeholder>; "unknown" counts
COMPLETE_CAUSE = re.compile(r"\+\*\*Root cause:\*\* *[^< ]")


def git(repo, *args):
    """Run git in `repo` and return stdout as text ('' on failure).

    Text mode turns CRLF into LF, so files checked out with Windows line
    endings count the same as Unix ones.
    """
    done = subprocess.run(
        ["git", "-c", "core.quotepath=false", *args], cwd=repo,
        stdout=subprocess.PIPE, stderr=subprocess.DEVNULL,
        encoding="utf-8", errors="replace",
    )
    return done.stdout if done.returncode == 0 else ""


def recent_tasks(repo, glob, n):
    """The n most recent TASK.md files by when each was first added.

    Returns [(epoch, iso_date, commit, path)], newest first.
    """
    found = []
    for path in filter(None, git(repo, "ls-files", "-z", "--", glob).split("\0")):
        adds = git(repo, "log", "--diff-filter=A", "--format=%ct %cI %H", "--", path).split("\n")
        adds = [line for line in adds if line.strip()]
        if adds:  # the oldest add is the last line of the log
            epoch, iso, commit = adds[-1].split(" ")
            found.append((int(epoch), iso, commit, path))
    found.sort(key=lambda t: (t[0], t[2], t[3]), reverse=True)
    return found[:n]


def entries_added(repo, since, path, heading):
    """Lines that a commit since `since` added to `path` and that start with `heading`."""
    patch = git(repo, "log", f"--since={since}", "-p", "--format=", "--", path)
    return [line for line in patch.split("\n") if line.startswith(heading)]


def is_gate_signal(repo, commit, path):
    """A TASK.md whose first commit also touches code, or was born fully ticked."""
    touched = [f for f in git(repo, "show", "--name-only", "--format=", commit).split("\n") if f.strip()]
    outside = [f for f in touched if not (f.startswith("docs/") or f in ANCHOR_DOCS)]
    if outside:
        return True
    lines = git(repo, "show", f"{commit}:{path}").split("\n")
    still_open = sum(1 for line in lines if "[ ]" in line)
    ticked = sum(1 for line in lines if "[x]" in line.lower())
    return still_open == 0 and ticked > 0


def main(argv):
    repo = argv[1] if len(argv) > 1 else "."
    n = int(argv[2]) if len(argv) > 2 else 5
    since = argv[3] if len(argv) > 3 else ""
    decisions = os.environ.get("DECISIONS", "docs/DECISIONS.md")
    retro = os.environ.get("RETRO", "docs/RETRO.md")
    bugs = os.environ.get("BUGS", "docs/BUGS.md")
    glob = os.environ.get("TASK_GLOB", "docs/tasks/*/TASK.md")

    if not os.path.isdir(repo):
        sys.exit(f"process_health.py: not a directory: {repo}")
    if not git(repo, "rev-parse", "--git-dir"):
        sys.exit(f"process_health.py: not a git repository (or git is missing): {repo}")

    tasks = recent_tasks(repo, glob, n)
    found = len(tasks)
    if not since:
        if found < n:
            print(f"tasks={found} NOT_ENOUGH_HISTORY")
            return 0
        since = tasks[-1][1]

    decision = len(entries_added(repo, since, decisions, "+## DECISION-"))
    retro_count = len(entries_added(repo, since, retro, "+## RETRO-"))
    bug_lines = entries_added(repo, since, bugs, "+")
    bug = sum(1 for line in bug_lines if line.startswith("+## BUG-"))
    bug_ok = sum(1 for line in bug_lines if COMPLETE_CAUSE.match(line))
    fixes = len([h for h in git(repo, "log", f"--since={since}", "-i", "-E",
                                f"--grep={FIX_PATTERN}", "--format=%h").split("\n") if h.strip()])

    if found < n:
        gate = "NA"
    else:
        gate = sum(1 for _, _, commit, path in tasks if is_gate_signal(repo, commit, path))

    print(f"tasks={found} decision_entries={decision} retro_entries={retro_count} "
          f"bug_entries={bug} bug_complete={bug_ok} fix_commits={fixes} gate_signals={gate}")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
