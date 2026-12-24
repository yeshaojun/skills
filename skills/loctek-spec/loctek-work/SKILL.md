---
name: loctek-work
description: 按已有 Loctek issue 开发功能、排查并修复 Bug、执行重构或继续未完工作。根据验收项和保留行为实施，记录进展并组织复验。
---

# Loctek Work

## 作用与机制

从 `.changes/issues/` 选出本次任务，按范围、验收项和必须保留的行为探索代码。功能任务逐步实现可观察的行为。Bug 任务先尝试复现，用证据缩小原因，再针对原因修改。

把实施步骤、关键决策、已验证和待验证的事项写入 `.changes/work-reports/`，供后续测试与提交使用。验收失败时回到同一任务修复并复验。必需验收和回归均通过后，在 issue 中关联测试报告，再标记完成。

## 个人复盘来源

开发中出现方案取舍、排查转折或值得复用的提示词时，在 work report 保留团队事实，再关联个人记录。不要因日常执行产生大量空记录。

- 每条分别写参与者、提出者、决策人及确认状态。记录者/提交者不等于决策人，AI 提案不等于用户已确认；未知归属标未知，不阻塞实现。
- 保留用户原话及来源、当时目标和必要前后文、备选方案与理由、根因证据和实测结果。对共享文档只引用本次相关条目，不把整份文档算作当前用户经历。
- 提示词原文与 AI 改写分别保存；先看上下文，短指令也可能已经足够。改写须说明适用问题和使用条件；只由 AI 宣称修复的结果标 reported，未验证标 pending，不能总结成已证实经验。
- 工具可用时，按 `.changes/personal/README.md` 构造输入，运行 `node tools/loctek/record-personal.mjs . --input <临时输入文件>`，把输出路径放进 work report，最后运行 `node tools/loctek/record-personal.mjs . --check`。更正时新增记录并用 supersedes 关联原记录；同一结论不重复建档。
- 工具未安装时，在 work report 记同样的归属、原话和来源，标记待补个人记录。不要读私有聊天库或为填字段编造身份和确认；临时输入和输出均不得包含秘密。

## 工作流

### 1. 选择 issue

优先从用户指定的 issue 文件开始：

```text
.changes/issues/<issue-id>-<slug>.md
```

如果用户没有指定，先自动推断：

- 分支名包含 issue id：高置信度，直接使用并说明原因。
- 最近创建或 `in_progress` 的 issue 与改动路径匹配：中置信度，给出推荐。
- 多个 issue 都可能相关：列出候选，让用户选择。

不要因为低风险的不确定性中断工作太久；无法确定时在 work report 写明“未关联 issue”并继续用户明确要求的排查/实现。

### 2. 读取上下文

读取：

```text
.changes/config.yml
.changes/issues/<selected>.md
.changes/adr/
.changes/intents/
.changes/session-notes/
.changes/test-reports/
```

如果项目存在 OpenSpec，还要读取：

```text
openspec/specs/
openspec/changes/<active-change>/
```

只读取与当前 issue 相关的上下文。按模块或症状检索 `.changes/qa/knowledge/`（若无则查 `docs/qa/`）、`.changes/qa/checkpoints/`（功能回归检查点）和 `.changes/adr/`；工具可用时直接运行：

```bash
node tools/loctek/match-checks.mjs . --files <预计改动路径> --level work
```

把命中的历史共性坑、决策约束与受保护的功能检查点（`CHK-*`）落实到本次实现和回归检查；无需遍历归档。

### 3. 建立工作记录

先生成 work report 骨架：

```bash
node "<skill-dir>/scripts/loctek-work.mjs" . ".changes/issues/<issue-file>.md"
```

输出：

```text
.changes/work-reports/<issue-id>-<date>.md
```

工作过程中持续更新它。

### 4. 探索代码

围绕 issue 的“目标、非目标、验收标准、影响范围、必须保留的行为”探索代码：

- 先用 `rg` 和目录结构找入口。
- 读取相关路由、service、schema、组件、测试。
- 查找现有模式，优先沿用项目已有风格。
- 如果是 bug，先找复现路径和可疑提交/模块。

不要一上来大范围改代码。

### 5. 制定实现或排查计划

动手前写一个短计划：

- 要改哪些模块。
- 为什么这样改。
- 哪些行为不能动。
- 每个 `AC-*` 和 `KEEP-*` 使用什么方式验收，怎样观察结果；按 issue 的 `acceptance_mode` 或用户本轮指定的方式执行。
- 需要补哪些测试。

