import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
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
  assert.equal(run.status, 1, run.stdout + run.stderr);
  assert.match(run.stdout + run.stderr, diagnostic);
}

test("Loctek accepts linked evidence for the required mode and keeps incomplete issues active", (t) => {
  const repo = mkdtempSync(join(tmpdir(), "loctek-acceptance-"));
  t.after(() => rmSync(repo, { recursive: true, force: true }));
  const git = spawnSync("git", ["init", "-q"], { cwd: repo, encoding: "utf8" });
  succeed(git);
  const run = (file, ...args) => spawnSync(process.execPath, [file, repo, ...args], { cwd: repo, encoding: "utf8" });
  succeed(run(script("loctek-init"), "--allow-root"));
  reject(run(script("loctek-issue"), "--acceptance=script", "invalid mode"), /Use --acceptance=/);
  succeed(run(script("loctek-issue"), "--acceptance=browser", "Add filter"));
  succeed(run(script("loctek-issue"), "--bug", "--acceptance=computer", "Keep filter across pages"));
  const issues = join(repo, ".changes/issues");
  const feature = join(issues, readdirSync(issues).find((name) => name.startsWith("issue-001")));
  const bug = join(issues, readdirSync(issues).find((name) => name.startsWith("issue-002")));
  assert.match(readFileSync(feature, "utf8"), /acceptance_mode: browser/);
  const draft = readFileSync(bug, "utf8");
  assert.match(draft, /acceptance_mode: computer/);
  assert.match(draft, /issue_kind: bug/);
  assert.doesNotMatch(draft, /#.*--acceptance/);

  const validate = () => run(join(repo, "tools/loctek/validate-acceptance.mjs"));
  const archive = (file, ...flags) => run(file, "--issue", "ISSUE-002", ...flags);
  const archiveScripts = [join(repo, "tools/loctek/archive.mjs"), script("loctek-archive")];
  succeed(validate());
  const report = () => succeed(run(script("loctek-test"), bug)).match(/^Created (.+\.md)$/m)?.[1];
  const first = report();
  const second = report();
  assert.ok(first && second);
  assert.notEqual(first, second);
  const draftReport = readFileSync(join(repo, first), "utf8");
  assert.match(draftReport, /\| AC-01 \| \| not_run \| \|/);
  assert.match(draftReport, /\| KEEP-01 \| \| not_run \| \|/);
  const closed = draft.replace("status: draft", `status: complete\nacceptance_report: ${second}`)
    .replace(/- \[ \] AC-01：.*/, "- [x] AC-01：翻页后仍显示所选条件。")
    .replace(/- \[ \] KEEP-01：.*/, "- [x] KEEP-01：清空后恢复全量结果。");
  writeFileSync(feature, readFileSync(feature, "utf8") + "\n关联缺陷：ISSUE-002。\n");
  writeFileSync(bug, closed);
  reject(validate(), /report must be complete and pass/);
  for (const file of archiveScripts) reject(archive(file, "--dry-run"), /unverified acceptance/);

  const passing = `---
type: test-report
issue: ISSUE-002
status: complete
verdict: pass
tested_version: test-build-2
---

## 逐项验收

| 条目 | 方式 | 结果 | 实际结果与证据 |
| --- | --- | --- | --- |
| AC-01 | computer | pass | 测试记录：第 2 页仍显示日期筛选 |
| KEEP-01 | computer | pass | 测试记录：清空条件后显示全部结果 |
`;
  const record = (reportText) => writeFileSync(join(repo, second), reportText);
  record(passing.replace("AC-01 | computer", "AC-01 | code"));
  reject(validate(), /AC-01 needs a passing computer result/);
  record(passing.replace(/^\| KEEP-01.*\n/m, ""));
  reject(validate(), /report is missing KEEP-01/);
  record(passing.replace("测试记录：第 2 页仍显示日期筛选", "TODO"));
  reject(validate(), /AC-01 needs a passing computer result with evidence/);
  record(passing.replace("ISSUE-002", "ISSUE-003"));
  reject(validate(), /report does not belong to this issue/);
  record(passing);

  const knowledge = join(repo, ".changes/qa/knowledge/pagination.md");
  writeFileSync(knowledge, "分页保留筛选；回归来源 ISSUE-002。\n");
  succeed(validate());
  for (const file of archiveScripts) succeed(archive(file, "--dry-run"));
  succeed(archive(archiveScripts[0]));
  assert.equal(existsSync(bug), false);
  assert.equal(existsSync(join(repo, second)), false);
  assert.equal(existsSync(feature), true);
  assert.equal(existsSync(knowledge), true);
  const newIssue = succeed(run(script("loctek-issue"), "Next task"));
  assert.match(newIssue, /issue-003-next-task/);
});

test("Playwright step anchor check rejects duplicate, unknown and reordered comments", (t) => {
  const dir = mkdtempSync(join(tmpdir(), "loctek-mirror-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const cases = join(dir, "cases.json");
  const spec = join(dir, "sample.spec.js");
  const checker = fileURLToPath(new URL("loctek-test-run/scripts/mirror-check.mjs", source));
  writeFileSync(cases, JSON.stringify({ count: 1, cases: [{ id: "TC-001", steps: ["选择日期", "翻页"] }] }));
  const run = (sourceText) => {
    writeFileSync(spec, sourceText);
    return spawnSync(process.execPath, [checker, cases, spec], { encoding: "utf8" });
  };
  const step1 = "// [TC-001_Step1] 选择日期\n";
  const step2 = "// [TC-001_Step2] 翻页\n";
  assert.match(succeed(run(step1 + step2)), /仍须核对实际操作和断言/);
  reject(run(step1 + step2 + step2), /各一次且顺序一致/);
  reject(run(step2 + step1), /各一次且顺序一致/);
  reject(run(step1 + step2 + "// [TC-002_Step1] 额外用例\n"), /TC-002: 用例未定义/);
  reject(run(step1 + 'const label = "[TC-001_Step2]";\n'), /实际: Step1/);
});
