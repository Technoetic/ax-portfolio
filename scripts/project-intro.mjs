import { projects, toolGroups } from '../src/templates/projects.mjs';
import { APPENDIX_SLIDE_IDS } from '../src/js/shared/routes.js';
import { renderMetrics, repositoryUrl } from './render-metrics.mjs';
import { toolIcon } from './tool-icons.mjs';

// The Reference Atlas is a website without a release, so the record has no tool for it.
const ATLAS_REPOSITORY = repositoryUrl({ repository: 'reference-atlas' });
const PERSON = 'https://technoetic.github.io/ax-portfolio/#person'; // the @id of the person in the page's data
const external = 'target="_blank" rel="noopener"';
const hint = '<span class="sr-only"> (새 탭)</span>';
const arrow = '<svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M3 13 13 3M4 3h9v9"/></svg>';

function projectIntro(id) {
  const item = projects[id];
  if (!item || item.stats.length !== 3 || item.features.length !== 3) {
    throw new Error('Unknown or incomplete project: ' + id);
  }
  const { repo, area, name, intro, stats, features, note } = item;
  // The badge always opens the newest release, so it carries no number that could go stale.
  const version = repo
    ? `<a class="project-version" href="{{latest.${repo}}}" ${external}>최신 릴리스${hint}</a>`
    : '<time class="project-version" datetime="{{atlas.asOf}}">{{atlas.date}} 집계</time>';
  // Tool details in the appendix lead back to the list that opened them.
  const back = APPENDIX_SLIDE_IDS.includes(id)
    ? '<a class="project-back" href="#stools" data-slide-target>개발 도구 목록</a><span aria-hidden="true">/</span>' : '';
  const links = item.links ?? [['GitHub에서 보기', `{{repo.${repo}}}`]];
  const facts = stats.map(([value, label], index) => {
    // Only the number counts up. Its unit stays in place.
    const [, number, unit] = /^(\{\{.+\}\}|\d+)(.*)$/.exec(value) ?? [];
    const text = item.count && index === 0
      ? `<span class="countup-value cu-d1" data-countup-target="${number}" aria-hidden="true">${number}</span><span class="sr-only countup-sr">${number}</span>${unit}`
      : value;
    return `<li><strong>${text}</strong><span>${label}</span></li>`;
  });
  const rows = features.map(([label, body]) => `<div><dt>${label}</dt><dd>${body}</dd></div>`);
  const buttons = links.map(([label, href]) =>
    `<a href="${href}" ${external}>${label}${arrow}${hint}</a>`);
  // Test counts belong to one version and one day. Both are printed with the number and lead to the lines of the log.
  const counted = repo
    ? `<a href="{{counts.${repo}}}" ${external}>{{measured.${repo}.version}} · {{measured.${repo}.date}} 측정${hint}</a>`
    : '{{atlas.date}} 집계';
  return `<div class="project-copy">
        <div class="project-category">${back}<span>${area}</span></div>
        <div class="project-title"><h2>${name}</h2>${version}</div>
        <p class="project-intro">${intro}</p>
        <ul class="project-stats" aria-label="주요 지표">${facts.join('')}</ul>
        <dl class="project-features">${rows.join('')}</dl>
        <p class="project-proof"><b>${counted}</b> ${note}</p>
        <div class="project-actions">${buttons.join('')}</div>
      </div>`;
}

// Render static markup before interpolating the reviewed metrics. The demos stay native to the deck.
export function renderProjectIntros(source) {
  return source.replace(/__PROJECT_([a-z0-9]+)__/g, (_, id) => projectIntro(id));
}

function toolGroup({ title, ids }) {
  const rows = ids.map(id => {
    const { name, does } = projects[id];
    if (!does) throw new Error('Missing list text: ' + id);
    return `<li><a href="#${id}" data-slide-target>${toolIcon(id)}<b>${name}</b><span>${does}</span></a></li>`;
  });
  return `<div class="tool-group"><h3>${title}</h3><ul>${rows.join('')}</ul></div>`;
}

export function renderToolList(source) {
  return source.replaceAll('__TOOL_COUNT__', String(APPENDIX_SLIDE_IDS.length))
    .replace('__TOOL_LIST__', () => toolGroups.map(toolGroup).join('\n      '));
}

// The CV lists the same tools with the same words. Each row keeps the address of its former card.
function cvToolGroup({ title, ids }) {
  const rows = ids.map(id => {
    const { repo, name, does } = projects[id];
    const [key, repository] = repo ? [repo, `{{repo.${repo}}}`] : ['reference-atlas', ATLAS_REPOSITORY];
    return `<li id="${key}"><a class="tool-name" href="./#${id}">${toolIcon(id)}<b>${name}</b></a><span>${does}</span><a href="${repository}">저장소<span class="sr-only"> ${name}</span> →</a></li>`;
  });
  return `<h3>${title}</h3>\n          <ul class="tool-rows">\n            ${rows.join('\n            ')}\n          </ul>`;
}

export function renderCvToolList(source) {
  return source.replace('__CV_TOOL_LIST__', () => toolGroups.map(cvToolGroup).join('\n          '));
}

// Author-controlled HTML as the text that a reader sees.
export const plainText = html => html.replace(/<[^>]*>/g, '')
  .replaceAll('&lt;', '<').replaceAll('&gt;', '>').replaceAll('&quot;', '"').replaceAll('&amp;', '&');

// The tools as schema.org data, with the same words as the slides. A tool without a list text is told by
// the first sentence of its intro.
export function toolData(metrics) {
  const text = html => plainText(renderMetrics(html, metrics));
  return Object.values(projects).map(({ repo, name, does, intro }) => ({
    '@type': 'SoftwareSourceCode',
    name: text(name),
    description: text(does ?? /^.*?\.(?=\s|$)/.exec(intro)[0]),
    codeRepository: repo ? repositoryUrl(metrics.tools[repo]) : ATLAS_REPOSITORY,
    author: { '@id': PERSON },
  }));
}

export function renderToolData(source, metrics) {
  // An escaped < cannot end the script element.
  return source.replace('__TOOL_DATA__', () => JSON.stringify(toolData(metrics), null, 2).replaceAll('<', '\\u003c').replaceAll('\n', '\n  '));
}
