## Why

提交前缺少通用的轻量白盒代码走查与留痕；macOS 默认 core.quotepath=true 会把中文路径转义导致 git add 失败；有严格 docs/ 双语门禁或 AGENTS.md 词数预算上限的仓库需要避开 docs/ 与根规则文件膨胀。

## What Changed

1) loctek-commit 补齐 L1 固定 5 项轻量白盒速查、--review-note 留痕、可选 require_review_note 强门控及超阈值大 diff/高风险文件自动提示补跑 /loctek-test-review；2) 9 个 loctek-spec 脚本统一为 git 增加 -c core.quotepath=false；3) loctek-init 支持 --human-docs-dir 与自动检测 .changes/collaboration.md（或 --rules-file）避免改写根 AGENTS.md/CLAUDE.md；4) 补充 3 组端到端回归测试。

## Files Changed

```
M	skills/loctek-spec/loctek-archive/scripts/loctek-archive.mjs
M	skills/loctek-spec/loctek-commit/SKILL.md
M	skills/loctek-spec/loctek-commit/scripts/loctek-commit.mjs
M	skills/loctek-spec/loctek-init/SKILL.md
M	skills/loctek-spec/loctek-init/assets/archive.mjs
M	skills/loctek-spec/loctek-init/assets/changes-config.yml
M	skills/loctek-spec/loctek-init/assets/collect-context.mjs
M	skills/loctek-spec/loctek-init/assets/knowledge-progress-rules.md
M	skills/loctek-spec/loctek-init/assets/match-checks.mjs
M	skills/loctek-spec/loctek-init/scripts/loctek-init.mjs
M	skills/loctek-spec/loctek-merge/scripts/loctek-merge.mjs
M	skills/loctek-spec/loctek-test-review/scripts/loctek-test-diff.mjs
M	skills/loctek-spec/loctek-test/scripts/loctek-test.mjs
M	skills/loctek-spec/loctek-work/scripts/loctek-work.mjs
M	skills/loctek-spec/shared/protocol.md
M	tests/loctek-knowledge-progress.test.mjs
```

## Related Issues

- TODO

## Multi-Issue Reason

N/A

## Behavior To Preserve

TODO

## Validation

npm test 全部通过（13 个 skills 校验通过，21/21 测试通过）；git diff --cached --check 通过。

## Risks

改动涉及 loctek-commit 与 loctek-init 核心脚本；已前置 require_review_note 校验避免污染暂存区，并通过 21 项回归测试验证新老仓库完全兼容。

## Rollback Plan

TODO

## Loctek Records

- Intent: .changes/intents/main/2026-12-23T09-25-31-654Z-intent.md
