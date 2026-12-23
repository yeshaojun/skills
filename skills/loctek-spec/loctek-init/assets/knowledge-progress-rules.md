## Loctek Knowledge & Progress v1

即使没有创建 `.changes/issues/`（例如直接对话修 Bug、做性能优化或小改动），也应把值得复用的经验与项目进展沉淀下来；不要强迫所有小修小改都先走 `loctek-issue`。仅在跨多天/多人大需求、根因不明需多轮排查的复杂线上 Bug、或需严格界面验收留证时，轻提示用户可先用 `loctek-issue`。

### 1. 给人看的独立文档（默认 `docs/project/`）

- `GOALS.md`：项目目标真源（按 `### [G-01] 标题` 组织，每阶段建议保持 2~5 个结果导向目标，涵盖业务交付、架构演进、性能/缺陷治理）。若仍为默认模板，AI 可读 `README` / 架构文档 / `openspec/` / 最近 `git log` 反推草稿请用户确认；开发中若「计划外修复与优化」连续出现 2~3 次同类专项提交，AI 可顺手提议升格为新目标。
- `PROGRESS.md`：由 `node tools/loctek/sync-docs.mjs .` 自动汇总（兼容 Issue 与无 Issue 直提 Commit），勿手动改写自动生成区。
- `DECISIONS.md`：从 `.changes/adr/` 自动生成，只呈现“问题 + 决策方案 + 来源”。
- `PITFALLS.md`：从 `.changes/qa/knowledge/` 自动生成，只呈现“问题 + 解决方案 + 来源”。

### 2. 直接对话 / Commit / Merge 的双模式沉淀

当解决了一个容易再犯的共性 Bug，或用户拍板了一项重要技术/业务决策（含合并冲突取舍）时，按 `.changes/config.yml` 中的 `knowledge.promotion_mode`（默认 `hybrid`）处理：

- **直接沉淀并告知**（`hybrid` 下高置信度项，或 `auto` 模式）：用户已明确确认的决策、已验证的典型共性坑 → 调用 `node tools/loctek/record-knowledge.mjs` 写入 `.changes/adr/` 或 `.changes/qa/knowledge/`，并运行 `node tools/loctek/sync-docs.mjs .` 刷新人类文档，然后在回复中明确告知“已沉淀 xxx（文件路径 + 一句话摘要），如需修改或撤销请告诉我”。
- **给出推荐并询问**（`hybrid` 下高影响/边界模糊项，或 `ask` 模式）：需要设为 `check_level: commit` 强制检查、带 `auto_rule` 自动拦截，或拿不准是否算共性问题时 → 先给出“问题 + 方案 + 触发路径”推荐草稿，待用户确认后再写入。
- **准入门槛**：一次性笔误或已完全由单测兜底的单点 Bug 不沉淀，保持人类手册精简高信噪比。

### 3. 提交前分层检查与进度更新

- `loctek-commit` 默认执行 L0 脚本（含 `node tools/loctek/match-checks.mjs` 路径精准匹配）+ L1 轻量白盒走查（只看 diff，快速核对空值边界、逻辑回归、安全红线、明显性能/资源坑与 L0 命中项，并通过 `--review-note` 留痕；WIP 进度提交可用 `--fast` 跳过 L1）。完整白盒走查交给里程碑节点的 `loctek-test-review`（L2）。
- 即使没有关联 Issue，提交时也应关联 `GOALS.md` 中的目标（`--goal G-xx`）和一句话进展（`--progress-note`），并同步刷新 `PROGRESS.md`。
