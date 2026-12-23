# Skills Collection

个人维护的 agent skills 集合，按领域分类管理。

## 安装

先查看仓库里有哪些 skills：

```bash
npx skills@latest add yeshaojun/skills --list
```

交互式安装，按提示选择 skill 和 AI 工具：

```bash
npx skills@latest add yeshaojun/skills
```

在普通终端里运行时，`skills` CLI 会按顺序询问：

1. 选择要安装的 skill。
2. 选择要安装到哪些 AI 工具，例如 Codex、Claude Code、Cursor。
3. 选择安装范围：Project 或 Global。
4. 选择安装方式：Symlink 或 Copy。

注意：第 4 步只有在所选 agent 对应多个安装目录时才会出现。比如只选 Codex 时通常只写入 `.agents/skills`，CLI 会直接 copy；同时选择 Codex 和 Claude Code 时，才需要在 symlink/copy 之间选择。

如果你是在 Codex、CI 或其他非交互环境里执行，CLI 可能会检测到 agent 环境并自动走非交互安装。给普通用户的安装文档应推荐他们在自己的终端里运行上面的命令。

只安装某一个 skill：

```bash
npx skills@latest add yeshaojun/skills --skill loctek-issue
```

安装多个指定 skills：

```bash
npx skills@latest add yeshaojun/skills --skill loctek-init loctek-issue loctek-commit
```

安装到指定 AI 工具：

```bash
npx skills@latest add yeshaojun/skills --skill loctek-issue --agent codex
npx skills@latest add yeshaojun/skills --skill loctek-issue --agent claude-code
npx skills@latest add yeshaojun/skills --skill loctek-issue --agent cursor
```

安装到多个 AI 工具：

```bash
npx skills@latest add yeshaojun/skills --skill loctek-issue --agent codex claude-code cursor
```

全局安装：

```bash
npx skills@latest add yeshaojun/skills --skill loctek-issue --agent codex -g
```

本地调试：

```bash
npx skills@latest add /Users/andy/study/skills --list
npx skills@latest add /Users/andy/study/skills --skill loctek-issue --agent codex
```

不建议默认使用 `--all`。在 `skills` CLI 中，`--all` 等价于 `--skill '*' --agent '*' -y`，会把所有 skills 安装到所有支持的 agent，容易生成多套 agent 目录。

## Agent 目录说明

每个 skill 自带的 `agents/openai.yaml` 是 skill 的 UI 元数据，属于 skill 包内容，不是安装目标目录。

安装时生成的 `.agents/skills` 是 `skills` CLI 的通用 project-level skill 目录。Codex、Cursor、Gemini 等多种工具会复用这个目录。

如果同时选择 `claude-code`，CLI 可能还会生成 `.claude/skills`，并把它链接到 `.agents/skills` 里的规范副本。这不是重复内容，而是为了兼容不同 AI 工具的目录约定。

如果你不希望生成链接结构，可以使用 `--copy`：

```bash
npx skills@latest add yeshaojun/skills --skill loctek-issue --agent claude-code --copy
```

常用 agent 名称：

| 工具 | `--agent` 参数 |
| --- | --- |
| Codex | `codex` |
| Claude Code | `claude-code` |
| Cursor | `cursor` |
| Gemini CLI | `gemini-cli` |
| GitHub Copilot | `github-copilot` |

## 分类

```text
skills/
  investment/
    invest-writer/
    charlie-munger-perspective/
  loctek-spec/
    loctek-init/
    loctek-issue/
    loctek-work/
    loctek-commit/
    loctek-merge/
    loctek-test/
    loctek-test-req/
    loctek-test-case/
    loctek-test-review/
    loctek-test-run/
    loctek-archive/
```

## Loctek Spec

Loctek Spec 把一项工作需要交付的行为、必须保留的旧行为和实际验证证据写进 `.changes/`。每次调用可以从当前任务需要的步骤开始。前序记录存在时，后续 skill 只读取与任务相关的内容，历史归档用于按需追溯。

