---
name: loctek-init
description: 为新项目初始化 Loctek，或为已有项目补装新版的 .changes 目录、校验脚本和协作模板。适用于首次接入、重新初始化和检查项目已装组件。
---

# Loctek Init

## 作用与机制

把项目需要的 Loctek 文件补齐，让任务、实施、测试、提交和合并都能通过 `.changes/` 传递记录。运行初始化脚本前先检查目标项目和写入权限。脚本从模板补齐缺失文件，并列出已创建和已跳过的路径。

重新初始化时，根据本次输出识别仍使用旧版的文件，再决定如何把新版检查接入项目已有流程。初始化提供 hook 模板和安装脚本，实际安装是独立步骤。首次运行写入 `.changes/init-report.md`。已有报告时，以本次命令输出为准。

## 个人复盘支持

补装 `.changes/personal/README.md` 和 `tools/loctek/record-personal.mjs`，并以独立标记 `Loctek Personal Records v1` 追加规则到 AGENTS、CLAUDE、Cursor 及 `.changes/README.md`。记录按项目、记录者线索和日期存放；角色归属与确认依据必须逐条保留，Git 身份不证明谁做了决定。

重新初始化会补新文件、追加缺失标记；已有脚本、workflow 和 session 模板仍保留。跳过旧 workflow 时说明需合入 `node tools/loctek/record-personal.mjs . --check`；现有报告模板遵循追加的归属规则即可，不自动覆盖。此功能提供个人复盘来源，不安装采集 hook、不读取聊天库，也不生成每日汇总。

## 人类可读文档、知识沉淀与轻量提交前检查

初始化同时补齐独立的人类可读文档目录（默认 `docs/project/`，可在 `.changes/config.yml` 的 `human_docs.directory` 修改）和三件配套工具，并以独立标记 `Loctek Knowledge & Progress v1` 追加规则到 AGENTS、CLAUDE、Cursor 及 `.changes/README.md`：

- `docs/project/GOALS.md`（目标真源，不覆盖已有文件）
- `docs/project/PROGRESS.md`、`DECISIONS.md`、`PITFALLS.md`（由 `tools/loctek/sync-docs.mjs` 自动汇总）
- `tools/loctek/record-knowledge.mjs`（写入与校验 `.changes/adr/` 和 `.changes/qa/knowledge/`）
- `tools/loctek/record-checkpoint.mjs`（写入、原地更新与校验 `.changes/qa/checkpoints/chk-NNN-*.md` 功能检查点）
- `tools/loctek/match-checks.mjs`（提交前 L0 路径匹配、正则告警与 `CHK-*` 检查点召回）
- `tools/loctek/sync-docs.mjs`（同步进度与两份人类知识手册）
- 项目规则追加独立标记 `Loctek Feature Checkpoints v1`：让所有 AI 助手在验收通过或修完重复 Bug 时主动提议沉淀 `CHK-*`，需求合理变更时同步原地更新。

**老项目一键升级托管脚本**：
若项目已做过旧版初始化，运行以下命令即可**只升级 `tools/loctek/` 托管脚本并追加缺失的新版规则段落**，绝不覆盖 `.changes/` 业务记录、已有配置或人类文档：

```bash
node "<skill-dir>/scripts/loctek-init.mjs" . --upgrade-tools
```

**仓库文档门禁适配**：
- 若目标仓库对 `docs/` 有严格门禁（如双语配对校验、文档站构建），初始化时可传 `--human-docs-dir project-docs`（或 `.changes/docs`）直接把人类文档放到避开 `docs/` 的目录。
- 若目标仓库对根目录 `AGENTS.md` / `CLAUDE.md` 有词数/行数预算限制，且已存在 `.changes/collaboration.md`（或显式传入 `--rules-file .changes/collaboration.md`），脚本会自动将详细规则写入该外置协作文件（及 `.changes/README.md`、`.cursor/rules/loctek.mdc`），保持已有 `AGENTS.md`/`CLAUDE.md` 不膨胀。

## 工作流

1. 确认当前目录是目标项目根目录。
2. 先检查是否已有 `.changes/`、`.github/pull_request_template.md`、`CODEOWNERS`、`tools/loctek/`。
3. 运行初始化脚本：

```bash
node "<skill-dir>/scripts/loctek-init.mjs" .
```

4. 如果脚本提示 `.changes` 或 `tools/loctek` 属主/权限不对，先修复：

