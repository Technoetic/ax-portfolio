import { createHash } from 'node:crypto';
import { execFile } from 'node:child_process';
import { open, readFile, rename, rm } from 'node:fs/promises';
import { isDeepStrictEqual, promisify } from 'node:util';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const metricsPath = fileURLToPath(new URL('../assets/metrics.json', import.meta.url));
const owner = 'Technoetic';
const router = 'decision-router';
const trace = 'epcis';
// For epcis, the Atlas plugin ID stays stable while the public repository is EPCIS-CBV.
const repositoryName = project => project === 'mes-barcode-bqa' ? 'bqa' : project === trace ? 'EPCIS-CBV' : project;
const repositoryUrl = project => 'https://github.com/' + owner + '/' + repositoryName(project);
const plugins = ['agentic-vault', 'semantic-crosscheck', 'node-pg-defense', router, trace];
const examplePins = {
  memory: ['arxiv:2502.12110', plugins[0], 'docs/link-proposals.md'],
  shacl: ['github:w3c/data-shapes', plugins[1], 'THIRD_PARTY.md', 'W3C SHACL test suite'],
  decisions: ['url:https://bizrouter.ai/docs/decisions', plugins[0], 'docs/releases/v0.51.0.md'],
  routing: ['url:https://bizrouter.ai/docs/decisions', router, 'docs/superpowers/specs/2026-12-10-prompt-routing-design.md'],
  unicodeVault: ['url:https://www.unicode.org/reports/tr39', plugins[0], 'docs/releases/v0.54.1.md'],
  unicodeCrosscheck: ['url:https://www.unicode.org/reports/tr39', plugins[1], 'docs/releases/v0.31.1.md'],
  unicodeDefense: ['url:https://www.unicode.org/reports/tr39', plugins[2], 'docs/references.md'],
  epcis: ['url:https://ref.gs1.org/standards/epcis/2.0.1', trace, 'docs/references.md', 'GS1 EPCIS 2.0.1'],
  unicodeRouter: ['url:https://www.unicode.org/reports/tr39', router, 'docs/references.md'],
};
const requireValue = (condition, reason) => { if (!condition) throw new Error(reason); };
const sha = value => /^[a-f0-9]{40}$/.test(value);
const tag = value => /^v\d+\.\d+\.\d+$/.test(value);
const koreanDate = time => new Date(Date.parse(time) + 9 * 3600_000).toISOString().slice(0, 10);

export function summarizeAtlas(data, commit, sha256) {
  requireValue(sha(commit) && data.schemaVersion === 1 && /^[a-f0-9]{64}$/.test(sha256), 'Invalid Atlas metadata');
  requireValue(Object.keys(data.snapshots).length === plugins.length, 'Atlas project list changed');
  const snapshots = {};
  for (const plugin of plugins) {
    const snap = data.snapshots[plugin];
    requireValue(snap && sha(snap.commit) && tag(snap.version), 'Invalid snapshot for ' + plugin);
    snapshots[plugin] = { version: snap.version, commit: snap.commit };
  }
  const sourceTypes = { paper: 0, project: 0, article: 0, format: 0 };
  const byId = new Map();
  const byProject = new Map(plugins.map(id => [id, { sources: 0, citations: 0, shared: 0 }]));
  let shared = 0, triShared = 0, fourShared = 0, fiveShared = 0, citations = 0;
  for (const source of data.sources) {
    requireValue(Object.hasOwn(sourceTypes, source.kind) && source.id && !byId.has(source.id), 'Unknown or repeated Atlas source');
    byId.set(source.id, source);
    sourceTypes[source.kind]++;
    const owners = new Set(source.uses.map(use => use.plugin));
    if (owners.size > 1) shared++;
    if (owners.size === 3) triShared++;
    if (owners.size === 4) fourShared++;
    if (owners.size === 5) fiveShared++;
    requireValue(owners.size > 0, 'Unattributed Atlas entry');
    for (const id of owners) {
      const summary = byProject.get(id);
      requireValue(summary, 'Unknown Atlas project: ' + id);
      summary.sources++;
      if (owners.size > 1) summary.shared++;
    }
    for (const use of source.uses) {
      requireValue(Array.isArray(use.evidence) && use.evidence.length, 'Missing Atlas evidence');
      citations += use.evidence.length;
      byProject.get(use.plugin).citations += use.evidence.length;
    }
  }
  const sources = byId.size;
  const counts = { ...sourceTypes, total: sources, shared, citations };
  for (const [key, value] of Object.entries(counts)) {
    requireValue(data.counts[key] === value, 'Atlas count mismatch: ' + key);
  }
  for (const [id, summary] of byProject) {
    const recorded = data.countsByPlugin?.[id];
    requireValue(recorded?.total === summary.sources && recorded.citations === summary.citations &&
      recorded.shared === summary.shared, 'Atlas project count mismatch: ' + id);
  }
  const evidence = {};
  for (const [name, [id, project, file, needle]] of Object.entries(examplePins)) {
    const lines = byId.get(id)?.uses.filter(use => use.plugin === project)
      .flatMap(use => use.evidence).filter(e => e.file === file && !e.historical
        && (!needle || (typeof e.excerpt === 'string' && e.excerpt.includes(needle))));
    requireValue(lines?.length === 1, 'Review changed Atlas example: ' + name);
    const { line, url } = lines[0];
    const path = '/blob/' + snapshots[project].commit + '/' + file + '#L' + line;
    const expected = repositoryUrl(project) + path;
    const previous = project === trace && url === 'https://github.com/' + owner + '/epcis' + path;
    requireValue(Number.isSafeInteger(line) && line > 0 && (url === expected || previous), 'Broken Atlas pin: ' + name);
    evidence[name] = expected;
  }
  return { sources, citations, shared, triShared, fourShared, fiveShared, sourceTypes,
    decisionRouter: byProject.get(router), traceability: byProject.get(trace), plugins, snapshots,
    asOf: koreanDate(data.updatedAt), commit, sha256, source: 'https://technoetic.github.io/reference-atlas/data/catalog.json', evidence };
}

