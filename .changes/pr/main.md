## Why

明确 docs/project/GOALS.md 的目标来源与演进方式，避免用户面对空白目标文档不知如何下手，也避免日常零散修 Bug 被强迫先建目标。

## What Changed

更新 loctek-init/SKILL.md、loctek-commit/SKILL.md、knowledge-progress-rules.md 与 shared/protocol.md，补充冷启动从项目文档与近期提交反推目标草稿，以及计划外同类提交累积 2-3 次后提示升格为独立目标的规则。

## Files Changed

```
M	skills/loctek-spec/loctek-commit/SKILL.md
M	skills/loctek-spec/loctek-init/SKILL.md
M	skills/loctek-spec/loctek-init/assets/knowledge-progress-rules.md
M	skills/loctek-spec/shared/protocol.md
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

仅涉及 Markdown 技能文档、规则模板与协议说明，不改动运行脚本逻辑，无破坏性风险。

## Rollback Plan

TODO

## Loctek Records

- Intent: .changes/intents/main/2026-12-23T08-38-03-821Z-intent.md
