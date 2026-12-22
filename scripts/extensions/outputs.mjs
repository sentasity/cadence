import { execFileSync, spawnSync } from "node:child_process";
import { createHash, randomUUID } from "node:crypto";
import {
  chmodSync, lstatSync, mkdirSync, readFileSync, readdirSync, renameSync,
  rmdirSync, unlinkSync, writeFileSync,
} from "node:fs";
import { dirname, join } from "node:path";

export const manifest = ".rulesync-manifest.json";
// Check portable spellings even on a case-sensitive runner. Uppercasing also
// pairs the long s with S and the two lowercase Greek sigmas with each other.
const fold = s => s.normalize("NFD").toUpperCase().normalize("NFD");
const digest = bytes => createHash("sha256").update(bytes).digest("hex");
const metadata = e => ({ sha256: digest(e.bytes), executable: e.executable });
const same = (a, b) => a?.sha256 === b?.sha256 && a?.executable === b?.executable;

function unsafe(path) {
  throw Error("Unsafe extension path " + JSON.stringify(path));
}

function validate(paths) {
  const seen = new Map();
  for (const path of paths) {
    if (!["CLAUDE.md", "AGENTS.md"].includes(path) &&
        !/^\.(?:claude\/agents\/[a-z0-9-]+\.md|codex\/agents\/[a-z0-9-]+\.toml)$/.test(path) &&
        !/^\.(claude|agents)\/skills\/[a-z0-9][a-z0-9-]*\/.+$/.test(path)) unsafe(path);
    let prefix = "";
    for (const part of path.split("/")) {
      if (!part || [".", "..", ".GIT"].includes(fold(part)) || /[\\\x00-\x1f]/.test(part)) unsafe(path);
      if (paths.has(prefix)) unsafe(path);
      prefix = prefix ? prefix + "/" + part : part;
      const key = fold(prefix);
      if (seen.has(key) && seen.get(key) !== prefix) unsafe(path);
      seen.set(key, prefix);
    }
  }
}

function parse(bytes) {
  if (!bytes) return {};
  let data;
  try {
    data = JSON.parse(bytes);
  } catch {
    throw Error("Invalid JSON in " + manifest);
  }
  const { version, files } = data ?? {};
  if (version !== 1 || !files || typeof files !== "object" || Array.isArray(files)) throw Error("Unsafe manifest");
  validate(new Set(Object.keys(files)));
  for (const item of Object.values(files)) {
    if (!/^[a-f0-9]{64}$/.test(item?.sha256) || typeof item.executable !== "boolean") throw Error("Unsafe manifest entry");
  }
  return files;
}

// Only a committed inventory authorizes overwrites and retirements.
export function previous(root, base = "HEAD") {
  const git = (...args) => execFileSync("git", args, { cwd: root, encoding: "utf8" });
  if (base === "HEAD") {
    const probe = spawnSync("git", ["rev-parse", "--verify", "--quiet", "HEAD"], { cwd: root });
    if (probe.status === 1) return null; // Unborn branch.
  } else if (!/^[a-f0-9]{40}$/.test(base)) {
    throw Error("Invalid base SHA");
  }
  if (/^0{40}$/.test(base)) return null;
  const tree = git("ls-tree", base, "--", manifest, ".rulesync/rules/project.md");
  if (!tree) return null;
  if (!tree.split("\n").some(line => line.startsWith("100644 blob ") && line.endsWith("\t" + manifest))) {
    throw Error("Missing or unsafe base manifest");
  }
  return git("show", base + ":" + manifest);
}

// A reference can be added and retired in one PR. Only CI checks the entire
// range. These paths must never authorize local replacements or deletions.
export function retiredCandidates(root, base) {
  const range = /^0{40}$/.test(base) ? "HEAD" : base + "..HEAD";
  const commits = execFileSync("git", ["rev-list", "--full-history", range, "--", manifest],
    { cwd: root, encoding: "utf8" });
  const paths = new Set();
  for (const sha of commits.trim().split("\n").filter(Boolean)) {
    for (const path of Object.keys(parse(previous(root, sha)))) paths.add(path);
  }
  return paths;
}

// Inspect each component before descending, including aliases on case-sensitive hosts.
function read(root, path) {
  let file = root;
  let stat;
  const parts = path.split("/");
  for (const [i, part] of parts.entries()) {
    const names = readdirSync(file);
    if (names.some(name => name !== part && fold(name) === fold(part))) unsafe(path);
    file = join(file, part);
    // The filesystem may resolve other aliases that JS case folding misses.
    // A missing spelling must actually be absent, including dangling links.
    stat = lstatSync(file, { throwIfNoEntry: false });
    if (!names.includes(part)) {
      if (stat) unsafe(path);
      return;
    }
    if (!stat) unsafe(path);
    if (i === parts.length - 1 ? !stat.isFile() : !stat.isDirectory()) unsafe(path);
  }
  return { bytes: readFileSync(file), executable: Boolean(stat.mode & 0o111) };
}

function replace(file, { bytes, executable }) {
  const dir = dirname(file);
  mkdirSync(dir, { recursive: true });
  const temp = join(dir, ".extension-" + randomUUID());
  try {
    writeFileSync(temp, bytes, { flag: "wx", mode: 0o600 });
    chmodSync(temp, executable ? 0o755 : 0o644);
    renameSync(temp, file);
  } finally {
    if (lstatSync(temp, { throwIfNoEntry: false })) unlinkSync(temp);
  }
}

function retire(root, path) {
  unlinkSync(join(root, path));
  // Stop at the skill boundary even if it was the last package.
  for (let dir = dirname(path); dir.split("/").length >= 3; dir = dirname(dir)) {
    if (readdirSync(join(root, dir)).length) break;
    rmdirSync(join(root, dir));
  }
}

export async function reconcile(root, desired, mode, prior = previous(root), historical = []) {
  if (!["write", "check"].includes(mode)) throw Error("Unknown extensions command");
  const old = parse(prior);
  const current = read(root, manifest);
  const proposed = parse(current?.bytes);
  const paths = new Set([...Object.keys(old), ...desired.keys()]);
  if (mode === "check") for (const path of historical) paths.add(path);
  validate(paths);
  const files = {};
  const changed = [];
  for (const path of Object.keys(proposed)) {
    if (!paths.has(path) && mode === "write") throw Error("Manifest conflict at " + path);
  }
  for (const path of [...paths].sort()) {
    const actual = read(root, path);
    const have = actual && metadata(actual);
    if (desired.has(path)) files[path] = metadata(desired.get(path));
    if (same(have, files[path])) continue;
    if (mode === "write" && have && !same(have, old[path])) throw Error("Extension conflict at " + path);
    changed.push(path);
  }
  const bytes = Buffer.from(JSON.stringify({ version: 1, files }, null, 2) + "\n");
  const update = current?.executable || !current?.bytes.equals(bytes);
  if (mode === "write") {
    for (const path of changed) {
      if (desired.has(path)) replace(join(root, path), desired.get(path));
      else retire(root, path);
    }
    if (update) replace(join(root, manifest), { bytes, executable: false });
  }
  if (update) changed.push(manifest);
  return changed.sort();
}
