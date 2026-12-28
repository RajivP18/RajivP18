import fs from 'node:fs';
const cfg = JSON.parse(fs.readFileSync(new URL('config.json', import.meta.url)));
const token = process.env.GITHUB_TOKEN;
if (!token) { console.log('No GITHUB_TOKEN: skipping fetch.'); process.exit(0); }

const query = `query($login:String!,$cursor:String){ user(login:$login){
  followers{totalCount} pullRequests{totalCount} issues{totalCount}
  contributionsCollection{ totalCommitContributions contributionCalendar{ totalContributions weeks{ contributionDays{ date contributionCount }}}}
  repositories(first:100, after:$cursor, ownerAffiliations:OWNER, privacy:PUBLIC, isFork:false){
    totalCount pageInfo{hasNextPage endCursor}
    nodes{ stargazerCount languages(first:20){ edges{ size node{name} }}}}}}`;

let cursor = null, user, repos = [];
do {
  const res = await fetch('https://api.github.com/graphql', {
    method: 'POST', headers: { Authorization: `bearer ${token}` },
    body: JSON.stringify({ query, variables: { login: cfg.username, cursor } })
  });
  const json = await res.json();
  if (!res.ok || json.errors) throw new Error(JSON.stringify(json.errors ?? json));
  user = json.data.user;
  repos.push(...user.repositories.nodes);
  cursor = user.repositories.pageInfo.hasNextPage ? user.repositories.pageInfo.endCursor : null;
} while (cursor);

const sizes = {};
for (const r of repos) for (const e of r.languages.edges) sizes[e.node.name] = (sizes[e.node.name] || 0) + e.size;
const c = user.contributionsCollection;
fs.mkdirSync(new URL('data/', import.meta.url), { recursive: true });
fs.writeFileSync(new URL('data/github.json', import.meta.url), JSON.stringify({
  commits: c.totalCommitContributions, prs: user.pullRequests.totalCount, issues: user.issues.totalCount,
  stars: repos.reduce((a, r) => a + r.stargazerCount, 0), repos: user.repositories.totalCount,
  followers: user.followers.totalCount, total: c.contributionCalendar.totalContributions,
  days: c.contributionCalendar.weeks.flatMap(w => w.contributionDays.map(d => [d.date, d.contributionCount])),
  languages: sizes
}));
console.log('Saved profile/data/github.json');
