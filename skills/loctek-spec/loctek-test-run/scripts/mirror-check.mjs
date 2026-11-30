#!/usr/bin/env node
// Check step comments for missing, duplicate, extra or reordered anchors.
// This does not validate executable actions or assertions.
//
// Specs must carry step anchor comments:  // [TC-001_Step2] 描述
//
// Usage:
//   node mirror-check.mjs <cases.json> <spec-dir-or-file>
//
// Exit codes: 0 pass, 1 mismatch, 2 usage error.

import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, resolve } from "node:path";

function parseArgs(argv) {
  if (argv.length < 2) {
    console.error("用法: node mirror-check.mjs <cases.json> <spec目录或文件>");
    process.exit(2);
  }
  return { cases: argv[0], spec: argv[1] };
}

function collectFiles(path) {
  const st = statSync(path);
  if (st.isFile()) return [path];
  const out = [];
  for (const entry of readdirSync(path)) {
    const full = join(path, entry);
    if (statSync(full).isDirectory()) out.push(...collectFiles(full));
    else if (/\.(spec|test)\.[jt]s$/.test(entry)) out.push(full);
  }
  return out;
}

const { cases: casesPath, spec: specPath } = parseArgs(process.argv.slice(2));

let parsed;
try {
  parsed = JSON.parse(readFileSync(resolve(casesPath), "utf8"));
} catch (err) {
  console.error(`无法读取 cases.json: ${err.message}`);
  process.exit(2);
}

const specFiles = collectFiles(resolve(specPath));
const anchorsByCase = new Map();
for (const file of specFiles) {
  const text = readFileSync(file, "utf8");
  for (const [, rawId, step] of text.matchAll(/^[ \t]*\/\/[ \t]*\[[ \t]*(TC-[A-Za-z0-9-]+)_Step(\d+)[ \t]*\]/gm)) {
    const id = rawId.toUpperCase();
    if (!anchorsByCase.has(id)) anchorsByCase.set(id, []);
    anchorsByCase.get(id).push({ step, file });
  }
}

const failures = [];
const summary = [];
const knownIds = new Set(parsed.cases.map((tc) => tc.id.toUpperCase()));
for (const id of anchorsByCase.keys()) {
  if (!knownIds.has(id)) failures.push(`${id}: 用例未定义`);
}

for (const tc of parsed.cases) {
  const anchors = anchorsByCase.get(tc.id.toUpperCase()) || [];
  if (!tc.steps.length || anchors.length !== tc.steps.length || anchors.some(({ step }, i) => step !== String(i + 1))) {
    failures.push(`${tc.id}: 预期 Step1 至 Step${tc.steps.length} 各一次且顺序一致，实际: ${anchors.map(({ step }) => `Step${step}`).join(", ") || "无"}`);
  } else if (new Set(anchors.map(({ file }) => file)).size !== 1) {
    failures.push(`${tc.id}: 同一用例的锚点分散在多个文件`);
  } else {
    summary.push(`✅ ${tc.id}: ${anchors.length} 个步骤锚点匹配`);
  }
}

console.log(`镜像校验: ${parsed.count} 条用例 vs ${specFiles.length} 个 spec 文件`);
summary.forEach((s) => console.log("  " + s));
if (failures.length) {
  console.log("未通过:");
  failures.forEach((f) => console.log(`  ❌ ${f}`));
  process.exit(1);
}
console.log("✅ 步骤锚点检查通过；仍须核对实际操作和断言");