| Skill | 什么时候用 | 怎样处理与主要产出 |
| --- | --- | --- |
| [`loctek-init`](./skills/loctek-spec/loctek-init/SKILL.md) | 首次接入或补装新版 | 检查权限，按模板补齐缺失文件，输出初始化报告。 |
| [`loctek-issue`](./skills/loctek-spec/loctek-issue/SKILL.md) | 新功能、重构或 Bug 还没有可执行任务 | 写入 `.changes/issues/`，约定验收项、保留行为和验收方式。 |
| [`loctek-work`](./skills/loctek-spec/loctek-work/SKILL.md) | 已有 issue，要开发、修复或继续推进 | 按验收项实现和复验，把过程和决策写到 `.changes/work-reports/`。 |
| [`loctek-test`](./skills/loctek-spec/loctek-test/SKILL.md) | 要判断功能、修复或合并结果能否通过验收 | 选定验证方式和回归范围，按条目汇总证据到 `.changes/test-reports/`。 |
| [`loctek-commit`](./skills/loctek-spec/loctek-commit/SKILL.md) | 要提交本次改动，或只准备提交资料 | 记录为什么改、必须保留什么、已经怎样验证，生成变更意图和 PR 草稿。 |
| [`loctek-merge`](./skills/loctek-spec/loctek-merge/SKILL.md) | 要合并、rebase 或解决冲突 | 核对双方意图和实际行为。需要取舍时先给决策表，等用户选择后再处理。 |
| [`loctek-archive`](./skills/loctek-spec/loctek-archive/SKILL.md) | 任务已完成或分支已合并，要收束活跃记录 | 预览归属和归档条件，将符合条件的记录移入 `.changes/archive/`。 |
| [`loctek-test-req`](./skills/loctek-spec/loctek-test-req/SKILL.md) | 需要先弄清需求怎么测 | 提取业务规则、状态、依赖与异常，生成经确认的 `REQ-*` 基线。 |
| [`loctek-test-case`](./skills/loctek-spec/loctek-test-case/SKILL.md) | 需要设计黑盒用例 | 把 `REQ-*` 转为可执行的 `TC-*`，校验需求覆盖和编号关系。 |
| [`loctek-test-review`](./skills/loctek-spec/loctek-test-review/SKILL.md) | 需要检查实现是否符合需求 | 走查增量代码，将缺陷、依据和风险写入白盒走查报告。 |
| [`loctek-test-run`](./skills/loctek-spec/loctek-test-run/SKILL.md) | 已有验收步骤或用例，要实际执行 | 操作浏览器或桌面，或用 Playwright 跑脚本。原始结果和证据写入 `.changes/qa/exec/`。 |

例如，给订单列表加日期筛选时，用 `loctek-issue` 约定 `AC-01` 验收筛选结果，`KEEP-01` 回归原有排序。`loctek-work` 实现后，用 `loctek-test` 按指定方式验收。如果翻页后筛选条件丢失，问题留在原 issue，修复后复验相关条目。提交把变更意图留给合并流程。如果另一分支也改了排序，`loctek-merge` 先检查两方行为能否共存，需要取舍才把表交给用户。

有完整 QA 需求时，可以用 `loctek-test-req` 和 `loctek-test-case` 先建立需求基线与用例，或用 `loctek-test-review` 做代码走查。常规界面验收可以直接按 issue 的验收项执行。`.changes/qa/knowledge/` 保存可复用的历史经验，随后的任务可以据此补充回归项。

**指定 AI 实际操作验收。** 创建任务时可说「这个功能用浏览器直接点验，不跑脚本代替」，或「修复后用电脑控制打开桌面应用，按原步骤验收」。也可在 issue 中设 `acceptance_mode: browser`（网页）或 `acceptance_mode: computer`（桌面）；其他任务可用 `code`。在测试计划写明本地或测试入口、测试角色/数据和预期。例如：「打开测试站点，选日期并翻到第二页，确认筛选条件和结果都保留」。当前宿主须能操作该界面；缺少工具、版本或环境时记录阻塞。交互证据写入 `qa/exec/`，测试报告用 `AC-*` 和 `KEEP-*` 逐条引用。

