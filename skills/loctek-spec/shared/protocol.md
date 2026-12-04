# Loctek `.changes` Protocol

Loctek skills share one project-local protocol. The point is to preserve semantic intent across issue planning, commit, merge, and test phases without turning small-team development into heavy process.

## Operating Mode

Default to lightweight governance:

- Automate routine steps.
- Ask the user only when confidence is low or the operation is risky.
- Record uncertainty instead of blocking normal development.
- Block only dangerous commits, permission problems, unresolved conflicts, or merge decisions that could drop behavior.
- Keep merge strict: read intents/issues/work reports before resolving conflicts.

## OpenSpec Compatibility

If the project also uses OpenSpec, treat it as a parallel source of truth rather than a competing workflow:

- Read `openspec/specs/` as the system behavior baseline.
- Read active `openspec/changes/<change>/proposal.md`, `design.md`, `tasks.md`, and `specs/` as additional context for the current change.
- Do not read `openspec/changes/archive/` by default.
- Do not mirror or overwrite OpenSpec artifacts when working with Loctek records.
- Use OpenSpec to understand product/spec intent; use Loctek `.changes` to preserve developer intent across issue, work, commit, test, and merge.

## Directory

```text
.changes/
  config.yml
  issues/
  work-reports/
  intents/
  merge-reports/
  test-reports/
  qa/
    req-analysis/
    blackbox/
    whitebox/
    exec/
    knowledge/          # long-lived project QA knowledge; never archived with issues
  pr/
  session-notes/
  personal/  # 逐条归属的个人复盘来源，长期保留
  archive/
  adr/
  releases/
```

## Required Fields

### Issue

Feature issue:

```markdown
---
type: issue
id: ISSUE-001
issue_kind: feature
status: draft
risk: medium
acceptance_mode: code
---

# 标题

## 背景
## 目标
## 非目标
## 验收标准
## 必须保留的行为
## 影响范围
## 预计改动区域
## 风险点
## 测试计划
## 回滚考虑
## 拆分方案
```

Bug issue:

```markdown
---
type: issue
id: ISSUE-002
issue_kind: bug
status: draft
risk: medium
acceptance_mode: code
---

# 标题

## 现象
## 期望行为
## 复现信息
## 已知事实
## 初始假设
## 排查计划
## 修复边界
## 验收标准
## 必须保留的行为
## 回归测试计划
## 需要补充的信息
## 回滚考虑
```

### Acceptance and retest

New issues use `acceptance_mode: code`, `browser`, or `computer`. Use numbered checkboxes `AC-01: …` under `## 验收标准` and `KEEP-01: …` under `## 必须保留的行为`; use `无` if no existing behavior requires protection. Keep IDs stable while work is in progress. Legacy issues without the new field remain valid.

`loctek-test` owns the verdict. Its report links the issue via `issue: ISSUE-001`, records `tested_version`, and uses the `## 逐项验收` table `条目 | 方式 | 结果 | 实际结果与证据`. The result and `verdict` values are `pass`, `fail`, `blocked`, or `not_run`; `status: complete` indicates the report is written. Commit may record progress. Closing an issue requires checked items and `acceptance_report: .changes/test-reports/<report>.md`, pointing to a complete, passing report with a matching mode and evidence for each item. The validator checks record structure; judging whether an observation proves the behavior remains part of acceptance and review.

In `browser` or `computer` mode, exercise the actual interface in an authorized local or test environment using the host's interaction tools. If unavailable, report `blocked`; additional code tests cannot replace required interaction. Preserve the original failed evidence and rerun the same scenario after a fix on the new version. Keep failures of the current acceptance criteria in the active issue; file unrelated defects separately under the project's reflux rules.

Before closing, keep a regression test for concrete failures where practical. Promote lessons that affect multiple tasks to `.changes/qa/knowledge/` with scope, trigger, reusable check, and evidence, or use an ADR for an architecture decision. Work and QA read the relevant knowledge before planning; no knowledge entry is required when there is nothing reusable to add.

### Commit Intent

```markdown
---
type: intent
branch: feature/example
created_at: 2026-07-07T00:00:00Z
status: draft
---

# Change Intent

## 为什么改
## 改了什么
## 涉及文件
## 必须保留的行为
## 验证方式
## 风险点
## 关联 Issue
```

### Work Report

```markdown
---
type: work-report
issue: ISSUE-001
branch: feature/example
status: draft
---

# Work Report

## Issue
## Understanding
## Investigation
## Implementation
## Acceptance Criteria
## Tests
## Files Changed
## Behavior Preserved
## Bug Details
## Follow-ups
```

### Session Note

```markdown
---
type: session-note
branch: feature/example
issues:
  - ISSUE-001
created_at: 2026-07-07T00:00:00Z
---

# Session Note

## 用户关键决策
## 实现思路
## 放弃方案
## 合并时必须保留
## 关联文件
```

### Merge Report

```markdown
---
type: merge-report
current_branch: feature/example
target_branch: main
status: draft
---

# Merge Report

## 合并目标
## 当前分支必须保留
## 目标分支必须保留
## 共同修改文件
## 潜在语义冲突
## 待确认的冲突取舍
## 冲突解决记录
## 合并后验证清单
## 剩余风险
## 归档建议
```

### Test Report

