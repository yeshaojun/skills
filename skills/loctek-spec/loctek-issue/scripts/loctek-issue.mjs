#!/usr/bin/env node
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, writeFileSync } from "node:fs";
import { relative as pathRelative, resolve, join } from "node:path";

const repo = process.argv[2] || process.cwd();
const args = process.argv.slice(3);
const isBug = args.includes("--bug") || args.includes("--kind=bug");
const noSync = args.includes("--no-sync");
const modeArgs = args.filter((arg) => arg === "--acceptance" || arg.startsWith("--acceptance="));
const mode = modeArgs.length ? modeArgs[0].slice("--acceptance=".length) : "code";
if (modeArgs.length > 1 || !["code", "browser", "computer"].includes(mode)) {
  console.error("Use --acceptance=code|browser|computer once.");
  process.exit(1);
}
const { goals, remainingArgs } = extractGoalsAndRemaining(args, modeArgs);
const title =
  remainingArgs.filter((arg) => arg !== "--bug" && arg !== "--no-sync" && !arg.startsWith("--kind=")).join(" ") ||
  (isBug ? "待排查问题" : "待拆分需求");
const issuesDir = join(repo, ".changes", "issues");
mkdirSync(issuesDir, { recursive: true });

const id = nextIssueId(issuesDir, join(repo, ".changes", "archive"));
const slug = sanitize(title).slice(0, 60) || "issue";
const path = join(issuesDir, `${id.toLowerCase()}-${slug}.md`);

const body = isBug ? bugTemplate({ id, title, goals }) : featureTemplate({ id, title, goals });

if (existsSync(path)) {
  console.error(`Issue file already exists: ${path}`);
  process.exit(1);
}

writeFileSync(path, body);
console.log(`Created ${relative(path, repo)}`);

if (!noSync) {
  const syncScript = join(repo, "tools", "loctek", "sync-docs.mjs");
  if (existsSync(syncScript)) {
    try {
      execFileSync(process.execPath, [syncScript, repo], { stdio: "pipe" });
    } catch {}
  }
}

function featureTemplate({ id, title, goals }) {
  const goalBlock = formatGoalFrontmatter(goals);
  return `---
type: issue
id: ${id}
issue_kind: feature
slice_type: AFK
risk: medium
status: draft
acceptance_mode: ${mode}${goalBlock}
---

# ${title}

## 背景

TODO

## 目标

TODO

## 非目标

TODO

## 要构建什么

TODO: 描述端到端行为，不按层拆任务。

## 验收标准

- [ ] AC-01：TODO，写明用户入口、操作和可观察的结果。

## 被阻塞

无，可以立即开始。

## 影响范围

TODO

## 预计改动区域

TODO

## 必须保留的行为

- [ ] KEEP-01：TODO，写明受影响且应继续成立的行为；没有则写“无”。

## 测试计划

TODO: 指定测试入口、前置条件、测试数据和验证步骤。界面验收注明本地/测试环境的 URL 或应用名。

## 回滚考虑

TODO
`;
}

function bugTemplate({ id, title, goals }) {
  const goalBlock = formatGoalFrontmatter(goals);
  return `---
type: issue
id: ${id}
issue_kind: bug
slice_type: AFK
risk: medium
status: draft
acceptance_mode: ${mode}${goalBlock}
---

# ${title}

## 现象

TODO: 用户实际看到了什么错误、异常或不符合预期的行为。

## 期望行为

TODO: 正常情况下应该发生什么。

## 复现信息

TODO: 复现步骤、输入数据、环境、账号/权限、时间范围；不能复现时写需要补什么证据。

## 已知事实

TODO: 日志、截图、接口响应、控制台输出、trace id、已尝试动作、已排除假设。

## 初始假设

- [ ] TODO: 最可能根因 1，以及如何验证/排除。

## 排查计划

TODO: 按症状链路写最小排查顺序，不做整个模块优化。

## 修复边界

TODO: 只修什么；明确不做哪些顺手重构或功能优化。

## 验收标准

- [ ] AC-01：同一复现路径在修复后符合期望；补齐修复前失败的证据，或注明缺少基线的原因。仅排查的任务单独定义交付物，不以定位根因代替修复验收。

## 被阻塞

无，可以立即开始；如果缺少复现信息或生产证据，请改为 HITL 并写明。

## 影响范围

TODO: 单用户/部分用户/全部用户，稳定复现/偶现，影响哪些入口。

## 预计改动区域

TODO

## 必须保留的行为

- [ ] KEEP-01：TODO，写明受影响且应继续成立的行为；没有则写“无”。

## 回归测试计划

TODO: 原始复现的重跑方式、回归检查、用到的环境和测试数据。

## 需要补充的信息

TODO: 没有则写“无”。

## 回滚考虑

TODO
`;
}

function nextIssueId(active, archive) {
  const names = readdirSync(active);
  if (existsSync(archive)) {
    for (const month of readdirSync(archive, { withFileTypes: true }).filter((entry) => entry.isDirectory())) {
      const monthDir = join(archive, month.name);
      for (const record of readdirSync(monthDir, { withFileTypes: true }).filter((entry) => entry.isDirectory())) {
        const archivedIssues = join(monthDir, record.name, "issues");
        if (existsSync(archivedIssues)) names.push(...readdirSync(archivedIssues));
      }
    }
  }
  let max = 0;
  for (const name of names) {
    const match = name.match(/^issue-(\d+)(?:-|\.)/i);
    if (match) max = Math.max(max, Number(match[1]));
  }
  return `ISSUE-${String(max + 1).padStart(3, "0")}`;
}

function sanitize(value) {
  return value.toLowerCase().replace(/[^a-z0-9\u4e00-\u9fa5]+/g, "-").replace(/^-+|-+$/g, "");
}

function relative(path, base) {
  return pathRelative(resolve(base), resolve(path)) || ".";
}

function extractGoalsAndRemaining(rawArgs, modeArgs) {
  const goals = [];
  const remainingArgs = [];
  for (let i = 0; i < rawArgs.length; i += 1) {
    const arg = rawArgs[i];
    if (modeArgs.includes(arg)) continue;
    if (arg === "--goal") {
      if (rawArgs[i + 1]) goals.push(rawArgs[++i].trim().toUpperCase());
    } else if (arg.startsWith("--goal=")) {
      const val = arg.slice("--goal=".length).trim().toUpperCase();
      if (val) goals.push(val);
    } else {
      remainingArgs.push(arg);
    }
  }
  return { goals: [...new Set(goals)], remainingArgs };
}

function formatGoalFrontmatter(goals) {
  if (!goals || !goals.length) return "";
  if (goals.length === 1) return `\ngoal: ${goals[0]}`;
  return `\ngoals:\n${goals.map((g) => `  - ${g}`).join("\n")}`;
}
