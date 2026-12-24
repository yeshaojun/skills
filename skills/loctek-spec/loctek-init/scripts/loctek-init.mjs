#!/usr/bin/env node
import {
  accessSync,
  appendFileSync,
  chownSync,
  constants,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  statSync,
  unlinkSync,
  writeFileSync,
} from "node:fs";
import { execFileSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const repo = process.argv[2] || process.cwd();
const args = process.argv.slice(3);
const fixPermissions = args.includes("--fix-permissions");
const allowRoot = args.includes("--allow-root");
const upgradeTools = args.includes("--upgrade-tools");
const cliHumanDocsDir = readOptionValue(args, "--human-docs-dir");
const cliRulesFile = readOptionValue(args, "--rules-file");
const now = new Date().toISOString();
const created = [];
const updated = [];
const skipped = [];
const permissionNotes = [];

if (isRoot() && !allowRoot && !fixPermissions) {
  console.error("loctek-init is running as root. This can create root-owned .changes records that normal users cannot update.");
  console.error("Run without sudo, or use --allow-root only inside a root-owned container.");
  console.error("If the project already has root-owned Loctek files, run:");
  console.error("  sudo node <skill-dir>/scripts/loctek-init.mjs . --fix-permissions");
  process.exit(1);
}

const preflight = checkPermissions([".changes", "tools/loctek"]);
if (preflight.length) {
  if (!fixPermissions) {
    console.error("Loctek directories are not writable by the current user.");
    for (const issue of preflight) console.error(`- ${issue}`);
    console.error(`Repair command: ${repairCommand([".changes", "tools/loctek"])}`);
    process.exit(1);
  }
  fixOwnership([".changes", "tools/loctek"]);
  permissionNotes.push("Ran permission repair before initialization.");
}

function ensureDir(path) {
  if (!existsSync(path)) {
    mkdirSync(path, { recursive: true });
    created.push(path);
  }
}

function writeNew(rel, content) {
  const path = join(repo, rel);
  ensureDir(dirname(path));
  if (existsSync(path)) {
    skipped.push(rel);
    return;
  }
  writeFileSync(path, content);
  created.push(rel);
}

function writeManaged(rel, content) {
  const path = join(repo, rel);
  ensureDir(dirname(path));
  if (!existsSync(path)) {
    writeFileSync(path, content);
    created.push(rel);
    return;
  }
  if (!upgradeTools) {
    skipped.push(rel);
    return;
  }
  const current = readFileSync(path, "utf8");
  if (current === content) {
    skipped.push(`${rel} (up to date)`);
    return;
  }
  writeFileSync(path, content);
  updated.push(rel);
}

function writeNewOrAppend(rel, content, marker) {
  const path = join(repo, rel);
  ensureDir(dirname(path));
  if (!existsSync(path)) {
    writeFileSync(path, content);
    created.push(rel);
    return;
  }
  const current = readFileSync(path, "utf8");
  if (current.includes(marker)) {
    skipped.push(rel);
    return;
  }
  appendFileSync(path, `\n\n---\n\n${content.trim()}\n`);
  created.push(`${rel} (appended Loctek rules)`);
}

function template(name) {
  return readFileSync(join(__dirname, "..", "assets", name), "utf8");
}

ensureDir(join(repo, ".changes"));
for (const dir of [
  "issues",
  "work-reports",
  "intents",
  "merge-reports",
  "test-reports",
  "pr",
  "session-notes",
  "personal",
  "archive",
  "adr",
  "releases",
  "qa/req-analysis",
  "qa/blackbox",
  "qa/whitebox",
  "qa/exec",
  "qa/knowledge",
  "qa/checkpoints",
  "qa/checkpoints/baselines",
]) {
  ensureDir(join(repo, ".changes", dir));
  writeNew(join(".changes", dir, ".gitkeep"), "");
}

writeNew(".changes/personal/README.md", template("personal-readme.md"));
writeManaged("tools/loctek/record-personal.mjs", template("record-personal.mjs"));

const configTemplate = cliHumanDocsDir
  ? template("changes-config.yml").replace(/^(\s*directory:\s*)docs\/project$/m, `$1${cliHumanDocsDir}`)
  : template("changes-config.yml");
writeNew(".changes/config.yml", configTemplate);
writeNew(".changes/README.md", template("changes-readme.md"));
writeNew(".changes/session-notes/_template.md", template("session-note-template.md"));
writeNew(".gitmessage", template("gitmessage.txt"));
writeNew(".github/pull_request_template.md", template("pull_request_template.md"));
writeNew(".github/workflows/loctek-intent-check.yml", template("loctek-intent-check.yml"));

const externalRulesFile = cliRulesFile || (existsSync(join(repo, ".changes/collaboration.md")) ? ".changes/collaboration.md" : "");
if (externalRulesFile) {
  if (!existsSync(join(repo, "AGENTS.md"))) writeNew("AGENTS.md", template("AGENTS.md"));
  else skipped.push("AGENTS.md (preserved; detailed rules routed to " + externalRulesFile + ")");
  if (!existsSync(join(repo, "CLAUDE.md"))) writeNew("CLAUDE.md", template("CLAUDE.md"));
  else skipped.push("CLAUDE.md (preserved; detailed rules routed to " + externalRulesFile + ")");
} else {
  writeNewOrAppend("AGENTS.md", template("AGENTS.md"), "Loctek Spec");
  writeNewOrAppend("CLAUDE.md", template("CLAUDE.md"), "Loctek Spec");
}
writeNew(".cursor/rules/loctek.mdc", template("cursor-loctek.mdc"));
const ruleTargets = externalRulesFile
  ? [externalRulesFile, ".cursor/rules/loctek.mdc", ".changes/README.md"]
  : ["AGENTS.md", "CLAUDE.md", ".cursor/rules/loctek.mdc", ".changes/README.md"];
for (const file of ruleTargets) {
  writeNewOrAppend(file, template("personal-rules.md"), "Loctek Personal Records v1");
  writeNewOrAppend(file, template("knowledge-progress-rules.md"), "Loctek Knowledge & Progress v1");
  writeNewOrAppend(file, template("checkpoint-rules.md"), "Loctek Feature Checkpoints v1");
}
writeNew("CODEOWNERS", template("CODEOWNERS"));
writeManaged("tools/loctek/validate-intent.mjs", template("validate-intent.mjs"));
writeManaged("tools/loctek/validate-acceptance.mjs", template("validate-acceptance.mjs"));
writeManaged("tools/loctek/collect-context.mjs", template("collect-context.mjs"));
writeManaged("tools/loctek/check-permissions.mjs", template("check-permissions.mjs"));
writeManaged("tools/loctek/archive.mjs", template("archive.mjs"));
writeManaged("tools/loctek/record-knowledge.mjs", template("record-knowledge.mjs"));
writeManaged("tools/loctek/record-checkpoint.mjs", template("record-checkpoint.mjs"));
writeManaged("tools/loctek/match-checks.mjs", template("match-checks.mjs"));
writeManaged("tools/loctek/sync-docs.mjs", template("sync-docs.mjs"));
writeManaged("tools/loctek/install-git-hooks.mjs", template("install-git-hooks.mjs"));
writeManaged("tools/loctek/hooks/commit-msg", template("commit-msg-hook"));

const humanDocsDir = cliHumanDocsDir || readHumanDocsDir(repo);
writeNew(join(humanDocsDir, "GOALS.md"), template("goals-template.md"));
const humanDocOutputs = ["PROGRESS.md", "DECISIONS.md", "PITFALLS.md"].map((name) => join(humanDocsDir, name));
const missingHumanDocs = humanDocOutputs.filter((rel) => !existsSync(join(repo, rel)));
if (missingHumanDocs.length && existsSync(join(repo, "tools/loctek/sync-docs.mjs"))) {
  try {
    const syncArgs = [join(repo, "tools/loctek/sync-docs.mjs"), repo];
    if (cliHumanDocsDir) syncArgs.push("--dir", cliHumanDocsDir);
    execFileSync(process.execPath, syncArgs, { stdio: "pipe" });
    for (const rel of missingHumanDocs) {
      if (existsSync(join(repo, rel))) created.push(rel);
    }
  } catch (error) {
    permissionNotes.push(`sync-docs initialization skipped: ${error.message}`);
  }
} else {
  for (const rel of humanDocOutputs) skipped.push(rel);
}

if (fixPermissions) {
  fixOwnership([".changes", "tools/loctek"]);
  permissionNotes.push("Ran permission repair after initialization.");
}

const permissionIssues = checkPermissions([".changes", "tools/loctek"]);
if (permissionIssues.length) {
  permissionNotes.push("Permission check failed:");
  permissionNotes.push(...permissionIssues.map((issue) => `  - ${issue}`));
  permissionNotes.push(`Repair command: ${repairCommand([".changes", "tools/loctek"])}`);
} else {
  permissionNotes.push("Permission check passed for .changes and tools/loctek.");
}

const openSpecNotes = openSpecReport();

const report = `# Loctek Init Report

Created at: ${now}
Repository: ${repo}

## Created

${created.length ? created.map((item) => `- ${item}`).join("\n") : "- None"}

## Updated Managed Tools

${updated.length ? updated.map((item) => `- ${item}`).join("\n") : "- None"}

## Skipped Existing Files

${skipped.length ? skipped.map((item) => `- ${item}`).join("\n") : "- None"}

## Knowledge & Human Docs Upgrade

Human-readable docs directory: ${humanDocsDir}/ (GOALS.md, PROGRESS.md, DECISIONS.md, PITFALLS.md)
Knowledge check: node tools/loctek/record-knowledge.mjs . --check
Preflight matcher: node tools/loctek/match-checks.mjs . --staged
Docs sync: node tools/loctek/sync-docs.mjs .

## Personal Review Upgrade

Personal records: .changes/personal/README.md
Check: node tools/loctek/record-personal.mjs . --check
Existing templates and workflows are preserved. If the existing workflow was skipped, add the check above to the project CI. Existing session/work templates follow the appended personal attribution rules. This supplies review sources, not automatic daily summaries.

## Permission Check

${permissionNotes.length ? permissionNotes.map((item) => `- ${item}`).join("\n") : "- None"}

## OpenSpec Compatibility

${openSpecNotes.map((item) => `- ${item}`).join("\n")}

## Next Steps

- Review .changes/config.yml.
- Run: node tools/loctek/check-permissions.mjs
- Run: node tools/loctek/install-git-hooks.mjs
- Ask AI tools to follow AGENTS.md, CLAUDE.md, or .cursor/rules/loctek.mdc and record important decisions in .changes/session-notes/.
- Configure branch protection so CI must pass before merging.
- Ask an agent to use $loctek-issue for the first feature breakdown.
`;

writeNew(".changes/init-report.md", report);

console.log(report);

function checkPermissions(relPaths) {
  const issues = [];
  for (const rel of relPaths) {
    const path = join(repo, rel);
    if (!existsSync(path)) continue;
    for (const item of walk(path)) checkOnePath(item, issues);
  }
  return [...new Set(issues)];
}

function walk(path) {
  const out = [path];
  const stat = statSync(path);
  if (!stat.isDirectory()) return out;
  for (const entry of readdirSync(path)) out.push(...walk(join(path, entry)));
  return out;
}

function checkOnePath(path, issues) {
  const stat = statSync(path);
  const rel = path.startsWith(`${repo}/`) ? path.slice(repo.length + 1) : path;
  const owner = ownerText(stat);
  if (isRootOwned(stat) && !isRoot()) issues.push(`${rel} is owned by root (${owner}).`);
  try {
    accessSync(path, constants.W_OK);
    if (stat.isDirectory()) {
      const probe = join(path, `.loctek-permission-check-${process.pid}`);
      writeFileSync(probe, "ok\n");
      unlinkSync(probe);
    }
  } catch {
    issues.push(`${rel} is not writable by current user (${owner}).`);
  }
}

function fixOwnership(relPaths) {
  const target = targetUser();
  if (target.uid === undefined || target.gid === undefined) {
    permissionNotes.push("Cannot determine target uid/gid for permission repair.");
    return;
  }
  for (const rel of relPaths) {
    const path = join(repo, rel);
    if (!existsSync(path)) continue;
    chownRecursive(path, target.uid, target.gid);
  }
}

function chownRecursive(path, uid, gid) {
  chownSync(path, uid, gid);
  const stat = statSync(path);
  if (!stat.isDirectory()) return;
  for (const entry of readdirSync(path)) chownRecursive(join(path, entry), uid, gid);
}

function targetUser() {
  const sudoUid = Number(process.env.SUDO_UID);
  const sudoGid = Number(process.env.SUDO_GID);
  if (Number.isInteger(sudoUid) && Number.isInteger(sudoGid)) return { uid: sudoUid, gid: sudoGid };
  if (typeof process.getuid === "function" && typeof process.getgid === "function") {
    return { uid: process.getuid(), gid: process.getgid() };
  }
  return {};
}

function isRoot() {
  return typeof process.getuid === "function" && process.getuid() === 0;
}

function isRootOwned(stat) {
  return typeof stat.uid === "number" && stat.uid === 0;
}

function ownerText(stat) {
  return typeof stat.uid === "number" ? `uid:${stat.uid} gid:${stat.gid}` : "owner unknown";
}

function repairCommand(relPaths) {
  const existing = relPaths.filter((rel) => existsSync(join(repo, rel)));
  const targets = existing.length ? existing.join(" ") : relPaths.join(" ");
  return `sudo chown -R "$(id -u):$(id -g)" ${targets}`;
}

function openSpecReport() {
  const root = join(repo, "openspec");
  if (!existsSync(root)) return ["No openspec/ directory detected."];
  const notes = ["Detected openspec/ directory."];
  if (existsSync(join(root, "specs"))) notes.push("Loctek will read openspec/specs/ as supplemental behavior baseline.");
  if (existsSync(join(root, "changes"))) notes.push("Loctek will read active openspec/changes/ as supplemental proposal/design/tasks context.");
  notes.push("Loctek will not overwrite or archive OpenSpec artifacts.");
  return notes;
}

function readHumanDocsDir(base) {
  const cfgPath = join(base, ".changes", "config.yml");
  if (!existsSync(cfgPath)) return "docs/project";
  const text = readFileSync(cfgPath, "utf8");
  const out = [];
  let active = false;
  for (const line of text.split(/\r?\n/)) {
    if (!active) {
      if (line.trimEnd() === "human_docs:") active = true;
      continue;
    }
    if (/^\S/.test(line)) break;
    out.push(line);
  }
  const match = out.join("\n").match(/^\s*directory:\s*(.+)$/m);
  return match ? match[1].trim().replace(/^["']|["']$/g, "") : "docs/project";
}

function readOptionValue(rawArgs, flag) {
  for (let i = 0; i < rawArgs.length; i += 1) {
    const arg = rawArgs[i];
    if (arg === flag && rawArgs[i + 1] && !rawArgs[i + 1].startsWith("--")) {
      return rawArgs[i + 1].trim().replace(/^\/+|\/+$/g, "");
    }
    if (arg.startsWith(`${flag}=`)) {
      return arg.slice(flag.length + 1).trim().replace(/^\/+|\/+$/g, "");
    }
  }
  return "";
}
