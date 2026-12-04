---
name: loctek-test
description: 验收功能和 Bug 修复，或检查合并后的回归。按变更风险和指定方式选择检查，逐项汇总实际结果、证据及最终结论。
---

# Loctek Test

## 作用与机制

从 issue 的 `AC-*`、`KEEP-*` 和变更意图提取本次必须验证的行为，结合改动风险选择项目测试命令或直接操作界面。用户本轮指定优先，其次按 issue 的 `acceptance_mode` 执行。浏览器或桌面验收需要在待测版本上实际操作，缺少所需条件时记为阻塞。

在 `.changes/test-reports/` 逐项写入待测版本、执行方式、实际结果及证据，区分通过、失败、阻塞和未执行。界面或黑盒执行细节可引用 `loctek-test-run` 的报告。修复或合并影响旧证据时，重跑受影响条目与相关回归。

## 验收结果进入个人复盘

验收报告按 AC/KEEP 引用实际证据，并关联原方案、决策或个人记录。只有助手声称已修复时保留 reported，缺证据标 pending；不能从未记录测试推断某个用户没考虑。结果被实测推翻时写明失败条件与后续验证。

对有学习价值的验证经验，按 `.changes/personal/README.md` 新增关联记录，以 supersedes 关联需修正的旧个人结论；记录参与者、提出者、决策人及来源，不以执行测试的人代替原决策人。可用 `node tools/loctek/record-personal.mjs . --input <临时输入文件>` 写入，再运行该工具的 `. --check`。无工具时先在测试报告保留字段与证据，不阻塞验收；常规测试步骤不逐条建个人记录。

## 工作流

### 1. 收集输入

读取：

```text
.changes/issues/
.changes/intents/
.changes/merge-reports/
.changes/config.yml
```

如果项目存在 OpenSpec，再读取：

```text
openspec/specs/
openspec/changes/<active-change>/
```

并检查：

```bash
git status --short
git diff --name-status
git diff --cached --name-status
git diff --name-status HEAD~1..HEAD
```

### 2. 判断项目类型

查看常见文件：

- JavaScript/TypeScript：`package.json`
- Python：`pyproject.toml`、`requirements.txt`、`pytest.ini`
- Go：`go.mod`
- Java：`pom.xml`、`build.gradle`
- Rust：`Cargo.toml`
- Web：`vite.config.*`、`next.config.*`、`playwright.config.*`

### 3. 生成风险分析

按改动内容标记风险：

- 权限、登录、支付、价格、状态流转：高风险。
- schema、migration、API contract：高风险。
- 公共组件、路由、状态管理：中高风险。
- 文案、样式、配置：按影响面判断。

从 issue 提取 `AC-*` 和 `KEEP-*`，再从 intent 和 merge report 补充回归检查。优先使用用户本轮明确指定的方式，否则用 issue 的 `acceptance_mode`；旧 issue 未填写时沿用原测试计划。用户要改变 issue 的必需方式时，在 issue 记录变更依据，再按新方式验收。

### 4. 选择测试

优先级：

1. 精准单元测试。
2. 相关集成测试。
3. contract/API 测试。
4. E2E/smoke 测试。
5. lint/typecheck/build。

指定 `browser` 或 `computer` 时，用当前宿主提供的界面工具，按 `loctek-test-run` 的交互验收走实际用户路径；没有安装它时仍可按本规则直接验收。用本地或授权测试环境，确认运行的是待验收版本；从实际界面点击、输入、导航，记录每项可观察结果。不生成或执行测试脚本来替代界面操作，不直调接口、查库或注入状态来代做用户步骤。缺少工具、版本、访问权限、测试数据或可观察结果时，明确记 `blocked`，不自动切换方式。代码检查只作为补充。

### 5. 执行测试

常见命令：

```bash
npm test
npm run lint
npm run typecheck
npm run build
pytest
go test ./...
mvn test
gradle test
cargo test
```

先查看 `package.json` 或项目配置，不要臆造命令。长时间或破坏性测试先说明。

轻量规则：

- 普通改动：优先跑精准测试；没有合适命令时记录未运行原因即可。
- 高风险改动：选择能观察相关行为的验证路径，缺乏条件记为阻塞；构建或静态检查通过不能作为行为验收通过。
- merge 后验证：比普通 commit 更严格，必须覆盖双方 intent 中的关键行为。

### 6. 写测试报告

写入：

```text
.changes/test-reports/<date>-<issue-id>-<run>.md（无 issue 时沿用按分支命名）
```

可以先用脚本生成改动文件、检测到的测试命令和报告骨架：

```bash
node "<skill-dir>/scripts/loctek-test.mjs" . .changes/issues/<issue-file>.md
```

有 issue 时可在脚本命令末尾传入 issue 文件路径，生成带编号的报告草稿；复验生成新报告并引用原报告。`status` 表示报告是否写完，`verdict` 表示必需验收是否通过。下表每个编号只保留一条最终结果；多种检查可以在证据中引用，`方式` 填实际执行的 `code`、`browser` 或 `computer`。行内不要使用 `|`。

模板：

```markdown
---
type: test-report
branch: feature/x
issue: ISSUE-001
status: complete
verdict: pass
tested_version: <提交、构建号，或提交加未提交的改动标识>
---

# Test Report

## 逐项验收

| 条目 | 方式 | 结果 | 实际结果与证据 |
| --- | --- | --- | --- |
| AC-01 | browser | pass | 提交后详情页显示已保存；见交互报告对应条目 |
| KEEP-01 | browser | pass | 重新打开既有记录，原字段和值保留；见交互报告对应条目 |

## 影响分析

## 必跑测试

## 已运行测试

## 失败与修复

## 未运行测试

## 手工验证

## 回归风险

## 归档建议
```

条目和总体结论使用 `pass`、`fail`、`blocked`、`not_run`。必需项有失败则总体为 `fail`；否则有阻塞则为 `blocked`，有未执行则为 `not_run`；全部有证据才是 `pass`。记录测试环境和版本；代码或构建再变更后，复查旧证据是否仍适用并重跑受影响的条目。对 Bug 修复记录同一复现条件下的前后结果；缺少旧基线须说明，并以原路径（或等效场景）复验修复版本。

### 7. 归档提示

当必需验收及保留行为通过、issue 已勾选条目并通过 `acceptance_report` 引用本次报告、且符合项目归档条件时，先执行归档 dry-run。失败或未验收的任务留在活跃目录。

```bash
node tools/loctek/archive.mjs . --issue ISSUE-001 --dry-run
```

如果只能根据分支归档：

```bash
node tools/loctek/archive.mjs . --branch feature/x --dry-run
```

dry-run 结果只包含已完成工作，且归档脚本没有提示 issue 未完成时，再执行正式归档。无法确定时，在报告里写清楚需要用户手动归档。

## 完成标准

- 测试计划对应 issue/intent/merge report。
- 高风险行为有验证路径；普通改动可以有明确未运行原因。
- 命令输出被总结到报告。
- 未运行测试必须写原因。
- 当前验收缺陷回到原 issue 修复，重跑原用例及相关回归；独立缺陷才按项目规则另立 Bug issue。
- 已对完成的 issue 给出自动归档或手动归档建议。
