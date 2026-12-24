---
name: loctek-commit
description: 提交本次相关改动，并记录为什么改、需要保留什么以及怎样验证。也支持只准备提交说明、变更意图和 PR 草稿。
---

# Loctek Commit

## 作用与机制

从 Git 改动、关联 issue、工作记录和测试证据提炼变更意图。生成 `.changes/intents/` 下的变更意图、`.changes/pr/` 下的 PR 草稿和提交信息，供后续合并追溯。尚未执行的验证如实记入意图。

用户要求提交时，先检查提交范围和暂存区，按明确的文件清单提交相关改动和记录。只准备草稿时使用 `--prepare`。缺少测试报告时仍可提交，验证状态随改动记录。

## 提交时保留个人归属

归纳 intent/PR 时保留源记录逐项的人物、确认状态与引用。提交作者只说明谁提交，不能把团队决策归到提交者，也不能把 AI 建议改写为用户决定。没有证据的归属保持未知；不从 Git blame 补造个人历史，不读取私有聊天库。

本次确有新增的取舍、提示词或验证经验时，按 `.changes/personal/README.md` 写个人关联记录，保留原话、上下文、AI 建议与实际结果；无新增不建记录。工具缺失时直接在现有记录标注归属与证据。有工具且本次新增/更改个人记录时，先运行 `node tools/loctek/record-personal.mjs . --check`，通过后仅将本次相关记录纳入提交范围，不批量暂存别人的个人目录。

## 工作流

### 1. 检查当前改动

先运行：

```bash
git status --short
git diff --name-status
git diff --cached --name-status
```

没有任何改动时不要提交。有 merge conflict 时不要提交。

### 2. 读取上下文

读取：

```text
.changes/config.yml
.changes/issues/
.changes/work-reports/
.changes/test-reports/
.changes/session-notes/
.changes/adr/
docs/project/GOALS.md      # 若存在，用于为本次提交关联项目目标
```

再看当前分支名：

```bash
git branch --show-current
```

如果分支名、work report 或用户上下文能推断 issue，就自动关联。多个 issue 可以一起提交，但 intent 要简单说明为什么属于同一次提交。

**无 Issue 直提（性能优化、零散 Bug 修复等）同样受支持**：不要因为没有 issue 就要求用户先去拆单。直接对照 `docs/project/GOALS.md` 匹配最贴合的目标（通过 `--goal G-xx` 传入），并用 `--progress-note` 写一句人话进展（如“消除订单查询 N+1，P99 1.2s → 260ms”）；无匹配目标时留空，自动归入 `PROGRESS.md` 的「计划外修复与优化」。

**目标动态生长（不强迫预建）**：如果发现「计划外修复与优化」已累积 2~3 条同类主题提交（例如连续的查询性能优化、某模块架构重构、同类线上 Bug 治理），或用户刚刚开启了明显的新专项，提交时顺手轻提示一句是否要将其升格为 `docs/project/GOALS.md` 中的独立目标（如 `G-03`）；用户确认后再写入目标并归类，不确认则继续留在计划外。

只读取活跃目录，不默认读取 `.changes/archive/`。如果需要追溯历史，必须说明原因后再读取 archive。

### 2.5 提交前轻量白盒走查（L0 + L1，5~15 秒，快而不重）

日常提交不跑完整的 `loctek-test-review`（留到功能完成 / PR / Merge 阶段），但**每次提交默认必须执行一次快速的 L0 + L1 轻量白盒走查**，只看本次 `git diff`，不读全文件、不写白盒报告：

1. **L0 确定性匹配（1~3 秒）**：当 `tools/loctek/match-checks.mjs` 存在时，先运行：
   ```bash
   node tools/loctek/match-checks.mjs . --staged --level commit
   ```
   （若尚未暂存，可传 `--files <拟提交文件>`）。脚本仅召回本次改动路径命中的 `.changes/qa/knowledge/`、`.changes/adr/` 检查项以及 `.changes/qa/checkpoints/` **已有功能检查点（`CHK-*`）**，并扫描带 `auto_rule` 的新增行。
2. **L1 轻量白盒速查（5~15 秒，知识库为空也必查，可用 `--fast` 跳过）**：
   AI 快速扫描本次改动 `git diff`，逐项核对以下 **5 个固定维度**：
   - **① 空值与边界**：新增分支/`catch`/入参是否有空值、默认值遗漏、非法值未拦截或静默吞异常？
   - **② 逻辑与回归**：实现是否偏离本轮意图，有没有顺手改坏相邻逻辑、违背 `KEEP-*` 或破坏 L0 召回的他人功能检查点 `CHK-*`？（若本轮是**有意修改**既有功能契约，必须在同一笔提交里同步更新对应 `CHK-*`）
   - **③ 安全红线**：有无硬编码密钥/Token、漏鉴权/越权、注入/XSS 或敏感信息打日志？
   - **④ 明显性能/资源坑**：有无循环内查库/发请求（N+1）、无上限全量拉取、未释放资源？
   - **⑤ 历史知识命中项**：逐条核对 L0 召回的知识检查项（未命中则跳过）。
