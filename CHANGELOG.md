# Changelog

All notable changes to Cadence are documented here. Format loosely follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/); versions follow semver.

## v0.29.0 (2026-12-21)

### Added

- Use the ten public skills in Codex with their bundled role instructions and a project-scoped SessionStart migration. The docs-site skill stays local to this repository.

## v0.28.0 (2026-11-16)

Plan from any source, and decision plans by default with a real size gate.

### Added

- **`/c-plan --from <file or folder>`.** Plans from hand notes, a spec, or HTML mockups plus a decisions list, with no Cadence design. A light intake check replaces the approved-design gate: the source must state its goal, its decisions, the behavior or visuals, and its open questions; anything missing, and every open question, is asked in one grouped question and recorded under `## Intake answers`. The plan records its source in a `**Source:**` line (`linked_design: null`), and source mockups reach the tasks that touch their surfaces through `Reads:`.
- **Plans without a design run end to end.** `/c-execute`'s pre-flight, `/c-audit`'s pre-flight and branch review, the `design-plan-consistency` audit, and `/c-validate`'s completion step all read the Source line where they would read a linked design.
- **`plan.max_code_share`** (default 0.3). `/c-plan`'s proportion check is now a gate for decision plans: a phase doc with more of its lines in code blocks fails self-review and is cut back to signatures and test assertions.

### Changed

- **Decision plans are the shipped default.** `plan.style` now defaults to `decisions`, and `ask` recommends it. `plan.style` was never written into project configs, so every repo that hasn't set it gets the new default; plans already written keep the style their overview records, and full-code plans still execute.
- Config schema v12: `plan.max_code_share`; `plan.parallel_grain`, which nothing read, is retired.

### Why

Measured plans ran 211,264 and 241,229 words, 76% and 84% of it code. Superpowers reports decision plans at about a quarter of the time and a third of the tokens. And work that already had a spec and mockups couldn't be planned without first writing a Cadence design.

## v0.27.0 (2026-11-16)

A design is one lean document by default, for the person who approves it, with no implementation in it.

### Changed

- **One document.** `/c-design` writes the design into `00-overview`: why, what it does in plain English, examples and wording, visuals where needed, one numbered Decisions list (`D1`, `D2`, … that plans cite), and out of scope. Topic documents (`01-…`), `97`, and `98` are opt-in; the generation-mode question and the consistency sweep apply only when topic documents exist.
- **No implementation in a design.** No schemas, signatures, file lists, or code (mermaid excepted); self-review moves such detail out. The `[!todo] Build:` notes are gone; deciding how to build is the plan's job.
- **Word target.** `design.word_target` (default 1500) per document: trim first, split into topic documents only when the feature genuinely has separate areas.
- **The brainstorm stub** uses the same shape (Why, What it does, Decisions, Out of scope, and Docs only when opted in).
- The worked example (`examples/hello-cadence`) is now a one-document design.

### Removed

- `00a-plain-english.md`, the per-heading `[!summary] Plain English` callout, and the design-side `99-out-of-scope.md` (out of scope is a section of the design). Older designs that carry them are still read.
- Config keys nothing read: `plain_english.*` (`always_write_00a` never turned anything off), `paths.config`, and `naming.slug_case`. Config schema v11 adds `design.word_target`, and the session-start migration now removes retired keys from project configs and says so.

### Why

The savings-engine design ran to 70,558 words over 13 files, with 72 Build notes carrying file paths, signatures, and schemas, and plain English written twice. A design that close to a plan is slow to write and hard to approve.

## v0.26.0 (2026-11-16)

The completion audit's mechanical checks run as one script instead of one sub-agent each.

### Changed

- **`scripts/audit-checks.js`.** `checkbox-completeness`, `code-behind-checkbox`, `deferred-comment-scan`, `file-map-honesty`, and `merge-integrity` run in one deterministic script call that prints JSON with `file:line` citations. It reads a plan folder on disk, so it works the same on a Notion plan through the `notion-read.js` export.
- **One sub-agent per audit run.** The auditor runs the build command and the three light document checks (`oos-justification`, `design-plan-consistency`, `validation-doc-presence`) itself; `branch-review` (opus) is the only built-in sub-agent. Audit names, lethality, and config are unchanged.
- **Stray-commit check is concrete.** `merge-integrity` treats a commit as stray when it has no `Cadence-Task:` trailer, isn't a `fix(review)` commit, and touches a file no task lists.

### Why

An audit started about ten fresh sub-agents, five of them doing work a script does faster and the same way every time.

## v0.25.0 (2026-11-16)

Runs that don't stop for drift, lanes sized by a word budget, resume at the last committed task, and review that overlaps the next lane's build.

### Changed

- **Rulings instead of stops.** Plan ambiguity, a design contradiction, scope overflow, an oversized task, or a new deferral comment no longer pauses the run with a question. The PM rules (the reading that best fits the design, a task expanded or split, an out-of-scope entry), records the ruling as a Review decisions row, and keeps going. `/c-execute` stops mid-run only before a destructive, security-sensitive, or outside-the-worktree action (a stale merge lock included).
- **Held lanes, not a frozen run.** A lane that can't finish (fix-round cap, BLOCKED with every route tried, a broad context request, a merge conflict on land) is held with its worktree kept; only its dependents wait.
- **One grouped question at the end.** The per-row walk is replaced by one question over every pending row, each with a recommendation: apply them all, name overrides, or stop. The table gains a Recommended column. Concerns about behavior the plan prescribes no longer become rows, from the lane reviewer or the branch review.
- **Lanes by word budget.** A lane is no longer one phase file: ready tasks bundle in plan order, across phase files, up to `execute.bundle_words` words of task text. `/c-plan` drops the lane-driven phase-file sizing rules and its fragmented-file and mixed-topic detectors; phase files are topics for readers.
- **Pipelined review.** `execute.max_parallel` now caps running implementers. A lane frees its slot when its implementer returns DONE, so the next independent lane is built while the previous one is reviewed.

### Added

- **Resume at the last committed task.** Every task commit carries a `Cadence-Task: N.M` trailer. A lane interrupted by a lost session, BLOCKED, or NEEDS_CONTEXT keeps its committed tasks and continues at the first uncommitted one; resume no longer discards lane branches that hold work.
- Config schema v10: `execute.bundle_words` (default 5000).

### Why

The savings-engine run asked 22 end-of-run questions, 12 about behavior the plan itself prescribed, and one blocked lane froze all new dispatch. Lanes tied to phase files left bundle size to plan authors, who worked around it by hand.

## v0.24.0 (2026-11-16)

One reviewer per lane instead of two, a re-review that reads only the fix, and small findings fixed by the reviewer itself.

### Changed

- **One reviewer, two verdicts.** `cadence-reviewer` replaces `cadence-spec-reviewer` and `cadence-code-reviewer`. It judges a lane's diff for spec first (nothing missing, nothing extra, the plan's decisions honored, the reasonable-user check) and then for code quality. The spec verdict still decides what gets built; a quality concern about something the plan prescribed goes on the end-of-run list.
- **Re-review reads only the fix.** After the implementer fixes findings, the reviewer reviews `<last-reviewed-sha>..HEAD` with its previous findings, instead of both reviewers re-reading the whole lane.
- **The implementer describes a lane.** `agents/cadence-implementer.md` said "exactly one plan task per dispatch" while `/c-execute` dispatched a whole phase file; it now describes a lane (tasks in `Depends:` order, one commit each) and a fix dispatch.

### Added

- **Reviewer fixes.** The reviewer fixes a Minor finding itself when the fix stays inside the lane's `Touches:` files, changes nothing the plan decided, and is at most `execute.review_fix_lines` changed lines (default 20). It commits the fix separately as `fix(review): …` after re-running the owning task's tests.
- **Fix-round cap.** `execute.fix_rounds` (default 2) implementer fix rounds per lane; a lane still failing review after that is held as blocked.
- Config schema v9: `execute.review_fix_lines` and `execute.fix_rounds`, appended to existing configs by the session-start migration.

### Why

Superpowers made the same merge and reported reviews roughly twice as fast on about half the tokens. Two reviewers re-reading everything after every fix, with no cap, was the largest share of a run's time.

## v0.23.1 (2026-10-12)

Two small `notion-read.js` fixes found while building it.

### Fixed

- **Titles with accents or other scripts.** File names dropped every non-ASCII letter, so a sub-page titled "Überblick" exported as `berblick.md`. Accents now fold to their base letter (`uberblick.md`) and letters from other scripts are kept.
- **`--out` pointing at a file.** Exporting into an existing file failed with a raw `ENOTDIR` and exit 4. It is now refused up front as a usage error (exit 2) before any Notion call, and the file is left untouched.

## v0.23.0 (2026-10-12)

Reviews judge what the plan didn't cover, nothing a reviewer declines is dropped, and the completion audit gains a whole-branch review on the most capable model that can read plans stored in Notion.

