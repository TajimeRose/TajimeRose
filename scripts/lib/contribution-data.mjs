const api = "https://api.github.com";

async function request(url, as = "json") {
  const headers = { "User-Agent": "TajimeRose-profile-readme" };
  if (url.startsWith(`${api}/`) && process.env.GITHUB_TOKEN) headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  const response = await fetch(url, { headers, signal: AbortSignal.timeout(20000) });
  if (!response.ok) throw new Error(`${response.status} from ${url}`);
  return response[as]();
}

async function pages(path) {
  const out = [];
  for (let page = 1; ; page++) {
    const rows = await request(`${api}${path}${path.includes("?") ? "&" : "?"}per_page=100&page=${page}`);
    out.push(...rows);
    if (rows.length < 100) return out;
  }
}

export function calendar(html) {
  const tooltips = new Map([...html.matchAll(/<tool-tip\b[^>]*\bfor="([^"]+)"[^>]*>\s*(No|[\d,]+) contributions? on /g)]
    .map(([, id, count]) => [id, count === "No" ? 0 : Number(count.replaceAll(",", ""))]));
  const days = [...html.matchAll(/data-date="(\d{4}-\d{2}-\d{2})" id="([^"]+)" data-level="([0-4])"/g)]
    .map(([, date, id, level]) => ({ date, level: Number(level), count: tooltips.get(id) }))
    .sort((a, b) => a.date.localeCompare(b.date));
  if (days.length < 364 || days.length > 373 || days.some((day, index) => !Number.isFinite(day.count) ||
      (index && Date.parse(day.date) - Date.parse(days[index - 1].date) !== 86400000))) {
    throw new Error("GitHub contribution calendar is incomplete or its markup changed");
  }
  return days;
}

export function longestRun(days) {
  let start = 0;
  let length = 0;
  let run = 0;
  days.forEach(({ count }, index) => {
    run = count ? run + 1 : 0;
    if (run > length) [start, length] = [index - run + 1, run];
  });
  return { start, length };
}

export function languageShare(bytes) {
  const sorted = Object.entries(bytes).filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  const top = sorted.slice(0, 5);
  if (sorted.length > 5) top.push(["Other", sorted.slice(5).reduce((sum, [, n]) => sum + n, 0)]);
  const total = top.reduce((sum, [, n]) => sum + n, 0);
  const values = top.map(([name, n]) => ({ name, exact: 100 * n / total, percent: Math.floor(100 * n / total) }));
  const remaining = 100 - values.reduce((sum, row) => sum + row.percent, 0);
  [...values].sort((a, b) => (b.exact - b.percent) - (a.exact - a.percent)).slice(0, remaining).forEach(row => row.percent++);
  return values.filter(row => row.percent);
}

export async function fetchProfile(username) {
  if (!/^[a-z\d](?:[a-z\d-]{0,37}[a-z\d])?$/i.test(username)) throw new Error("Invalid GitHub username");
  const userPath = `/users/${username}`;
  const count = async (endpoint, filter) => {
    const value = await request(`${api}/search/${endpoint}?q=${encodeURIComponent(`author:${username} ${filter}`)}&per_page=1`);
    if (!Number.isSafeInteger(value.total_count) || value.incomplete_results) throw new Error(`Incomplete GitHub ${endpoint} result`);
    return value.total_count;
  };
  const [user, repos, html, commits, prs, issues] = await Promise.all([
    request(api + userPath), pages(`${userPath}/repos?type=owner`),
    request(`https://github.com/users/${username}/contributions`, "text"),
    count("commits", "is:public"), count("issues", "is:pr is:public"), count("issues", "is:issue is:public"),
  ]);
  const owned = repos.filter(repo => !repo.fork && !repo.private);
  const bytes = Object.create(null);
  for (let i = 0; i < owned.length; i += 5) {
    const batch = await Promise.all(owned.slice(i, i + 5).map(repo => request(`${api}/repos/${username}/${encodeURIComponent(repo.name)}/languages`)));
    for (const languages of batch) for (const [name, size] of Object.entries(languages)) {
      bytes[name] = (bytes[name] || 0) + size;
    }
  }
  return {
    avatar: user.avatar_url, days: calendar(html), languages: languageShare(bytes),
    stats: [["Commits", commits], ["PRs", prs], ["Issues", issues], ["Stars", owned.reduce((sum, repo) => sum + repo.stargazers_count, 0)], ["Repos", user.public_repos]],
  };
}
