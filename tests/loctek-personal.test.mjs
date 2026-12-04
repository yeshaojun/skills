import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";

const source = new URL("../skills/loctek-spec/", import.meta.url);
const init = fileURLToPath(new URL("loctek-init/scripts/loctek-init.mjs", source));
function succeed(result) {
  assert.equal(result.status, 0, result.stdout + result.stderr);
  return result.stdout.trim();
}
function reject(result, pattern) {
  assert.equal(result.status, 1, result.stdout + result.stderr);
  assert.match(result.stderr + result.stdout, pattern);
}
function setup(t, initialize = true) {
  const repo = mkdtempSync(join(tmpdir(), "loctek-personal-"));
  t.after(() => rmSync(repo, { recursive: true, force: true }));
  const gitConfig = join(repo, "empty-gitconfig");
  writeFileSync(gitConfig, "");
  const env = { ...process.env, GIT_CONFIG_GLOBAL: gitConfig, GIT_CONFIG_NOSYSTEM: "1", TZ: "UTC" };
  const git = (...args) => spawnSync("git", args, { cwd: repo, env, encoding: "utf8" });
  succeed(git("init", "-q"));
  const run = (script, ...args) => spawnSync(process.execPath, [script, repo, ...args], { cwd: repo, env, encoding: "utf8" });
  if (initialize) succeed(run(init, "--allow-root"));
  const helper = join(repo, "tools/loctek/record-personal.mjs");
  const save = (input) => {
    const file = join(repo, "personal-input.json");
    writeFileSync(file, JSON.stringify(input));
    return run(helper, "--input", file);
  };
  const read = (rel) => {
    const text = readFileSync(join(repo, rel), "utf8");
    const record = JSON.parse(text.match(/^---\n([\s\S]*?)\n---/)[1]);
    return { text, record };
  };
  return { repo, git, run, helper, save, read };
}
function input() {
  return {
    kind: "plan",
    title: "核对配置后再修改权限逻辑",
    timezone: "Asia/Shanghai",
    sources: [{ kind: "document", ref: ".changes/work-reports/ISSUE-001.md", quote: null, revision: null }],
    context: "ISSUE-001 在普通角色下出现 403，管理员正常。",
    content: "先比较角色、环境和实际加载配置。",
    outcome: { status: "pending", summary: "尚未复验。", evidence_refs: [] },
  };
}
const human = { kind: "human", name: "Alice", basis: "explicit-user" };
const ai = { kind: "ai", name: "助手", basis: "current-session" };

// Exercise an old project with custom instructions/workflow, not only a fresh install.
test("reinit adds attributed records once while preserving project instructions and old workflow", (t) => {
  const { repo, run, helper } = setup(t, false);
  const oldFiles = {
    "AGENTS.md": "# 项目规则\n\nLoctek Spec\n\n团队已有规则。\n",
    "CLAUDE.md": "# Claude 自定义规则\n",
    ".cursor/rules/loctek.mdc": "---\nalwaysApply: true\n---\n\n# 自定义 Cursor 规则\n",
    ".changes/README.md": "# 已有项目说明\n",
    ".changes/session-notes/_template.md": "# 旧模板保留\n",
    ".github/workflows/loctek-intent-check.yml": "name: existing-check\n",
  };
  for (const [path, text] of Object.entries(oldFiles)) {
    mkdirSync(dirname(join(repo, path)), { recursive: true });
    writeFileSync(join(repo, path), text);
  }
  const report = succeed(run(init, "--allow-root"));
  assert.match(report, /Existing templates and workflows are preserved/);
  const snapshots = Object.fromEntries(Object.keys(oldFiles).map((path) => [path, readFileSync(join(repo, path), "utf8")]));
  for (const path of ["AGENTS.md", "CLAUDE.md", ".cursor/rules/loctek.mdc", ".changes/README.md"]) {
    assert.ok(snapshots[path].startsWith(oldFiles[path]));
    assert.equal(snapshots[path].split("Loctek Personal Records v1").length - 1, 1);
  }
  for (const path of [".changes/session-notes/_template.md", ".github/workflows/loctek-intent-check.yml"]) assert.equal(snapshots[path], oldFiles[path]);
  succeed(run(init, "--allow-root"));
  for (const [path, text] of Object.entries(snapshots)) assert.equal(readFileSync(join(repo, path), "utf8"), text);
  assert.ok(existsSync(helper));
  assert.ok(existsSync(join(repo, ".changes/personal/README.md")));
  assert.match(succeed(run(helper, "--check")), /Validated 0 personal records/);
});

