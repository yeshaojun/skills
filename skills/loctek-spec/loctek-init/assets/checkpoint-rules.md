## Loctek Feature Checkpoints v1

针对没有正式 PRD 但包含关键交互、接口字段或样式细节的功能，以及同一模块反复出现（修复 ≥ 2 次）的缺陷，使用 `.changes/qa/checkpoints/chk-NNN-*.md`（`CHK-*`）作为轻量可回归契约，防止后续多人或 AI 修改时静默破坏细节。

### 1. 开发完成与验收通过时主动提议沉淀

- 当本轮刚刚完成一个**用户可见功能**（含明确接口必返字段、页面必显字段、交互终态或防遮挡/排版约束），或刚修完一个**重复性问题（同类问题修复 ≥ 2 次）**，且开发者已验证通过（或准备提交）时：
  - AI 应主动整理 3~5 条精简检查点草稿（按 `[API]` / `[UI]` / `[ACTION]` / `[STYLE]` 分类，并绑定受保护目录 `paths`），询问开发者是否写入检查清单；
  - 经开发者确认后，调用 `node tools/loctek/record-checkpoint.mjs . --feature "..." --path "..." --check-item "[API] ..." ...` 写入 `.changes/qa/checkpoints/`；开发者拒绝或属于临时实验代码时不写入。
- 页面字段与接口数据优先写确定性 `[API]` / `[UI]` 断言；对布局/遮挡/视觉敏感的页面，可提示开发者或浏览器工具保存关键基准截图到 `.changes/qa/checkpoints/baselines/` 并通过 `--baseline` 关联。

### 2. 需求合理变更时同步更新检查项（避免过时噪音）

- 修改代码或准备提交前，先运行 `node tools/loctek/match-checks.mjs . --files <改动文件>`（或 `--staged`）检查是否命中已有 `CHK-*`：
  - 若改动破坏了 `CHK-*` 且并非预期 → 视为回归，先修代码再提交；
  - 若本次属于**有意的需求变更或页面改版** → 主动告知开发者哪条 `CHK-*` 与新行为冲突，经确认后原地更新该检查点，并与业务代码放在**同一次提交**中留痕：
    - 增量调整：`node tools/loctek/record-checkpoint.mjs . --id CHK-001 --update --add-check "[UI] ..." --remove-check "旧字段"`
    - 功能下线或被新方案替换：`node tools/loctek/record-checkpoint.mjs . --id CHK-001 --update --status superseded --superseded-by CHK-002`（或 `--status deprecated`）
- `match-checks.mjs` 仅召回 `status: active` 的检查点，已废弃/已替代条目保留历史可追溯，不会产生误报噪音。
