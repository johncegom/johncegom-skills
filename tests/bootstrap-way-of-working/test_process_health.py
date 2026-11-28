"""Executable tests for scripts/process_health.py in bootstrap-way-of-working.

The script is what an installed project runs at the end of every Nth task. These tests run the
shipped file against throwaway git repos (they do not test a copy).

Two kinds of test:
  * golden  -- fixed histories with hand-written expected output (what the case files in
               fuzz/ describe);
  * fuzz    -- seeded random histories checked against an independent oracle that is
               computed from the generator's own bookkeeping, not from git.

Run from the repo root (CI runs the same command):
    python -m unittest discover -s tests/bootstrap-way-of-working -p "test_*.py" -v
PH_FUZZ_SEED and PH_FUZZ_ROUNDS change the seed and the number of random histories.
PH_SCRIPT points the tests at another copy of the script (used for mutation checks only).
"""
import datetime
import os
import random
import subprocess
import sys
import tempfile
import unittest

REPO_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
SCRIPT = os.environ.get("PH_SCRIPT") or os.path.join(
    REPO_ROOT,
    "plugins", "minh-toolkit", "skills", "bootstrap-way-of-working", "scripts",
    "process_health.py",
)
BASE = datetime.datetime(2026, 1, 1, 12, 0, 0)


class Repo:
    """A throwaway git repo whose commits get one new day each, so dates never collide."""

    def __init__(self, path):
        self.path, self.day = path, 0
        self.crlf = False            # write files with Windows line endings
        os.makedirs(path)
        self._git("init", "-q", "-b", "main")
        self._write("README.md", "x")
        self._commit("init")
        self.tasks = []   # (add_day, signal) per TASK.md, in creation order
        self.fix_days, self.bug_days, self.bug_complete_days = [], [], []
        self.decision_days, self.retro_days = [], []
        self.n_bug = self.n_decision = self.n_retro = 0

    def _git(self, *args, env=None):
        e = dict(os.environ, TZ="UTC", GIT_AUTHOR_NAME="t", GIT_AUTHOR_EMAIL="t@t",
                 GIT_COMMITTER_NAME="t", GIT_COMMITTER_EMAIL="t@t")
        e.update(env or {})
        subprocess.run(["git", *args], cwd=self.path, env=e, check=True,
                       stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)

    def _write(self, rel, text, append=False):
        full = os.path.join(self.path, rel)
        os.makedirs(os.path.dirname(full), exist_ok=True)
        if self.crlf:
            text = text.replace("\n", "\r\n")
        with open(full, "a" if append else "w", encoding="utf-8", newline="") as fh:
            fh.write(text)

    def _commit(self, msg):
        self.day += 1
        when = (BASE + datetime.timedelta(days=self.day)).strftime("%Y-%m-%dT%H:%M:%S +0000")
        self._git("add", "-A")
        self._git("commit", "-q", "-m", msg,
                  env={"GIT_AUTHOR_DATE": when, "GIT_COMMITTER_DATE": when})
        return self.day

    # --- events -------------------------------------------------------------------------
    def task_good(self, name):
        self._write(f"docs/tasks/{name}/TASK.md", "- [ ] 1.1 a\n- [ ] 1.2 b\n")
        add = self._commit(f"docs: plan {name}")
        self._write(f"code_{name}.txt", name)
        self._commit(f"feat: {name}")
        self.tasks.append((add, False))

    def task_good_with_anchor_edit(self, name):   # plan commit also touches CLAUDE.md: still on time
        self._write(f"docs/tasks/{name}/TASK.md", "- [ ] 1.1 a\n")
        self._write("CLAUDE.md", f"note {name}\n", append=True)
        add = self._commit(f"docs: plan {name} and note it in the anchor doc")
        self._write(f"code_{name}.txt", name)
        self._commit(f"feat: {name}")
        self.tasks.append((add, False))

    def task_late(self, name):          # plan lands in the same commit as the code
        self._write(f"docs/tasks/{name}/TASK.md", "- [ ] 1.1 a\n")
        self._write(f"code_{name}.txt", name)
        self.tasks.append((self._commit(f"feat: {name} (plan and code together)"), True))

    def task_born_complete(self, name):  # docs-only commit, but every box already ticked
        self._write(f"docs/tasks/{name}/TASK.md", "- [x] 1.1 a\n- [x] 1.2 b\n")
        add = self._commit(f"docs: plan {name}")
        self._write(f"code_{name}.txt", name)
        self._commit(f"feat: {name}")
        self.tasks.append((add, True))

    def fix(self, name):
        self._write(f"fix_{name}.txt", name)
        self.fix_days.append(self._commit(f"fix: {name}"))

    def bug(self, root_cause):
        self.n_bug += 1
        self._write("docs/BUGS.md",
                    f"## BUG-{self.n_bug:03d}: s\n\n**Symptom:** s\n"
                    f"**Root cause:** {root_cause}\n**Reachability:** r\n\n", append=True)
        day = self._commit(f"docs: bug {self.n_bug}")
        self.bug_days.append(day)
        if root_cause.strip() and not root_cause.strip().startswith("<"):
            self.bug_complete_days.append(day)

    def decision(self):
        self.n_decision += 1
        self._write("docs/DECISIONS.md",
                    f"## DECISION-{self.n_decision:03d}: t\n\n**Context:** c\n\n", append=True)
        self.decision_days.append(self._commit(f"docs: decision {self.n_decision}"))

    def retro(self):
        self.n_retro += 1
        self._write("docs/RETRO.md",
                    f"## RETRO-{self.n_retro:03d}: t\n\n**What went well:** w\n\n", append=True)
        self.retro_days.append(self._commit(f"docs: retro {self.n_retro}"))

    def fix_titled(self, msg):           # a fix commit whose message is written exactly as given
        self._write(f"fix_{self.day}.txt", msg)
        self.fix_days.append(self._commit(msg))

    def fix_scoped(self, name):          # conventional-commit scope: counts as a fix
        self._write(f"fix_{name}.txt", name)
        self.fix_days.append(self._commit(f"fix(parser): {name}"))

    def task_born_complete_upper(self, name):   # same as born_complete but ticked with [X]
        self._write(f"docs/tasks/{name}/TASK.md", "- [X] 1.1 a\n- [X] 1.2 b\n")
        add = self._commit(f"docs: plan {name}")
        self._write(f"code_{name}.txt", name)
        self._commit(f"feat: {name}")
        self.tasks.append((add, True))

    def noise(self, msg):
        self._write(f"noise_{self.day}.txt", msg)
        self._commit(msg)

    def empty_bug_log(self):
        self._write("docs/BUGS.md", "")
        self._commit("docs: empty bug log")

    # --- oracle: what the recipe should print, from our own bookkeeping ----------------
    def expected(self, n):
        recent = sorted(self.tasks, key=lambda t: t[0], reverse=True)[:n]
        if len(recent) < n:
            return f"tasks={len(recent)} NOT_ENOUGH_HISTORY"
        return line(tasks=n, since_day=recent[-1][0], repo=self,
                    gate=sum(1 for _, sig in recent if sig))

    def counts_since(self, day):
        """Counts for a window that starts at `day` (inclusive), as the recipe prints them."""
        c = lambda days: sum(1 for d in days if d >= day)
        return dict(decision=c(self.decision_days), retro=c(self.retro_days),
                    bug=c(self.bug_days), ok=c(self.bug_complete_days), fix=c(self.fix_days))