### Added

- **Reasonable-user check.** The spec reviewer judges inputs, states, and failure paths the plan never mentions by what a reasonable user of the feature would expect. A clear violation (lost data, a crash on ordinary input, silently wrong output, an exposure) is a gap; an unclear case goes on a "Declined to judge" list. Inline self-review applies the same check.
- **The end-of-run list.** Declined items, code findings that contradict the spec, and the branch review's Important and Minor findings collect in a Review decisions table in the plan overview. After the audit passes, `/c-execute` walks you through them once (accept, fix, out of scope, or stop), applies the fixes, re-audits once, and flips the plan to `implemented` only when nothing is pending.
- **Branch review.** The completion audit's design check becomes `branch-review`: one opus reviewer reads the design, the plan, and the whole branch, and judges design intent, spec-silent behavior, and problems that span tasks. Only a Critical finding blocks; the rest appear in a new "For your decision" report section. `design-intent-alignment` keeps working as an alias.
- **`scripts/notion-read.js`.** Exports a plan and its linked design from Notion to local markdown, so the completion auditor (which has no Notion MCP) reads Notion-stored plans through a script instead of improvising.

### Changed

- **No more "spec wins" drops.** A code finding that contradicts the spec goes on the end-of-run list instead of being discarded. The spec still decides what gets built during the run.
- **No coaching.** Reviewers report location, the concrete problem, and a fix direction, nothing more.

### Fixed

- **Rewriting a Notion page with sub-pages.** `notion-write.js replace` failed with only "async task failed" on any page that had sub-pages unless the new body repeated their `<page>` tags, which broke every overview rewrite on the notion backend. A refused replace now re-reads the page, appends the missing tags, and retries once, and a refusal it can't fix names the cause.

## v0.22.2 (2026-10-02)

`/c-plan`'s closing summary now lists every self-review check it ran, so a skipped check is visible, and two self-review checks that blocked sound plans are loosened.

### Changed

- **Proportion is advisory.** The decision-plan proportion check no longer fails a plan for being longer than its design. In the v0.22.0 pilot, a decision plan with 16 tasks came out at 5,888 words against a 4,750-word design while holding under 1% code, and the run could not fix the flag because there was nothing to cut. Self-review now reports the word ratio and code share as signals and rewrites only steps that spell out a body the signature and tests already determine.
- **Global Constraints may bind one task.** The self-review check no longer rejects a constraint line that binds only one task. Every line still needs a source. The authoring guidance to keep single-task rules in that task's steps stays.

### Fixed

- **Self-review reports each check.** The self-review pass said to fix items inline but never said to report them, so a run could mention the proportion check and stay silent on interface closure, leaving no way to tell whether check 13 ran. The closing summary now carries one line per check that applies to the plan's style and backend, by number, with its result (clean, fixed, or flagged), and a missing check counts as not run. Found by the v0.22.0 validation's decision-plan smoke test.

## v0.22.1 (2026-10-01)

`notion-write.js` no longer fails post-write verification on a small page whose only "loss" is a mention's display text.

### Fixed

- **Mentions no longer trip the read-back length check.** Notion stores a mention as a bare reference and reads it back self-closing, so `<mention-page url="X">Title</mention-page>` returns as `<mention-page url="X"/>`. On a short page that dropped text alone pushed the read-back under the 0.85 ratio and the script exited 5 even though the content landed whole (a 235-char plan `99-out-of-scope` shell with one page mention read back at 196). The check now collapses paired `mention-user`, `mention-page`, `mention-database`, `mention-data-source`, and `mention-agent` tags in the sent markdown to the same self-closing form before comparing, so it measures like with like. A genuinely sheared write still fails.

## v0.22.0 (2026-10-01)

Plans can now record decisions instead of full code. A new `plan.style` setting (`full-code`, the default; `decisions`; or `ask`) picks what `/c-plan` writes, and every plan, of either style, gains Global Constraints and Review Focus sections, real test output in implementer reports, and a root-cause-first rule for implementers. Decision plans stay opt-in until a head-to-head pilot shows they are at least a third cheaper to write and no worse in the results.

### Added

- **Decision plans (`plan.style: decisions`).** Steps record what the implementer can't decide alone: a test step names the test and its assertions with the design's values; a code step gives the exact signature, file, and pinned values, with a body only for an algorithm those don't determine; a verification step gives the command and its passing output. Every task carries an Interfaces block (`Consumes:` / `Produces:`) so shared names travel between tasks. Self-review swaps the code-completeness check for step sufficiency, a proportion check (no longer than the design; code no more than half of any phase doc), and interface closure. Modeled on superpowers v6.4.2, which reported planning in a quarter of the time and about a third of the tokens with no quality loss.
- **The Plan style line.** Every new plan records `**Plan style:** full-code` or `**Plan style:** decisions` after its Tech Stack line. `/c-execute` and its agents read the style from the plan, never from config, so changing `plan.style` never affects a plan already written. A plan with no line is full-code. An unrecognized value stops `/c-execute` at pre-flight, before anything is marked started.
- **Global Constraints, in every plan.** `/c-plan` extracts project-wide rules from the design, `CLAUDE.md`, and the repo's manifests and confirms them alongside the phase split; `/c-execute` passes them to every implementer and both reviewers, and the spec reviewer treats each line as binding.
- **Review Focus, in every plan.** Up to five inputs the design implies but no test covers, each pinned by a test (or, with `plan.tdd: false`, a run step) in the task that owns the code. The spec reviewer checks every pin landed.
- **Test evidence.** Implementer reports that ran a step command carry a `Tests:` block quoting the real RED and GREEN output, and the spec reviewer checks it against each step's Expected line instead of inferring from notes.
- **Root cause first.** When a run doesn't match its Expected line, the implementer tests one hypothesis at a time and returns BLOCKED after three failed attempts, or immediately as plan ambiguity when the plan itself is wrong; `/c-execute` routes that to the Plan ambiguity drift row.

### Changed

- **Spec review is style-aware.** Full-code plans keep exact-match review. For decision plans the decisions are binding (signatures, file placement, tests and their assertions, pinned values, algorithm bodies the plan spells out, Global Constraints), and private helpers and internal structure are the implementer's call.
- **The code reviewer receives Global Constraints**, so it doesn't flag a constraint-mandated choice as a style issue.
- **Inline execution** applies the same style-aware review, records test evidence, and follows the root-cause rule.
- **`/c-brainstorm`'s first-run scaffold** leaves never-insert keys (today `plan.style`) out of the new `.cadence/config.yaml`.

### Why

- **`plan.style` is never written into your config.** There is no `config_version` bump for it, and `scripts/migrate-config.js` gains a never-insert list so no migration writes it; `/c-brainstorm`'s first-run scaffold leaves it out too. An inserted `plan.style: full-code` would read as a deliberate choice and keep every existing repo on full-code when the default later flips.

## v0.21.0 (2026-09-30)

Skill descriptions now say only when to use each skill, a new structure test guards the shipped skill and agent text, and three small safety fixes land in review, cleanup, and `/c-find-bugs`. The README now credits superpowers as Cadence's inspiration.

### Changed

- **Skill descriptions are triggers, not workflow summaries.** Every `/c-*` skill's `description:` now starts with "Use when", names the situation, and stays under 250 characters (down from 282 to 921). Superpowers found that an agent reading a workflow summary in the description can follow it instead of the skill body (its example: one review run where the skill required two), and `/c-execute`'s old description summarized its two-stage review. Every guarantee the old descriptions carried ("never writes code", "never amends commits") was already in the skill bodies.
- **Reviewers are read-only.** `cadence-spec-reviewer` and `cadence-code-reviewer` now say outright not to change the working tree, index, or branches. Both have Bash and run while other lanes land into the main checkout, where a stray `git checkout` can orphan commits.

### Fixed

- **`/c-execute`'s completion sweep no longer force-deletes leftover lane work.** It used `git worktree remove --force` and `git branch -D`, which meant the "surface it if removal fails" instruction could never fire and uncommitted or unmerged lane work was deleted without a word. It now uses `git worktree remove` and `git branch -d`, and when either refuses, shows the user what's there and asks.
- **`/c-find-bugs`' default diff uses the merge-base.** With no target it now diffs `<baseline>...HEAD` (three dots). A plain diff against `main` showed work that landed on `main` after the branch point as if the branch had deleted it.

### Added

- **`scripts/skill-structure.test.js`**, part of the `node --test 'scripts/*.test.js'` suite. It checks that plugin file references in `skills/`, `agents/`, and `templates/` resolve to shipped files, that no wikilink points into the gitignored `docs/`, that same-file `[[#Heading]]` anchors match a heading, that skill descriptions follow the rule above, and that no thinking-budget keyword (such as "ultrathink") slips into shipped text.
- **README credit.** The superpowers section is now "Relationship to `superpowers`" and opens by crediting it as Cadence's inspiration and the source of its execution model.

