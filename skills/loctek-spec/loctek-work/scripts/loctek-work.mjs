#!/usr/bin/env node
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, join, relative as pathRelative, resolve } from "node:path";

const repo = process.argv[2] || process.cwd();
const issueArg = process.argv[3] || "";

if (!issueArg) {
  console.error("Usage: node loctek-work.mjs <repo> <.changes/issues/issue-file.md>");
  process.exit(1);
}

const issuePath = resolve(repo, issueArg);
if (!existsSync(issuePath)) {
  console.error(`Issue file not found: ${issueArg}`);
  process.exit(1);
}

function git(args) {
  try {
    return execFileSync("git", ["-c", "core.quotepath=false", ...args], { cwd: repo, encoding: "utf8" }).trim();
  } catch {
    return "";
  }
}

const issueText = readFileSync(issuePath, "utf8");
const issueId = extract(issueText, /^id:\s*(.+)$/m) || basename(issuePath).replace(/\.md$/, "");
const title = extract(issueText, /^#\s+(.+)$/m) || basename(issuePath);
const branch = git(["branch", "--show-current"]) || "unknown";
const status = git(["status", "--short"]);
const changed = git(["diff", "--name-status"]) || git(["diff", "--cached", "--name-status"]);

const outDir = join(repo, ".changes", "work-reports");
mkdirSync(outDir, { recursive: true });
const outPath = join(outDir, `${sanitize(issueId)}-${new Date().toISOString().slice(0, 10)}.md`);

const report = `---
type: work-report
issue: ${issueId}
branch: ${branch}
status: draft
---

# Work Report: ${title}

## Issue

- File: ${pathRelative(resolve(repo), issuePath)}
- ID: ${issueId}

## Understanding

TODO: 用自己的话说明这个 issue 要解决什么，以及非目标是什么。

## Decision Log

### 用户关键决策

TODO: 记录用户在会话中确认的范围、取舍、优先级或验收口径。

每条分别标注参与者、提出者、决策人、确认状态及原话来源；未知就标未知，不从 Git 作者推断。

| 条目 | 参与者 | 提出者 | 决策人 | 确认与来源 | 个人记录 |
| --- | --- | --- | --- | --- | --- |
| TODO | 未知 | 未知 | 未知 | 待确认 | 待补或无新增经验 |

### 实现思路

TODO: 记录为什么选择当前实现路径。

### 放弃方案

TODO: 记录考虑过但没有采用的方案，以及原因。

### 合并时必须保留

TODO: 记录后续 merge/rebase 时不能丢的行为。

## Investigation

TODO: 记录阅读了哪些文件、发现了什么。

## Implementation

TODO: 记录改了什么、为什么这样改。

## Acceptance Criteria

TODO: 关联 issue 的 AC 编号、总体判定和测试报告；无需复制证据表。

## Tests

TODO: 记录已运行测试、未运行测试和原因。

## Files Changed

\`\`\`
${changed || status || "No working tree changes at report creation time."}
\`\`\`

## Behavior Preserved

TODO: 引用测试报告中对应的 KEEP 编号及未解决项。

## Bug Details

### Reproduction

TODO: 如果这是 bug，记录复现方式；不是 bug 可写 N/A。

### Root Cause

TODO

### Fix

TODO

### Regression Test

TODO

## Personal Review Sources

TODO: 链接有学习价值的个人记录；保留提示词原话、任务上下文、根因证据及实际验证结果。AI 改写单列建议与适用条件，无新增经验则写 N/A。

## Follow-ups

TODO: 记录仍需复验的条目，或引用新增的回归测试、项目知识、ADR。
`;

if (!existsSync(outPath)) writeFileSync(outPath, report);
console.log(`Created ${pathRelative(resolve(repo), outPath)}`);

function extract(text, regex) {
  const match = text.match(regex);
  return match ? match[1].trim() : "";
}

function sanitize(value) {
  return value.toLowerCase().replace(/[^a-z0-9._-]+/g, "-").replace(/^-+|-+$/g, "") || "issue";
}
