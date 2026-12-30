# Agent-Independent Workflow Alignment and Implicit Issue Creation Approval

**Status:** Implemented · 30 December 2026. Tracking issue: [#170](https://github.com/bluewuxi/family-ledger/issues/170).
**Branch:** `task/agent-agnostic-workflow-and-issue-approval` from `main` at `307a3898eb4b5446e2f5b201c3c515948688fd1a`.
**Governing contracts:** [Project rules](../../AGENTS.md), [Project Workflow](../project-workflow.md), [Project Workflow Procedures](../operations/project-workflow-procedures.md), [Coding Environment](../operations/coding-environment.md), [Project Workflow Selection Design](../specs/2026-12-09-project-workflow-design.md), [Model-Agnostic Coding Environment Design](../specs/2026-12-01-model-agnostic-coding-environment-design.md), [Rules Cleanup Decisions](../decisions/rules-cleanup-decisions.md).

## Goal, scope and non-goals

**Goal.**
1. Make GitHub issue creation authority unambiguous across all maintained workflow rules: user approval of a finalized solution, design or implementation plan (whether agreed in conversation or in a formal document) directly authorizes checking existing issues and creating a missing tracking GitHub issue without asking a separate permission question, unless the user opts out.
2. Close remaining client-specific gaps by adding a client-agnostic `generic` mode (and default) to `coding:env doctor`, removing the optional OpenCode-only `.opencode/commands/ledger-*.md` shortcuts, and clarifying client-neutral boundaries in operations and design documentation.

**Benefit and maintenance cost.**
- Adding one `generic` readiness mode (sharing the existing 4-file prerequisite check) avoids a growing per-vendor enum while keeping `--client codex` and `--client opencode` backward-compatible.
- Removing the three optional `.opencode/commands/ledger-*.md` pointers eliminates redundant client-specific shortcut files because all clients share [Task shortcuts](../operations/project-workflow-procedures.md#task-shortcuts) through `ledger-workflow`, while keeping the safety validator in `scripts/coding-environment/config.ts` active if an optional adapter is ever reintroduced.
- Client-specific runtime hooks (such as Antigravity `hooks.json` or duplicate `.opencode/opencode.jsonc` rules) are intentionally excluded: each client owns its own host sandbox and tool-approval harness.

**Non-goals and boundaries.**
- Open-ended discussion, early drafting, unapproved proposals, preparing a proposed commit for review and ordinary implementation or finish alone still grant no issue creation or commit.
- Searching existing open issues first remains mandatory; editing, reopening or closing existing issues still requires separate authority.
- Solution, design or plan approval still grants no implementation, commit, push, integration or deployment authority.
- No application code, database schema, AWS/CI deployment gates or user-profile client configuration changes.

## Planned tasks

1. **Implicit GitHub issue creation approval (docs):**
   - Update `docs/project-workflow.md` (`Issue and branch checkpoints`), `AGENTS.md`, `README.md`, `docs/operations/project-workflow-procedures.md`, `docs/specs/2026-12-09-project-workflow-design.md` (synchronized Mermaid node and summary table), and `docs/decisions/rules-cleanup-decisions.md`.
2. **Client-agnostic `coding:env doctor` and shortcut removal (code + fixtures + audit):**
   - Add `'generic'` to `CodingClient` in `scripts/coding-environment/doctor.ts`, normalize omitted `--client` to `'generic'` in `scripts/coding-environment/arguments.ts`, export `executeCli` with a direct-execution guard in `scripts/coding-environment/cli.ts`, and preserve `codex` and `opencode`.
   - Remove `.opencode/commands/ledger-start.md`, `.opencode/commands/ledger-verify.md`, and `.opencode/commands/ledger-handoff.md`.
   - Add offline fixture coverage in `scripts/verify-coding-environment.ts` (effective `generic` default via `executeCli`, equivalence with explicit `--client generic`, invalid client rejection in `parseArguments`/`executeCli`/`inspectReadiness`, and external-tool probe isolation) and reconcile audited file hashes in `scripts/verification/registry-data.json`.
3. **Client-neutral documentation & evidence ownership alignment:**
   - Update `docs/operations/coding-environment.md`, `docs/specs/2026-12-01-model-agnostic-coding-environment-design.md`, and `docs/operations/project-workflow-procedures.md` (`Commit attribution`).
   - Separate implementation evidence from routine delivery status across `docs/project-workflow.md` (`Documentation maintenance`), `docs/operations/project-workflow-procedures.md` (`Finding release evidence`), `docs/specs/2026-12-09-project-workflow-design.md`, `docs/decisions/rules-cleanup-decisions.md`, and `docs/README.md`, preserving `docs/releases/` for consequential operational work and adopting user-confirmed Option A (authorized tracked/qualified delivery requests include appending one factual delivery-status comment to the existing tracking issue unless opted out, while existing-issue edits, reopening, closure, deployment, and PROD promotion remain independently governed).
   - Confirm repository-native skills under `.agents/skills/` remain consistent with no conflicting authorization language, and confirm the three dated 2026-12-16 historical files retain their historical links untouched.

## Acceptance criteria, verification and review

- All maintained workflow docs agree on implicit issue-creation authority upon finalized solution/design/plan approval while preserving discussion, draft, existing-issue mutation, implementation and delivery boundaries.
- `corepack pnpm coding:env -- doctor --json` and `--client generic --json` exit 0 in this repository and exit 2 when required shared guidance is missing; `--client codex` and `--client opencode` remain backward-compatible and invalid clients fail visibly.
- `.opencode/commands/ledger-*.md` files are removed with no broken links in maintained documentation.

**Verification commands (offline/local-fixture only):**
```powershell
corepack pnpm coding:env -- doctor --json
corepack pnpm coding:env -- doctor --client generic --json
corepack pnpm verify:checks -- run --check verify:docs --check verify:coding-environment --check verify:ci-policy --check verify:tooling-fixtures --check verify:input-evidence
corepack pnpm lint
corepack pnpm typecheck
corepack pnpm build
git diff --check
```

**Review & delivery boundaries:**
- Risk level **L2**: author review plus one whole-scope independent review covering authorization boundaries, doc consistency, coding-environment CLI/fixture changes and registry audit hashes.
- Implementation stops after validation, independent review and reporting; commit, push, TEST integration and PROD promotion remain separately authorized.

## Execution, validation and review results

- **Implementation:** Complete (local branch `task/agent-agnostic-workflow-and-issue-approval` from `main` at `307a3898eb4b5446e2f5b201c3c515948688fd1a`, including Issue #170 review follow-ups for CLI default-client regression coverage, `README.md` alignment, implementation-vs-delivery evidence ownership, and user-confirmed Option A delivery-status issue comment authorization).
- **Validation:** Passed (`coding:env -- doctor --json`, `coding:env -- doctor --client generic --json`, `verify:docs`, `verify:ci-policy`, `verify:coding-environment`, `verify:tooling-fixtures`, `verify:input-evidence`, `lint`, `typecheck`, `build`, `git diff --check`).
- **Independent review:** Approved (whole-scope L2 review across committed `1ad2397` and follow-up changes, plus focused L2 follow-up review for the Option A authorization amendment).
- **Delivery tracking:** [GitHub Issue #170](https://github.com/bluewuxi/family-ledger/issues/170).
- **Visual acceptance:** Not applicable (no UI code, layout, copy, interaction, or display behavior changed).