如果发现 issue 本身拆错了、验收标准不清、需要产品/架构决策，优先在 work report 写明建议；只有会导致错误实现时才停止并回到 `loctek-issue` 更新 issue。

### 6. 执行

按 issue 的最小闭环完成工作：

- 新功能：实现一条可演示的端到端路径。
- Bug 修复：尽可能先记录原始案例的失败；修复后在同一场景复验，并补有价值的回归测试。无修复前基线时记录原因，仍须用原始条件或等效场景验收；缺少足以验证修复的证据就保持未完成。
- 重构：先保护现有行为，再做小步迁移。

不要把不属于当前 issue 的顺手优化塞进来。

### 7. 更新 work report

写清楚：

```markdown
## Issue
## Understanding
## Decision Log
## Investigation
## Implementation
## Acceptance Criteria
## Tests
## Files Changed
## Behavior Preserved
## Follow-ups
```

Decision Log 要沉淀：

- 用户关键决策：范围、取舍、产品口径、验收口径。
- 实现思路：为什么这样改。
- 放弃方案：考虑过但没有采用的方案。
- 合并时必须保留：后续 merge/rebase 不能丢的行为。

bug 还要写：

```markdown
## Reproduction
## Root Cause
## Fix
## Regression Test
```

### 8. 触发后续流程

完成实现后：

1. 用 `loctek-test` 对照每个编号验证；若指定 `browser` 或 `computer`，按 `loctek-test-run` 的交互方式实际操作并记录结果。Work report 链接验收报告即可，不复制证据表。
2. 当前验收项失败：保留失败证据，继续修复并在新版本重跑原失败条目和受影响的回归检查。独立缺陷才按问题回流规则另建 Bug issue；修复后用原报告的用例或步骤复验并回填新报告链接。
3. 只有必需条目全部通过才勾选验收和保留行为、标记 issue 完成，并在 issue frontmatter 写入 `acceptance_report` 指向通过的测试报告。有 `fail`、`blocked` 或 `not_run` 时，保留 issue 活跃并写明剩余工作。
4. 归档前判断是否需沉淀：
   - **共性坑与决策**：单例优先留回归测试；重复出现或可跨任务复用的共性问题与关键决策，按 `.changes/config.yml` 的 `knowledge.promotion_mode`（默认 `hybrid`）处理——已确认决策或已验证共性坑可直接调用 `node tools/loctek/record-knowledge.mjs . --kind decision|pitfall ...` 写入 `.changes/adr/` 或 `.changes/qa/knowledge/`（自动刷新 `docs/project/DECISIONS.md` / `PITFALLS.md`）并告知用户；涉及全局强检查规则或边界模糊项先给推荐请用户确认。已有规则或无新增经验时不建记录。
   - **功能回归检查点（`CHK-*`）**：当本轮交付了用户可见功能（含明确接口字段、页面展示、交互终态或样式要求）或修复了重复出现（≥ 2 次）的问题时，验收通过后主动给出一份 3~5 条 `[API]`/`[UI]`/`[ACTION]`/`[STYLE]` 精简草稿询问用户是否沉淀；经用户确认后用 `node tools/loctek/record-checkpoint.mjs` 写入 `.changes/qa/checkpoints/`。若本轮属于对旧功能的合理需求变更且命中已有 `CHK-*`，顺手询问并原地 `--update` 更新检查点（或标为 `--status superseded|deprecated`），避免旧检查点过期变成噪音。
5. 已获授权提交时，用 `loctek-commit` 生成 intent 和 PR 草稿，引用验证结论。

如果用户没有显式使用 `loctek-work`，项目级 AI 规则仍应把关键决策写进 `.changes/session-notes/`。当你正在维护 work report 时，优先写 work report，避免重复写两处。

普通改动可以提交进度；所需验收通过前，不能据此关闭任务。如果还未安装 `loctek-test-run`，交互验收按相同的方式选择宿主界面工具；无此能力则记为 `blocked`。

## 完成标准

- 选定 issue 已读取。
- 验收标准逐条检查。
- 代码改动只覆盖当前 issue 的范围。
- `.changes/work-reports/...md` 已生成并更新。
- 测试已运行，或明确写出未运行原因。
- 后续 commit 能引用 issue 和 work report。
