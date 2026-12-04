# .changes

This directory stores machine-readable context for AI-assisted development.

Use it to preserve intent:

- `issues/`: feature breakdown and acceptance criteria.
- `work-reports/`: implementation, debugging, and acceptance-criteria progress for one issue.
- `intents/`: per-commit or per-change intent records.
- `merge-reports/`: merge/rebase conflict reports.
- `test-reports/`: risk-based test plans and results.
- `qa/`: test design suite artifacts.
  - `qa/req-analysis/`: test-oriented requirement analysis and REQ baselines.
  - `qa/blackbox/`: black-box test case sets with coverage reports.
  - `qa/whitebox/`: white-box walkthrough reports.
  - `qa/exec/`: interactive or scripted execution reports and evidence.
  - `qa/knowledge/`: long-lived project QA knowledge (historical bug lists, DB notes). Never archived with issues.
- `pr/`: PR body drafts.
- `personal/`: attributed, contextual review sources; see `personal/README.md`. Recorder identity is not decision ownership. Never archived with issues.
- `session-notes/`: lightweight AI session decisions, implementation reasoning, rejected approaches, and merge-preserve notes.
- `archive/`: completed Loctek records moved out of active context.
- `adr/`: architecture decisions.
- `releases/`: release notes and rollback plans.

Do not keep one shared mutable file for all changes. Prefer one small file per issue, change, merge, or test run.

Issues that declare `acceptance_mode` link a passing `acceptance_report` before closing. `node tools/loctek/validate-acceptance.mjs` checks the link and required results; it does not run product tests.

Normal AI work should read active directories only. Do not read `archive/` unless tracing historical decisions.

## OpenSpec Compatibility

If this project also uses OpenSpec, treat it as a sibling workflow:

- Read `openspec/specs/` as the behavior baseline.
- Read active `openspec/changes/<change>/proposal.md`, `design.md`, `tasks.md`, and `specs/` as supplemental context.
- Do not read `openspec/changes/archive/` by default.
- Do not copy OpenSpec content into `.changes/`; keep the two systems separate.

## Session Notes

When an AI tool is not actively updating a work report, record important user decisions in:

```text
.changes/session-notes/YYYY-MM-DD-<branch-or-topic>.md
```

Keep notes short:

- user decision
- implementation reasoning
- rejected alternatives
- behavior that must be preserved during merge
- related issue or branch

Never store secrets, credentials, private customer data, or long raw transcripts.

## Archive

After an issue is complete or a branch is merged, dry-run archive first:

```bash
node tools/loctek/archive.mjs . --issue ISSUE-001 --dry-run
node tools/loctek/archive.mjs . --branch feature/example --dry-run
node tools/loctek/archive.mjs . --from-merge-report .changes/merge-reports/report.md --dry-run
```

If the dry-run result only includes completed work, run the same command without `--dry-run`.

If records are mixed or uncertain, do not auto archive. Leave a clear manual command in the merge or test report.

If Loctek records appear deleted after commit, check ownership first:

```bash
node tools/loctek/check-permissions.mjs
sudo chown -R "$(id -u):$(id -g)" .changes tools/loctek
```
