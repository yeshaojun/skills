#!/usr/bin/env node
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { basename, relative as pathRelative, resolve, join } from "node:path";

const repo = process.argv[2] || process.cwd();
const target = process.argv[3] || "main";

function git(args) {
  try {
    return execFileSync("git", ["-c", "core.quotepath=false", ...args], { cwd: repo, encoding: "utf8" }).trim();
  } catch {
    return "";
  }
}

const current = git(["branch", "--show-current"]) || "unknown";
const base = git(["merge-base", "HEAD", target]);
const conflicted = git(["diff", "--name-only", "--diff-filter=U"]);
const head = git(["rev-parse", "--verify", "HEAD"]);
const targetCommit = git(["rev-parse", "--verify", `${target}^{commit}`]);
const incoming = git(["rev-parse", "--verify", "-q", "REBASE_HEAD"]) || git(["rev-parse", "--verify", "-q", "MERGE_HEAD"]);
const currentFiles = base ? git(["diff", "--name-status", `${base}..HEAD`]) : "";
const targetFiles = base ? git(["diff", "--name-status", `${base}..${target}`]) : "";
const currentLog = base ? git(["log", "--reverse", "--format=%h %s", `${base}..HEAD`]) : "";
const targetLog = base ? git(["log", "--reverse", "--format=%h %s", `${base}..${target}`]) : "";
const activeNotes = collectSessionNotes(current);
const openSpecContext = collectOpenSpecContext(current, target);

const reportDir = join(repo, ".changes", "merge-reports");
mkdirSync(reportDir, { recursive: true });

const filename = `${new Date().toISOString().slice(0, 10)}-${sanitize(current)}-into-${sanitize(target)}.md`;
const reportPath = join(reportDir, filename);

const report = `---
type: merge-report
current_branch: ${current}
target_branch: ${target}
status: draft
---

# Merge Report

## 合并目标

核对 ${current} 与 ${target} 的改动，确认需要保留的行为。

## Git 上下文

- merge-base: ${base || "unknown"}
- HEAD: ${head || "unknown"}
- 目标引用提交: ${targetCommit || "unknown"}${incoming ? `\n- 正在处理的合并或重放提交: ${incoming}` : ""}

### 当前分支提交

\`\`\`
${currentLog || "No log available."}
\`\`\`

### 目标分支提交

\`\`\`
${targetLog || "No log available."}
\`\`\`

### 当前分支改动文件

\`\`\`
${currentFiles || "No changed files detected."}
\`\`\`

### 目标分支改动文件

\`\`\`
${targetFiles || "No changed files detected."}
\`\`\`

### Git 冲突文件

\`\`\`
${conflicted || "No unresolved conflict files at generation time."}
\`\`\`

## 当前分支必须保留

TODO: 从 .changes/intents、commit message、PR、issue 中提取。

## 目标分支必须保留

TODO: 从 .changes/intents、commit message、PR、issue 中提取。

## 会话决策记录

${formatSessionNotes(activeNotes)}

## OpenSpec 兼容上下文

${formatOpenSpecContext(openSpecContext)}

## 共同修改文件

TODO: 对比双方 changed files，列出语义冲突候选。

## 潜在语义冲突

TODO

## 待确认的冲突取舍

需要覆盖或舍弃一方改动时，按行为逐项填表，展示给用户后等待选择。没有此类冲突时写「无」。

| 编号 / 文件与行为 | 分支 A 的改动、当时决策和来源 | 分支 B 的改动、当时决策和来源 | 可选项与影响 | AI 建议和理由 | 用户选择 |
| --- | --- | --- | --- | --- | --- |

## 冲突解决记录

记录实际采纳的选项、保留或舍弃的行为和验证方式。

## 合并后验证清单

TODO

## 已运行测试

TODO

## 剩余风险

TODO

## 归档建议

合并完成并验证后，如果本报告对应的 Loctek 记录已不再需要作为活跃上下文，先 dry-run：

\`\`\`bash
node tools/loctek/archive.mjs . --from-merge-report ${relative(reportPath, repo)} --dry-run
\`\`\`

如果 dry-run 只包含本次已完成工作，再执行：

\`\`\`bash
node tools/loctek/archive.mjs . --from-merge-report ${relative(reportPath, repo)}
\`\`\`

如果记录混杂或 issue 未完成，不要自动归档；保留活跃记录并在这里写明原因。
`;

