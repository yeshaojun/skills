---
name: loctek-archive
description: 整理已经完成的 issue 或已合并分支的 Loctek 记录。先预览拟移动的文件和归档条件，再按归属将记录移入历史目录。
---

# Loctek Archive

## 作用与机制

根据 issue 编号、分支或合并报告匹配相关记录。先用 dry-run 列出拟移动的文件，检查工作状态和归档条件。声明 `acceptance_mode` 的已完成 issue 还要有通过的验收报告。

归属明确且检查通过时，将相关文件移入 `.changes/archive/` 并建立索引，同时自动调用 `tools/loctek/sync-docs.mjs` 刷新 `docs/project/PROGRESS.md`。归属不明或验收未完成时，记录原因并保留在活跃目录。`qa/knowledge/`、`adr/`、`personal/` 与 `docs/project/` 均作为长期知识保留，永不随 issue 归档。

## 保留个人复盘来源

`.changes/personal/` 与 `qa/knowledge/` 一样长期保留，不随 issue 或分支归档，不按记录者目录推断决策归属。归档仍只移动原定的团队记录。有关联个人记录时，在归档索引列出旧/新路径，供以后追溯；不重写旧个人记录或重新分配所有者。

## 工作流

### 1. 判断是否适合归档

适合自动归档：

- issue 已完成，验收标准已验证。
- 分支已经合并，且没有未解决冲突。
- merge report 或 test report 已写明结果。
- 能从 issue id、分支名或 merge report 高置信度匹配相关记录。

不适合自动归档：

- 仍有 unresolved conflict。
- issue 仍是 `draft`、`in_progress` 或验收标准未完成。采用 `acceptance_mode` 的 issue 还需要有效的通过报告；`qa/knowledge` 继续留在活跃目录。
- 多个 issue/branch 互相混杂，无法确认哪些记录属于同一工作。
- `.changes` 或 `tools/loctek` 权限异常。
- 用户明确要求只生成归档建议。

不适合自动归档时，不要强行移动文件；给出原因和手动命令。

### 2. 先 dry-run

按 issue 归档：

```bash
node tools/loctek/archive.mjs . --issue ISSUE-001 --dry-run
```

按分支归档：

```bash
node tools/loctek/archive.mjs . --branch feature/order-filter --dry-run
```

按 merge report 归档：

```bash
node tools/loctek/archive.mjs . --from-merge-report .changes/merge-reports/2026-07-09-feature-x-into-main.md --dry-run
```

检查 dry-run 结果只包含本次已完成工作的 Loctek 记录。

### 3. 执行归档

确认后去掉 `--dry-run`：

```bash
node tools/loctek/archive.mjs . --issue ISSUE-001
node tools/loctek/archive.mjs . --branch feature/order-filter
node tools/loctek/archive.mjs . --from-merge-report .changes/merge-reports/2026-07-09-feature-x-into-main.md
```

输出目录：

```text
.changes/archive/YYYY-MM/<issue-or-branch>/
  index.md
  issues/
  work-reports/
  intents/
  test-reports/
  merge-reports/
  pr/
  session-notes/
```

### 4. 归档后处理

- `git status --short` 检查移动结果。
- 如果归档属于本次 merge/test 收尾，后续用 `loctek-commit` 提交归档移动。
- 如果归档失败，不要阻塞合并本身；在 merge/test report 写明失败原因和可执行命令。

## 读取规则

- 常规开发、提交、测试、合并只读取 `.changes/` 活跃目录。
- 不默认读取 `.changes/archive/`。
- 只有用户要求追溯历史、排查旧决策、复盘已合并内容时才读取 archive。

## 完成标准

- 已先 dry-run，或能从 merge/test 上下文高置信度判断归档范围。
- 活跃目录中不再保留已完成工作的历史记录。
- archive 目录有 `index.md`，能说明归档时间、条件和移动文件。
- 无法自动归档时，已写出明确原因和手动命令。
