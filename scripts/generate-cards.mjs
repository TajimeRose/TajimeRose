import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { loadConfig, repositoryRoot } from "./lib/config.mjs";
import { fetchProfile } from "./lib/contribution-data.mjs";
import { renderCards, sampleAvatar } from "./lib/contribution-cards.mjs";

const slugs = { "Next.js": "nextdotjs", "Node.js": "nodedotjs", "C++": "cplusplus", "C#": "sharp", "HTML": "html5", "CSS": "css", "Tailwind CSS": "tailwindcss", ".NET": "dotnet", "VS Code": "vscode" };
const config = await loadConfig();
const data = await fetchProfile(config.profile.username);
const portrait = new URL(data.avatar);
if (portrait.origin !== "https://avatars.githubusercontent.com") throw new Error("Unexpected GitHub avatar host");
const [avatar, entries] = await Promise.all([
  fetch(portrait, { signal: AbortSignal.timeout(15000) }).then(async response => {
    if (!response.ok) throw new Error(`Avatar request returned ${response.status}`);
    return sampleAvatar(Buffer.from(await response.arrayBuffer()));
  }),
  Promise.all(config.techStack.map(async label => {
    const slug = slugs[label] || label.toLowerCase().replace(/[^a-z0-9]/g, "");
    const response = await fetch(`https://cdn.jsdelivr.net/npm/simple-icons@14.15.0/icons/${slug}.svg`, { signal: AbortSignal.timeout(15000) });
    if (response.status === 404) return [label, null];
    if (!response.ok) throw new Error(`Icon request returned ${response.status} for ${label}`);
    const path = (await response.text()).match(/<path d="([Mm][\dA-Za-z., +\-]+)"/);
    if (!path) throw new Error(`Invalid SVG path for ${label}`);
    return [label, path[1]];
  })),
]);
const out = resolve(repositoryRoot, "assets/contributions");
await mkdir(out, { recursive: true });
const cards = renderCards(config, data, avatar, Object.fromEntries(entries));
await Promise.all(cards.map(([name, svg]) => writeFile(resolve(out, name), svg)));
console.log(`Generated ${cards.length} cards; ${data.stats.map(([key, value]) => `${key}: ${value}`).join(", ")}`);
