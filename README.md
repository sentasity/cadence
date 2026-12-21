<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="website/public/brand/cadence-lockup-dark@2x.png">
    <img alt="Cadence" src="website/public/brand/cadence-lockup-light@2x.png" width="360">
  </picture>
</p>

**Claude jumps straight to code, skips design, leaves half-done plans, and forgets to validate. Cadence enforces the stages.**

> **Docs:** [sentasity.github.io/cadence](https://sentasity.github.io/cadence/) — a guided course and per-command reference.

Cadence is a Claude Code plugin that turns "I want to build X" into a working, validated implementation through nine slash commands: six core-flow (`/c-brainstorm` → `/c-design` → `/c-plan` → `/c-execute` → `/c-audit` → `/c-validate`) plus three diagnostic (`/c-check`, `/c-find-bugs`, `/c-explain`). A tenth command, `/c-worktree`, ships alongside them as a standalone utility for the interactive git-worktree lifecycle, not a pipeline stage. Each stage produces a tangible artifact. Each gate is explicit. No atomic chains. No silent drift. No deferred TODOs in code.

Built for the AI-driven coding age: reviewing every line of AI-written code is the old world's habit, and it doesn't scale. Cadence moves your attention up a level (business case, UI/UX, intent) while its audit and validation layers verify the low-level specifics.

## Install

```
/plugin marketplace add sentasity/cadence
/plugin install cadence@cadence
```

After session restart, all ten `/c-*` commands work in every repo on your machine (the tenth, `/c-worktree`, is a standalone worktree utility, not a pipeline stage). First time you run `/c-brainstorm` in a fresh repo, Cadence detects there's no config and offers to scaffold one with four questions. No separate setup step.

## Demo

A real `/c-brainstorm` session, recorded live (not a mockup): Cadence scans the repo for context, asks one question at a time with a recommended pick, converges on an approach, and writes the `00-overview.md` design stub.

![A recorded /c-brainstorm session: context scan, two questions, approach pick, design stub written](demos/c-brainstorm.gif)

You then run `/c-design` (writes the design: one plain-English document by default, with opt-in topic documents), `/c-plan` (translates the approved design into an execution-ordered plan), `/c-execute` (PM-and-sub-agents drives the plan to completion, with one reviewer giving a spec verdict and a quality verdict on every lane), and `/c-validate` (walks the post-deploy validation doc).

## The ten skills

**Core flow** — the lifecycle of one piece of work:

| Skill | What it does |
|---|---|
| `/c-brainstorm <idea>` | Q&A loop. Writes a `00-overview.md` stub. |
| `/c-design` | Writes the design: one plain-English document by default (topic documents opt-in), with no schemas, signatures, or code. |
| `/c-plan` | Translates an approved design into an execution-ordered plan, written for AI. `/c-plan --from <file or folder>` plans from any source (notes, a spec, mockups plus decisions) after a light intake check. |
| `/c-execute <plan-path>` | PM-and-sub-agent execution. Calls `/c-audit` at completion. |
| `/c-audit <plan-path>` | Strict check that the plan was actually implemented. Auto-invoked by `/c-execute`; also callable standalone for spot-checks. |
| `/c-validate <plan-path>` | Post-deploy walk of `96-validation.md`. Flips the plan, and its linked design when it has one, to `completed`. |

**Diagnostics** — ad hoc, run any time:

| Skill | What it does |
|---|---|
| `/c-check <path>` | Substance review of a design or plan: accuracy, completeness, gaps. Asks: "is this good?" |
| `/c-find-bugs <target>` | Concrete defect hunting. Targets: design, plan, branch, file, or `--repo`. |
| `/c-explain <path>` | Interactive discussion of an existing design or plan. Orientation + open Q&A, grounded in doc and code. Asks: "what does it say & how does it work?" |

**Utility** (outside the pipeline, works in any git repo):

| Skill | What it does |
|---|---|
| `/c-worktree` | Interactive git-worktree lifecycle: create (base chosen by an explicit question), optional dev server via config hooks, lock-guarded merge back, cleanup. Shares its merge lock and `worktree:` config with `/c-execute`. |

## When to use which diagnostic

The three diagnostics produce different shapes of output:

| Skill | Answers | Typical moment |
|---|---|---|
| `/c-check` | Is this design or plan good — accurate, consistent, complete? | Before flipping a design to `approved`; before running `/c-plan`. |
| `/c-find-bugs` | What specific defects exist in this thing? | When you want a concrete fix list. Also runs on code (branch, file, repo). |
| `/c-explain` | What does this say and how does it actually work? | When you want to understand a design you didn't write, or refresh on one you haven't touched in a while. |

## Worked example

See [`examples/hello-cadence/`](examples/hello-cadence/) for a complete design + plan + validation walkthrough of a toy project. End-to-end read in under 10 minutes; shows what "done" looks like.

## Relationship to `superpowers`

Cadence was inspired by [`superpowers`](https://github.com/obra/superpowers) by Jesse Vincent, and v0.1.0 was built using it. Cadence's execution model (fresh implementer sub-agents, the DONE / DONE_WITH_CONCERNS / NEEDS_CONTEXT / BLOCKED statuses, and spec-then-quality review) comes from superpowers' subagent-driven development.

Where the two differ: superpowers atomically chains brainstorm → write-plan → execute and produces one AI-generated artifact (the spec) that serves as both brainstorm output and plan input. When nobody is reviewing line by line, that artifact often looks "complete" enough to approve without real review; bugs only surface during execution.

Cadence's `/c-brainstorm` → `/c-design` split is deliberate: the design is a separate human-readable artifact, one short document (why, what it does, examples and wording, one decisions list, out of scope) with no schemas, signatures, file lists, or code. It's meant to be reviewable by someone who isn't going to read implementation diffs, and `/c-plan` won't start until you've approved it. The plan is then written for AI consumption from the approved design — exact paths, exact commands, no narrative, and by default only the decisions the implementer can't make alone. Work that already has a spec or mockups from elsewhere can skip the design: `/c-plan --from` plans straight from them.

The two tools coexist. Install both, pick per task. Cadence doesn't deprecate or replace anything in your existing setup.

## How it scales

Cadence is built for large repos (200k+ LOC, multi-language). The PM stays in your session; fresh sub-agents read only their task blocks + linked files (never the whole repo). Built-in safeguards:

- **One plan per design** — a design (or a `--from` source) always becomes one plan. Phase files group its tasks by topic for readers; how they run is `/c-execute`'s job.
- **`execute.max_parallel`** caps running implementers (default 4); **`execute.bundle_words`** sizes each lane by word budget (default 5,000).
- **Resume protocol**: a long plan can execute across multiple sessions; status `in-progress` is resumable, and an interrupted lane picks up at its first uncommitted task.
- **`NEEDS_CONTEXT` escalation**: when an implementer hits a gap, it asks the PM for specific files; PM fetches and re-dispatches. Prevents the "hallucinate to fill the void" failure mode.

## License

MIT.

## Maintainer

Cadence is built by [Sentasity](https://sentasity.com) ([github.com/sentasity](https://github.com/sentasity)). Contributions welcome — see [`CONTRIBUTING.md`](CONTRIBUTING.md) for the process (open an issue first, run `/c-check` on any design changes before submitting a PR).

## Local Codex

The repository root contains the plugin manifest. Add the Cadence marketplace in Codex, install Cadence and review its SessionStart hook before opening a project. The ten public skills use the same scripts and templates as Claude Code. In Codex the four role files are instructions for authorized workers. Read [local client instructions](skills/_shared/local-clients.md) for permissions and path handling.

The docs-site skill is for contributors in this checkout. Run `make extensions-tools` once, then `make extensions-check extensions-test` for the project files. Keep the root plugin metadata in step with `.claude-plugin/plugin.json`. Run `node --test 'scripts/*.test.js'` and `bash scripts/test-merge-lock.sh` for the shipped plugin.

For a runtime-only install, extract the `cadence.tar.gz` asset from a release that includes it and add the extracted `cadence` directory as a local marketplace. To build that archive locally, run `bash scripts/package-plugin.sh > /tmp/cadence.tar.gz` from this checkout with an unused output path. It uses the committed tree. A direct Git installation can cache the whole repository, including contributor files. Only the archive excludes those files from disk.
