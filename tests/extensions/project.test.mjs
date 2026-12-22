import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, mkdtempSync, rmSync, mkdirSync, writeFileSync } from "node:fs";
import { execFileSync, spawnSync } from "node:child_process";
import { join } from "node:path";
import { tmpdir } from "node:os";

test("both clients see the editing rule and every project skill", () => {
  const guide = readFileSync("CLAUDE.md", "utf8");
  assert.equal(readFileSync("AGENTS.md", "utf8"), guide);
  for (const name of [".rulesync/rules/project.md", ".claude/CLAUDE.md", "make extensions-check"]) {
    assert.ok(guide.slice(0, 2400).includes(name), name);
  }
  const paths = Object.keys(JSON.parse(readFileSync(".rulesync-manifest.json")).files);
  const skills = paths.filter(path => path.startsWith(".agents/skills/"));
  assert.ok(skills.length);
  for (const file of skills) assert.ok(paths.includes(file.replace(".agents/", ".claude/")));
});

test("a force-staged private guide fails even when it is the only change", t => {
  const cwd = mkdtempSync(join(tmpdir(), "extension-index-"));
  t.after(() => rmSync(cwd, { force: true, recursive: true }));
  const git = (...args) => execFileSync("git", args, { cwd });
  git("init", "-q");
  mkdirSync(join(cwd, ".claude"));
  const path = ".claude/ClAuDe.md";
  writeFileSync(join(cwd, path), "never-echo-this");
  git("add", "-f", path);
  const result = spawnSync(process.execPath, [join(process.cwd(), "scripts/extensions/staged.mjs")], { cwd, encoding: "utf8" });
  assert.equal(result.status, 2);
  assert.match(result.stderr, /Private instructions/);
  assert.doesNotMatch(result.stderr, /never-echo-this/);
});
