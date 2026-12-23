import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";

const source = new URL("../skills/loctek-spec/", import.meta.url);
const script = (name) => fileURLToPath(new URL(`${name}/scripts/${name}.mjs`, source));

function succeed(run) {
  assert.equal(run.status, 0, run.stdout + run.stderr);
  return run.stdout;
}

function reject(run, diagnostic) {
  assert.notEqual(run.status, 0, run.stdout + run.stderr);
  if (diagnostic) assert.match(run.stdout + run.stderr, diagnostic);
}

function setupGitRepo(t) {
  const repo = mkdtempSync(join(tmpdir(), "loctek-kp-"));
  t.after(() => rmSync(repo, { recursive: true, force: true }));
  const git = (...args) => succeed(spawnSync("git", args, { cwd: repo, encoding: "utf8" }));
  git("init", "-q");
  git("config", "user.name", "Test User");
  git("config", "user.email", "test@example.com");
  const run = (file, ...args) => spawnSync(process.execPath, [file, repo, ...args], { cwd: repo, encoding: "utf8" });
  return { repo, git, run };
}

test("loctek-init creates separate human docs directory and preserves custom goals on reinit", (t) => {
  const { repo, run } = setupGitRepo(t);
  succeed(run(script("loctek-init"), "--allow-root"));

  for (const rel of [
    "docs/project/GOALS.md",
    "docs/project/PROGRESS.md",
    "docs/project/DECISIONS.md",
    "docs/project/PITFALLS.md",
    "tools/loctek/record-knowledge.mjs",
    "tools/loctek/match-checks.mjs",
    "tools/loctek/sync-docs.mjs",
  ]) {
    assert.ok(existsSync(join(repo, rel)), `Expected ${rel} to exist`);
  }

  const goalsPath = join(repo, "docs/project/GOALS.md");
  const customGoals = readFileSync(goalsPath, "utf8") + "\n### [G-03] 专项体验升级\n- **状态**：active\n- **目标**：首屏加载小于 1s。\n";
  writeFileSync(goalsPath, customGoals);

  succeed(run(script("loctek-init"), "--allow-root"));
  assert.equal(readFileSync(goalsPath, "utf8"), customGoals);

  const agentsText = readFileSync(join(repo, "AGENTS.md"), "utf8");
  const markerHits = agentsText.match(/## Loctek Knowledge & Progress v1/g) || [];
  assert.equal(markerHits.length, 1);
});

test("record-knowledge splits human DECISIONS and PITFALLS cleanly without AI steps and validates records", (t) => {
  const { repo, run } = setupGitRepo(t);
  succeed(run(script("loctek-init"), "--allow-root"));

  const recordTool = join(repo, "tools/loctek/record-knowledge.mjs");
  succeed(
    run(
      recordTool,
      "--kind",
      "decision",
      "--title",
      "筛选条件统一写入 URL Query",
      "--problem",
      "筛选状态放组件 state 导致翻页或刷新后条件丢失。",
      "--solution",
      "列表筛选统一以 URL Query 为唯一真源，翻页仅改 page 参数。",
      "--path",
      "src/orders/**",
      "--check-level",
      "work",
      "--source",
      "ISSUE-012",
      "--promoted-by",
      "user_confirmed",
    ),
  );

  succeed(
    run(
      recordTool,
      "--kind",
      "pitfall",
      "--title",
      "金额计算禁止直接使用浮点运算",
      "--problem",
      "多张优惠券叠减出现浮点精度误差导致对账失败。",
      "--solution",
      "全链路使用整数分计算，仅在展示层格式化为元。",
      "--check-point",
      "检查金额字段是否使用 parseFloat 或浮点乘除。",
      "--path",
      "src/payment/**",
      "--tag",
      "money",
      "--check-level",
      "commit",
      "--auto-rule",
      "parseFloat\\(",
      "--source",
      "conversation",
      "--promoted-by",
      "ai_auto",
    ),
  );

  succeed(run(recordTool, "--check"));
  reject(
    run(
      recordTool,
      "--kind",
      "pitfall",
      "--title",
      "坏正则测试",
      "--problem",
      "测试问题",
      "--solution",
      "测试方案",
      "--auto-rule",
      "[unclosed",
    ),
    /Invalid --auto-rule regex/,
  );

  const decisionsDoc = readFileSync(join(repo, "docs/project/DECISIONS.md"), "utf8");
  const pitfallsDoc = readFileSync(join(repo, "docs/project/PITFALLS.md"), "utf8");

  assert.match(decisionsDoc, /### \[DEC-001\] 筛选条件统一写入 URL Query/);
  assert.match(decisionsDoc, /\*\*问题\*\*：筛选状态放组件 state/);
  assert.match(decisionsDoc, /\*\*决策方案\*\*：列表筛选统一以 URL Query 为唯一真源/);
  assert.doesNotMatch(decisionsDoc, /PIT-001/);
  assert.doesNotMatch(decisionsDoc, /AI 检查点/);

  assert.match(pitfallsDoc, /### \[PIT-001\] 金额计算禁止直接使用浮点运算/);
  assert.match(pitfallsDoc, /\*\*问题\*\*：多张优惠券叠减出现浮点精度误差/);
  assert.match(pitfallsDoc, /\*\*解决方案\*\*：全链路使用整数分计算/);
  assert.doesNotMatch(pitfallsDoc, /DEC-001/);
  assert.doesNotMatch(pitfallsDoc, /AI 检查点/);
  assert.doesNotMatch(pitfallsDoc, /parseFloat/);
});

test("match-checks matches only affected paths and catches L0 auto_rule alerts on staged diff", (t) => {
  const { repo, git, run } = setupGitRepo(t);
  succeed(run(script("loctek-init"), "--allow-root"));

  const recordTool = join(repo, "tools/loctek/record-knowledge.mjs");
  succeed(
    run(
      recordTool,
      "--kind",
      "pitfall",
      "--title",
      "金额禁止 parseFloat",
      "--problem",
      "浮点精度丢失。",
      "--solution",
      "改用整数分计算。",
      "--path",
      "src/payment/**",
      "--check-level",
      "commit",
      "--auto-rule",
      "parseFloat\\(",
    ),
  );

  mkdirSync(join(repo, "src/ui"), { recursive: true });
  mkdirSync(join(repo, "src/payment"), { recursive: true });
  writeFileSync(join(repo, "src/ui/button.js"), "export const label = 'ok';\n");
  writeFileSync(join(repo, "src/payment/calc.js"), "export const total = parseFloat('0.1') + 0.2;\n");

  const matchTool = join(repo, "tools/loctek/match-checks.mjs");
  const uiOut = JSON.parse(succeed(run(matchTool, "--files", "src/ui/button.js", "--level", "commit", "--json")));
  assert.equal(uiOut.matched.length, 0);

  git("add", "src/payment/calc.js");
  const stagedOut = JSON.parse(succeed(run(matchTool, "--staged", "--level", "commit", "--json")));
  assert.equal(stagedOut.matched.length, 1);
  assert.equal(stagedOut.matched[0].id, "PIT-001");
  assert.equal(stagedOut.auto_rule_hits.length, 1);
  assert.equal(stagedOut.auto_rule_hits[0].file, "src/payment/calc.js");

  const failRun = run(matchTool, "--staged", "--level", "commit", "--fail-on-hit");
  assert.equal(failRun.status, 2);
});

test("direct commit without issue updates PROGRESS.md under matched goal and preserves manual notes", (t) => {
  const { repo, git, run } = setupGitRepo(t);
  succeed(run(script("loctek-init"), "--allow-root"));
  git("add", ".");
  git("commit", "-m", "chore: initial loctek setup");

  const progressPath = join(repo, "docs/project/PROGRESS.md");
  const withManualNote = readFileSync(progressPath, "utf8").replace(
    /<!-- loctek:manual:start -->[\s\S]*?<!-- loctek:manual:end -->/,
    "<!-- loctek:manual:start -->\n> 本周重点：先完成订单接口提速，不强制拆小单。\n<!-- loctek:manual:end -->",
  );
  writeFileSync(progressPath, withManualNote);
  git("add", "docs/project/PROGRESS.md");
  git("commit", "-m", "docs: add manual note");

  mkdirSync(join(repo, "src/orders"), { recursive: true });
  writeFileSync(join(repo, "src/orders/query.js"), "export const listOrders = () => [];\n");

  const commitOut = succeed(
    run(
      script("loctek-commit"),
      "--summary",
      "消除订单列表 N+1 查询",
      "--goal",
      "G-02",
      "--progress-note",
      "消除订单列表 N+1 查询，实测耗时 1.2s -> 260ms",
      "--why",
      "订单列表查询响应慢",
      "--what",
      "改为批量关联查询",
    ),
  );
  assert.match(commitOut, /Synced docs: docs\/project\/PROGRESS\.md/);

  const progressAfterGoalCommit = readFileSync(progressPath, "utf8");
  assert.match(progressAfterGoalCommit, /本周重点：先完成订单接口提速/);
  assert.match(progressAfterGoalCommit, /## \[G-02\] 性能优化与缺陷治理[\s\S]*### 直提进展（无 Issue）[\s\S]*消除订单列表 N\+1 查询，实测耗时 1\.2s -> 260ms/);

  // Unplanned direct commit without --goal lands in unplanned section
  writeFileSync(join(repo, "src/orders/query.js"), "export const listOrders = () => [1];\n");
  succeed(
    run(
      script("loctek-commit"),
      "--summary",
      "修正空列表默认值",
      "--why",
      "避免空响应异常",
      "--what",
      "补默认值",
      "--fast",
    ),
  );
  const progressAfterUnplanned = readFileSync(progressPath, "utf8");
  assert.match(progressAfterUnplanned, /## 计划外修复与优化（未关联目标）[\s\S]*修正空列表默认值/);

  // Working tree should be clean because synced PROGRESS.md was committed together
  const status = spawnSync("git", ["status", "--short"], { cwd: repo, encoding: "utf8" }).stdout.trim();
  assert.equal(status, "");
});

test("issue linked to goal and archive flow updates PROGRESS.md while keeping knowledge and human docs intact", (t) => {
  const { repo, git, run } = setupGitRepo(t);
  succeed(run(script("loctek-init"), "--allow-root"));

  const recordTool = join(repo, "tools/loctek/record-knowledge.mjs");
  succeed(
    run(
      recordTool,
      "--kind",
      "pitfall",
      "--title",
      "导出任务必须限制单次行数",
      "--problem",
      "全量导出导致内存溢出。",
      "--solution",
      "分页流式导出并设置上限。",
      "--source",
      "ISSUE-001",
    ),
  );

  succeed(run(script("loctek-issue"), "--goal", "G-01", "订单批量导出"));
  const progressBefore = readFileSync(join(repo, "docs/project/PROGRESS.md"), "utf8");
  assert.match(progressBefore, /## \[G-01\] 核心功能与需求交付[\s\S]*`ISSUE-001`[\s\S]*AC: 0\/1/);

  // Mark issue complete with passing test report, then archive
  const issueFile = join(repo, ".changes/issues/issue-001-订单批量导出.md");
  const testReportRel = ".changes/test-reports/2026-12-23-issue-001-pass.md";
  writeFileSync(
    join(repo, testReportRel),
    `---
type: test-report
issue: ISSUE-001
status: complete
verdict: pass
tested_version: v1
---

## 逐项验收

| 条目 | 方式 | 结果 | 实际结果与证据 |
| --- | --- | --- | --- |
| AC-01 | code | pass | 单测通过 |
| KEEP-01 | code | pass | 回归通过 |
`,
  );
  const completedIssue = readFileSync(issueFile, "utf8")
    .replace("status: draft", `status: complete\nacceptance_report: ${testReportRel}`)
    .replace(/- \[ \] AC-01：.*/, "- [x] AC-01：支持按条件分批导出订单 CSV。")
    .replace(/- \[ \] KEEP-01：.*/, "- [x] KEEP-01：原有单页订单列表查询不受影响。");
  writeFileSync(issueFile, completedIssue);

  git("add", ".");
  git("commit", "-m", "feat: complete issue 001");

  succeed(run(join(repo, "tools/loctek/archive.mjs"), "--issue", "ISSUE-001"));

  const progressAfter = readFileSync(join(repo, "docs/project/PROGRESS.md"), "utf8");
  assert.match(progressAfter, /`ISSUE-001`.*AC: 1\/1.*已归档/);
  assert.ok(existsSync(join(repo, ".changes/qa/knowledge/pit-001-导出任务必须限制单次行数.md")));
  assert.ok(existsSync(join(repo, "docs/project/PITFALLS.md")));
});

test("custom human_docs directory and sync_on_commit=false config are respected", (t) => {
  const { repo, git, run } = setupGitRepo(t);
  succeed(run(script("loctek-init"), "--allow-root"));

  const cfgPath = join(repo, ".changes/config.yml");
  const updatedCfg = readFileSync(cfgPath, "utf8")
    .replace("directory: docs/project", "directory: project-docs")
    .replace("sync_on_commit: true", "sync_on_commit: false");
  writeFileSync(cfgPath, updatedCfg);
  succeed(run(script("loctek-init"), "--allow-root"));
  assert.ok(existsSync(join(repo, "project-docs/GOALS.md")));
  assert.ok(existsSync(join(repo, "project-docs/PROGRESS.md")));

  git("add", ".");
  git("commit", "-m", "chore: custom human docs config");

  const before = readFileSync(join(repo, "project-docs/PROGRESS.md"), "utf8");
  mkdirSync(join(repo, "src"), { recursive: true });
  writeFileSync(join(repo, "src/index.js"), "export const ok = true;\n");

  succeed(
    run(
      script("loctek-commit"),
      "--summary",
      "小改动不自动刷新进度",
      "--goal",
      "G-02",
      "--why",
      "验证关闭自动同步",
      "--what",
      "新增测试文件",
    ),
  );
  assert.equal(readFileSync(join(repo, "project-docs/PROGRESS.md"), "utf8"), before);

  succeed(run(join(repo, "tools/loctek/sync-docs.mjs")));
  assert.match(readFileSync(join(repo, "project-docs/PROGRESS.md"), "utf8"), /小改动不自动刷新进度/);
});

test("non-ASCII Chinese file paths work under default core.quotepath=true in match-checks and loctek-commit", (t) => {
  const { repo, git, run } = setupGitRepo(t);
  git("config", "--local", "core.quotepath", "true");
  succeed(run(script("loctek-init"), "--allow-root"));
  git("add", ".");
  git("commit", "-m", "chore: init with quotepath true");

  const recordTool = join(repo, "tools/loctek/record-knowledge.mjs");
  succeed(
    run(
      recordTool,
      "--kind",
      "pitfall",
      "--title",
      "中文目录金额计算规范",
      "--problem",
      "浮点误差。",
      "--solution",
      "改用整数分。",
      "--path",
      "src/订单/**",
      "--check-level",
      "commit",
      "--auto-rule",
      "parseFloat\\(",
    ),
  );
  git("add", ".");
  git("commit", "-m", "docs: add pitfall for chinese path");

  mkdirSync(join(repo, "src/订单"), { recursive: true });
  writeFileSync(join(repo, "src/订单/计算.js"), "export const v = parseFloat('1.2');\n");

  const commitOut = succeed(
    run(
      script("loctek-commit"),
      "--summary",
      "新增中文路径订单计算",
      "--goal",
      "G-01",
      "--why",
      "验证默认 core.quotepath=true 下中文路径可正常 add 与匹配",
      "--what",
      "新增 src/订单/计算.js",
    ),
  );
  assert.match(commitOut, /Committed /);
  assert.match(commitOut, /L0 matched knowledge checks \(1\)/);
  assert.match(commitOut, /L0 auto-rule alerts \(1\)/);
  assert.equal(spawnSync("git", ["-c", "core.quotepath=false", "status", "--short"], { cwd: repo, encoding: "utf8" }).stdout.trim(), "");
});

test("loctek-init supports --human-docs-dir and preserves AGENTS.md budget when .changes/collaboration.md exists", (t) => {
  const { repo, run } = setupGitRepo(t);
  const compactAgents = "# Compact AGENTS\n\nSee .changes/collaboration.md for Loctek rules.\n";
  writeFileSync(join(repo, "AGENTS.md"), compactAgents);
  mkdirSync(join(repo, ".changes"), { recursive: true });
  writeFileSync(join(repo, ".changes/collaboration.md"), "# Team Collaboration Rules\n");

  succeed(run(script("loctek-init"), "--allow-root", "--human-docs-dir", "project-docs"));

  assert.equal(existsSync(join(repo, "docs/project")), false);
  assert.ok(existsSync(join(repo, "project-docs/GOALS.md")));
  assert.ok(existsSync(join(repo, "project-docs/PROGRESS.md")));
  assert.match(readFileSync(join(repo, ".changes/config.yml"), "utf8"), /directory:\s*project-docs/);

  // Existing AGENTS.md must stay untouched to respect strict doc word budgets
  assert.equal(readFileSync(join(repo, "AGENTS.md"), "utf8"), compactAgents);
  const collab = readFileSync(join(repo, ".changes/collaboration.md"), "utf8");
  assert.match(collab, /Loctek Personal Records v1/);
  assert.match(collab, /Loctek Knowledge & Progress v1/);
});

test("loctek-commit enforces optional require_review_note, records L1 review-note, and warns on large diffs for L2 review", (t) => {
  const { repo, git, run } = setupGitRepo(t);
  succeed(run(script("loctek-init"), "--allow-root"));

  const cfgPath = join(repo, ".changes/config.yml");
  writeFileSync(
    cfgPath,
    readFileSync(cfgPath, "utf8")
      .replace("require_review_note: false", "require_review_note: true")
      .replace("large_diff_lines: 300", "large_diff_lines: 5"),
  );
  git("add", ".");
  git("commit", "-m", "chore: enable require_review_note and low large_diff_lines threshold");

  mkdirSync(join(repo, "src"), { recursive: true });
  writeFileSync(
    join(repo, "src/service.js"),
    Array.from({ length: 10 }, (_, idx) => `export const line${idx} = ${idx};`).join("\n") + "\n",
  );

  // Blocked before staging when require_review_note is true and neither --review-note nor --fast is provided
  reject(
    run(script("loctek-commit"), "--summary", "缺少走查结论", "--why", "测试拦截", "--what", "新增多行"),
    /L1 mini white-box review note is required/,
  );
  assert.equal(git("diff", "--cached", "--name-only"), "");

  const commitOut = succeed(
    run(
      script("loctek-commit"),
      "--summary",
      "完成核心服务并附 L1 白盒走查",
      "--review-note",
      "pass: 5项速查通过（空值/回归/安全/性能/L0均无问题）",
      "--why",
      "验证 L1 留痕和大 diff 提示",
      "--what",
      "新增 src/service.js",
    ),
  );
  assert.match(commitOut, /L1 mini white-box review: pass: 5项速查通过/);
  assert.match(commitOut, /L2 review reminder: staged diff has 10 changed line\(s\) \(threshold 5\)/);

  const commitMsg = git("log", "-n", "1", "--format=%B");
  assert.match(commitMsg, /L1 轻量白盒走查：pass: 5项速查通过/);

  // --fast bypasses require_review_note for WIP commits
  writeFileSync(join(repo, "src/wip.js"), "export const wip = true;\n");
  const fastOut = succeed(
    run(script("loctek-commit"), "--summary", "WIP 进度提交", "--fast", "--why", "暂存进度", "--what", "wip"),
  );
  assert.match(fastOut, /L1 mini white-box review: skipped \(--fast\)/);
});