test("Git recorders get separate folders but never inferred decision ownership", (t) => {
  const { repo, git, save, read, run, helper } = setup(t);
  succeed(git("config", "user.name", "Recorder A"));
  succeed(git("config", "user.email", "a@example.test"));
  const first = succeed(save(input()));
  succeed(git("config", "user.name", "Recorder B"));
  succeed(git("config", "user.email", "b@example.test"));
  const second = succeed(save({ ...input(), proposed_by: ai }));
  const a = read(first).record;
  const b = read(second).record;
  assert.notEqual(first.split("/")[2], second.split("/")[2]);
  assert.equal(a.recorded_by.name, "Recorder A");
  assert.equal(b.recorded_by.basis, "git-config");
  assert.deepEqual(a.decided_by, { kind: "unknown", name: null, basis: "unknown" });
  assert.equal(b.confirmation.status, "unconfirmed");
  assert.equal(b.proposed_by.kind, "ai");
  assert.equal(b.participant.kind, "unknown");
  assert.equal(a.occurred_at, null);
  assert.equal(a.project, ".");
  assert.match(succeed(run(helper, "--check")), /Validated 2 personal records/);
  // Creating review sources never stages or commits the project.
  assert.equal(succeed(git("diff", "--cached", "--name-only")), "");
  assert.ok(existsSync(join(repo, first)));
});

