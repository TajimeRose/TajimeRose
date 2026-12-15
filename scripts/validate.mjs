#!/usr/bin/env node

import { execFile } from "node:child_process";
import { access, readFile, readdir } from "node:fs/promises";
import { resolve } from "node:path";
import { promisify } from "node:util";
import { loadConfig, repositoryRoot } from "./lib/config.mjs";
import { ACTIVITY_END, ACTIVITY_START } from "./lib/readme.mjs";
import { strict as check } from "node:assert";
import { languageShare, longestRun } from "./lib/contribution-data.mjs";

const execFileAsync = promisify(execFile);

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

async function validateJavaScript() {
  const scriptDirectory = resolve(repositoryRoot, "scripts");
  const libDirectory = resolve(scriptDirectory, "lib");
  const files = [
    ...(await readdir(scriptDirectory)).filter((file) => file.endsWith(".mjs")).map((file) => resolve(scriptDirectory, file)),
    ...(await readdir(libDirectory)).filter((file) => file.endsWith(".mjs")).map((file) => resolve(libDirectory, file))
  ];
  for (const file of files) await execFileAsync(process.execPath, ["--check", file]);
  return files.length;
}

async function readManifest() {
  try {
    return JSON.parse(await readFile(resolve(repositoryRoot, "assets/hero/manifest.json"), "utf8"));
  } catch (error) {
    if (error.code === "ENOENT") return null;
    throw error;
  }
}

try {
  const config = await loadConfig();
  const scriptCount = await validateJavaScript();
  const readme = await readFile(resolve(repositoryRoot, "README.md"), "utf8");
  const manifest = await readManifest();

  if (manifest) {
    const assetNames = Object.values(manifest.assets || {});
    assert(assetNames.length === 4, "Hero manifest must contain four responsive theme assets.");
    for (const assetName of assetNames) {
      const assetPath = resolve(repositoryRoot, "assets/hero", assetName);
      await access(assetPath);
      const svg = await readFile(assetPath, "utf8");
      assert(svg.startsWith("<svg") && svg.endsWith("</svg>"), `${assetName} is not a complete SVG document.`);
      assert(!svg.includes("${"), `${assetName} contains an unresolved template expression.`);

    }
  }

  const cards = ["header", "about", "stack", "stats", "languages", "streak", "footer",
    ...config.projects.slice(0,4).map((_, i) => `project-${i+1}`), ...config.links.map((_, i) => `link-${i+1}`)];
  for (const card of cards) for (const theme of ["dark", "light"]) {
    const path = `assets/contributions/${card}-${theme}.svg`;
    const svg = await readFile(resolve(repositoryRoot, path), "utf8");
    assert(svg.startsWith("<svg") && svg.trimEnd().endsWith("</svg>") && svg.includes("prefers-reduced-motion"), `Invalid card: ${path}`);
    assert(readme.includes(`./${path}`), `README.md does not reference ${path}.`);
  }
  check.deepEqual(languageShare({ A: 1, B: 1, C: 1 }).map(row => row.percent), [34, 33, 33]);
  check.deepEqual(languageShare({}), []);
  check.deepEqual(longestRun([1,0,1,1].map(count => ({ count }))), { start: 2, length: 2 });
  if (config.activity.enabled) {
    assert(readme.includes(ACTIVITY_START) && readme.includes(ACTIVITY_END), "Generated README is missing activity markers.");
  }

  console.log(`Validated profile configuration and ${scriptCount} JavaScript modules.`);
  console.log(`Validated ${cards.length * 2} contribution SVG references and data self-checks.`);
} catch (error) {
  console.error(`Validation failed: ${error.message}`);
  process.exitCode = 1;
}