// Network access is confined to the explicit audit command. Builds use the reviewed snapshot offline.
async function github(path, raw = false, useGh = false) {
  const accept = raw ? 'application/vnd.github.raw+json' : 'application/vnd.github+json';
  if (useGh) {
    const result = await promisify(execFile)('gh', ['api', '--hostname', 'github.com', path, '-H', 'Accept: ' + accept],
      { maxBuffer: 8_000_000, timeout: 30000, windowsHide: true, encoding: 'buffer' });
    return result.stdout;
  }
  const result = await fetch('https://api.github.com/' + path, {
    headers: { Accept: accept }, redirect: 'error', signal: AbortSignal.timeout(30000),
  });
  requireValue(result.ok, 'GitHub HTTP ' + result.status + ' at ' + path);
  return Buffer.from(await result.arrayBuffer());
}

export async function refresh(previous, get = github, today = koreanDate(new Date().toISOString())) {
  const json = async path => JSON.parse(await get(path));
  const next = structuredClone(previous);
  const projects = next.featuredTools.projects;
  for (const project of projects) {
    requireValue(/^[a-z0-9-]+$/.test(project), 'Invalid project');
    const group = next.featuredPlugins.projects.includes(project) ? next.pluginReleases : next.utilityReleases;
    const row = group[project];
    const repo = 'repos/' + owner + '/' + repositoryName(project);
    const release = await json(repo + '/releases/latest');
    const version = release.tag_name;
    const source = repositoryUrl(project) + '/releases/tag/' + version;
    requireValue(release.draft === false && release.prerelease === false && tag(version) && release.html_url === source, 'Invalid release for ' + project);
    const { sha: commit } = await json(repo + '/commits/' + version);
    requireValue(sha(commit), 'Invalid release commit for ' + project);
    requireValue(version !== 'v' + row.version || commit === row.commit, 'Release tag moved: ' + project);
    if (version !== 'v' + row.version) {
      const prior = row.version.split('.').map(Number);
      const delta = version.slice(1).split('.').map((part, i) => Number(part) - prior[i]).find(n => n !== 0);
      requireValue(delta > 0, 'Review release rollback: ' + project);
      row.version = version.slice(1);
      row.asOf = group.asOf = today;
    }
    Object.assign(row, { source, commit, publishedAt: release.published_at });
    requireValue(koreanDate(row.publishedAt) <= today, 'Future release for ' + project);
  }
  const atlasRepo = 'repos/' + owner + '/reference-atlas';
  const [{ sha: commit }] = await json(atlasRepo + '/commits?path=data/catalog.json&per_page=1');
  requireValue(sha(commit), 'Atlas commit not found');
  const bytes = await get(atlasRepo + '/contents/data/catalog.json?ref=' + commit, true);
  const digest = createHash('sha256').update(bytes).digest('hex');
  requireValue(previous.referenceAtlas.commit !== commit || previous.referenceAtlas.sha256 === digest, 'Atlas content changed at a pinned commit');
  next.referenceAtlas = summarizeAtlas(JSON.parse(bytes), commit, digest);
  requireValue(next.referenceAtlas.asOf >= previous.referenceAtlas.asOf && next.referenceAtlas.asOf <= today, 'Review Atlas snapshot date');
  const repos = new Map();
  for (let page = 1; page <= 20; page++) {
    const batch = await json('users/' + owner + '/repos?type=owner&per_page=100&page=' + page);
    for (const r of batch) {
      requireValue(r.owner.login === owner && r.private === false && typeof r.has_pages === 'boolean', 'Invalid public repository');
      repos.set(r.id, r.has_pages);
    }
    if (batch.length < 100) break;
  }
  const profile = await json('users/' + owner);
  requireValue(repos.size > 0 && repos.size === profile.public_repos, 'Incomplete GitHub repository list');
  const pages = [...repos.values()].filter(Boolean).length;
  if (next.publicRepos.value !== repos.size || next.githubPagesRepos.value !== pages) {
    next.publicRepos = { ...next.publicRepos, value: repos.size, asOf: today };
    next.githubPagesRepos = { ...next.githubPagesRepos, value: pages, asOf: today };
  }
  return next;
}

