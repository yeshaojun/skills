---
name: loctek-test-run
description: 执行具体的功能、Bug 或黑盒验收步骤。可以用宿主浏览器或电脑控制直接操作界面，也可以用 Playwright 运行脚本用例。
---

# Loctek Test Run

## 作用与机制

按 issue 的 `AC-*`、`KEEP-*`、已选 `TC-*`，或**轻量功能检查点 `.changes/qa/checkpoints/chk-*.md`（无需 PRD 即可直接回归）**执行。`browser` 和 `computer` 通过宿主工具点击、输入与导航，观察实际界面。`code` 模式把黑盒用例或 `CHK-*` 转换为 Playwright 脚本，先校验脚本步骤，再执行并观察结果。

### 功能检查点（`CHK-*`）回归与页面样式核对规范

当用户要求“跑一下受影响的功能检查点”或“上线前全量跑一次检查清单”时：
1. **精准召回**：PR/分支阶段先运行 `node tools/loctek/match-checks.mjs . --level all --json` 获取本次 diff 命中的 `matched_checkpoints`；上线前则扫描 `.changes/qa/checkpoints/` 下全部 `status: active` 条目。
2. **确定性优先 + AI 浏览器自愈**：
   - 若 `CHK-*` 已关联 `spec_file`，先直接跑该 Playwright 脚本（快、稳、零 Token）；失败时按下方归因流程区分 DOM 选择器漂移（AI 浏览器视觉确认后自愈脚本）还是真实功能/字段缺陷（标记 `@RealBug` 拦截）。
   - 若尚未生成 `spec_file`，直接用宿主 `browser` 工具逐项执行 `## 检查点明细`，跑通后可顺手固化为 Playwright 脚本回填 `spec_file`。
3. **四类检查点核对方式（不盲目做像素 diff）**：
   - `[API]` / `[UI]`：用网络响应 JSON 断言 + DOM 可见文本/字段断言核对（100% 确定性，禁止仅靠看截图猜字段）。
   - `[ACTION]`：执行点击/输入后核对终态 Outcome（目标弹窗/状态可见、刷新持久化、控制台 0 error、网络 0 5xx）。
   - `[STYLE]`：先做**几何与样式断言**（`boundingBox()` 判重叠遮挡、`scrollWidth <= clientWidth` 判横向溢出、`getComputedStyle` 判关键尺寸/对比度）；对外观敏感的页面，首次通过时截取目标区域/页面**基准图**保存到 `.changes/qa/checkpoints/baselines/<chk-id>-<step>.png`，回归时截当前图由 AI 视觉按语义对比结构、遮挡与字段完整度（明确忽略动态数字、列表行数与时间戳变化）。

在 `.changes/qa/exec/` 记录实际操作、版本、预期、结果和证据，复验时引用原报告。交互方式所需工具或环境不可用时记录阻塞，保留指定方式。`loctek-test` 可引用这些证据汇总 issue 的验收结论。

## 选择执行方式

- `browser`：用宿主的浏览器控制工具操作网页。
- `computer`：用宿主的电脑控制工具操作原生桌面窗口或用户指定的电脑界面。
- `code`：按下文生成并运行 Playwright 用例脚本；直接调用本 skill 且未指定方式时沿用此默认。有 issue 时先查 `acceptance_mode`。

用户本轮指定优先；工具不支持所需界面时记录 `blocked`，禁止自动改用 Playwright、命令、API 或其他方式代替。需要用户决定改变验收方式时，先说明哪些条目未验证。

## 交互验收（browser / computer）

1. 读取 issue 的 `AC-*`、`KEEP-*` 或明确选定的 `TC-*`；可直接按 issue 验收，无需先生成 QA 全量用例。确定本地/测试 URL 或应用、待测版本、数据/角色和操作步骤。只用授权测试环境及测试数据；此流程不在生产环境执行。
2. 使用当前宿主文档规定的工具。先读取页面、窗口或截图，定位实际控件；执行点击、输入、导航等操作后观察界面变化。若预期是持久化，从用户界面刷新或重新打开验证。启动应用或准备测试数据可按项目已有方式进行；验收动作本身须走界面，不生成脚本、直调 API、查库或修改页面状态来实现操作。只能从后台观察的条目记为未验证并说明所需方式。
3. 每项记录“编号、操作、预期、实际、结果、证据”。证据可用脱敏截图、界面文本或可追溯的交互记录；不保存测试密钥、凭据或个人资料。产品行为明确不符记 `fail`；工具、权限、版本或环境不足记 `blocked`；没有尝试记 `not_run`。无法辨别是工具故障还是功能缺陷时，不把两者混为一谈。
4. Bug 优先按同一界面路径对照修复前后；旧版本不可用时写明原因并保留修复后证据。当前任务失败回原 issue 修复，再用同一数据条件和步骤复验曾失败的条目及相关回归。额外发现的独立缺陷按下文回流。
5. 写入 `.changes/qa/exec/<date>-<issue-id>-<run>.md`，frontmatter 写 `type: qa-exec-report`、`branch`、`issue`（无则 `null`）、`status`、`mode`、`tested_version`。正文注明环境并记录逐项证据；如果新一轮复验，引用原报告。由 `loctek-test` 汇总为验收结论，交互报告保留原始证据。阻塞也写报告，不得标通过。

## 脚本执行（code）

按下文用 Playwright 复刻 `loctek-test-case` 产出的步骤与预期；不允许改预期让用例变绿。

## 输入

- **用例文件**（必填）：`.changes/qa/blackbox/` 下的用例 md，先用校验脚本确认质量：
  `node "<loctek-test-case>/scripts/validate-cases.mjs" <用例文件> --min 95`
