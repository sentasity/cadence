import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { join, dirname } from "node:path";
import { tmpdir } from "node:os";
import {
  chmodSync, existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync,
  readdirSync, readlinkSync, rmSync, symlinkSync, writeFileSync,
} from "node:fs";
import { reconcile } from "../../scripts/extensions/outputs.mjs";

const alpha = ".agents/skills/alpha/SKILL.md";
const asset = ".agents/skills/alpha/scripts/run";
const beta = ".claude/skills/beta/SKILL.md";
const gamma = ".claude/skills/gamma/SKILL.md";
const privateFile = ".agents/skills/alpha/local";
const neighbor = ".claude/skills/neighbor/SKILL.md";
const link = ".claude/skills/other";
const manifest = ".rulesync-manifest.json";
const entry = (s, executable = false) => ({ bytes: Buffer.from(s), executable });
const initial = new Map([[alpha, entry("a")], [asset, entry("b", true)], [beta, entry("c")]]);
const next = new Map([[gamma, entry("d")]]);

function git(root, ...args) {
  return execFileSync("git", ["-c", "user.name=Fixture", "-c", "user.email=test@example.org",
    "-c", "core.hooksPath=/dev/null", "-c", "commit.gpgsign=false", ...args], { cwd: root, encoding: "utf8" });
}
function commit(root) {
  git(root, "add", ".");
  git(root, "commit", "-qm", "fixture");
}
function put(root, path, body) {
  mkdirSync(dirname(join(root, path)), { recursive: true });
  writeFileSync(join(root, path), body);
}
async function setup(t) {
  const root = mkdtempSync(join(tmpdir(), "outputs-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  git(root, "init", "-q");
  put(root, neighbor, "foreign");
  symlinkSync("neighbor", join(root, link));
  put(root, privateFile, "private");
  await reconcile(root, initial, "write");
  commit(root);
  return root;
}

function snapshot(root, paths = readdirSync(root, { recursive: true }).filter(p => !p.startsWith(".git"))) {
  return paths.sort().map(p => {
    const path = join(root, p);
    const s = lstatSync(path);
    return [p, s.mode, s.mtimeMs, s.isSymbolicLink() ? readlinkSync(path) : s.isFile() ? readFileSync(path) : null];
  });
}

test("rename, stale asset and last retirement leave neighbors and their modes alone", async (t) => {
  const root = await setup(t);
  const before = snapshot(root);
  const others = [neighbor, link, privateFile];
  const saved = snapshot(root, others);
  assert.ok(lstatSync(join(root, asset)).mode & 0o100);
  assert.ok((await reconcile(root, next, "check")).includes(asset));
  assert.deepEqual(snapshot(root), before);
  assert.equal(git(root, "status", "--porcelain"), "");
  await reconcile(root, next, "write");
  assert.equal(existsSync(join(root, asset)), false);
  assert.equal(existsSync(dirname(join(root, beta))), false);
  assert.deepEqual(await reconcile(root, next, "check"), []);
  const written = snapshot(root);
  assert.deepEqual(await reconcile(root, next, "write"), []);
  assert.deepEqual(snapshot(root), written);
  commit(root);
  await reconcile(root, new Map(), "write");
  assert.equal(existsSync(join(root, gamma)), false);
  assert.deepEqual(snapshot(root, others), saved);
  assert.deepEqual(await reconcile(root, new Map(), "check"), []);
});

for (const [reason, change] of [
  ["modified owned file", (r, d) => { d.set(alpha, entry("rewrite")); put(r, alpha, "mine"); }],
  ["edited retirement", r => put(r, asset, "mine")],
  ["mode change", r => chmodSync(join(r, asset), 0o644)],
  ["new collision", r => put(r, gamma, "mine")],
  ["symlinked ancestor", (r, d) => d.set(link + "/x", entry("x"))],
  ["linked file", r => { mkdirSync(dirname(join(r, gamma))); symlinkSync("../neighbor/SKILL.md", join(r, gamma)); }],
  ["absolute", (r, d) => d.set(join(r, "AGENTS.md"), entry("x"))],
  ["traversal", (r, d) => d.set(".claude/skills/x/../../settings.json", entry("x"))],
  ["case alias", (r, d) => d.set(gamma.toLowerCase(), entry("x"))],
  ["existing alias", r => put(r, gamma.toLowerCase(), "d")],
  ["parent alias", (r, d) => { d.set(".agents/skills/z/REF/x", entry("x")); d.set(".agents/skills/z/ref/y", entry("y")); }],
  ["file as parent", (r, d) => d.set(gamma + "/child", entry("x"))],
  ["forged ownership", r => {
    const m = JSON.parse(readFileSync(join(r, manifest)));
    m.files[privateFile] = m.files[alpha];
    put(r, privateFile, "a");
    put(r, manifest, JSON.stringify(m));
  }],
]) {
  test("full preflight rejects " + reason, async (t) => {
    const root = await setup(t);
    const desired = new Map(next);
    change(root, desired);
    const before = snapshot(root);
    await assert.rejects(reconcile(root, desired, "write"), /conflict|unsafe/i);
    assert.deepEqual(snapshot(root), before);
  });
}

test("a filesystem alias cannot redirect a write through a foreign symlink", async t => {
  const root = await setup(t);
  const dir = join(root, ".agents/skills/other");
  mkdirSync(dir);
  put(root, neighbor.replace("SKILL.md", "run"), "original");
  const target = join(root, dirname(neighbor));
  // macOS can resolve ASCII 's' to the long s even though lowercase strings differ.
  symlinkSync(target, join(dir, "ſcripts"));
  const desired = new Map(initial);
  desired.set(".agents/skills/other/scripts/run", entry("replacement"));
  const before = snapshot(root);
  await assert.rejects(reconcile(root, desired, "write"), /unsafe/i);
  assert.deepEqual(snapshot(root), before);
  assert.equal(readFileSync(join(target, "run"), "utf8"), "original");
});

test("two new paths cannot have case-equivalent parent directories", async t => {
  const root = await setup(t);
  const desired = new Map(initial);
  desired.set(".agents/skills/new/scripts/a", entry("a"));
  desired.set(".agents/skills/new/ſcripts/b", entry("b"));
  const before = snapshot(root);
  await assert.rejects(reconcile(root, desired, "write"), /unsafe/i);
  assert.deepEqual(snapshot(root), before);
});
