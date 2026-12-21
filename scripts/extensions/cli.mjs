import { binary } from "./tool.mjs";
import { render } from "./render.mjs";
import { readFileSync } from "node:fs";
import { previous, reconcile, retiredCandidates } from "./outputs.mjs";

try {
  const [mode, option, value, ...rest] = process.argv.slice(2);
  const root = process.cwd();
  if (option && (mode !== "check" || !["--base", "--previous"].includes(option) || !value || rest.length)) {
    throw Error("Invalid extensions arguments");
  }
  const prior = option === "--previous" ? readFileSync(value, "utf8") : previous(root, value);
  const historical = option === "--base" ? retiredCandidates(root, value) : [];
  const changed = await reconcile(root, await render(root, await binary()), mode, prior, historical);
  if (changed.length) {
    console.log(changed.join("\n"));
    if (mode === "check") {
      console.error("Run make extensions, review the diff and stage the intended changes.");
      process.exitCode = 1;
    }
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 2;
}