- **被测环境**（必填）：测试环境 URL + 测试账号。只允许来自用例前置条件或用户显式提供；**禁止对生产环境执行**。

## 执行证据与个人复盘

实际操作结果关联原 AC/KEEP/用例及其方案来源，区分实测通过、失败、仅有助手报告与尚未执行。后续学习结论引用本报告证据；不要把“AI 说修好了”当实测通过。按 `.changes/personal/README.md` 记录有学习价值的验证转折时，保留参与者与原决策人的独立归属，不能因为本次执行就认领他人决定。工具缺失时在当前报告保留字段和来源，不为每步操作另建个人记录。

## 工作流

### 1. 环境准备

1. 确认项目具备 Playwright（`@playwright/test` 配置或可安装）；没有时先询问用户是否初始化，不要擅自装依赖。
2. 确认测试环境可访问（curl 或首次探测），记录基准响应。
3. 登录态：优先 storageState 复用；首次登录失败或遇验证码时暂停请求人工介入，禁止绕过鉴权逻辑。

### 2. 用例解析（脚本优先）

```bash
node "<skill-dir>/scripts/parse-cases.mjs" <用例文件.md> --out .changes/qa/exec/cases.json
```

把用例拆解为结构化 JSON（id、步骤、预期、优先级）。解析失败说明用例格式不达标，先修用例再执行。

### 3. 脚本生成与选择器侦察

每条用例生成一个 spec 文件（或按模块合并），规则：

- **先侦察再操作**：对用例涉及的页面先截图/读 DOM 确认选择器，再写操作；禁止臆造 selector。
- 每步写锚点注释：`// [TC-001_Step2] 输入用户名`——镜像校验依赖它。
- 输入类操作"先清空再输入"；等待用具体元素锚点（`waitFor`/`expect(locator)`），禁止裸 sleep。
- 断言用用例的双线预期：UI 断言 + 接口/DB 断言（可用 `request` fixture 或测试钩子查库）。
- 失败自动截图、记录 console/network 错误。

### 4. 镜像校验（强制门控）

```bash
node "<skill-dir>/scripts/mirror-check.mjs" .changes/qa/exec/cases.json <生成的spec目录>
```

校验步骤锚点是否齐全、唯一且顺序一致。锚点通过只表明注释与步骤编号对应；执行前还要核对实际操作和关键断言。锚点失败须修正后再执行。

### 5. 执行与归因诊断

```bash
npx playwright test <spec目录> --reporter=line
```

单步失败时按归因流程处理：

```text
A. 捕获错误类型
   ElementNotFound / Timeout / ClickIntercepted  → 脚本错误特征
   AssertionFailed / DataMismatch / UIError      → 功能缺陷特征

B. 脚本错误 → 自愈
   1. 更换定位词（"登录按钮" → "主区域蓝色提交按钮"）
   2. 增加元素锚点等待
   3. 非用例预期的弹窗遮挡时，确认关闭它不会改变验收场景再重试；预期弹窗按用例处理
   4. 用修正后的脚本重试该单条用例；连续 2 次自愈失败 → 标记 BLOCKED，交人工审查脚本

C. 功能缺陷 → 停止
   1. 核对预期结果是否与用例/需求一致（确认不是用例写错）
   2. 确认后标记 FAIL，禁止修改预期让它通过
```

结果标签：`@SelfHealed`（自愈后通过）、`@RealBug`（功能缺陷）、`@Blocked`（脚本无法修复，需人工）。

### 6. 报告与回流

写入：

```text
.changes/qa/exec/<date>-<branch>.md
```

```markdown
---
type: qa-exec-report
branch: feature/x
issue: ISSUE-001
case_file: 黑盒测试用例_xxx.md
status: complete
---

# 用例执行报告

## 执行概览
| 总数 | 通过 | @SelfHealed | @RealBug | @Blocked | 未执行 |

## 自愈记录
（原定位词 → 修正定位词，重试结果）

## 功能缺陷明细
| 用例 | 步骤 | 现象 | 预期 | 实际 | 证据（截图路径） |

## 未执行与原因
```

- 当前 issue 的验收失败留在原任务并引用用例；修复后按原用例重跑。独立 `@RealBug` 经用户确认后按 loctek-issue 的 Bug 模板另建关联 issue，原报告注明编号。
- 截图/trace 等证据放 `.changes/qa/exec/artifacts/`，报告中写相对路径。
- 同步把结果摘要写进 `.changes/test-reports/` 对应报告的"手工验证/已运行测试"小节（若存在），保持单一事实。

## 避坑规则

| 场景 | 处理 |
| :--- | :--- |
| 页面加载慢 | 必须有元素锚点等待，禁止无限/固定长等待 |
| 元素定位漂移 | 触发自愈：相似语义文本/周边元素 |
| 步骤遗漏 | 镜像校验阶段直接阻断 |
| 断言失败 | 区分 DOM 不存在（脚本错）与数值不对（功能错） |
| 弹窗遮挡 | 按用例处理；不跳过产品行为 |
| 数据依赖 | 用例前置条件的造数步骤必须先执行；造数失败标记 BLOCKED 而不是跳过断言 |

## 完成标准

- 交互验收记录真实操作、观察和版本；脚本模式在锚点校验通过后执行。阻塞和未执行都保留原因。
- 每条用例有终态（通过/自愈/RealBug/Blocked/未执行+原因）。
- 当前验收缺陷已留在原任务；独立缺陷按确认结果回流。
- 证据文件可追溯，报告 frontmatter 完整。
