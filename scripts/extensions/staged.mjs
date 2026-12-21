import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync, symlinkSync } from "node:fs";
import { dirname, join } from "node:path";
import { tmpdir } from "node:os";
import { previous } from "./outputs.mjs";

const checker = "scripts/extensions/cli.mjs";
const relevant = /^(?:\.rulesync(?:\/|$)|\.rulesync-manifest\.json$|rulesync\.jsonc$|(?:CLAUDE|AGENTS)\.md$|\.(?:agents|claude|codex)(?:$|\/(?:skills|agents)(?:\/|$))|scripts\/extensions(?:\/|$)|Makefile$|\.pre-commit-config\.yaml$|\.github\/workflows\/extensions\.yml$)/i;
const git = (...args) => execFileSync("git", args, { encoding: "utf8", maxBuffer: 32 << 20 }).split("\0").filter(Boolean);

function extract(cwd) {
  const files = new Map();
  for (const row of git("ls-files", "--stage", "-z")) {
    const tab = row.indexOf("\t");
    const path = row.slice(tab + 1);
    if (!relevant.test(path)) continue;
    const [mode, oid, stage] = row.slice(0, tab).split(" ");
    if (stage !== "0" || path.split("/").some(part => ["", ".", ".."].includes(part))) {
      throw Error("Unsafe or unresolved index entry");
    }
    if (!["100644", "100755"].includes(mode)) {
      // Represent foreign links as inert collisions, never read or follow their targets.
      if (!/^\.(agents|claude)\/skills\//.test(path)) throw Error("Unsafe staged path " + path);
      mkdirSync(dirname(join(cwd, path)), { recursive: true });
      files.set(path, { link: true });
    } else files.set(path, { mode, oid });
  }
  if (!files.has(checker) || !files.has("scripts/extensions/staged.mjs")) throw Error("Missing staged extensions checker");
  // Raw blobs avoid checkout filters. Do not create even inert links until all writes finish.
  // One Git process for all staged blobs. Never interpret path text as a revision.
  const objects = [...files.values()].filter(row => row.oid).map(row => row.oid);
  const batch = execFileSync("git", ["cat-file", "--batch"], {
    input: objects.join("\n") + "\n", maxBuffer: 64 << 20,
  });
  let offset = 0;
  for (const [path, { oid, mode }] of files) {
    if (!oid) continue;
    const dest = join(cwd, path);
    mkdirSync(dirname(dest), { recursive: true });
    const end = batch.indexOf(10, offset);
    const [id, type, size] = batch.toString("ascii", offset, end).split(" ");
    if (end < 0 || id !== oid || type !== "blob" || !/^\d+$/.test(size)) throw Error("Invalid index blob");
    const bytes = batch.subarray(end + 1, end + 1 + Number(size));
    offset = end + 2 + Number(size);
    if (batch[offset - 1] !== 10) throw Error("Incomplete index blob");
    writeFileSync(dest, bytes, { flag: "wx", mode: mode === "100755" ? 0o755 : 0o644 });
  }
  for (const [path, { link }] of files) {
    if (link) symlinkSync("unresolved-link", join(cwd, path));
  }
}

function check() {
  // Guard the active index before the unrelated-path shortcut or any blob reads.
  if (git("ls-files", "-z", "--", ":(icase,literal).claude/CLAUDE.md").length) {
    throw Error("Private instructions must stay out of the index.");
  }
  // --no-renames lists both names, even if the new path is outside our roots.
  if (!git("diff", "--cached", "--name-only", "--no-renames", "-z").some(path => relevant.test(path))) return 0;
  const temp = mkdtempSync(join(tmpdir(), "staged-extensions-"));
  try {
    const cwd = join(temp, "project");
    const base = join(temp, "previous.json");
    writeFileSync(base, previous(process.cwd()) ?? "");
    mkdirSync(cwd);
    extract(cwd);
    const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith("GIT_")));
    const result = spawnSync(process.execPath, [checker, "check", "--previous", base], { cwd, env, stdio: "inherit" });
    return result.status ?? 2;
  } finally {
    rmSync(temp, { recursive: true, force: true });
  }
}

try {
  process.exitCode = check();
} catch (error) {
  console.error(error.message);
  process.exitCode = 2;
}