当前任务验收失败时回到原任务修复、重跑原场景和相关回归；必需项全部通过后再关闭。可复用的经验留在 `qa/knowledge/`，下次开发和测试再读取。`node tools/loctek/validate-acceptance.mjs` 检查已完成 issue 的证据记录是否齐全，不判断界面行为本身。

已有 Loctek 项目可运行新版 `loctek-init` 补装验收检查脚本。初始化保留已有文件；若要启用新检查，请把新版 workflow 的验收步骤合入已有 CI，并按需更新已安装的归档脚本。旧 issue 未声明 `acceptance_mode` 时沿用原规则。

**个人复盘来源。** 新版 Loctek 在团队记录之外保存 `.changes/personal/<记录者线索>/<记录日期>/<唯一编号>.md`，逐条区分参与者、方案提出者、决策人和确认依据。Git 作者只能帮助追溯记录，不能证明决定是谁做的；历史文档不会自动归到你名下。提示词保留原话与必要上下文，AI 改写另列适用条件，并关联排查原因和真实验收结果。没有证据就标待确认或待验证。格式见 [个人记录说明](./skills/loctek-spec/loctek-init/assets/personal-readme.md)。

已有项目先更新已安装的 Loctek skills，再运行新版 `loctek-init`。初始化补装写入/校验工具并追加一次个人归属规则，保留已有配置、脚本、workflow 和模板；若 workflow 被跳过，把 `node tools/loctek/record-personal.mjs . --check` 合入原 CI。没有工具时 skills 先在现有报告保留归属与来源。这些是个人复盘的输入；工作台的身份认领、自动收集和按项目每日整理需要另行接入。

**人类可读文档、共性知识沉淀与轻量提交前检查。** 新版 `loctek-init` 同时提供独立的人类可读文档目录（默认 `docs/project/`，可在 `.changes/config.yml` 配置），包含四份文档：`GOALS.md`（目标真源）、`PROGRESS.md`（项目进度，兼容有 Issue 与无 Issue 直提 Commit）、`DECISIONS.md`（项目决策录，仅问题与决策方案）与 `PITFALLS.md`（共性问题手册，仅问题与解决方案）。日常直接与 AI 对话修 Bug / 做性能优化时，无需强迫先建 Issue，在对话解决后、`loctek-commit` 或 `loctek-merge` 时均可按 `hybrid` 策略（高置信度直接沉淀并告知，高影响或边界项给推荐询问）通过 `tools/loctek/record-knowledge.mjs` 沉淀并通过 `tools/loctek/sync-docs.mjs` 自动刷新手册。提交前采用 L0（`tools/loctek/match-checks.mjs` 路径匹配与正则检查）+ L1（仅看 diff 与命中检查项，支持 `--fast`）轻量检查，把完整白盒走查（L2，`loctek-test-review`）留在功能完成/PR/合并节点。

参考协议：

- [Loctek Protocol](./skills/loctek-spec/shared/protocol.md)
- [Upstream Notes](./skills/loctek-spec/shared/upstream.md)

## Investment

| Skill | 描述 |
| --- | --- |
| `andy-invest-writer` | 投资公众号长文写作，强调问题驱动、扁平结构和第一人称投资者视角 |
| `charlie-munger-perspective` | 用查理·芒格的思维框架分析投资、商业和人生决策 |

## 验证

```bash
npm run skills:check
npx skills@latest add /Users/andy/study/skills --list
```

Loctek 初始化后建议在目标项目运行一次权限检查，避免 `.changes` 被 root 创建后导致 intent/PR 记录写不回工作树：

```bash
node tools/loctek/check-permissions.mjs
```

## 添加新 Skill

1. 在 `skills/<category>/<skill-name>/` 下创建 skill。
2. 每个 skill 必须包含 `SKILL.md`。
3. 可选添加 `agents/`、`scripts/`、`references/`、`assets/`。
4. 更新本 README 的分类和说明。

## License

MIT