export function renderMetrics(template, metrics) {
  const releases = { ...metrics.pluginReleases, ...metrics.utilityReleases };
  const repositories = Object.fromEntries(metrics.featuredTools.projects.map(p => [p, repositoryUrl(p)]));
  const tags = Object.fromEntries(metrics.featuredTools.projects.map(p => [p, 'v' + releases[p].version]));
  const verified = Object.fromEntries(Object.entries(releases)
    .filter(([, r]) => r.verification).map(([p, r]) => [p, 'v' + r.verification.version]));
  const atlas = metrics.referenceAtlas;
  const context = {
    ...metrics, tags, verified, releases, repositories, atlas,
    atlasDate: atlas.asOf.replaceAll('-', '.'),
    repoDate: metrics.publicRepos.asOf.replaceAll('-', '.'),
    blogDate: metrics.blogPosts.asOf.replaceAll('-', '.'),
    chartDate: metrics.activityChart.asOf.replaceAll('-', '.'),
    hookExecutions: releases['backtick-check-hook'].verification.windowsTestExecutions.toLocaleString('en-US'),
  };
  return template.replace(/\{\{([^{}]*)\}\}/g, (_, key) => {
    const value = key.split('.').reduce((obj, k) => obj && Object.hasOwn(obj, k) ? obj[k] : undefined, context);
    requireValue(typeof value === 'string' || Number.isSafeInteger(value), 'Unknown metric: ' + key);
    return String(value).replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
  });
}

async function main(args) {
  requireValue(args.every(arg => ['--gh', '--apply', '--check'].includes(arg)) && !(args.includes('--apply') && args.includes('--check')),
    'Usage: node scripts/sync-metrics.mjs [--check | --apply] [--gh]');
  const previous = JSON.parse(await readFile(metricsPath, 'utf8'));
  const next = await refresh(previous, (path, raw) => github(path, raw, args.includes('--gh')));
  const changed = Object.keys(next).filter(key => !isDeepStrictEqual(previous[key], next[key]));
  if (!changed.length) return console.log('Public release pins, Atlas counts and repository totals match.');
  for (const p of next.featuredTools.projects) {
    const release = m => m.pluginReleases[p] ?? m.utilityReleases[p];
    if (!isDeepStrictEqual(release(previous), release(next))) console.log(p + ': v' + release(previous).version + ' → v' + release(next).version);
  }
  console.log('Changed: ' + changed.join(', ') + '. Review evidence, rebuild HTML and regenerate the PDF.');
  if (!args.includes('--apply')) { process.exitCode = 1; return; }
  next.updatedAt = koreanDate(new Date().toISOString());
  const temp = metricsPath + '.' + process.pid + '.tmp';
  const file = await open(temp, 'wx');
  try {
    try { await file.writeFile(JSON.stringify(next, null, 2) + '\n'); }
    finally { await file.close(); }
    requireValue(isDeepStrictEqual(JSON.parse(await readFile(metricsPath, 'utf8')), previous), 'Metrics changed during the audit');
    await rename(temp, metricsPath);
  } finally {
    await rm(temp, { force: true });
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main(process.argv.slice(2)).catch(error => { console.error(error.message); process.exitCode = 2; });
}
