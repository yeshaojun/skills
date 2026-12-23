## Why

实际研发中修 Bug 与性能优化多直接与 AI 对话并高频使用 commit/merge、较少走 issue；需要不依赖 issue 的目标与进度文档、仅保留问题与方案的决策/共性问题手册，以及快而不重的提交前检查机制；同时修复 intent 内嵌 diff 上下文空行触发 git diff --check 失败的问题。

## What Changed

新增 goals-template/knowledge-progress-rules 与 record-knowledge/match-checks/sync-docs 三个确定性脚本；更新 protocol 与 loctek-init/commit/merge/work/issue/test-review/archive 技能，打通对话/commit/merge 沉淀入口与无 issue 直提进度联动；清理 intent 内嵌 diff 行尾空白；补充 6 组端到端自动化测试。

## Files Changed

```
M	README.md
M	skills/loctek-spec/loctek-archive/SKILL.md
M	skills/loctek-spec/loctek-archive/scripts/loctek-archive.mjs
M	skills/loctek-spec/loctek-commit/SKILL.md
M	skills/loctek-spec/loctek-commit/scripts/loctek-commit.mjs
M	skills/loctek-spec/loctek-init/SKILL.md
M	skills/loctek-spec/loctek-init/assets/archive.mjs
M	skills/loctek-spec/loctek-init/assets/changes-config.yml
A	skills/loctek-spec/loctek-init/assets/goals-template.md
A	skills/loctek-spec/loctek-init/assets/knowledge-progress-rules.md
M	skills/loctek-spec/loctek-init/assets/loctek-intent-check.yml
A	skills/loctek-spec/loctek-init/assets/match-checks.mjs
A	skills/loctek-spec/loctek-init/assets/record-knowledge.mjs
A	skills/loctek-spec/loctek-init/assets/sync-docs.mjs
M	skills/loctek-spec/loctek-init/scripts/loctek-init.mjs
M	skills/loctek-spec/loctek-issue/SKILL.md
M	skills/loctek-spec/loctek-issue/scripts/loctek-issue.mjs
M	skills/loctek-spec/loctek-merge/SKILL.md
M	skills/loctek-spec/loctek-test-review/SKILL.md
M	skills/loctek-spec/loctek-work/SKILL.md
M	skills/loctek-spec/shared/protocol.md
A	tests/loctek-knowledge-progress.test.mjs
```

## Related Issues

- TODO

## Multi-Issue Reason

N/A

## Behavior To Preserve

TODO

## Validation

npm test 全部通过（13 个 skills 校验通过，18/18 测试通过）；git diff --cached --check 通过。

## Risks

改动涉及 loctek-init/commit/issue/archive 核心脚本与规则模板；已验证重跑 loctek-init 不覆盖已有文件且规则仅幂等追加一次，不影响老项目已有配置与工作流。

## Rollback Plan

TODO

## Loctek Records

- Intent: .changes/intents/main/2026-12-23T08-28-12-004Z-intent.md
