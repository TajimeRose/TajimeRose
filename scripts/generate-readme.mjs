#!/usr/bin/env node

import { resolve } from "node:path";
import { loadConfig, readFlag, repositoryRoot } from "./lib/config.mjs";
import { generateProfileReadme } from "./lib/readme.mjs";

try {
  const config = await loadConfig(readFlag("--config"));
  await generateProfileReadme({ config, readmePath: resolve(repositoryRoot, "README.md") });
  console.log("Generated README.md from profile.config.json.");
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