```bash
sudo chown -R "$(id -u):$(id -g)" .changes tools/loctek
```

也可以用：

```bash
sudo node "<skill-dir>/scripts/loctek-init.mjs" . --fix-permissions
```

5. 查看本次命令输出的初始化报告。首次运行也会保存为 `.changes/init-report.md`。
6. 如果脚本跳过了已有文件，不要强行覆盖。说明哪些文件需要人工合并。
7. 建议用户运行：

```bash
node tools/loctek/check-permissions.mjs
node tools/loctek/install-git-hooks.mjs
```

8. **冷启动草拟项目目标（可选，轻打扰）**：如果 `docs/project/GOALS.md` 仍是初始化默认模板，顺手读取项目 `README`、架构/规划文档、`openspec/`、活跃 issue 及最近 10~20 条 `git log`，反推出 2~4 条结果导向的阶段目标草稿（覆盖功能交付、架构演进、性能优化或缺陷治理），请用户确认或微调后写入 `GOALS.md` 并运行 `node tools/loctek/sync-docs.mjs .`；用户暂不想定则直接沿用默认 `G-01`/`G-02`。

## 写入原则

- 对已有配置、模板和脚本按原文件保留，并在报告中标为跳过。
- 项目说明中的 `Loctek Personal Records v1` 规则按独立标记追加一次；不改变既有规则。`AGENTS.md` 和 `CLAUDE.md` 也会追加基础规则。存在且尚无 `Loctek Spec` 标记时，脚本会追加规则。运行前检查项目规则与符号链接。
- 不要用 `sudo` 初始化普通用户开发的项目；否则 `.changes` 可能变成 root-owned，后续 commit 无法写 intent/PR 记录。
- 如果已有 GitHub workflow、PR 模板、CODEOWNERS 或 hook，生成报告并说明如何合并。
- 初始化后提醒配置分支保护：PR 必须通过 CI，不能直接 push 到主干。
- 如果项目已经有 OpenSpec，保持 Loctek 与 OpenSpec 并存：OpenSpec 负责 specs/changes，Loctek 负责 `.changes` 记录与执行过程，不互相覆盖。

## 生成内容

```text
.changes/
  config.yml
  README.md
  issues/
  work-reports/
  intents/
  merge-reports/
  test-reports/
  pr/
  session-notes/
  personal/README.md
  archive/
  adr/
  releases/
  qa/
    req-analysis/
    blackbox/
    whitebox/
    exec/
    knowledge/
    checkpoints/
      baselines/
.cursor/
  rules/loctek.mdc
.github/
  pull_request_template.md
  workflows/loctek-intent-check.yml
AGENTS.md
CLAUDE.md
CODEOWNERS
.gitmessage
tools/loctek/
  validate-intent.mjs
  validate-acceptance.mjs
  record-personal.mjs
  record-knowledge.mjs
  record-checkpoint.mjs
  match-checks.mjs
  sync-docs.mjs
  collect-context.mjs
  check-permissions.mjs
  archive.mjs
  install-git-hooks.mjs
  hooks/commit-msg
docs/project/
  GOALS.md
  PROGRESS.md
  DECISIONS.md
  PITFALLS.md
```

## 完成标准

- `.changes/config.yml` 存在。
- 本次初始化报告记录新增和跳过的文件。
- `node tools/loctek/check-permissions.mjs` 通过，确认 `.changes` 和 `tools/loctek` 可写。
- `.changes/session-notes/` 和 `.changes/archive/` 存在。
- `AGENTS.md`、`CLAUDE.md`、`.cursor/rules/loctek.mdc` 在不存在时被创建，用于让不同 AI 工具沉淀关键决策。
- 如果项目存在 `openspec/`，报告里要提示其 `specs/` 与活跃 `changes/` 会作为补充上下文读取，但不会被 Loctek 覆盖。
- 新生成的 PR 模板包含 Why、What Changed、Behavior To Preserve、Validation、Risks。已有模板时，报告说明如何接入相应校验。
- `tools/loctek/validate-intent.mjs` 和 `tools/loctek/validate-acceptance.mjs` 可以执行。
- `tools/loctek/archive.mjs` 可以 dry-run。
- `node tools/loctek/record-personal.mjs . --check` 通过；升级报告说明旧流程需合入的检查。
- 没有覆盖用户已有文件。
