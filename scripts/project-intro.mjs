import { projects } from '../src/templates/projects.mjs';

const external = 'target="_blank" rel="noopener"';
const hint = '<span class="sr-only"> (새 탭)</span>';
const arrow = '<svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M3 13 13 3M4 3h9v9"/></svg>';

function projectIntro(id) {
  const item = projects[id];
  if (!item || item.stats.length !== 3 || item.features.length !== 3) {
    throw new Error('Unknown or incomplete project: ' + id);
  }
  const { repo, area, name, intro, stats, features, note } = item;
  const version = repo
    ? `<a class="project-version" href="{{releases.${repo}.source}}" ${external}>{{tags.${repo}}}${hint}</a>`
    : '<time class="project-version" datetime="{{atlas.asOf}}">{{atlasDate}}</time>';
  const links = item.links ?? [
    ['GitHub에서 보기', 'https://github.com/Technoetic/' + repo],
    ['검증 기록', `{{releases.${repo}.verification.source}}`],
  ];
  const facts = stats.map(([value, label], index) => {
    const text = item.count && index === 0
      ? `<span class="countup-value cu-d1" data-countup-target="${value}" aria-hidden="true">${value}</span><span class="sr-only countup-sr">${value}</span>`
      : value;
    return `<li><strong>${text}</strong><span>${label}</span></li>`;
  });
  const rows = features.map(([label, body]) => `<div><dt>${label}</dt><dd>${body}</dd></div>`);
  const buttons = links.map(([label, href]) =>
    `<a href="${href}" ${external}>${label}${arrow}${hint}</a>`);
  return `<div class="project-copy">
        <div class="project-category">${area}</div>
        <div class="project-title"><h2>${name}</h2>${version}</div>
        <p class="project-intro">${intro}</p>
        <ul class="project-stats" aria-label="주요 지표">${facts.join('')}</ul>
        <dl class="project-features">${rows.join('')}</dl>
        <p class="project-proof"><b>${repo ? '{{verified.' + repo + '}} 검증' : '집계'}</b> ${note}</p>
        <div class="project-actions">${buttons.join('')}</div>
      </div>`;
}

// Render static markup before interpolating the reviewed metrics. The demos stay native to the deck.
export function renderProjectIntros(source) {
  return source.replace(/__PROJECT_([a-z0-9]+)__/g, (_, id) => projectIntro(id));
}
