// Turns the reviewed numbers in assets/metrics.json into page text. No network access here:
// the build reads the local file only, and scripts/audit-metrics.mjs compares it with GitHub.
const OWNER_URL = 'https://github.com/Technoetic/';
// GitHub deletes the logs of a run after 90 days at the latest. This file keeps the lines with the counts.
const TEST_COUNTS_URL = OWNER_URL + 'ax-portfolio/blob/main/docs/test-counts.md#';

const requireValue = (condition, reason) => { if (!condition) throw new Error(reason); };
const dotted = date => date.replaceAll('-', '.');
const escapeHtml = value => String(value)
  .replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');

export const repositoryUrl = tool => OWNER_URL + tool.repository;

// Two counts of the same day share one date. The audit can refresh one of them alone, and then each names its own.
const sinceWhen = (first, second, together, apart) => first === second ? together(first) : apart(first, second);

export function metricContext(metrics) {
  const tools = Object.entries(metrics.tools);
  const each = make => Object.fromEntries(tools.map(([key, tool]) => [key, make(tool)]));
  const atlas = metrics.referenceAtlas;
  const [repoDate, blogDate, chartDate] = [metrics.publicRepos, metrics.blogPosts, metrics.activityChart].map(({ asOf }) => dotted(asOf));
  return {
    ...metrics,
    // The Reference Atlas is a website without releases. The lists show it next to the tools, so it counts as one.
    tools: { count: tools.length + 1, plugins: tools.filter(([, tool]) => tool.kind === 'plugin').length },
    repo: each(repositoryUrl),
    latest: each(tool => repositoryUrl(tool) + '/releases/latest'),
    counts: each(tool => TEST_COUNTS_URL + tool.repository),
    // Every number on a page carries the version and the day it was counted.
    measured: each(tool => ({ ...tool.measured, version: 'v' + tool.measured.version, date: dotted(tool.measured.date) })),
    atlas: { ...atlas, projectCount: atlas.projects.length, date: dotted(atlas.asOf) },
    repoDate,
    blogDate,
    chartFrom: dotted(metrics.activityChart.from),
    chartDate,
    summaryDates: sinceWhen(repoDate, blogDate, day => `${day} 기준`, (repo, blog) => `GitHub ${repo} · 블로그 ${blog} 기준`),
    activityDates: sinceWhen(repoDate, chartDate, day => `GitHub 공개 자료를 ${day}에 셌습니다.`,
      (repo, chart) => `GitHub 공개 자료를 셌습니다. 저장소 수와 주 언어는 ${repo}, 활동 기록은 ${chart} 기준입니다.`),
    updatedDate: dotted(metrics.updatedAt),
  };
}

// One row for each of the six main languages that most repositories use, with a bar next to the number.
export function renderLanguageRows({ repositories }) {
  const ranked = Object.entries(repositories).sort(([, left], [, right]) => right - left).slice(0, 6);
  return ranked.map(([name, count]) => {
    const share = Number((count / ranked[0][1]).toFixed(4));
    return `<li class="lang-row"><span class="nm">${escapeHtml(name)}</span>`
      + `<span class="bar" aria-hidden="true"><i style="--bar-scale:${share}"></i></span><span class="ct">${count}</span></li>`;
  });
}

// {{key}} prints a count as 1,460. {{key|raw}} keeps the digits, for attributes that scripts read.
export function renderMetrics(template, metrics) {
  const context = metricContext(metrics);
  return template.replace(/\{\{([^{}|]*)(\|raw)?\}\}/g, (_, key, raw) => {
    const value = key.split('.').reduce((obj, k) => obj && Object.hasOwn(obj, k) ? obj[k] : undefined, context);
    requireValue(typeof value === 'string' || Number.isSafeInteger(value), 'Unknown metric: ' + key);
    return escapeHtml(typeof value === 'number' && !raw ? value.toLocaleString('en-US') : value);
  });
}