def line(tasks=5, since_day=None, repo=None, gate=0, **explicit):
    """The recipe's one-line output. Pass `repo`+`since_day` for oracle counts, else explicit."""
    c = repo.counts_since(since_day) if repo is not None else {}
    c.update(explicit)
    d = dict(decision=0, retro=0, bug=0, ok=0, fix=0)
    d.update(c)
    return (f"tasks={tasks} decision_entries={d['decision']} retro_entries={d['retro']} "
            f"bug_entries={d['bug']} bug_complete={d['ok']} fix_commits={d['fix']} "
            f"gate_signals={gate}")


class RecipeCase(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.tmp = tempfile.TemporaryDirectory()
        if not os.path.isfile(SCRIPT):
            raise AssertionError(f"script not found: {SCRIPT}")

    @classmethod
    def tearDownClass(cls):
        cls.tmp.cleanup()

    def repo(self, name):
        return Repo(os.path.join(self.tmp.name, name))

    def run_recipe(self, repo, n=5, since=None, env=None):
        args = [sys.executable, SCRIPT, repo.path, str(n)] + ([since] if since else [])
        out = subprocess.run(args, capture_output=True, text=True, check=True,
                             env=dict(os.environ, TZ="UTC", **(env or {})))
        return out.stdout.strip()


class GoldenTests(RecipeCase):
    def test_unlogged_fixes_are_visible(self):                       # case 002
        r = self.repo("g1")
        for i in range(6): r.task_good(f"t{i}")
        for f in "abcd": r.fix(f)
        r.empty_bug_log()
        self.assertEqual(self.run_recipe(r),
                         line(fix=4))

    def test_quiet_project_reads_as_quiet(self):                     # case 003
        r = self.repo("g2")
        for i in range(6): r.task_good(f"t{i}")
        r.empty_bug_log()
        self.assertEqual(self.run_recipe(r),
                         line())

    def test_no_fix_convention_is_indistinguishable_from_quiet(self):  # case 003, documented limit
        r = self.repo("g2b")
        for i in range(6): r.task_good(f"t{i}")
        r.noise("Update stuff")
        r.empty_bug_log()
        self.assertEqual(self.run_recipe(r),
                         line())

    def test_filler_entries_do_not_count_as_complete(self):          # case 004
        r = self.repo("g3")
        for i in range(6): r.task_good(f"t{i}")
        r.bug("<known cause>"); r.bug("<known cause>"); r.bug("")
        for f in "abcd": r.fix(f)
        self.assertEqual(self.run_recipe(r),
                         line(bug=3, ok=0, fix=4))

    def test_real_entries_count_including_honest_unknown(self):      # case 004
        r = self.repo("g3b")
        for i in range(6): r.task_good(f"t{i}")
        r.bug("off-by-one in parser"); r.bug("unknown")
        for f in "abcd": r.fix(f)
        self.assertEqual(self.run_recipe(r),
                         line(bug=2, ok=2, fix=4))

    def test_gate_two_of_five_late_is_a_signal(self):                # case 005
        r = self.repo("g4")
        r.task_good("t1"); r.task_late("t2"); r.task_good("t3"); r.task_late("t4"); r.task_good("t5")
        self.assertTrue(self.run_recipe(r).endswith("gate_signals=2"))

    def test_gate_one_of_five_late_is_below_threshold(self):         # case 005
        r = self.repo("g4b")
        r.task_good("t1"); r.task_late("t2"); r.task_good("t3"); r.task_good("t4"); r.task_good("t5")
        self.assertTrue(self.run_recipe(r).endswith("gate_signals=1"))

    def test_gate_born_complete_dod_is_a_signal(self):               # case 005
        r = self.repo("g4c")
        r.task_good("t1"); r.task_born_complete("t2"); r.task_good("t3")
        r.task_born_complete("t4"); r.task_good("t5")
        self.assertTrue(self.run_recipe(r).endswith("gate_signals=2"))

    def test_anchor_doc_edit_in_plan_commit_is_not_late(self):       # case 005
        r = self.repo("g4d")
        for i, anchor in enumerate(["CLAUDE.md", "AGENTS.md", "CONTRIBUTING.md"]):
            r._write("docs/tasks/a%d/TASK.md" % i, "- [ ] 1.1 a\n")
            r._write(anchor, "note\n", append=True)
            r.tasks.append((r._commit(f"docs: plan a{i} and touch {anchor}"), False))
            r._write(f"code_a{i}.txt", "c"); r._commit(f"feat: a{i}")
        r.task_good("t4"); r.task_good("t5")
        self.assertTrue(self.run_recipe(r).endswith("gate_signals=0"))

    def test_cold_start_refuses_to_judge(self):                      # case 006
        r = self.repo("g5")
        for i in range(3): r.task_good(f"t{i}")
        r.fix("a")
        self.assertEqual(self.run_recipe(r), "tasks=3 NOT_ENOUGH_HISTORY")

    def test_activity_before_the_window_is_ignored(self):            # window guard
        r = self.repo("g6")
        for f in "abc": r.fix(f)
        r.bug("old real cause")
        for i in range(7): r.task_good(f"t{i}")
        self.assertEqual(self.run_recipe(r),
                         line())

    def test_fix_must_start_the_commit_message(self):                # anchoring guard
        r = self.repo("g7")
        for i in range(6): r.task_good(f"t{i}")
        r.noise("refactor: prefix handling and suffix trim")
        self.assertEqual(self.run_recipe(r),
                         line())

    def test_decision_and_retro_entries_are_counted(self):           # case 007
        r = self.repo("g9")
        r.decision(); r.decision()                  # before the window
        for i in range(6): r.task_good(f"t{i}")
        r.decision(); r.retro(); r.retro()
        self.assertEqual(self.run_recipe(r), line(decision=1, retro=2))

    def test_since_override_for_projects_without_task_files(self):   # case 006(b)
        r = self.repo("g10")
        for _ in range(4): r.decision()
        # SINCE is inclusive: starting at the 2nd decision's own commit time counts decisions 2-4
        since = (BASE + datetime.timedelta(days=r.decision_days[1])).strftime(
            "%Y-%m-%dT%H:%M:%S +0000")
        out = self.run_recipe(r, since=since)
        self.assertEqual(out, "tasks=0 decision_entries=3 retro_entries=0 bug_entries=0 "
                              "bug_complete=0 fix_commits=0 gate_signals=NA")

    def test_scoped_fix_counts_but_fixture_and_fixup_do_not(self):   # fix-prefix guard
        r = self.repo("g11")
        for i in range(6): r.task_good(f"t{i}")
        r.fix_scoped("a"); r.fix("b")
        r.noise("fixture: add test data"); r.noise("fixup! tweak earlier commit")
        self.assertEqual(self.run_recipe(r), line(fix=2))

    def test_capitalised_fix_prefix_still_counts(self):              # people write "Fix:"
        r = self.repo("g11b")
        for i in range(6): r.task_good(f"t{i}")
        r.fix_titled("Fix: capitalised prefix"); r.fix_titled("FIX(core): shouting")
        self.assertEqual(self.run_recipe(r), line(fix=2))

    def test_uppercase_x_tick_counts_as_born_complete(self):         # case 005
        r = self.repo("g12")
        r.task_good("t1"); r.task_born_complete_upper("t2"); r.task_good("t3")
        r.task_born_complete_upper("t4"); r.task_good("t5")
        self.assertTrue(self.run_recipe(r).endswith("gate_signals=2"))

    def test_log_paths_can_be_overridden_by_environment(self):       # projects name files differently
        r = self.repo("g13")
        for i in range(6): r.task_good(f"t{i}")
        r._write("notes/defects.md", "## BUG-001: s\n\n**Root cause:** real\n\n")
        r._commit("docs: bug elsewhere")
        self.assertEqual(self.run_recipe(r), line())               # default path sees nothing
        self.assertEqual(self.run_recipe(r, env={"BUGS": "notes/defects.md"}),
                         line(bug=1, ok=1))

    def test_task_slug_with_a_space_is_found(self):                  # was a documented limit in bash
        r = self.repo("g14")
        r.task_good("t 1"); r.task_good("t 2"); r.task_late("t 3")
        r.task_good("t 4"); r.task_late("t 5")
        self.assertTrue(self.run_recipe(r).endswith("gate_signals=2"))
        self.assertTrue(self.run_recipe(r).startswith("tasks=5 "))

    def test_windows_line_endings_count_like_unix_ones(self):        # portability guard
        r = self.repo("g15")
        r.crlf = True
        for i in range(6): r.task_good(f"t{i}")
        r.task_born_complete("t6")                  # ticked boxes, CRLF
        r.bug("<known cause>"); r.bug("");  r.bug("real cause")
        r.fix("a")
        self.assertEqual(self.run_recipe(r),
                         line(bug=3, ok=1, fix=1, gate=1))

    def test_n_is_a_parameter(self):
        r = self.repo("g8")
        for i in range(6): r.task_good(f"t{i}")
        self.assertTrue(self.run_recipe(r, n=3).startswith("tasks=3 "))
        self.assertEqual(self.run_recipe(r, n=9), "tasks=6 NOT_ENOUGH_HISTORY")


class FuzzTests(RecipeCase):
    def test_random_histories_match_the_oracle(self):
        seed = int(os.environ.get("PH_FUZZ_SEED", "20261128"))
        rounds = int(os.environ.get("PH_FUZZ_ROUNDS", "40"))
        rng = random.Random(seed)
        kinds = ["task_good", "task_good", "task_good_with_anchor_edit", "task_late", "task_born_complete",
                 "task_born_complete_upper", "fix_scoped", "noise_fixture", "fix", "fix",
                 "bug_real", "bug_filler", "decision", "retro", "noise_prefix", "noise_plain"]
        for i in range(rounds):
            r = self.repo(f"f{i}")
            r.crlf = rng.random() < 0.3
            events = [rng.choice(kinds) for _ in range(rng.randint(0, 30))]
            for j, kind in enumerate(events):
                if kind.startswith("task_"): getattr(r, kind)(f"t {j}" if rng.random() < 0.2 else f"t{j}")
                elif kind == "fix": r.fix(f"x{j}")
                elif kind == "fix_scoped": r.fix_scoped(f"x{j}")
                elif kind == "noise_fixture": r.noise("fixture: add data")
                elif kind in ("decision", "retro"): getattr(r, kind)()
                elif kind == "bug_real": r.bug(rng.choice(["null deref", "unknown", "race in cache"]))
                elif kind == "bug_filler": r.bug(rng.choice(["<known cause>", "", "   "]))
                elif kind == "noise_prefix": r.noise("refactor: prefix handling")
                else: r.noise("Update stuff")
            n = rng.choice([2, 3, 5])
            self.assertEqual(self.run_recipe(r, n), r.expected(n),
                             f"seed={seed} round={i} n={n} events={events}")


if __name__ == "__main__":
    unittest.main()
