# minh-toolkit

Skills that coach you instead of doing the work for you — so the skill you're learning, the piece you're writing, or the plan you're building is actually yours when you're done.

![version](https://img.shields.io/badge/version-0.23.1-blue) ![license](https://img.shields.io/badge/license-MIT-lightgrey) ![skills](https://img.shields.io/badge/skills-18-informational)

No API keys, no signup, no extra cost beyond your existing Claude plan — these are prompt-level skills, not external services. Three skills use separate local tools: `youtube-video-critic` needs one to work, `lecture-to-concept-cards` can use two optional ones, for screenshots and YouTube links, and `crypto-project-analysis` needs Node 18+ for on-chain checks and a way to write `.docx` files. Everything else works the moment it's installed.

I built and use every one of these myself, daily — that's the only quality bar they have to pass. Where a skill judges something (a video, a piece of writing, a plan), it's built to call it as it is, not to flatter you. No vanity metrics, no grade inflation.

## Install

```
claude plugin marketplace add https://github.com/johncegom/johncegom-skills
claude plugin install minh-toolkit@minh-skills
```

In Claude Desktop: **Settings → Plugins → Marketplaces → Add**, paste the same repo URL, then install `minh-toolkit` from the list.

To stay current: enable "Sync automatically" on the `minh-skills` marketplace in Claude Desktop, or run `claude plugin update minh-toolkit` manually.

## Example use cases

Nothing to configure, no command to memorize — just talk to Claude normally and the right skill picks itself up. The four opt-in skills (last group) only run when you ask for them by name.

**Starting on an unfamiliar codebase**
- *"I just joined this team and need to understand the core fast."* → `codebase-onboarding` writes architecture and business-logic notes with `path:line` evidence, including a solution-architect view of what the design optimizes for and where it would break, has a separate pass check them against the source, and adds a first-PR checklist. Notes are saved outside the repo, in `~/onboarding-notes/<repo>/`. Ask for a diagram plus a repo-agnostic `general-concepts.md` — design ideas worth carrying to your next codebase — and it'll build those too.

**Learning to code**
- *"I don't know where to start with this Django project"* → `goal-to-code-unblock` hands you the first step, not the finished code.
- *"I want to learn Go, make me a plan"* → `learn-technology-by-building` gives you one cumulative project with weekly checkpoints. If you freeze on one line, it hands off to `goal-to-code-unblock`.
- *"Drill me on Go maps, rung by rung"* → `runnable-practice-ladder` runs a short ladder of small exercises you answer before anything runs: predict, spot and fix the bug, then write a little. Every exercise is run and checked first, and it ends with a no-help check.
- *"Test me on SQL joins"* or *"Quiz me for a backend interview"* → `smart-quiz-maker` builds a quiz calibrated to how well you actually know it and adjusts as you answer.
- *"My brain is fried, but I don't want to break my streak"* → `low-power-learning` runs a short, near-passive session.

**Writing and career**
- *"Help me turn these notes into a blog post, but I want to actually practice writing"* → `writing-practice` coaches you through it instead of writing it for you.
- Ask Claude to draft an email or post for you, normally — `sound-human` quietly checks its own output before handing it back, so you don't get the "clearly written by AI" tone. No trigger phrase needed. Paste your own draft and say "too robotic" to have it fixed.
- *"Plan LinkedIn content that brings me inbound job leads"* → `real-personal-branding` builds a plan around real outcomes, not likes.

**Deciding what to watch or do**
- *"Analyse the X project for me"* → `crypto-project-analysis` writes one neutral `.docx` (quick by default, full on request): how it earns, supply and unlocks, who controls the contract, delist risk, every number tagged Reported, Calculated or Unknown with its source. It describes; it never says buy or sell.
- *"Is this video worth watching?"* plus a link → `youtube-video-critic` judges it from the real transcript (needs the extra install step below).
- *"This lecture is too long to rewatch, make me concept cards"* → `lecture-to-concept-cards` groups the lesson by concept, suggests the moments that need a screenshot for you to approve, and writes short cards with a counter-example and a reliability note.
- *"Turn this goal into a schedule I can keep"* → `personal-planner-engine` fits it to your real capacity and adds a bad-day fallback.

**Opt-in, ask by name**
- *"Use socratic-brainstorm on my idea"* → `socratic-brainstorm` questions you before it gives feedback.
- `/bootstrap-way-of-working` → sets up a `CLAUDE.md` or `AGENTS.md` with bug, decision and retro logs.
- *"Set up my agent baseline"* → `bootstrap-agent-baseline` writes your own cross-project rules into the user-level instruction file of each agent you name.
- *"Kaizen review this repo"* → `kaizen-review` reads your CLAUDE.md or AGENTS.md, skills, workflows and git history, checks them against kaizen traits, and returns a few ranked suggestions. Read-only.
- *"Set up EAGD for this repo"* → `bootstrap-eagd-pattern` installs the Advise/Grade/Dream sub-agent mechanism.

## What's inside

**Ready to use immediately — no setup:**

| Skill | What it does |
|---|---|
| `codebase-onboarding` | Gets you oriented in an unfamiliar codebase fast: architecture and business-logic notes, including a solution-architect read of the existing design (tradeoffs, failure modes, scaling limits), checked by an independent pass, plus a first-PR checklist, saved outside the repo. On request, also a diagram and a repo-agnostic list of design concepts worth carrying to your next codebase. |
| `goal-to-code-unblock` | Coaches you to write the code yourself from a vague goal — reviews, never authors. |
| `learn-technology-by-building` | Multi-session mentor for learning a new technology through one cumulative project, with diagrams. |
| `low-power-learning` | A short, near-passive session for a tired or burned-out brain, so the learning streak survives anyway. |
| `runnable-practice-ladder` | A short ladder of small exercises for anything a local tool can run or check (a programming language, SQL, shell, a config with a linter), at any level: you commit to an answer first (predict what it does, name and fix a bug in agent-style code, then write a small piece). Every exercise is run and checked before you see it, and a session ends with a no-help check. One screen per exercise; multi-file changes are out of scope. |
| `smart-quiz-maker` | Builds and runs a quiz on almost any subject, calibrated to test real understanding, not guessing. |
| `writing-practice` | Coaches deliberate writing practice — never writes your actual piece for you. |
| `crypto-project-analysis` | Analyses one crypto project or token into a single neutral `.docx` report: quick by default, full 11-section on request. Every number is tagged Reported, Calculated or Unknown with a source id, sponsored and self-declared sources are marked, and it never gives buy or sell advice. Read-only on-chain checks on Solana and EVM chains through a bundled Node script (Node 18+, no dependencies). Needs a way to write `.docx` files; a PDF check needs LibreOffice or similar. Other chains are marked Unknown. |
| `lecture-to-concept-cards` | Turns a long lecture or course video into concept cards to revise from: grouped by concept with timestamps, screenshots at the moments that need a picture, a counter-example and a reliability note. Takes a local video plus transcript, or a public YouTube link. Optional: `ffmpeg` for automatic screenshots, `go-youtube-mcp-cli` for YouTube links. Without them you still get the cards and a timestamp list to capture yourself. |
| `sound-human` | Runs automatically on Claude's own generated prose so it doesn't read like AI. Also works on your pasted drafts if you ask. |
| `personal-planner-engine` | Turns a goal into a realistic, execution-ready schedule — capacity-fit, with a bad-day fallback. Also hardens a plan another skill already produced. |
| `real-personal-branding` | Personal branding help focused on real outcomes (opportunities, inbound), not vanity metrics. |
| `socratic-brainstorm` | **Opt-in only** — say "socratic brainstorm this" and it'll stress-test your idea with questions before giving direct feedback. Won't trigger on its own. |
| `bootstrap-agent-baseline` | **Opt-in only** — ask by name to write one managed block of your own cross-project rules (plain writing, verify with real output, project rules win, plus a few you pick) into the user-level instruction file of each agent harness you name, so all your machines behave the same. A re-run updates the block in place and shows a diff first. Won't trigger on its own. |
| `kaizen-review` | **Opt-in only** — ask by name to review a repo, folder or agent setup (CLAUDE.md, AGENTS.md, skills, workflows) against kaizen traits, with evidence from the files and git history, then get at most seven ranked suggestions after a critical-thinking and inversion pass. A missing trait is only a suggestion when the history shows an incident it would have prevented. Read-only. Won't trigger on its own. |
| `bootstrap-way-of-working` | **Opt-in only** — run `/bootstrap-way-of-working` to set up a CLAUDE.md/AGENTS.md plus calibrated bug/decision/retro logs and a task-approval gate, sized to the project's actual risk and team size. Won't trigger on its own. |
| `bootstrap-eagd-pattern` | **Opt-in only** — run `/bootstrap-eagd-pattern` to install a live, repo-wide mechanism (in your CLAUDE.md/AGENTS.md, or kept outside the repo if it can't hold agent files) letting a future agent session spawn an Advise/Grade/Dream sub-agent with a model you name and a probe verifies for each harness, when it hits a matching trigger. Re-runs keep existing bindings, and "upgrade EAGD here" brings an installed directive up to this version (diff first, never auto-applied). Won't trigger on its own. |

**Needs one extra install step:**

| Skill | What it does | Setup |
|---|---|---|
| `youtube-video-critic` | Tells you honestly whether a YouTube video is worth your time, from real transcript analysis — not the title/thumbnail. | Install [go-youtube-mcp-cli](https://github.com/johncegom/go-youtube-mcp-cli) and put its binary on `PATH` (or set `YOUTUBE_MCP_BIN` to its full path). See `.mcp.json` in this plugin. Without it, this one skill just won't trigger — everything else above is unaffected. |

## FAQ

**Do I need to enable each skill individually?** No — installing the plugin enables all of them. Thirteen trigger automatically from what you say; `socratic-brainstorm`, `kaizen-review`, `bootstrap-way-of-working`, `bootstrap-eagd-pattern`, and `bootstrap-agent-baseline` are the exceptions and only run when you explicitly ask for them.

**Will this change how Claude normally behaves?** Only `sound-human` runs by default in the background, rewriting Claude's own prose before it reaches you — everything else only activates when it matches what you're asking for.

**A skill isn't triggering — what's wrong?** Say what you want more directly (e.g. "give me a quiz on X" or "coach me through writing this"), or name the skill outright. If it's `youtube-video-critic`, confirm the MCP binary is actually on `PATH`.

**How do I get updates?** "Sync automatically" in Desktop, or `claude plugin update minh-toolkit` from the CLI — see Install above.

**How do I uninstall?** `claude plugin uninstall minh-toolkit`, or remove it from Desktop's plugin list. There's no way to disable a single skill inside the plugin without removing the whole thing.

## Support

If one of these saved you an afternoon of prompt-wrangling, consider buying me a coffee - it keeps this toolkit growing.

<p align="center">
  <a href='https://ko-fi.com/U8D024998A' target='_blank'><img height='36' style='border:0px;height:36px;' src='https://storage.ko-fi.com/cdn/kofi6.png?v=6' border='0' alt='Buy Me a Coffee at ko-fi.com' /></a>
</p>