3. **结论留痕与 L2 提醒**：
   - 发现明显问题或违背历史坑时，**先修复再提交**；
   - 走查通过后，将一句话走查结论通过 `--review-note "..."` 传给 `loctek-commit.mjs`（记录进 intent 与 commit 的 `Validation` 字段）；
   - 当改动超过 `commit.preflight.large_diff_lines`（默认 300 行）或命中 `risk_files` 时，脚本会自动提示“合入/发版前建议补跑 `/loctek-test-review`（L2）”；
   - 若项目在 `.changes/config.yml` 开启 `commit.preflight.require_review_note: true`，未传 `--review-note` 且未传 `--fast` 时脚本会阻止提交；临时 WIP 进度提交可传 `--fast` 跳过 L1。

### 3. 选择提交范围

默认提交当前工作区里与本次工作相关的安全文件。用户明确说“不提交某些文件”时用 `--exclude`；用户明确说“只提交这些文件”时用 `--only`。

不要使用 `git add .`。必须让脚本用显式文件列表执行 `git add -- <files>`。

自动拦截：

- `.env`、`.env.*`
- 私钥、证书、credential/secret 路径
- log、tmp、bak、swap 文件
- `node_modules/`
- 大于 5MB 的文件
- 已 staged 但不在本次选择范围内的文件

高风险但不自动拦截的文件要写入 intent 风险点：lockfile、package.json、`.github/`、migration、auth、permission、payment、route 等。

### 4. 生成 intent、PR 草稿并提交

默认提交：

```bash
node "<skill-dir>/scripts/loctek-commit.mjs" . \
  --summary "修复订单筛选为空" \
  --goal G-02 \
  --progress-note "修复订单筛选参数映射为空，翻页保留筛选条件" \
  --review-note "pass: 已扫描 diff（空值边界/逻辑回归/安全/N+1/L0 命中项），无阻断问题" \
  --why "订单筛选后列表为空，影响用户查看筛选结果。" \
  --what "修正筛选参数映射，并提交对应 Loctek 记录。" \
  --validation "git diff --cached --check"
```

脚本会创建：

```text
.changes/intents/<branch>/<timestamp>-intent.md
.changes/pr/<branch>.md
```

如果项目已初始化 `docs/project/` 且 `human_docs.sync_on_commit` 为 `true`（默认），脚本会自动运行 `tools/loctek/sync-docs.mjs` 刷新 `PROGRESS.md`（以及刚沉淀的 `DECISIONS.md` / `PITFALLS.md`），并与本次改动一起提交。多人并行特性分支如需避免进度文件冲突，可加 `--no-sync-docs` 或在 `.changes/config.yml` 将 `sync_on_commit` 设为 `false`。

然后把业务改动和 Loctek 记录一起 commit。

### 4.5 兜底沉淀共性问题、关键决策与功能检查点（不依赖 Issue / PRD）

很多功能交付、Bug 修复和优化是直接和 AI 对话完成的，没有正式 PRD 也不会先经过 `loctek-issue`。因此提交前顺手做两次快速判断：

1. **共性坑（`PIT-*`）与关键决策（`DEC-*`）**：
   - 一次性笔误或已完全由单测兜底的单点 Bug：跳过，不沉淀。
   - **重复性问题（同一模块/同类症状已修复 ≥ 2 次）**：必须沉淀为 `PIT-*`（含 `check_level: commit` + 精准 `auto_rule` 或 `## AI 检查点`），并在下方同步考虑升格为端到端 `CHK-*`。
   - 按 `.changes/config.yml` 的 `knowledge.promotion_mode`（默认 `hybrid`）处理：
     - **直接沉淀并告知**：用户已拍板的决策或已验证的典型共性坑 → 运行 `node tools/loctek/record-knowledge.mjs . --kind decision|pitfall ...`，自动同步 `DECISIONS.md` / `PITFALLS.md` 并纳入本次提交，在最终回复明确告知用户沉淀了什么、路径在哪。
     - **给推荐并询问**：需设为 `check_level: commit` / `auto_rule` 的强检查项，或拿不准是否算共性问题 → 先在回复里给出“问题 + 方案 + 触发路径”推荐草稿，等用户确认后再写。