```markdown
---
type: test-report
branch: feature/example
status: draft
---

# Test Report

## 影响分析
## 必跑测试
## 已运行测试
## 未运行测试
## 手工验证
## 回归风险
```

### QA Artifacts (test design suite)

Skills `loctek-test-req`, `loctek-test-case`, `loctek-test-review`, and `loctek-test-run` write QA artifacts under `.changes/qa/`. All of them share one frontmatter rule: `branch` and `issue` (or `null`) are required so archive can pick them up with their issue.

| Artifact | type | Directory | Producer |
| :--- | :--- | :--- | :--- |
| Requirement test analysis | `qa-req-analysis` | `qa/req-analysis/` | loctek-test-req |
| Black-box case set | `qa-case-set` | `qa/blackbox/` | loctek-test-case |
| White-box walkthrough report | `qa-review-report` | `qa/whitebox/` | loctek-test-review |
| Case execution report | `qa-exec-report` | `qa/exec/` | loctek-test-run |

```markdown
---
type: qa-case-set
branch: feature/example
issue: ISSUE-001
status: complete
---
```

QA-specific rules:

- `qa/req-analysis/` REQ baselines are the shared denominator for case coverage and the consistency baseline for white-box review. Confirm with the user before downstream skills consume them.
- `qa/knowledge/` (or `docs/qa/`) holds long-lived project knowledge such as historical bug lists. It is not per-issue evidence: never archive it with an issue, never overwrite it during archive.
- Findings that fail the current issue stay in that issue and require retest. Offer high-risk independent findings for bug reflux; generate a linked `issue_kind: bug` record after user confirmation and record its ID in the QA artifact.
- Case sets must pass their deterministic validation script before delivery; scripted execution must pass its step anchor check before running. Interactive execution records what the assistant actually did and observed.

## Rules

- Prefer many small records over one shared file that causes conflicts.
- Never overwrite existing `.changes` records without explicit user approval.
- Treat `.changes` records as evidence, not truth. Verify against code, tests, PRs, and issues.
- `.changes` and `tools/loctek` must be writable by the normal development user. If they are root-owned, run `sudo chown -R "$(id -u):$(id -g)" .changes tools/loctek` before commit.
- Issue skills must classify each issue as `issue_kind: feature` or `issue_kind: bug` before splitting work.
- Bug issues must stay focused on symptoms, reproduction, hypotheses, fix boundary, and regression tests. Do not expand them into broad module optimization unless the user explicitly asks.
- Work skills should infer the related issue when confidence is high; ask only when multiple plausible issues exist.
- Project-level AI instructions should record important user decisions into `.changes/session-notes/` when no work report is being updated. Do not read raw AI tool chat databases, and do not store secrets or full transcripts.
- Commit skills should read relevant active session notes and include their key decisions in intent. Treat notes as hints to verify against code.
- Commit skills default to committing safe related changes. They must use explicit `git add -- <files>`, never `git add .`, and must not push. Multiple issues are allowed when the intent explains why they belong together.
- Merge skills must read relevant issue, intent, work report, PR, and session note records before resolving conflicts. If a resolution would discard one side’s changes or cannot establish that both behaviors survive, show a decision table with both changes, original decisions and sources, options and effects, and the recommendation. Wait for the user’s selection before applying the trade-off. Record the selection and verification in the merge report.
- Test skills should run focused checks. High-risk changes need stronger validation; ordinary changes may record a clear "not run" reason.
- Active directories are current context. `.changes/archive/` is historical context and should not be read by default.
- Archive records automatically only when the issue/branch match is high confidence and the work is complete. If uncertain, leave records active and write an explicit manual archive command.
- Archive failures must not block a successful merge or test pass; record the reason and the command to retry.
- When OpenSpec is present, its active change folders and main specs should be read alongside active Loctek records. Keep the two systems separate: OpenSpec for spec evolution, Loctek for execution intent and merge safety.

## 个人复盘来源 v1

团队文档继续记录实施与验收事实；个人记录关联具体条目，不以整份文档的作者推断所有决定的归属。格式和示例以初始化资产 [personal-readme.md](../loctek-init/assets/personal-readme.md) 为准，安装后位于 `.changes/personal/README.md`。独立安装的 skill 无需依赖本文件，项目没有新工具时可先在当前报告写归属字段。

- 每条区分记录者、参与者、提出者和决策人。Git 配置/历史只提供记录者线索；不能据此自动重建旧文档的个人决策。多人记录拆成条目，未知保留未知。
- 保留原话、确认状态、来源/修订、任务上下文和实际结果。用户确认需要具体原话及来源，AI 建议单列。助手报告、待验证、实测通过和失败分别保存；未知发生时间不补造。
- 原提示词与 AI 改写分开。改写结合当时目标、前后文、排查原因与验证证据，说明适用条件；短指令不自动视为差提示词，缺证据不归责于个人。
- `record-personal.mjs` 写入不可覆盖的新 Markdown 文件并检查引用与归属字段的一致性；更正以 supersedes 关联旧记录。校验不能核实原话真实性或代替实际验收。
- `.changes/personal/` 长期保留；常规上下文仅按关联读取。不要收集密钥、整段聊天或读取私有会话数据库。自动采集/每日复盘须由消费端实现，不能宣称仅靠此目录就已完成。
