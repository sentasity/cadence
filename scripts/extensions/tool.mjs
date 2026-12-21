import { createHash } from "node:crypto";
import { createReadStream, createWriteStream, lstatSync, mkdirSync, mkdtempSync, rmSync, renameSync, chmodSync } from "node:fs";
import { homedir } from "node:os";
import { resolve, join } from "node:path";
import { pipeline } from "node:stream/promises";
import lock from "./rulesync.lock.json" with { type: "json" };

const platform = `${process.platform}-${process.arch}`;
const asset = "rulesync-" + platform;

async function verify(file) {
  const hash = createHash("sha256");
  for await (const chunk of createReadStream(file)) hash.update(chunk);
  if (hash.digest("hex") !== lock.sha256[platform]) throw Error("Rulesync checksum mismatch");
}

export async function binary({ install = false } = {}) {
  if (!lock.sha256[platform]) throw Error("Unsupported Rulesync platform " + platform);
  let dir = resolve(process.env.XDG_CACHE_HOME || join(homedir(), ".cache"));
  if (install) mkdirSync(dir, { recursive: true });
  for (const part of ["", "sentasity", "rulesync", lock.version]) {
    dir = join(dir, part);
    const stat = lstatSync(dir, { throwIfNoEntry: false });
    if (stat && !stat.isDirectory()) throw Error("Unsafe cache directory " + dir);
    if (!stat && install) mkdirSync(dir, { mode: 0o700, recursive: true });
  }
  const file = join(dir, asset);
  const stat = lstatSync(file, { throwIfNoEntry: false });
  if (!stat) {
    if (!install) throw Error("Missing Rulesync. Run make extensions-tools");
    const tmp = mkdtempSync(join(dir, ".download-"));
    try {
      const dest = join(tmp, asset);
      const response = await fetch(`https://github.com/dyoshikawa/rulesync/releases/download/v${lock.version}/${asset}`);
      if (!response.ok) throw Error("Rulesync download failed, HTTP " + response.status);
      await pipeline(response.body, createWriteStream(dest, { mode: 0o600, flags: "wx" }));
      await verify(dest);
      chmodSync(dest, 0o700);
      renameSync(dest, file);
    } finally {
      rmSync(tmp, { recursive: true, force: true });
    }
  } else if (!stat.isFile()) {
    throw Error("Unsafe Rulesync cache entry");
  }
  await verify(file);
  return file;
}

if (import.meta.main) console.log(await binary({ install: true }));