## v0.20.1 (2026-09-30)

Stale text cleanup across the shipped skills, agents, and docs, plus removal of three config keys nothing ever read. No workflow behavior changes.

### Removed

- **`execute.auto_resolve_drift`, `execute.branch_check`, `execute.resume_on_dirty_tree`** are gone from `defaults/config.default.yaml`, the resolver's team-policy list, and the config reference. `/c-execute` never read any of them: drift always surfaces its three response paths, a `main`/`master`/`develop` branch always prompts, and a dirty tree always stops the run. Configs that still set them keep working; the migrator never deletes keys and nothing reads them.

### Fixed

- **Reviewer ordering**: the `/c-execute` dispatch table and both reviewer agents now say spec and code review run concurrently (as they have since v0.4.0), with the legacy sequential path's spec-then-code order noted where it applies.
- **Legacy task fields**: the reviewer, implementer, `/c-execute`, and `/c-check` text refers to `Reads:` / `Touches:` / `Depends:` instead of the retired `Files:` list and `Parallel:` marker.
- **Dead design links**: every wikilink and path into the gitignored `docs/designs/` is gone from `skills/` and `agents/`. Where a link carried a fact skills need, the fact is now inline: `skills/_shared/storage-resolution.md` gains a Database schema section (the Designs and Plans property sets first-run provisioning creates), the Slug-versus-title rationale, and how `tick` matches a Notion to-do block; `skills/_shared/notion-translation.md` spells out the structural parsing rules for plan read-back.
- **README and docs site**: config scaffolding asks four questions, not three; `execute.max_parallel` defaults to 4, not 5; `/c-design` writes all child docs at once by default rather than one at a time with pauses.
- **CONTRIBUTING and CLAUDE.md**: acknowledge the helper scripts in `scripts/`, add `bash scripts/test-merge-lock.sh` to the test command, and drop steps and links that pointed into gitignored docs.

## v0.20.0 (2026-09-28)

`/c-validate` now closes the linked design on its own. When a validation walk passes clean, it flips the plan to `completed` and then flips the plan's linked design to `completed` in the same step, with no prompt.

### Changed

- **`/c-validate` design flip**: the "Flip design to `completed` too?" prompt (default no) is gone. On a full pass the design flip runs through `skills/_shared/storage-resolution.md` (set_status), so it behaves the same on the filesystem and notion backends, and the completion message reports both flips. Only an `approved` design flips, per the transition table in `skills/_shared/frontmatter.md`: a design already `completed` (a re-validation) is left as is, and any other status is surfaced as a warning and left unchanged. A `linked_design:` that doesn't resolve is still a warning, never a silent skip. Nothing flips with any 96 item unchecked.
- The status-transition table, `/c-plan`'s linkage note, the README, and the docs site (the `/c-validate` reference, the Validate and Plan stage pages, the status lifecycle, and the get-started lesson) describe the automatic flip.

### Why

A clean validation pass is the point where the work is done, so the design now closes with its plan instead of waiting on a separate confirmation that defaulted to no.

## v0.19.0 (2026-08-25)

Mockups stop going into Notion. The attachment upload, the interactive `<embed>`, the download round-trip, and the escape-hatch concept are all removed. A mockup is now a local HTML file on every storage backend, and the design's `95-visual-contract` records each version's `file://` URL beside its index row.

This is a retreat from the v0.18.0 embed path, which did not survive contact. The multipart upload flow is blocked at Cloudflare (measured: HTTP 403 with a challenge interstitial on both the public `/v1/file_uploads/{id}/send` route and the MCP-scoped `/v1/mcp/file_uploads/{id}/send` route, while a plain JSON POST to the same host with the same token returns 200). That leaves inline attachment `content` as the only upload, which carries the whole mockup in a streamed MCP tool argument: precisely the failure mode `scripts/notion-write.js` was written to eliminate for doc bodies, and mockups are larger than doc bodies. A local file has neither problem, opens in a real browser rather than a sandbox, and is the same operation on both backends.

Where mockups land is now configurable. `mockups.dir` is unset by default. On the filesystem backend that keeps today's behavior, the design's own `mockups/` subfolder. On the notion backend there is no design folder to fall back on, so `/c-design` asks once before authoring version `01` and offers to persist the answer, with `.cadence/config.local.yaml` the usual home because the path is machine-specific.

### Added

- **`mockups.dir`** (config v8, defaults to `null`): the directory mockup HTML is written to. Resolution and the ask-once behavior are specified in `skills/_shared/storage-resolution.md` under "Mockup directory resolution". Deliberately not a team-policy key, unlike `worktree.dir`: it is an absolute machine-specific path, so a `config.local.yaml` override is the intended use and raises no divergence notice.

### Changed

- **`write_mockup` / `read_mockup`** are now local file operations with no backend branch at all. `write_mockup` copies the source into the resolved mockup directory as `NN-<slug>.html` and stays append-only; `read_mockup` returns that path and hard-stops when it is absent on this machine. Neither binds to any MCP tool, and the Notion MCP no longer needs the attachment pair for mockup work.
- **`/c-design`** records each version's `file://` URL in the 95 index instead of placing an embed, and points reviewers at the file to open in a browser. Because a browser refuses to follow a `file://` link clicked from a web page, Notion included, the URL is documented as something to copy when clicking does nothing.
- **Mockup self-containment** is still required, but for a different reason. The rule was the Notion sandbox; it is now durability, since a mockup is a contract an implementer opens weeks later, offline, on another machine. Self-review check 8 now names inlining a CDN-loaded CSS framework as the common fix rather than offering an escape hatch.

### Removed

- The Notion attachment upload, the mandatory download round-trip verification, and `<embed>` placement in the 95 version index.
- The escape-hatch concept in `/c-design`, `/c-plan`, `cadence-implementer`, and `storage-resolution.md`. Local storage was the escape hatch; it is now the only road, so the special case has no meaning.
- The 200 KiB inline-attachment size cap on a mockup.

## v0.18.0 (2026-08-25)

Mockups become first-class design artifacts. A design with significant user-facing UI/UX work can opt into a new reserved slot, `95-visual-contract`, holding the surfaces the mockups govern, an append-only version index (what changed, which feedback drove it), a source-of-truth declaration, a freeze record stamped at approval, and the contract prose an implementer follows when code and mockup disagree. Mockups are single self-contained HTML files (the Notion embed sandbox blocks external scripts, fetch, and images, measured live), stored inside the design on every backend: a `mockups/NN-<slug>.html` folder in the vault on the filesystem backend, an uploaded attachment rendered as a live interactive `<embed>` on the notion backend, with a machine-local escape-hatch path for mockups that genuinely need a blocked capability.

### Added

- **`write_mockup` / `read_mockup`** in `skills/_shared/storage-resolution.md`: backend-agnostic mockup storage. The notion write path uploads via `notion-create-attachment` and always verifies by downloading the attachment back and comparing against the source (the multipart upload flow is WAF-blocked from CLI clients and is not used); reads fetch via `notion-download-attachment` to a local file. Escape-hatch versions record a user-chosen persistent local path instead.
- **`/c-design` mockup workflow**: an as-needed opt-in offer (significant UI/UX only; asks when significance is unclear; never raised for incidental UI), a conversational append-only mockup iteration loop, design-system detection feeding the source-of-truth declaration, an approval step that freezes the mockup version in the same gesture as the `approved` flip, and four mockup self-review checks (self-containment, content scope, version-index integrity, 95 structure).
- **`/c-plan` wiring**: reads the 95 slot and frozen mockup at entry (refusing a `frozen: none` approved design), records a Surface map in the plan overview, automatically attaches the visual contract and `mockup:NN` citation to the `Reads:` of every task touching a mapped file, and enforces the attachment in self-review.
- **Agent expectations**: `cadence-implementer` resolves `mockup:NN` via read_mockup, builds what the mockup shows, and applies the contract-over-mockup-over-narrative precedence (NEEDS_CONTEXT on unresolvable visual conflicts; BLOCKED on a machine-local escape-hatch path that is absent); `cadence-spec-reviewer` includes the visual contract in its spec baseline for tasks carrying the citations.

### Changed

- **`skills/_shared/obsidian-format.md`**: the design-folder reserved-slot list gains `95-visual-contract` (opt-in) and the filesystem `mockups/` subfolder.

## v0.17.1 (2026-08-11)

Notion writes always hand back a page link again. The script's replace mode returned "url": null (the REST PATCH response carries no URL), so sessions stopped citing links to the pages they wrote, an information regression versus the MCP write path, whose results always carried the URL. Both modes now always populate "url" (derived from the page id when the API response has none), and storage-resolution.md's write contract tells the caller to relay it to the user as a clickable link. Also fixes the test suite inheriting the host machine's NOTION_TOKEN_CMD, which broke the missing-token test on any machine with real token wiring configured.

