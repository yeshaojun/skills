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
docs/project/          # 给人看的独立文档目录（可在 .changes/config.yml 的 human_docs.directory 修改）
  GOALS.md             # 项目目标真源（人/AI 维护）
  PROGRESS.md          # 项目进度视图（由 sync-docs.mjs 自动汇总，兼容有/无 issue 提交）
  DECISIONS.md         # 项目决策录（从 .changes/adr/ 自动汇总，仅问题+决策方案）
  PITFALLS.md          # 共性问题与方案手册（从 .changes/qa/knowledge/ 自动汇总，仅问题+解决方案）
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

## 目标、进度、共性沉淀与轻量提交前检查 v1

为贴合“日常修 Bug / 性能优化直接与 AI 对话并高频使用 `loctek-commit` / `loctek-merge`，较少走 `loctek-issue`”的真实研发习惯，Loctek 提供**不依赖 issue** 的进度与知识沉淀闭环：

### 1. 人类可读文档（默认 `docs/project/`）

- `GOALS.md`：项目阶段目标的单一真源（使用 `### [G-01] 标题`），支持功能交付、架构演进、性能优化、Bug 治理等目标。目标以团队已有业务/架构规划为主干；冷启动时可由 AI 读取项目文档与近期提交反推草稿请用户确认；日常零散改动不强迫预建目标，同类计划外提交连续出现（2~3 次）时再提示升格为独立目标。
- `PROGRESS.md`：由 `node tools/loctek/sync-docs.mjs .` 自动汇总，按 `GOALS.md` 聚合两类来源——结构化 Issue（`.changes/issues/` 与 `.changes/archive/`）以及**无 Issue 的直提 Intent**（`.changes/intents/` 中带 `goals` / `progress_note` 的 commit）。人工备注区 `<!-- loctek:manual:start --> ... <!-- loctek:manual:end -->` 同步时保留。
- `DECISIONS.md`：从 `.changes/adr/` 自动提取，只呈现标题、**问题**、**决策方案**与来源链接，不包含排查步骤或实现细节。
- `PITFALLS.md`：从 `.changes/qa/knowledge/` 自动提取，只呈现标题、**问题**、**解决方案**与来源链接，不包含排查日志和 AI 检查细则。

### 2. 一源两用与双模式沉淀

- 源数据仍采用单条独立文件存放在 `.changes/adr/`（`DEC-*`）和 `.changes/qa/knowledge/`（`PIT-*`），永不随 issue 归档，避免多人协作单文件冲突。
- 每条记录通过 `node tools/loctek/record-knowledge.mjs` 创建与校验，frontmatter 携带 `paths`、`tags`、`check_level: work | commit | review | none` 与可选 `auto_rule` 供 AI 精准召回；正文包含 `## 问题`、`## 解决方案`（给人类文档提取）和 `## AI 检查点`（仅给 AI 检查用）。
- 沉淀不依赖 issue，可发生在四个节点：直接对话解决问题后（由项目级 AI 规则触发）、`loctek-commit`（高频兜底）、`loctek-merge`（冲突取舍拍板后）、`loctek-work` / `loctek-test-review` / `loctek-archive`。
- 交互策略由 `.changes/config.yml` 的 `knowledge.promotion_mode` 控制：
  - `hybrid`（默认）：用户已明确确认的决策、已验证的典型共性坑，由 AI 直接沉淀并同步人类文档，然后清晰告知用户；涉及全局强约束（如 `check_level: commit` / `auto_rule`）或边界模糊项，先给推荐草稿由用户确认后再写入。
  - `ask`：每次均先给推荐，用户确认后再写。
  - `auto`：达到准入门槛均由 AI 直接沉淀并告知。
- 一次性笔误或已完全由单测兜底的单点 Bug 不沉淀，避免文档稀释。

### 3. 提交前分层检查（L0 / L1 / L2）

- **L0 确定性脚本（每次 commit 必跑）**：危险文件拦截、`git diff --cached --check`，以及 `node tools/loctek/match-checks.mjs` 按 staged 文件路径匹配知识项并执行带 `auto_rule` 的快速正则检查。
- **L1 轻量白盒走查（commit 默认，`--fast` 可跳过）**：仅看 `git diff --cached`，按固定 5 项（空值与边界、逻辑与回归/`KEEP-*`、安全红线、明显性能/资源坑、L0 命中知识项）快速走查，并通过 `--review-note` 留痕；不读全文件、不生成白盒报告。命中高风险文件或大 diff（默认 >300 行）时自动提示收尾补跑 L2，不阻塞提交。可通过 `commit.preflight.require_review_note: true` 开启强留痕门控。
- **L2 完整白盒走查（按里程碑）**：在功能完成、提 PR 或合并后运行 `loctek-test-review`（含 `check_level: review` 知识项并落盘 `.changes/qa/whitebox/` 报告）。

### 4. 功能检查点与防静默回归（Feature Checkpoints `CHK-*`）

针对“无正式 PRD、A 做完某功能后 B 继续开发悄悄改坏细节但无异常报错”以及“同一个问题反复修改好几次”两类痛点，Loctek 引入长期保留的功能级检查清单 `.changes/qa/checkpoints/chk-NNN-*.md`（永不随 issue 归档）：

- **两种来源（验收即沉淀）**：
  1. `origin: feature`：A 完成并实测确认某功能后，直接把验证通过的接口返回字段、页面展示字段与关键交互固化为 `CHK-*`，无需提前写完整 PRD。
  2. `origin: recurring-bug`：同一模块/症状连续修复 ≥ 2 次的重复性问题，除沉淀 `PIT-*` 代码防护外，同时升格为端到端 `CHK-*` 回归底线。
- **四类原子检查点与页面样式核对规范**：
  - `[API]` 接口状态码与必返 JSON 字段（确定性断言，零误报）。
  - `[UI]` 页面可见文本、展示字段与状态值（DOM 确定性断言，不靠像素截图猜文本）。
  - `[ACTION]` 关键点击/输入 → 终态 Outcome（弹窗出现、数据刷新持久化、控制台 0 error、网络 0 5xx）。
  - `[STYLE]` 样式/布局/防遮挡/防溢出（**几何断言 + 基准截图语义比对，禁止死板像素 diff**）：
    - 优先用 `boundingBox()` / `scrollWidth <= clientWidth` / `getComputedStyle` 检查重叠、裁切与最小尺寸；
    - 对外观敏感的关键状态，由首次通过验收时保存元素/页面基准图至 `.changes/qa/checkpoints/baselines/chk-NNN-*.png`；回归时由 AI 视觉或人工对照基准图只核对排版结构、遮挡与字段完整，**忽略动态数字与时间戳**。
- **三层触发与契约演进**：
  - `commit`：`match-checks.mjs` 按 `paths` 自动召回受影响的 `CHK-*`，提醒后续开发者 B 不能误改 A 的细节；若 B 有意调整需求，须在同一提交更新 `CHK-*`（留痕可审）。
  - `pr`：仅运行本次改动 `paths` 命中的 `CHK-*`（优先跑已固化的确定性 Playwright `spec_file`；DOM 改名触发 `loctek-test-run` AI 自愈，真实字段/行为缺失则报红拦截）。
  - `release`：上线前全量执行所有 `active` 的 `CHK-*` 回归。
