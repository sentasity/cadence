import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync, cpSync, rmSync, symlinkSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { render } from "../../scripts/extensions/render.mjs";
import { binary } from "../../scripts/extensions/tool.mjs";

function fixture(t) {
  const root = mkdtempSync(join(tmpdir(), "render-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  cpSync("rulesync.jsonc", join(root, "rulesync.jsonc"));
  function put(file, bytes, mode = 0o644) {
    mkdirSync(join(root, file, ".."), { recursive: true });
    writeFileSync(join(root, file), bytes, { mode });
  }
  put(".rulesync/rules/project.md", "---\nroot: true\ntargets: ['*']\n---\nSHARED_ONLY\n");
  put(".rulesync/skills/sample/SKILL.md", "---\nname: sample\ndescription: Sample skill\n---\nDo it.\n");
  put(".rulesync/skills/sample/references/a.txt", Buffer.from([0, 1, 255]));
  put(".rulesync/skills/sample/scripts/run", "#!/bin/sh\nexit 0\n", 0o755);
  put(".claude/CLAUDE.md", "PRIVATE_ONLY");
  put(".gitignore", ".claude/CLAUDE.md\n");
  return root;
}

test("concurrent renders keep private data out and preserve both packages", async (t) => {
  const root = fixture(t);
  const exe = await binary();
  const [a, b] = await Promise.all([render(root, exe), render(fixture(t), exe)]);
  assert.deepEqual(a, b);
  assert.equal(a.size, 8);
  for (const name of ["CLAUDE.md", "AGENTS.md"]) {
    assert.match(a.get(name).bytes.toString(), /SHARED_ONLY/);
    assert.doesNotMatch(a.get(name).bytes.toString(), /PRIVATE_ONLY/);
  }
  for (const dir of [".claude", ".agents"]) {
    const prefix = dir + "/skills/sample/";
    assert.match(a.get(prefix + "SKILL.md").bytes.toString(), /Do it/);
    assert.deepEqual(a.get(prefix + "references/a.txt").bytes, Buffer.from([0, 1, 255]));
    assert.equal(a.get(prefix + "scripts/run").executable, true);
  }
  assert.deepEqual(readdirSync(join(root, ".claude")), ["CLAUDE.md"]);
});

test("a linked input cannot import a private sibling", async (t) => {
  const root = fixture(t);
  symlinkSync(join(fixture(t), ".claude"), join(root, ".rulesync/skills/sample/out"));
  await assert.rejects(render(root, await binary()), /unsafe|link/i);
});

test("an absent, corrupt or linked cached tool is never executed", async (t) => {
  const cache = fixture(t);
  const saved = process.env.XDG_CACHE_HOME;
  process.env.XDG_CACHE_HOME = cache;
  t.after(() => {
    if (saved === undefined) delete process.env.XDG_CACHE_HOME;
    else process.env.XDG_CACHE_HOME = saved;
  });
  const dir = join(cache, "sentasity/rulesync/52.0.0");
  const file = join(dir, `rulesync-${process.platform}-${process.arch}`);
  await assert.rejects(binary(), /make extensions-tools/);
  mkdirSync(dir, { recursive: true });
  writeFileSync(file, "corrupt", { mode: 0o700 });
  await assert.rejects(binary(), /checksum/i);
  rmSync(file);
  symlinkSync(join(cache, ".gitignore"), file);
  await assert.rejects(binary(), /unsafe|link/i);
});