2. **功能级回归检查点（`CHK-*`，防后续多人开发静默改坏细节）**：
   - 当本轮刚刚交付了一个**用户可见功能**（含明确接口字段、页面展示字段、弹窗交互或样式要求），或者刚修完一个**反复出现/改了好几次的问题**时，顺手把开发者刚刚确认通过的验收细节，通过 `node tools/loctek/record-checkpoint.mjs` 沉淀到 `.changes/qa/checkpoints/chk-NNN-*.md`：
     - 用 `[API]` 写死必返字段、`[UI]` 写死页面展示字段、`[ACTION]` 写死核心交互结果、`[STYLE]` 写布局/防遮挡约束（外观敏感页面可顺手存基准图到 `.changes/qa/checkpoints/baselines/`）；
     - 绑定准确的 `paths`，后续任何人改动这些目录时 `match-checks.mjs` 会自动召回提醒，提 PR / 上线前可由 `loctek-test-run` 一键回归。

只准备不提交：

```bash
node "<skill-dir>/scripts/loctek-commit.mjs" . --prepare
```

排除文件：

```bash
node "<skill-dir>/scripts/loctek-commit.mjs" . --exclude .env debug.log
```

只提交指定文件：

```bash
node "<skill-dir>/scripts/loctek-commit.mjs" . --only src/orders/filter.ts tests/orders/filter.test.ts
```

多 issue 提交：

```bash
node "<skill-dir>/scripts/loctek-commit.mjs" . \
  --issue ISSUE-001 --issue ISSUE-002 \
  --multi-issue-reason "筛选和导出共用同一套查询参数修复"
```

### 5. 用 AI 补全语义

作为 AI 执行时，提交前先根据 diff、issue、work report、test report、session notes 形成下面这些语义，并通过 `--why`、`--what`、`--validation`、`--risks` 传给脚本；不确定时先用 `--prepare`。

当前 intent 的来源是项目内可审计材料：代码 diff、分支名、`.changes` 活跃记录、用户在本轮对话里明确说出的信息，以及 `.changes/session-notes/` 里的关键决策。不要直接读取或依赖 Codex、Claude、Cursor 的私有会话数据库；如果某个关键决策只存在于聊天里，先把它整理进 work report 或 session note。

如果项目同时使用 OpenSpec，intent 还要吸收 `openspec/specs/` 和活跃 `openspec/changes/` 的当前结论，尤其是 proposal、design、tasks 和被更新的 spec 文件。OpenSpec 负责“改什么”，Loctek 负责“为什么改、怎么改、怎么合并”。

```markdown
## 为什么改

说明背景、用户问题、bug、需求或技术债。

## 改了什么

说明用户可见行为、业务逻辑、接口、数据结构、测试的变化。

## 涉及文件

逐文件说明作用，不要只列文件名。

## 必须保留的行为

列出后续合并时不能丢的行为、边界条件、兼容性要求。

## 验证方式

写实际执行的测试或界面验收，引用报告的 `verdict` 和待测版本。缺少验证说明原因；提交进度不代表验收完成。

## 风险点

说明可能影响的模块和回滚注意事项。

## 会话决策记录

列出相关 session notes 的关键内容。没有匹配记录时写“未发现相关 session notes”，不要编造。
```

### 6. Commit message

commit message 必须包含：

```text
<type>(<scope>): <summary>

Why:
What:
Preserve:
Validation:
Risks:
```

不要接受只有 `fix bug`、`update`、`wip` 的提交。

### 7. PR 描述

如果用户准备开 PR，更新：

```text
.changes/pr/<branch>.md
```

PR 草稿必须包含：

- Why
- What Changed
- Files Changed
- Behavior To Preserve
- Validation
- Risks
- Rollback Plan
- Loctek Records

## 提交规则

- 默认提交当前安全相关改动，除非用户明确要求 prepare、exclude 或 only。
- 不要使用 `git add .`。
- 不要自动 `git push`。
- 不要把 secrets 写入 intent。
- 不要伪造测试结果。
- 不要提交危险文件；发现已 staged 的危险文件时停止。
- 多 issue commit 允许，但要在 intent 或 commit message 里说明原因。
- 高风险文件必须写 `必须保留的行为` 和 `风险点`；缺少测试报告时提醒 merge 前补 `loctek-test`。
- 如果 diff 太大，建议拆分提交或回到 `loctek-issue` 做任务拆分。

## 完成标准

- 当前相关改动已提交，或用户明确选择 prepare。
- `.changes/intents/...md` 已创建或更新。
- commit message 包含必填语义字段。
- PR 草稿可直接复制到平台。
- 未运行测试有明确原因。