test("unknown identity is allowed and repeated saves are distinct immutable files", (t) => {
  const { save, read, run, helper } = setup(t);
  const first = succeed(save(input()));
  const original = read(first).text;
  const second = succeed(save(input()));
  assert.notEqual(first, second);
  assert.match(first, /^\.changes\/personal\/unknown\/\d{4}-\d{2}-\d{2}\//);
  assert.equal(read(first).text, original);
  const amended = succeed(save({ ...input(), content: "更新：已定位到配置路径。", supersedes: first }));
  assert.equal(read(amended).record.supersedes, first);
  assert.equal(read(first).text, original);
  assert.match(succeed(run(helper, "--check")), /Validated 3 personal records/);
});

test("prompt original, prior context, AI rewrite and reported result remain separate", (t) => {
  const { save, read, run, helper } = setup(t);
  const value = input();
  value.kind = "prompt";
  value.prompt = {
    original: "帮我定位一下问题\n继续",
    context: "此前用户已给出路径、角色和报错；后续回复报告环境变量指向旧目录。",
    improved: "请核对实际加载的环境与配置路径，并按原条件复验。",
    applicability: "已有配置加载异常线索时使用，不能当所有 Bug 的默认根因。",
  };
  value.outcome = { status: "reported", summary: "助手报告修复；尚无实测。", evidence_refs: [value.sources[0].ref] };
  const result = read(succeed(save(value)));
  assert.deepEqual(result.record.prompt, value.prompt);
  assert.equal(result.record.outcome.status, "reported");
  assert.match(result.text, /AI 改写建议/);
  assert.equal(result.record.confirmation.status, "unconfirmed");
  succeed(run(helper, "--check"));
});

test("confirmed human decision needs quote/source and verification evidence is independent", (t) => {
  const { save, read, run, helper } = setup(t);
  const value = input();
  value.kind = "decision";
  value.participant = human;
  value.proposed_by = ai;
  value.decided_by = human;
  value.sources.push({ kind: "conversation", ref: "codex:session-1/message-8", quote: "采用方案 B，保留管理员现有权限。", revision: null });
  value.confirmation = { status: "confirmed", source_ref: value.sources[1].ref };
  const record = read(succeed(save(value))).record;
  assert.equal(record.confirmation.status, "confirmed");
  assert.equal(record.outcome.status, "pending");
  value.kind = "lesson";
  value.outcome = { status: "observed", summary: "原普通角色可用，管理员仍可用。", evidence_refs: [value.sources[0].ref] };
  assert.equal(read(succeed(save(value))).record.outcome.status, "observed");
  value.decided_by = { kind: "human", name: "当前会话用户", basis: "current-session" };
  const sessionDecision = read(succeed(save(value))).record;
  assert.equal(sessionDecision.confirmation.status, "confirmed");
  assert.equal(sessionDecision.decided_by.basis, "current-session");
  assert.match(succeed(run(helper, "--check")), /Validated 3 personal records/);
});

test("invalid claims and mistyped fields are rejected before writing any personal file", (t) => {
  const { repo, save } = setup(t);
  const cases = [
    [(v) => { v.decision_by = human; }, /unknown field decision_by/],
    [(v) => { v.recorded_by = human; }, /unknown field recorded_by/],
    [(v) => { v.decided_by = { ...human, basis: "git-config" }; }, /Git authorship/],
    [(v) => { v.decided_by = ai; v.confirmation = { status: "confirmed", source_ref: v.sources[0].ref }; }, /human decision maker/],
    [(v) => { v.decided_by = human; v.confirmation = { status: "confirmed", source_ref: v.sources[0].ref }; }, /user quote/],
    [(v) => { v.confirmation = { status: "not-applicable", source_ref: null }; }, /Decision\/plan confirmation/],
    [(v) => { v.sources[0].ref = "../another-project/decision.md"; }, /relative path/],
    [(v) => { v.sources[0].ref = "/tmp/decision.md"; }, /relative path/],
    [(v) => { v.timezone = "invalid-zone"; }, /Invalid time zone/],
    [(v) => { v.occurred_at = "2026-02-30T00:00:00Z"; }, /invalid timestamp/],
    [(v) => { v.occurred_at = "2026-12-04"; }, /ISO timestamp/],
    [(v) => { v.outcome.status = "observed"; }, /requires evidence/],
    [(v) => { v.outcome.evidence_refs = ["not-a-source"]; }, /reference sources/],
    [(v) => { v.kind = "prompt"; }, /needs original prompt/],
    [(v) => { v.supersedes = ".changes/personal/unknown/missing.md"; }, /does not exist/],
  ];
  for (const [mutate, message] of cases) {
    const value = input();
    mutate(value);
    reject(save(value), message);
  }
  assert.deepEqual(readdirSync(join(repo, ".changes/personal")).sort(), [".gitkeep", "README.md"]);
});

test("check detects tampered metadata and enforces local recording day", (t) => {
  const { repo, save, read, run, helper } = setup(t);
  const path = succeed(save(input()));
  const { record } = read(path);
  record.decided_by = ai;
  record.confirmation = { status: "confirmed", source_ref: record.sources[0].ref };
  const write = () => writeFileSync(join(repo, path), `---\n${JSON.stringify(record)}\n---\n\n# reading copy\n`);
  write();
  reject(run(helper, "--check"), /human decision maker/);
  record.confirmation = { status: "unconfirmed", source_ref: null };
  record.recorded_at = `${record.day}T00:30:00+08:00`;
  write();
  succeed(run(helper, "--check"));
  record.day = "2000-01-01";
  write();
  reject(run(helper, "--check"), /day must match/);
});

test("check rejects correction cycles rather than trapping future readers", (t) => {
  const { repo, save, read, run, helper } = setup(t);
  const first = succeed(save(input()));
  const second = succeed(save({ ...input(), supersedes: first }));
  const record = read(first).record;
  record.supersedes = second;
  writeFileSync(join(repo, first), `---\n${JSON.stringify(record)}\n---\n`);
  reject(run(helper, "--check"), /supersedes cycle/);
});

test("writer and checker refuse personal directory symlinks", (t) => {
  const { repo, save, run, helper } = setup(t);
  const outside = mkdtempSync(join(tmpdir(), "loctek-outside-"));
  t.after(() => rmSync(outside, { recursive: true, force: true }));
  rmSync(join(repo, ".changes/personal"), { recursive: true });
  symlinkSync(outside, join(repo, ".changes/personal"), "dir");
  reject(save(input()), /Symlink is not allowed/);
  reject(run(helper, "--check"), /Symlink is not allowed/);
  assert.deepEqual(readdirSync(outside), []);
});

test("personal sources survive normal issue archive and fresh CI installs the check", (t) => {
  const { repo, save, read, run, helper } = setup(t);
  const path = succeed(save(input()));
  const original = read(path).text;
  writeFileSync(join(repo, ".changes/issues/ISSUE-001.md"), "---\ntype: issue\nid: ISSUE-001\nstatus: complete\n---\n\n# Completed\n");
  const workflow = readFileSync(join(repo, ".github/workflows/loctek-intent-check.yml"), "utf8");
  assert.match(workflow, /node tools\/loctek\/record-personal.mjs \. --check/);
  const archive = join(repo, "tools/loctek/archive.mjs");
  const preview = succeed(run(archive, "--issue", "ISSUE-001", "--dry-run"));
  assert.doesNotMatch(preview, /\.changes\/personal\//);
  succeed(run(archive, "--issue", "ISSUE-001"));
  assert.equal(read(path).text, original);
  assert.equal(existsSync(join(repo, ".changes/issues/ISSUE-001.md")), false);
  succeed(run(helper, "--check"));
});