## v0.17.0 (2026-08-11)

The Notion write token no longer has to live in a plaintext file. `scripts/notion-write.js` gains a `NOTION_TOKEN_CMD` fallback: when `NOTION_TOKEN` is unset, the script executes that command and uses its stdout as the token, so the secret can stay in a keychain or password manager (`security find-generic-password -s notion-pat -w`, `op read …`) while config carries only the lookup command. `NOTION_TOKEN` wins when both are set; a failing or empty command, or neither variable set, is the usual exit-2 hard stop with an actionable message. Documented in `skills/_shared/storage-resolution.md`'s authentication boundary and the notion-mode setup steps; 4 new tests (83 total).

## v0.16.0 (2026-08-11)

Notion doc bodies are now written by a bundled script over Notion's REST markdown endpoints instead of through MCP tool calls, removing the corruption class that v0.13.2 could only manage. The ~8k write cap, chunked create-then-append, prose-driven read-back verification, and never-interrupt rule are all gone; the script replaces them with deterministic, tested code.

### Added

- **`scripts/notion-write.js` + `scripts/notion-write.test.js`.** A dependency-free Node CLI with two modes: `create` (new sub-page under a parent, with title and optional icon) and `replace` (overwrite a page's content wholesale). It reads the body from a local file and pushes it to Notion's REST markdown endpoints (`Notion-Version: 2026-03-11`), so the content never rides in a streamed tool argument, which is where the client-side shear lives ([anthropics/claude-code#67765](https://github.com/anthropics/claude-code/issues/67765), still open; its sibling report was auto-closed unplanned, so an upstream fix is not coming). The script enforces the pre-send callout guard mechanically (exit 3 with offending line numbers), sends `allow_async` and polls the task for large bodies, retries rate limits, and verifies the read-back length before exiting 0 (a shortfall is exit 5). Distinct exit codes for usage, guard, API, and verification failures; single-line JSON result on success. 20 tests against a mock Notion API server.
- **`NOTION_TOKEN`.** The script authenticates with an internal-integration token from the environment, documented in `skills/_shared/storage-resolution.md`'s authentication boundary and the notion-mode setup steps: create the integration, share the root page with it (same gesture as the MCP's grant), export the token. The value never appears in config, frontmatter, or logs; a missing token is a hard stop with an actionable message, same shape as the missing-MCP hard fail.

### Changed

- **`skills/_shared/storage-resolution.md`:** the *Content write size cap* section is replaced by *Content write path*. Every `write_doc` body, regardless of size, is written to a local file and pushed by the script; `notion-create-pages` body content and `notion-update-page` `insert_content` are no longer used for doc bodies. The MCP keeps everything small-argument: row creation and properties, `read_artifact` fetches, queries, `tick`, and `resolve_links` search-and-replace. Interrupting a write is now recoverable (no per-tool argument cache in play; the next `replace` overwrites wholesale).
- **`skills/_shared/notion-translation.md`:** post-write verification is the script's job; skills no longer re-fetch pages to check writes, and a clean exit 0 is the evidence of a clean write. Wikilink pass 1 collects the slug-to-URL map from the script's JSON results.
- **`/c-design` and `/c-plan` drop their size-awareness rules.** The *Doc sizing* section (c-design) and the size-aware split logic plus the self-review *Write-integrity checks* (both skills) existed only because of the cap; doc boundaries are back to being decided purely by topical coherence.
- **Docs:** `website/src/content/docs/reference/notion-mode.mdx` replaces *Long docs are written in chunks* with *Doc bodies are written by a script*, and setup gains the integration-token step.



/c-worktree learns that a worktree branch can go home two ways: the existing lock-guarded local merge, or a new PR-flow exit (push the branch, open a PR against its base, clean up after it merges). The skill previously assumed local merge-back was the only ending, so small fixes that ship via a reviewed PR either bypassed the skill entirely (raw push + PR + manual cleanup) or, worse, would merge unreviewed commits onto a local copy of the PR target and diverge it from origin.

### Added

- **Two named exits in `skills/c-worktree/SKILL.md`: local merge and PR flow.** A new *Two exits* section defines both unambiguously ("merge it back" had meant both) and the choice rule: explicit phrasing is honored; no remote base means local merge without a question; and when the branch's base is the repo's PR-receiving integration branch, even a bare "merge my branch back" gets the exit question with PR flow recommended, because that phrasing is what users reach for when they mean "ship it". A worktree based on a pushed epic branch still recommends local merge (the epic integrates locally and ships as a PR later, as a whole). `/c-worktree pr [<feature>]` invokes the PR exit directly.
- **PR-flow exit phase.** Push + `gh pr create` against the recorded parent (degrades to push + a hand-opened PR without `gh`); pre-PR dev validation on the main checkout via `git checkout --detach <branch>` (a plain checkout refuses while the branch is checked out in the feature worktree); an explicit no-merge-lock rule (the lock guards local integration; the forge serializes PR merges); and a worktree-outlives-the-PR rule so review fixes have somewhere to live. The deploy guard is unchanged: deploys still happen only from the main worktree, after the PR merges and the base is synced.
- **PR-aware cleanup.** Branch deletion verifies the PR actually merged (`gh pr view --json state`) before force-deleting the squash-merged branch, stops to confirm when the PR is still open, deletes the leftover remote branch, and finishes with a `--ff-only` base sync so the main worktree picks up the merged PR. A sync refusal means the local base diverged and is surfaced, never forced.

### Changed

- `skills/c-worktree/references/merging.md` is scoped explicitly to the local-merge exit; `skills/_shared/worktree-lifecycle.md` now states the merge lock guards local integration only (the PR-flow exit never takes it).

### Why

Observed in the field: a small fix whose worktree branch was based directly on the PR base shipped via a raw push + PR because the skill's only documented ending was a local merge-back, which would have put unreviewed commits on the local base. The exit the user needed existed only outside the skill.

## v0.14.0 (2026-08-03)

Design docs get a judgment-based menu of readability constructs — equation blocks, inline mermaid diagrams, collapsible detail, table of contents — so formulas and algorithms stop shipping as prose walls. Notion syntax for each construct verified by round-trip against the official MCP.

### Added

- **Readability constructs in the shared format conventions.** `skills/_shared/obsidian-format.md` gains a *Readability constructs* section: equation blocks for multi-term formulas, inline mermaid for flows/algorithms/state machines (the `98-architecture-diagrams` slot is for cross-cutting architecture, not a quarantine for every diagram), collapsible detail (folded callouts on the filesystem backend, toggles on notion) for long support material, table of contents on long docs, and columns for short side-by-side comparisons. All judgment-based with an anti-flooding rule; collapsible detail still obeys the doc's compression rules.
- **Verified Notion syntax and read-back inverses.** `skills/_shared/notion-translation.md` gains a *Readability blocks* section (round-trip verified 2026-08-03): inline math is ``$`x`$`` with backticks required — obsidian's `$x$` is now the third translated construct, and bare dollar amounts in prose are confirmed safe; toggle and toggle-heading children are contained by tab indentation only; mermaid node labels with special characters need double quotes. Read-back maps toggles to folded callouts and flattens the notion-only constructs.
- **/c-design self-review check 6a.** The self-review pass now scans for prose doing a construct's job — a run-on formula sentence, a step-by-step flow narration, an inline edge-case dump — and converts it.

## v0.13.2 (2026-07-30)

Notion mode stops silently corrupting long child docs. Content writes are now capped at ~8k characters, chunked past that, and verified by reading the page back. Fixes #19.

### Fixed

- **Long Notion writes are chunked and verified instead of sent whole and trusted.** A child doc past roughly 20k characters could have its tail silently mangled: the tool call succeeded, the page was created, and the damage (literal `\n` or a bare `n` inside code fences, swallowed `*`, orphaned `****`, to-dos landing as escaped `- \[ \]`) was visible only on read-back. The cause is client-side, not Notion's: a streaming tool-argument accumulator that drops an in-flight string token and then repairs the JSON into something syntactically valid ([anthropics/claude-code#67765](https://github.com/anthropics/claude-code/issues/67765), open). Now `skills/_shared/storage-resolution.md` carries a hard ~8k-character cap on every content-bearing MCP call, a chunked create-then-append path (create small, extend with `insert_content` calls, cut only on top-level block boundaries) with `allow_async: true` on large writes, and an explicit never-interrupt rule, since Escape mid-write is a deterministic trigger and corrupted arguments are cached per-tool for the rest of the session.
- **Every Notion content write now verifies itself on read-back.** `skills/_shared/notion-translation.md` gains a post-write verification step alongside the existing pre-send guard: fetch the page back, compare returned length against what was sent, and scan the tail for the shear signature. A clean tool result is not evidence of a clean write, and the corruption is not mechanically recoverable, so affected sections are re-authored from source, not patched. `/c-design` and `/c-plan` self-review passes gain a matching notion-only write-integrity check; plan task steps are the load-bearing case, since a sheared tail drops steps `/c-execute` will never run.
- **Generators are size-aware in Notion mode.** `/c-design` proposes splitting an obviously-long technical child doc at its natural topic boundary when confirming the doc index (`00a-plain-english` and a dense `98` are expected to exceed the cap and go through chunked writes instead). `/c-plan` keeps its lane = phase file sizing rule intact (phase docs are still one substantive topic at 5–10+ tasks) and treats an oversized doc as a storage-layer concern, splitting only when a genuine internal topic boundary already made it a candidate.

## v0.13.1 (2026-07-27)

Notion mode stops leaking raw obsidian callout syntax (`[!summary]`, `[!warning]`) into Notion pages: callout syntax recommendations are now backend-specific, so content bound for Notion is authored as native `<callout>` blocks from the start.

### Fixed

- **Callouts are authored natively per backend, not translated at the boundary.** v0.11.0 specified an obsidian-to-Notion callout translation inside `write_doc`, but it was an implicit transform with no explicit step, so writers (generator sub-agents especially, whose prompts only carried `obsidian-format.md`) handed raw `> [!type]` syntax to the MCP, which escaped it into literal text. Now: `obsidian-format.md` carries a backend rule (obsidian `> [!type]` syntax is the filesystem form only; notion authors native `<callout>` blocks per `notion-translation.md`); `/c-design` and `/c-plan` generator dispatches pass the resolved backend and, in notion mode, `notion-translation.md`; `write_doc` gains a pre-send guard (scan outgoing content for `> [!`, translate any survivor); and both skills' self-review passes gain a notion-only check for escaped callout remnants on read-back. Wikilinks are unchanged — the two-pass `resolve_links` design already works.

/c-execute gains an inline execution mode: the whole plan can run sequentially in the PM session itself — no worktrees, no implementer sub-agents — chosen at a new pre-flight execution-mode gate or pinned in config. Requested in #14.

### Added

- **`execute.mode: ask | parallel | inline`** (`config_version` 6 → 7, appended additively by the migration). The old worktree confirmation becomes an execution-mode gate: `ask` (the default) presents **parallel lanes in worktrees** (recommended) versus **inline sequential**; a concrete value skips the question (`parallel` keeps the `execute.worktree_confirm` behavior; `inline` never touches worktrees). `execute.parallel: false` still forces the legacy sequential path and takes precedence.
- **Inline execution path in `skills/c-execute/SKILL.md`.** Tasks run in `Depends:` topological order directly in the main worktree with the per-task contract unchanged (steps, per-task commits, Invariant 3 grep, immediate checkbox ticks). Reviews are performed inline by the PM — a stated reduced-independence trade-off — while the completion-time `cadence-completion-auditor` remains a real sub-agent dispatch in every mode, since its value is independence from the author. No merge lock, no lane branches, trivial quiesce; resume protocol unchanged.

## v0.12.0 (2026-07-21)

Config resolution becomes deterministic: a shipped resolver script replaces prose-driven three-layer merging, so `.cadence/config.local.yaml` overrides are honored by every skill every time. Plus: Notion Tags options are auto-created before writes, and designs and plans gain an inline (no sub-agents) authoring mode.

### Added

- **`scripts/resolve-config.js` — the only sanctioned config read.** Walks up to `.cadence/`, merges plugin defaults, `.cadence/config.yaml`, and `.cadence/config.local.yaml` per the documented per-key-path semantics (vendored js-yaml 4.1.0, zero install), and prints merged JSON with per-layer sources, team-policy override provenance, and a gitignore-protection flag; `--key <dot.path>` prints one bare value. Non-zero exits are hard stops with remediation messages (stale plugin cache, malformed YAML with file and line) — skills never fall back to reading config files directly, and every config-reading skill and agent now quotes the invocation and carries the prohibition. `skills/_shared/config-resolution.md` now documents the script's contract instead of an algorithm each model re-executes.
- **`inline` authoring mode for `/c-design` and `/c-plan`** (`config_version` 5 → 6). The main session writes every doc itself — no generator sub-agents, no per-doc pauses, no consistency sweep. `authoring.design_mode` gains the `inline` value and the new `authoring.plan_mode` key (`ask | all-at-once | inline`, default `ask`) gives `/c-plan` its first generation-mode question; pin a concrete value to skip it. The migration appends `plan_mode` additively to existing configs.

### Fixed

- **Notion mode no longer fails on fresh tags.** The official Notion MCP rejects multi-select values that are not existing options, so `create_artifact` (and tag updates via `set_property`) now fetch the Tags schema, add any missing options via `notion-update-data-source` (add-only, full-list resend, one refetch-and-retry on races), then write. Sequence and payload shape documented in `skills/_shared/notion-translation.md`.
- **Worktrees no longer drop local config overrides.** Gitignored files are absent from fresh worktree checkouts, so `/c-worktree` and `/c-execute` lane provisioning now copy `.cadence/config.local.yaml` from the main checkout into each new worktree.

## v0.11.0 (2026-07-14)

Notion mode renders natively: obsidian callouts, wikilink cross-references, and Mermaid diagrams become real Notion blocks instead of escaped text, and the mode now requires Notion's official MCP.

### Changed

- **Notion mode now requires Notion's official MCP** (previously: any Notion MCP, discovered by capability). Native rendering of Cadence's house syntax needs the official MCP's documented Notion-flavored Markdown format, so Notion mode targets it specifically, identified by its stable `notion-*` tool surface; the per-install server id is still resolved at runtime and never stored in config. A repo in Notion mode without the official MCP hard-fails with an actionable install message instead of driving an arbitrary MCP. Docs: `reference/notion-mode` and the `storage` config section updated accordingly.

### Fixed

- **A literal `|` in a table cell no longer breaks the table in Notion.** A GFM pipe-table cell containing a literal `|` (for example `` `SfnStartResult | None` ``) was read as a column delimiter and split the row. Neither GFM's `\|` escape nor the `&#124;` entity renders correctly through the Notion MCP, so Cadence now authors tables to avoid cell-internal pipes (reword, or emit that one table as a Notion-flavored `<table>` block); see `skills/_shared/obsidian-format.md` and `skills/_shared/notion-translation.md`.
- **Obsidian callouts and wikilinks now render as native Notion blocks instead of escaped literal text.** The first cut of Notion mode handed raw obsidian-flavored markdown to the MCP, which escaped `> [!summary]` and `[[slug]]` into `> \[!summary\]` and `\[\[slug\]\]` and rendered callouts as plain quote blocks with no icon, color, or callout affordance, because `[`, `]`, `<`, `>` are must-escape characters in Notion-flavored Markdown. The notion backend now translates callouts to native `<callout>` blocks (per-type icon and background color, body kept inside) and wikilinks to `<mention-page>` page mentions via a two-pass `resolve_links` step, before handing the body to the MCP; Mermaid fences render as native diagrams. The mapping lives in the new `skills/_shared/notion-translation.md`. `resolve_links` was specified in the original design but never shipped; it is now built and invoked by `/c-design` and `/c-plan` after their batch writes. Verified by round-trip against the official Notion MCP.

## v0.10.0 (2026-07-10)

Notion mode: a per-repo backend switch that stores Cadence's brainstorm stubs, designs, and plans in two Notion databases instead of the local filesystem, so the artifacts teams most want to review, board, and roadmap live where the humans already work. Filesystem behavior is byte-for-byte unchanged and stays the default.

### Added

- **`storage.backend: filesystem | notion` config switch** (`config_version` 4 → 5). A new top-level `storage:` block (`backend`, plus `notion.root_page` / `notion.designs_db` / `notion.plans_db`) opts a repo into Notion mode. The default `filesystem` is exactly today's behavior; the whole block is team policy and belongs in the committed `.cadence/config.yaml`. The `config_version` bump is additive: `scripts/migrate-config.js` appends the new block verbatim with no code change (confirmed by a new migration test), and this repo's own dogfood config migrates to v5 at the filesystem default.
- **Two Notion databases, provisioned and owned by Cadence.** In Notion mode a Designs database and a Plans database are created under one configured root page on the first run. Each artifact is a row (frontmatter maps to Status / Date / Multi-select properties, plus a machine-owned Slug), child docs are sub-pages that keep their `NN` ordering prefix, and the design-to-plan link becomes a bidirectional Relation. Cadence auto-provisions the databases, writes their ids back into committed config, and owns the schema and future schema migrations.
- **`skills/_shared/storage-resolution.md` storage-resolution layer.** A single shared doc defines the abstract artifact operations (read an artifact, write a doc, link, set status, tick a checkbox, resolve a slug) and branches filesystem-versus-Notion in exactly one place, following the `config-resolution.md` precedent. Every `/c-*` skill routes its artifact I/O through it and stays backend-agnostic. The Notion branch discovers whatever Notion MCP is present at runtime (no hardcoded tool names), hard-fails rather than falling back to the filesystem when none is usable, and confines all Notion writes in `/c-execute` to the PM so there are no concurrent writes.
- **Notion mode docs.** A new `/reference/notion-mode/` page (what it is, the three-step setup, the two databases, what changes and what does not) plus a `storage` section in the config reference documenting the four keys and their team-policy status.

## v0.9.0 (2026-06-11)

A post-provision health check for `/c-worktree`: the new `provision_verify` hook lets a repo assert a freshly-provisioned worktree's environment is actually usable, instead of trusting the `provision` hook's exit code.

### Added

- **`provision_verify` worktree hook** (`worktree.hooks.provision_verify`, default `null`): a sixth optional hook `/c-worktree` runs at create time, after `provision` and before `port_assign`. It asserts the provisioned environment is usable (for example, `cd backend && uv run python -c "import yaml, moto"`), independent of what `provision`'s own exit code claimed. On a non-zero exit the skill surfaces the output and offers repair (re-run `provision`, then re-verify), remove, or keep. Additive and backward compatible: no `config_version` bump, and a repo that does not set it keeps today's behavior. Documented across `skills/c-worktree/SKILL.md`, `skills/_shared/worktree-lifecycle.md`, and the config and `/c-worktree` reference pages.

### Changed

- **`/c-worktree` always surfaces the `provision` hook's stderr at create time, even on a zero exit.** A best-effort provisioner that warns and exits 0 no longer hides the warning until the first push. The config reference also documents the post-checkout-git-hook versus skill double-run interaction that `provision_verify` makes moot for correctness.

## v0.8.0 (2026-06-10)

Personal config overrides: a gitignored `.cadence/config.local.yaml` overlay for preferences that legitimately differ per person or per machine, now that team repos can commit their `.cadence/config.yaml`.

### Added

- **`config.local.yaml` personal-override layer.** Config now resolves through three layers, last definition winning per key path: plugin defaults, the repo's `.cadence/config.yaml`, then a personal `.cadence/config.local.yaml`. The new `skills/_shared/config-resolution.md` is the single authority; every config-reading skill and agent cites it. The local file is sparse (overrides only), carries no `config_version`, is never touched by `scripts/migrate-config.js`, and must be gitignored (Cadence adds the ignore line when it finds the file un-ignored). Overrides of team-policy keys (paths, audits, plan policy, the `worktree:` section) are honored but surfaced with a one-line notice; the intended local keys are the per-person/per-machine ones (`execute.max_parallel`, `execute.worktree_confirm`, `authoring.max_parallel`, `authoring.design_mode`, `validate.browser_*`, `advisors.*`). Documented in the config reference's new "Local overrides" section.

### Fixed

- **`/c-worktree` branch-deletion guidance covers the HEAD-anchored merged-check.** `git branch -d` can refuse after a clean ff/merge-commit merge when the current HEAD doesn't contain the target's new commits; `references/merging.md` and the cleanup phase now document the briefly-check-out-the-target fix (and that this is not a `-D` case). Found during the worktree-unification validation walk.

## v0.7.0 (2026-06-09)

Worktree unification: one config-driven git-worktree lifecycle, shared by the new interactive `/c-worktree` utility command and `/c-execute`'s parallel lanes.

### Added

- **`/c-worktree` skill** (`skills/c-worktree/SKILL.md` + `skills/c-worktree/references/merging.md`): the interactive git-worktree lifecycle as a standalone utility command, not a pipeline stage. Create (base selection asks, never assumes; the base is recorded as `git config branch.<branch>.parent`), optional dev server, lock-guarded merge back (all interaction happens before the lock; merge-type menu from `references/merging.md`), cleanup (dev server killed by the recorded `devPort`, never an assumed port), and a config-gated deploy guard that refuses and explains but never deploys. The generic core works in any git repo with no `worktree:` config at all.
- **Top-level `worktree:` config section** (`config_version` 3 → 4): `dir` and `integrate` (relocated from `execute.worktree_dir` / `execute.integrate`), `merge_lock` (default `true`), `lock_stale_threshold` (default `600` seconds), and five optional shell-command hooks (`provision`, `port_assign`, `port_release`, `dev_server`, `deploy_guard`) with a pinned execution contract (exported `WT_PATH` / `MAIN_ROOT` / `BRANCH` / `DEV_PORT` env, per-hook cwd, stdout semantics, per-hook failure semantics). A `null` hook means that lifecycle phase does not exist.
- **Shared merge lock** (`scripts/merge-lock.sh` + `scripts/test-merge-lock.sh`): a repo-global lock in the git common dir, acquired by both `/c-worktree` merges and `/c-execute` merge-on-land, so an untracked concurrent merge into the same integration branch serializes instead of colliding. On by default; a stale lock is surfaced with the holder's branch, worktree path, and age, and is never stolen automatically.

### Changed

- **`/c-execute` merge-on-land acquires the shared merge lock** (gated by `worktree.merge_lock`), with WAITING-poll and stale-quiesce paths. Lane formation, the DAG, the `Touches:` guard, and the two-stage review model are unchanged.
- **The `config_version` 3 → 4 migration is a value-move, not a plain insert.** `execute.worktree_dir` / `execute.integrate` relocate to `worktree.dir` / `worktree.integrate`, and customized legacy values are carried across so an inserted default can never shadow them. Skills read the new keys with a one-release fallback to the legacy `execute.*` keys; the migrator never deletes the legacy keys, and its console message advises removing them manually.
- **Docs site**: new `/c-worktree` reference page; the config reference gains the `worktree` section (including the hook execution contract) and drops the relocated `execute.*` rows behind a fallback note; the parallelism concept page points at `worktree.integrate` and notes the shared lock; install-page command counts move nine → ten with a note that the tenth is a utility, not a pipeline stage.

### Why

Two unrelated worktree systems existed side by side: `/c-execute`'s autonomous lane worktrees (config-driven, shipped in the plugin) and a user-global interactive `/wt` skill (full lifecycle with dev server and deploy guard, repo specifics hardcoded in prose, never published). Unifying them yields one config-driven lifecycle core: the interactive flow ships in the plugin as `/c-worktree`, repo-specific behavior moves into the `worktree.hooks.*` config, and the shared merge lock lets a human-driven merge and an autonomous lane landing into the same branch serialize instead of colliding. The user-global `/wt` skill retires once behavior parity is confirmed.

## v0.6.0 (2026-05-29)

Parallelism amendment: lane = phase file. Fewer, fatter worktrees; chunkier authoring.

### Changed

- **`/c-execute` lane formation: greedy chain extension → lane = phase file.** The PM now forms one lane per phase file from the ready subset of its tasks (`eligible(F)` = ready ∩ disjoint-`Touches:` with in-flight). Internal `Depends:` order the implementer's steps inside the warm worktree; cross-file `Depends:` sequence lanes. Partial readiness emits a follow-up lane from the same file when blockers clear. The DAG, the `Touches:` guard, parallel reviewers, the worktree lifecycle, rebase-then-ff integration, quiesce-on-block, and the `merge-integrity` audit all stand unchanged. Supersedes the `2026-05-21-cadence-parallelism` design's greedy-chain-extension rule; the rest of that design stands.
- **`/c-plan` authoring stance: fewer, coherent phase files.** New `Phase file sizing` subsection in `skills/c-plan/SKILL.md` targets one substantive topic per file with 5–10+ tasks. Three anti-patterns documented (mixed-topic file, sprawling monolith, fragmented file). Writing-flow step 2 reframes from per-feature splitting to minimal coherent grouping. Self-review pass gains two detectors (fragmented-file across siblings; pairwise zero-`Reads:` within a file) that surface candidates to the user — never auto-merge or auto-split. Per-task contract (`Reads:`/`Touches:`/`Depends:`/`Steps`) is unchanged.

### Why

The v0.4.0 parallelism release introduced worktrees to expedite parallel work. In practice, the greedy chain-extension lane-formation rule produced singleton lanes on the common fan-out shape (a setup task, then a spread of independent siblings) — one worktree per fan-out task, the worktree spin-up cost dominating the saved parallelism. Users observed "1 task per worktree, which just makes it longer." This release replaces the chain-extension rule with `lane = phase file`: every ready task from one `0X-*.md` file batches into one warm worktree with one implementer and one review pass. The companion `/c-plan` stance change consolidates related work into fewer, larger phase files so each lane carries meaningful work.

## v0.5.1 (2026-05-27)

### Fixed

- **Config-migration hook now fires on every session-start source.** The `SessionStart` hook matched only `startup`, so sessions begun via `/clear`, `--resume` / `--continue`, or compaction never triggered migration — only a cold relaunch did. Removed the `matcher` so the hook runs on all sources (`startup` / `resume` / `clear` / `compact`). The migration script is idempotent and silent when the config is already current, so firing on every source is harmless.

## v0.5.0 (2026-05-27)

Reliability + validation-speed release: config updates that actually reach existing repos, and browser-driven post-deploy validation.

### Added

- **Deterministic config migration via a `SessionStart` hook** (`hooks/hooks.json` + `scripts/migrate-config.js`, zero-dependency Node). On every session it backfills missing default keys into a repo's `.cadence/config.yaml` (additive text-merge — preserves the user's values and comments), bumps `config_version`, and prints a one-line notice. Fail-safe: never throws to the hook, never writes on unparseable input, silent no-op when a repo has no `.cadence/config.yaml`.
- **Browser-automation for `/c-validate` Category B.** New flat `validate.browser_driver | browser_command | browser_env_preamble` config + shared spec (`skills/_shared/browser-validation.md`). `/c-validate` delegates a Category B item to the project's CLI test runner (Playwright default) when the item carries an optional `e2e:` reference, maps the exit code to the checkbox (failures route through existing failure handling), and falls back to manual otherwise. `/c-plan` authors `e2e:` refs; `/c-execute` surfaces a one-line runner recommendation when a plan has `e2e:` steps but no runner is configured. Credential-agnostic — secrets stay in env / the project's harness, never in committed config.
- **`skills/_shared/progress-checkpoint.md`** — shared invariant: `/c-execute` and `/c-validate` flush completed checkboxes to disk before any pause (question, manual step, failure stop, block), so progress survives a context loss.

### Changed

- **Per-skill config-migration pre-flight removed** from `/c-brainstorm`, `/c-design`, `/c-plan`, `/c-execute`, `/c-validate` — the `SessionStart` hook now owns migration. `/c-brainstorm`'s scaffold derives `config_version` and the key set from defaults instead of hardcoding them; `skills/_shared/config-migration.md` is reduced to a pointer stub.
- **`config_version` 2 → 3** — adds the `validate.browser_*` keys, delivered to existing repos by the new migration hook.

### Why

Config migration was silently broken — the routine compared against a bare relative path that resolved from the user's working directory, not the plugin root, so it never found the defaults and never ran. Any new setting Cadence shipped therefore never reached existing repos. Fixing it first unblocked the browser-validation feature, whose new keys ride the now-working migration (and are flat, not nested, so the migration backfills them cleanly). Both features were designed, planned, and executed end-to-end with Cadence itself; completion audits passed clean.

## v0.4.0 (2026-05-22)

Parallelism release — two halves of one initiative: faster execution and faster, less-fragmented authoring.

### Added

- **DAG-scheduled parallel execution in `/c-execute`.** The PM builds a dependency DAG from each task's `Depends:` edges and runs independent **lanes** concurrently, each in its own git worktree, merging each lane back the moment it lands (rebase-then-fast-forward by default). Replaces the old "walk phase files in order, one task at a time" model. Concurrency capped by `execute.max_parallel` (default 4); reviewers run on top, uncapped.
- **`Reads:` / `Touches:` / `Depends:` task contract.** Tasks now declare context files (`Reads:`), written files (`Touches:`), and dependency edges (`Depends:`). `Touches:` drives a hard file-conflict guard: two lanes co-schedule only when their `Touches:` sets are disjoint.
- **Parallel two-stage review.** `cadence-spec-reviewer` and `cadence-code-reviewer` now run concurrently over a lane's cumulative diff (spec still wins on conflict).
- **Self-managed worktree lifecycle** (`skills/_shared/worktree-lifecycle.md`) — Cadence drives `git worktree` itself; no runtime dependency on external skills. One-time pre-flight confirmation before the first worktree; quiesce-on-block; resume prunes stale lane worktrees.
- **`merge-integrity` audit** in the completion-gate roster — confirms no leftover lane worktrees/branches, no stray commits, no conflict residue before a plan flips to `implemented`.
- **Parallel doc generation + `cadence-doc-consistency` sweep agent.** `/c-design` (all-at-once mode) and `/c-plan` fan out one generator agent per child doc, then a sweep agent reconciles trivial wording and surfaces substantive cross-doc contradictions to the user.
- **`/c-design` generation-mode toggle** — all-at-once (default) vs one-by-one.
- **Versioned config + migration** (`config_version`, `skills/_shared/config-migration.md`). New keys: `execute.parallel`, `execute.worktree_dir`, `execute.worktree_confirm`, `execute.integrate`, `authoring.max_parallel`, `authoring.design_mode`. On config drift, mechanical keys default silently with a notice; preference keys (`worktree_dir`) prompt once.
- **DAG-soundness lens** in `/c-check` and `/c-find-bugs` — flags two tasks that reference each other with no `Depends:` edge (the parallel-execution hazard the `Touches:` guard can't catch) and `Depends:` cycles.

### Changed

- **One design → one plan.** `/c-plan` always produces a single plan folder with phase docs; multi-plan splitting and the `linked_plans:` array are retired in favor of singular `linked_plan:`. `/c-validate` drops its sibling-plan graph and completes a design when its one plan completes.
- **Plan task format migration.** `Files:` / `Parallel:` are replaced by `Reads:` / `Touches:` / `Depends:`. Existing plans still run unchanged via a legacy sequential fallback (`/c-execute` detects format per-plan); set `execute.parallel: false` to force sequential.
- **`cadence-implementer` is write-restricted to its `Touches:` list** — writing outside it returns `BLOCKED`, so the concurrency guard is trustworthy.
- **`/c-plan` always batches doc generation; tighter task blocks.** `templates/`, `_shared/frontmatter.md`, `_shared/obsidian-format.md`, and the `hello-cadence` example were migrated to the new format.

### Why

`/c-execute` was over-serialized — every task ran a fresh implementer then two sequential reviewers, and no phase started until the previous one fully landed. Authoring mirrored the problem: child docs written one at a time, and a single design fanning out into multiple linked plans that needed sibling-graph bookkeeping. This release parallelizes both, isolates concurrent writers in worktrees with a conflict guard, and consolidates to one-design-one-plan. Designed and built with Cadence itself (on the legacy sequential path), then audited clean.

## v0.3.2 (2026-05-19)

### Fixed

- **`AskUserQuestion` calls were skipping the `(Recommended)` pick and plain-English framing — especially on triage/exploration menus.** Observed in `/c-brainstorm` thought-partner mode: questions like *"What next?"* / *"which thread first?"* presented bare option lists with no recommendation and no top-level summary of what was being decided. The rule existed in `skills/_shared/ask-user-question.md`, but (a) it was framed only around trade-off decisions, so navigation menus read as exempt, (b) it never said the recommended option must be listed first, and (c) it lived in a referenced file that isn't auto-loaded into context at skill runtime, so the model rarely saw it.

### Changed

- **`skills/_shared/ask-user-question.md`:** recommendation is now required even for "which should we look at first?" triage/exploration menus ("your call" is a non-answer); the `(Recommended)` option must be **listed first**; triage menus added to the "When this rule applies" list; yes/no gates list the recommended answer first.
- **Inlined a self-contained "Hard gate" block into all six interactive skills** (`c-brainstorm`, `c-check`, `c-find-bugs`, `c-execute`, `c-audit`, `c-explain`) instead of relying on the soft cross-reference. Each states the three non-negotiable checks (plain-English lead, one `(Recommended)` listed first, per-option trade-off) directly in the `SKILL.md` so the rule is in context at runtime. `/c-brainstorm` carries the fullest version near the top since its conversational flow is the highest drift risk.

### Why

A user reported that cleanup brainstorming (and likely other skills) presented items to consider without surfacing which one to pick first, and without a top-of-question summary to orient by. Soft prose references weren't enough; the fix is a prominent, in-context hard gate.

## v0.3.1 (2026-05-18)

### Fixed

- **`/c-execute` resume protocol was silently broken since v0.1.0.** The framework specified that the PM checks off plan-file steps after both reviews pass, and the resume protocol declared *"plan file's checkbox state is the only source of truth"* — but `/c-execute`'s PM-responsibilities list never told the PM to actually edit the plan file. As a result, no task was ever marked `- [x]`, re-invoking `/c-execute` always started from Task 1.1, and the completion-time audit gate (which checks for `- [x]`) could never let a plan flip to `implemented`.

### Added

- **`## Marking task complete` section in `skills/c-execute/SKILL.md`.** Explicit, mandatory step: after spec ✓ + code ✓ + commit-in-`git log` + Invariant 3 grep clean, the PM edits the phase file to flip every `- [ ]` step under `### Task N.M` to `- [x]`. In-file parallel tasks update checkboxes as each lands, not in a batch.
- **Two-stream commit model in the `## Commits` section.** Code commits remain per-task (driven by the implementer's last step). Plan-file edits (checkbox flips + final status flip) accumulate as dirty working-tree state during execution and commit ONCE at the end, after the audit gate passes — message default `chore: mark plan implemented`. Per-task plan-file commits are forbidden; they double commit count without adding information the working tree doesn't already carry.
- **Resume-protocol clarification:** dirty tree with ONLY plan-file edits on the plan being resumed is expected mid-execution state; the PM continues. Any other dirty files (code, tests, other plans) still surface and stop. Mirrored in `designs/2026-05-17-cadence/04-execute.md`.

### Why

Surfaced when a user noticed `/c-execute` left every plan task at `- [ ]` after running, breaking the resume contract entirely. The fix is a documentation gap in the skill spec, not a logic change — the PM behavior described elsewhere in the doc was simply never linked to a concrete action.

### Compatibility

- No breaking changes. Skill names, agent names, config keys, frontmatter contracts, and the `/c-audit` dispatch path are all unchanged.
- Plans created or resumed under v0.3.1 will now correctly mark steps complete and resume from the first unchecked task.
- Plans previously stuck at every-step-unchecked under v0.1.0–v0.3.0 will continue to start from Task 1.1 on `/c-execute` re-invocation. To recover an in-flight plan, either manually check off the steps for tasks whose commits are visible in `git log`, or use `--restart` and re-run from scratch.

## v0.3.0 (2026-05-18)

### Added

- **`/c-explain`** — interactive discussion of an existing design or plan. Opens with a one-screen orientation (section list + plain-English summaries + grounded example questions), then drops into open user-driven Q&A. Answers lead with plain English and cite both design sections and code locations when implementation comes up. Doc gaps trigger an investigation chain (design → code → git → related designs); unresolved gaps surface as `[INFERRED]` with the inference chain shown. Artifact-free by default; on exit offers to save a future note or append a Q&A appendix to the design.
  - Targets: design folder, plan folder, single child doc, or sub-section anchor (`<path>#<heading>`).
  - `--any` flag bypasses the Cadence-managed-location structure check for imported / external docs.
  - Distinct from sister diagnostics: `/c-check` reviews substance, `/c-find-bugs` enumerates defects, `/c-explain` explains. The skill redirects to its siblings when the user's question crosses into critique or defect-hunting.

### Changed

- README and skill count updates: nine `/c-*` commands now (six core-flow + three diagnostic).
- **`/c-check` severity calibration.** Tightened the `Critical` tier from "would prevent the design from being implementable or the plan from executing correctly" to "the doc cannot move forward as written; user must stop and resolve before approval or execution." Added explicit examples per tier and a sub-agent heuristic ("if a thoughtful developer could finish the task by picking one interpretation and noting the choice in the PR, it's Important, not Critical"). The skill prompt now includes a "default to Important when uncertain" rule that flows into every sub-agent dispatch, so cross-doc inconsistencies no longer drift into Critical by default.
- **`/c-check` apply-mode entry question.** Replaced three options (walk-critical-only / walk-all / exit) with four: *walk one at a time*, *walk Critical, auto-apply Important + Minor*, *auto-apply everything*, *exit*. Auto-apply uses the report's Fix direction for one-liner fixes and silently picks the `(Recommended)` option for direction-style fixes; prints a per-finding audit line and a batch rollup at the end so the user can spot-check the work.

### Why (c-check changes)

Feedback after running `/c-check` on a real multi-doc design: too many findings landed in the Critical tier (cross-doc inconsistencies a developer could resolve mid-build were flagged as blocking), and the only post-report options were one-at-a-time walks of 20+ findings. Calibration tightening keeps Critical scarce and meaningful; batch apply makes the apply-mode useful on the long tail of clearly-actionable findings without forcing per-finding prompts.

### Compatibility

- No breaking changes. All shipped guarantees from v0.1.0 and v0.2.0 remain.
- Existing eight skills unchanged in invocation contract; `/c-check` behavioral changes are visible inside the report (fewer Critical-tier items) and in the apply-mode entry question (four options instead of three).

## v0.2.0 (2026-05-18)

### Added

- **Thought-partner mode in `/c-brainstorm`.** Brainstorming now runs in one of two modes: thought-partner (exploratory Q&A, no artifact required, ends when the user is satisfied) or design-brainstorm (unchanged — converges on a `00-overview.md` stub). Mode detection is automatic from invocation phrasing; `--explore` and `--design` flags force a mode; the user can switch modes mid-session.
- **`skills/_shared/ask-user-question.md`.** Canonical spec for question text and option formatting whenever `AskUserQuestion` is the primary decision surface. Requires plain-English framing of what's being decided, a progress line when walking a list, exactly one `(Recommended)` option per question, and a one-sentence trade-off in each option's description. Includes a bad→good worked example.

### Changed

- **`/c-check` apply-mode walk.** Per-finding questions now require a rolling progress line (`Finding 14/17 — 8 applied, 5 skipped so far`), a plain-English TL;DR of what's wrong and why it matters, and an explicit two-question pattern (Apply/Skip/Mark-as-decided, then a concrete-options sub-question when the fix is a direction). Bare technical labels no longer suffice as question text.
- **`/c-find-bugs` fix-mode walk.** Same plain-English + progress-line + `(Recommended)` requirement applied to per-defect questions.
- **`/c-execute` drift handling and `/c-audit` failure response paths.** Both now reference the shared `AskUserQuestion` spec; question text must include enough context to decide without scrolling back through the conversation.

### Why

After a `/c-check` apply-mode walk on a large design (~50 findings), the user reported losing context by question 14 — the bare option labels and section cites weren't enough to decide without scrolling. This release codifies the rule that decision-surface questions must be self-contained.

### Compatibility

- No breaking changes. All shipped guarantees from v0.1.0 (skill names, agent names, config keys, frontmatter contracts) remain.
- Existing `/c-brainstorm <topic>` invocations still work; mode detection picks design-brainstorm for design-flavored phrasing, preserving prior behavior.

## v0.1.0 (2026-05-17)

Initial release. Bootstrap shipped via `superpowers:writing-plans` and `superpowers:subagent-driven-development` across five sibling plans:

1. **Foundation** — `LICENSE`, `.gitignore`, `.claude-plugin/{plugin,marketplace}.json`, `defaults/config.default.yaml`, `templates/design/*` (5 files), `templates/plan/*` (6 files), `README.md` skeleton.
2. **Agents** — `cadence-implementer`, `cadence-spec-reviewer`, `cadence-code-reviewer`, `cadence-completion-auditor` (orchestrator + audit-prompt library).
3. **Core-flow skills** — `/c-brainstorm`, `/c-design`, `/c-plan`, `/c-execute`, `/c-audit`, `/c-validate`, plus `skills/_shared/{frontmatter,obsidian-format}.md`.
4. **Diagnostic skills** — `/c-check`, `/c-find-bugs`.
5. **Polish** — `examples/hello-cadence/` (complete worked design + plan), finalized README, `CONTRIBUTING.md`, this file.

### Shipped guarantees

- The eight `/c-*` skill names are part of the v0.1 contract. Future releases will not rename them without a deprecation cycle.
- The four agent names (`cadence-implementer`, `cadence-spec-reviewer`, `cadence-code-reviewer`, `cadence-completion-auditor`) are part of the v0.1 contract.
- The plugin defaults in `defaults/config.default.yaml` are stable; future releases may add keys but won't remove or rename existing ones.
- Bidirectional linkage (`linked_design:` on plan, `linked_plans:` on design, `base_sha:` on plan) is the canonical contract for status propagation. Future releases will not change the frontmatter keys without migration.

### Known v0.1 limitations

- **`build-validator` ships unconfigured** — `audits.build_validator.command: null` by default. Repos must set it (or remove `build-validator` from `audits.default`) before `/c-execute` will pass the audit gate. This is deliberate (explicit-choice posture).
- **No CLAUDE.md migration yet** — Cadence v0.1 coexists with existing brainstorming/planning conventions in user CLAUDE.md files. CLAUDE.md cleanup is deferred until post-soak (≥3 real designs through Cadence to `completed` + subjective user confidence).
- **No hook integration** — Cadence v0.1 is hook-free; future versions may add hooks for branch protection, automatic `/c-check` on design saves, etc.
- **No PR creation skill** — Cadence v0.1 doesn't open PRs. Users land commits and create PRs manually via `gh pr create` or equivalent.

### Deferred for future versions

- CLAUDE.md cleanup migration (per [`docs/designs/2026-05-17-cadence/10-migration.md`](https://github.com/sentasity/cadence) in the source repo, if you cloned the design folder locally).
- TypeScript-native plan format (current is Python-flavored).
- PR-creation skill.
- Cost telemetry (track tokens per `/c-execute` run).
- Multi-repo plans (one plan spanning multiple repos).

### Compatibility

- Requires Claude Code (no other runtime).
- Requires the user's repos to be git repos.
- Requires Python 3 + PyYAML available in the user's environment for default-config validation (most installs have these).
