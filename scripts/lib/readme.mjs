import { readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { escapeXml as esc } from "./xml.mjs";

export const ACTIVITY_START = "<!-- AUTO:ACTIVITY:START -->";
export const ACTIVITY_END = "<!-- AUTO:ACTIVITY:END -->";

function picture(path, alt, dark = `${path}-dark.svg`, light = `${path}-light.svg`) {
  return `<picture>\n  <source media="(prefers-color-scheme: dark)" srcset="${dark}">\n  <source media="(prefers-color-scheme: light)" srcset="${light}">\n  <img src="${dark}" alt="${esc(alt)}" width="100%">\n</picture>`;
}

export async function generateProfileReadme({ config, readmePath }) {
  let existing = "";
  try { existing = await readFile(readmePath, "utf8"); }
  catch (error) { if (error.code !== "ENOENT") throw error; }
  const start = existing.indexOf(ACTIVITY_START), end = existing.indexOf(ACTIVITY_END);
  const activity = start >= 0 && end > start ? existing.slice(start + ACTIVITY_START.length, end).trim() : "";
  const image = (id, alt) => picture(`./assets/contributions/${id}`, alt);
  const linked = (url, body) => `<a href="${esc(url)}">\n${body}\n</a>`;
  const section = (name, body) => `## ${name}\n\n${body}`;
  const parts = [
    "<!-- Generated profile. Edit profile.config.json; run npm run cards and npm run generate:readme. -->",
    image("header", `${config.profile.name} — ${config.profile.headline}. ${config.profile.affiliation} / ${config.profile.location}`),
    section("About", image("about", config.profile.about.join(" "))),
    section("Tech stack", image("stack", config.techStack.join(", "))),
    section("Public GitHub stats", image("stats", "Commits, pull requests, issues, stars, and public repositories") + "\n\n<sub>Commits, PRs, and issues indexed by GitHub public search. Stars are from owned, non-fork public repos.</sub>"),
    section("Languages", image("languages", "Language share: 100 squares, one per percentage point") + "\n\n<sub>Share of language bytes across owned, non-fork public repos, rounded to whole percentages.</sub>"),
    section("Contribution streak", image("streak", "GitHub contribution calendar and longest streak in the displayed period")),
    section("Selected work", config.projects.slice(0,4).map((project,i) => linked(project.url, image(`project-${i+1}`, `${project.name} — ${project.heroLabel}. ${project.summary}`))).join("\n\n")),
    section("Links", config.links.map((link,i) => linked(link.url, image(`link-${i+1}`, link.label))).join("\n\n")),
    `<details>\n<summary>What I build and explore</summary>\n\n${config.focus.map(item => `- **${item.name}:** ${item.description}`).join("\n")}\n\n${config.research.narrative}\n\n</details>`,
    `<details>\n<summary>Contribution Invaders</summary>\n\n${picture("", "Commit Invaders", "./assets/commit-invaders-dark.svg", "./assets/commit-invaders.svg")}\n\n</details>`,
    ...(config.activity.enabled ? [`<details>\n<summary>Recent public activity</summary>\n\n${ACTIVITY_START}\n${activity || "_Recent public activity will appear here after the workflow runs._"}\n${ACTIVITY_END}\n\n</details>`] : []),
    image("footer", `Git push animation. ${config.footer}`),
  ];
  const output = parts.join("\n\n") + "\n";
  await writeFile(resolve(readmePath), output);
  return output;
}
