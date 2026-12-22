# Cadence in local coding clients

Use the installed copy that supplied this skill. Treat all paths under skills, templates, defaults, scripts and agents as relative to the plugin root. Keep the working directory in the consumer project. In Claude Code use the supplied plugin root. In Codex resolve the absolute plugin root two directories above the loaded skill directory, then substitute that quoted path for `CLAUDE_PLUGIN_ROOT` wherever it appears. Use the same installation for the whole run. Always use the bundled config resolver and stop if it fails.

Use the client's available question and planning tools. If no question tool is present, ask in chat and wait. Slash commands refer to the corresponding installed skills. If a required connector, permission or skill is unavailable, say which step needs it and stop before that operation. Do not replace permission prompts or enable access.

## Worker roles

Claude uses the registered agents. In Codex, when the workflow calls for an authorized independent worker, load its instructions from the installed file below and give that worker the task, those instructions and the absolute plugin root. A role file cannot grant access or select another provider. Use only the intersection of its declared tools and the session's permissions. Use a separate read-only session for an audit. Never grant writes to a read-only reviewer. If the required restrictions cannot be enforced, stop before dispatch. Use an inline mode only when the selected workflow permits it. Never report a self-review as an independent check.

| Role | Instructions |
| --- | --- |
| Implementation | [Implementer](../../agents/cadence-implementer.md) |
| Lane review | [Reviewer](../../agents/cadence-reviewer.md) |
| Completion audit | [Completion auditor](../../agents/cadence-completion-auditor.md) |
| Documentation consistency | [Documentation reviewer](../../agents/cadence-doc-consistency.md) |

The SessionStart migration requires hook trust. If the hook has not run, confirm that the resolver accepts the project before proceeding. Use the host's project permissions and the normal worktree lock. Never substitute another checkout's configuration or deploy a change as part of setup.
