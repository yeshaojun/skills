---
name: loctek-merge
description: 合并分支、rebase 或处理 Git 冲突时，核对双方需要保留的行为。需要舍弃一方改动或无法确认两方行为能共存时，先给取舍表，再等用户选择。
---

# Loctek Merge

## 作用与机制

从共同祖先比较双方的改动，并用 issue、提交意图、PR 和决策记录解释各自要实现或保留的行为。Git 能自动合并文件时，仍要核对实际结果是否丢失某一方的功能或回归保护。

如果必须舍弃一方改动，或无法确认两方行为都能保留，逐项列出双方改动、原决策与来源、可选方案及其影响、AI 建议和理由，等待用户选择后再处理对应部分。把选择、实际处理和验证结果写入 `.changes/merge-reports/`，供复验使用。

本 skill 改造自 `mattpocock/skills@resolving-merge-conflicts`，加入 Loctek `.changes` 语义记录和 merge report。

这是 Loctek Spec 最严格的阶段：为了避免 AI 合并时丢功能，必须读取语义记录，必须记录取舍。

## 冲突取舍的个人归属

冲突决策表中的原决策保留原提出者、决策人及来源，未知标未知；Git 作者不等于决策人。AI 当前建议与用户本轮选择分开记，不能把本轮选择反写成历史决定。收到明确选择后，按条目保存确认原话/来源、选项、保留/舍弃的行为与验证报告。

有学习价值的取舍可按 `.changes/personal/README.md` 写关联记录（`node tools/loctek/record-personal.mjs . --input <临时输入文件>`），在 merge report 引用路径并运行该工具的 `. --check`。未确认的建议保持 unconfirmed；不得为写个人记录绕过冲突确认。工具缺失时在报告直接保留同样字段。共同决策拆条目记录，不把双方文档整体归给当前用户。

## 工作流

### 1. 查看合并状态

运行：

```bash
git status --short
git branch --show-current
git diff --name-only --diff-filter=U
```

如果正在 rebase，也检查：

```bash
git status
```

### 2. 找共同祖先和双方改动

如果目标分支是 `main`：

```bash
BASE=$(git merge-base HEAD main)
git log --reverse --format=fuller "$BASE"..HEAD
git log --reverse --format=fuller "$BASE"..main
git diff --name-status "$BASE"..HEAD
git diff --name-status "$BASE"..main
```

如果目标分支不同，替换 `main`。

### 3. 读取语义来源

优先读取：

```text
.changes/issues/
.changes/intents/
.changes/work-reports/
.changes/pr/
.changes/session-notes/
.changes/merge-reports/
```

如果项目存在 OpenSpec，也读取：

```text
openspec/specs/
openspec/changes/<active-change>/
```

再读取：

- commit message
- PR 描述
- issue/ticket
- ADR
- 测试说明

目标是理解双方为什么改，不是只理解代码怎么写。

如果缺少 intent，也要从 commit message、PR 描述和 issue 中补足；不要因为记录缺失就跳过语义分析。

### 4. 生成合并计划

动手改代码前，先写出：

```markdown
## 当前分支必须保留
## 目标分支必须保留
## 双方共同修改文件
## Git 未报冲突但可能有语义冲突的文件
## 合并策略
## 合并后验证清单
```

### 5. 需要舍弃改动时，请用户决策

同时检查 Git 报出的冲突和 Git 自动合并后仍存在的语义冲突。如果方案需要覆盖、删除、停用一方改动，或无法确认双方行为能同时保留，先尽可能查清受影响的行为和当时的决策。双方意图可同时实现、有证据表明行为都保留的冲突，可以继续处理并记录验证方式。

按需要分别决策的行为编号，在 merge report 的「待确认的冲突取舍」写下表，并把已填好的表直接发给用户。分支栏写实际分支名或对应提交。正在 rebase 时，先确认 `HEAD` 和 `REBASE_HEAD` 各代表哪一方，避免用 `ours`、`theirs` 代替分支或提交名称。

