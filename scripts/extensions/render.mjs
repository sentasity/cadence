import { execFile } from "node:child_process";
import { isDeepStrictEqual, promisify } from "node:util";
import { tmpdir } from "node:os";
import { join, dirname, isAbsolute } from "node:path";
import {
  lstatSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync,
} from "node:fs";

const run = promisify(execFile);
const config = { targets: ["claudecode", "codexcli"], features: ["rules", "skills", "subagents"], delete: false };
const roots = ["CLAUDE.md", "AGENTS.md"];
const skill = /^\.(claude|agents)\/skills\/[a-z0-9][a-z0-9-]*\/.+/;

function walk(root, path, visit) {
  const file = join(root, path);
  const stat = lstatSync(file);
  if (stat.isDirectory()) {
    for (const name of readdirSync(file)) walk(root, path + "/" + name, visit);
  } else if (stat.isFile()) {
    visit(path, { bytes: readFileSync(file), executable: Boolean(stat.mode & 0o111) });
  } else {
    throw Error("Unsafe link or special file " + path);
  }
}

export async function render(root, executable) {
  if (!isAbsolute(executable)) throw Error("Expected absolute Rulesync path");
  const tmp = mkdtempSync(join(tmpdir(), "extensions-"));
  const cwd = join(tmp, "project");
  const home = join(tmp, "home");
  try {
    mkdirSync(home);
    mkdirSync(cwd);
    const inputs = new Map();
    if (!lstatSync(join(root, ".rulesync")).isDirectory()) throw Error("Unsafe .rulesync");
    for (const path of ["rulesync.jsonc", ".rulesync/rules", ".rulesync/skills", ".rulesync/subagents"]) {
      if ((path.endsWith("/skills") || path.endsWith("/subagents")) && !lstatSync(join(root, path), { throwIfNoEntry: false })) continue;
      walk(root, path, (name, entry) => {
        inputs.set(name, entry);
        const dest = join(cwd, name);
        mkdirSync(dirname(dest), { recursive: true });
        writeFileSync(dest, entry.bytes, { flag: "wx", mode: entry.executable ? 0o755 : 0o644 });
      });
    }
    let settings;
    try {
      settings = JSON.parse(inputs.get("rulesync.jsonc").bytes);
    } catch {
      throw Error("Invalid JSON in rulesync.jsonc");
    }
    if (!isDeepStrictEqual(settings, config)) {
      throw Error("Unsupported Rulesync configuration");
    }
    if (!inputs.has(".rulesync/rules/project.md")) throw Error("Missing project rule");
    await run(executable, ["generate"], {
      cwd, env: { HOME: home, XDG_CONFIG_HOME: join(home, ".config"), XDG_CACHE_HOME: join(home, ".cache"),
        CLAUDE_CONFIG_DIR: join(home, ".claude"), CODEX_HOME: join(home, ".codex"), TMPDIR: tmp, CI: "true" },
    }).catch((error) => { throw Error(`Rulesync generation failed (${error.code}). Check the shared inputs.`); });
    const outputs = new Map();
    for (const path of readdirSync(cwd)) {
      if (path === ".rulesync" || path === "rulesync.jsonc") continue;
      walk(cwd, path, (name, entry) => {
        if (!roots.includes(name) && !skill.test(name) && !/^\.(?:claude\/agents\/[a-z0-9-]+\.md|codex\/agents\/[a-z0-9-]+\.toml)$/.test(name)) throw Error("Unexpected output " + name);
        const source = inputs.get(name.replace(/^\.(claude|agents)\//, ".rulesync/"));
        outputs.set(name, { bytes: entry.bytes, executable: source?.executable ?? entry.executable });
      });
    }
    for (const path of roots) {
      if (!outputs.has(path)) throw Error("Missing generated " + path);
    }
    for (const name of inputs.keys()) {
      if (name.startsWith(".rulesync/subagents/")) {
        const id = name.slice(".rulesync/subagents/".length, -3);
        for (const path of [`.claude/agents/${id}.md`, `.codex/agents/${id}.toml`]) {
          if (!outputs.has(path)) throw Error("Missing generated " + path);
        }
        continue;
      }
      if (!name.startsWith(".rulesync/skills/")) continue;
      for (const dir of [".claude", ".agents"]) {
        const path = name.replace(".rulesync", dir);
        if (!outputs.has(path)) throw Error("Missing generated " + path);
      }
    }
    return outputs;
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
}