if (existsSync(reportPath)) {
  console.log(`Using existing ${relative(reportPath, repo)}`);
} else {
  writeFileSync(reportPath, report, { flag: "wx" });
  console.log(`Created ${relative(reportPath, repo)}`);
}

function sanitize(value) {
  return value.replace(/[^a-zA-Z0-9._-]+/g, "-").replace(/^-+|-+$/g, "") || "unknown";
}

function relative(path, base) {
  return pathRelative(resolve(base), resolve(path)) || ".";
}

function collectSessionNotes(branch) {
  const root = join(repo, ".changes", "session-notes");
  if (!existsSync(root)) return [];
  const safeBranch = sanitize(branch).toLowerCase();
  return walkFiles(root)
    .filter((path) => statSync(path).isFile())
    .filter((path) => !path.endsWith(".gitkeep") && !path.endsWith("_template.md"))
    .map((path) => ({
      rel: relative(path, repo),
      text: safeRead(path),
      mtime: statSync(path).mtimeMs,
    }))
    .filter((note) => {
      const haystack = `${note.rel}\n${note.text}`.toLowerCase();
      return haystack.includes(branch.toLowerCase()) || haystack.includes(safeBranch);
    })
    .sort((a, b) => b.mtime - a.mtime)
    .slice(0, 5);
}

function formatSessionNotes(notes) {
  if (!notes.length) return "未发现与当前分支匹配的 session notes。";
  return notes.map((note) => `- ${note.rel}`).join("\n");
}

function collectOpenSpecContext(currentBranch, targetBranch) {
  const root = join(repo, "openspec");
  if (!existsSync(root)) return [];

  const hints = [
    sanitize(currentBranch).toLowerCase(),
    sanitize(targetBranch).toLowerCase(),
    currentBranch.toLowerCase(),
    targetBranch.toLowerCase(),
  ].filter(Boolean);
  const files = [];

  for (const changeDir of listDirectories(join(root, "changes"))) {
    const changeFiles = [
      "proposal.md",
      "design.md",
      "tasks.md",
      ".openspec.yaml",
      "README.md",
    ]
      .map((name) => join(changeDir, name))
      .filter((path) => existsSync(path));

    for (const specDir of listDirectories(join(changeDir, "specs"))) {
      changeFiles.push(...walkFiles(specDir).filter((path) => basename(path) === "spec.md"));
    }

    const haystack = `${basename(changeDir).toLowerCase()}\n${changeFiles.map((path) => safeRead(path)).join("\n")}`.toLowerCase();
    if (hints.some((hint) => haystack.includes(hint))) files.push(...changeFiles);
  }

  for (const specDir of listDirectories(join(root, "specs"))) {
    const specFiles = walkFiles(specDir).filter((path) => basename(path) === "spec.md");
    const haystack = `${basename(specDir).toLowerCase()}\n${specFiles.map((path) => safeRead(path)).join("\n")}`.toLowerCase();
    if (hints.some((hint) => haystack.includes(hint))) files.push(...specFiles);
  }

  return unique(files)
    .map((path) => ({
      rel: relative(path, repo),
      text: safeRead(path),
      mtime: statSync(path).mtimeMs,
    }))
    .filter((item) => item.text.trim())
    .sort((a, b) => b.mtime - a.mtime)
    .slice(0, 6);
}

function formatOpenSpecContext(notes) {
  if (!notes.length) return "未发现与当前分支匹配的 OpenSpec 上下文。";
  return notes.map((note) => `- ${note.rel}`).join("\n");
}

function listDirectories(root) {
  if (!existsSync(root)) return [];
  return readdirSync(root)
    .map((entry) => join(root, entry))
    .filter((path) => statSync(path).isDirectory())
    .filter((path) => !basename(path).startsWith("."))
    .filter((path) => basename(path) !== "archive");
}

function safeRead(path) {
  try {
    return readFileSync(path, "utf8");
  } catch {
    return "";
  }
}

function walkFiles(root) {
  const out = [];
  for (const entry of readdirSync(root)) {
    const path = join(root, entry);
    const stat = statSync(path);
    if (stat.isDirectory()) out.push(...walkFiles(path));
    else out.push(path);
  }
  return out;
}