| 编号 / 文件与行为 | 分支 A 的改动、当时决策和来源 | 分支 B 的改动、当时决策和来源 | 可选项与影响 | AI 建议和理由 | 用户选择 |
| --- | --- | --- | --- | --- | --- |
| M-01 · 文件名 · 受影响的行为 | 具体改动、为什么改、issue/决策记录/提交 | 具体改动、为什么改、issue/决策记录/提交 | A 保留分支 A：保留／舍弃什么；B 保留分支 B：保留／舍弃什么；C 双方保留（仅可行时列出） | 推荐方案、依据以及需要复验的行为 | 待确认 |

有明确决策记录时附上链接或文件位置。没有找到时写「未找到原决策」；从代码或测试推断出的目的标明「推断」。已有的用户决策和本次 AI 建议分别填写。

请用户按编号选择，例如 `M-01 选 B，M-02 选 C`。在收到对应选择前，保留受影响的冲突和工作区内容，不写入覆盖结果、不暂存该处、不继续或结束合并／rebase。只收到部分选择时，未选的条目保持待确认。恢复操作前比对分支提交和冲突内容；任何变化让原选择不再适用时，更新受影响的行并重新确认。收到选择后，在表中记录用户选项，在「冲突解决记录」里记下实际保留和舍弃的行为及对应验证。

### 6. 解决冲突

规则：

- 尽量保留双方意图。
- 必须舍弃一方改动时，按已记录的用户选择处理。只改已确认需要取舍的部分，同一文件中其他可保留的改动继续保留。
- 不发明新行为。
- 不删除自己没理解的逻辑。
- 不使用 destructive git 命令。
- 对双方都改过但未冲突的文件也做语义检查。

必要时查看三方版本：

```bash
git show :1:path/to/file
git show :2:path/to/file
git show :3:path/to/file
```

### 7. 运行检查

发现项目测试命令，通常顺序：

```bash
typecheck
test
lint
build
```

如果项目有 `loctek-test`，合并后按它复核双方必须保留的行为。合并改变了待验收的行为时，重跑受影响的条目；原条目要求浏览器或桌面操作时，仍按该方式执行。冲突已解决或构建已通过，不能代替验收结论。

### 8. 写 merge report

写入：

```text
.changes/merge-reports/<date>-<current>-into-<target>.md
```

可以先用脚本生成 Git 上下文和报告骨架：

```bash
node "<skill-dir>/scripts/loctek-merge.mjs" . main
```

模板：

```markdown
---
type: merge-report
current_branch: feature/x
target_branch: main
status: complete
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

## 已运行测试

## 剩余风险

## 归档建议
```

### 8.5 沉淀冲突取舍决策与刷新进度

合并冲突中用户拍板的取舍往往代表长期有效的业务或架构口径。若本次合并产生了**长期适用**的取舍决策或跨分支共性陷阱：

- 按 `.changes/config.yml` 的 `knowledge.promotion_mode`（默认 `hybrid`）决定：用户已在本次冲突决策表明确拍板的长期口径，可直接运行 `node tools/loctek/record-knowledge.mjs . --kind decision ... --promoted-by user_confirmed` 写入 `.changes/adr/` 并同步更新 `docs/project/DECISIONS.md`，随后明确告知用户；边界拿不准时给推荐询问。
- 合并完成后如未自动归档，也可运行 `node tools/loctek/sync-docs.mjs .` 刷新 `docs/project/PROGRESS.md`。

### 9. 归档已完成记录

合并成功并完成验证后，默认自动尝试归档：先 dry-run，再判断结果是否只包含本次已完成工作的记录。

```bash
node tools/loctek/archive.mjs . --from-merge-report .changes/merge-reports/<report>.md --dry-run
```

dry-run 只包含本次已完成工作的记录，且归档脚本没有提示 issue 未完成时，执行正式归档：

```bash
node tools/loctek/archive.mjs . --from-merge-report .changes/merge-reports/<report>.md
```

如果记录混杂、issue 未完成、测试未确认或权限异常，不要自动归档；在 merge report 的“归档建议”里写明原因和手动命令。归档失败不阻塞合并本身。

## 完成标准

- 没有未解决冲突。所有需要取舍的条目都已记录用户选择和实际处理结果。
- 合并计划已经覆盖双方 intent。
- 共同修改文件已检查。
- merge report 已生成。
- 相关测试已运行，或明确说明没运行及原因。
- 已自动归档明确完成的记录，或写明为什么需要用户手动归档。
