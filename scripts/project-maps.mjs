import { maps } from '../src/templates/project-maps.mjs';
import { projects } from '../src/templates/projects.mjs';
import { plainText } from './project-intro.mjs';
import { atlasPicture, icons, illustration } from './project-map-art.mjs';

const escapeText = text => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');

function picker(id, { group, legend, choices }) {
  const controls = choices.map(({ label, icon }, i) => {
    if (!Object.hasOwn(icons, icon)) throw new Error('Unknown picker icon ' + icon);
    const symbol = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${icons[icon]}"/></svg>`;
    const content = symbol + escapeText(label);
    if (id === 'spg') {
      return `<button class="map-option" type="button" data-pg-mode="${['sqli', 'pqc'][i]}" aria-pressed="${i === 0}">${content}</button>`;
    }
    const description = id === 'snaver' ? 'snaver-' + ['draft', 'review', 'analysis'][i] : id + '-detail-' + (i + 1);
    return `<label><input type="radio" name="${group}" value="${i + 1}" aria-describedby="${description}"${i ? '' : ' checked'}><span class="map-option">${content}</span></label>`;
  }).join('\n          ');
  if (id === 'spg') {
    return `<div class="pg-mode-tabs av-hosts" role="group" aria-label="${legend}">${controls}</div>`;
  }
  return `<fieldset class="demo-picker av-hosts">
          <legend class="sr-only">${legend}</legend>
          ${controls}
        </fieldset>`;
}

function connections(choices) {
  const paths = choices.map((_, i) => {
    const x = ((i + .5) * 600 / choices.length).toFixed(2);
    const d = `M${x} 0C${x} 31 300 10 300 56`;
    return `<path data-wire="${i + 1}" d="${d}"/><g data-view="${i + 1}"><path d="${d}"/><path class="map-beam" pathLength="1" d="${d}"/></g>`;
  });
  return `<svg class="av-wires" viewBox="0 0 600 56" preserveAspectRatio="none" aria-hidden="true">${paths.join('\n')}</svg>`;
}

function renderMap(id, inlineExample) {
  const spec = maps[id];
  if (!spec || spec.choices.length < 2 || spec.choices.length > 7) throw new Error('Invalid project map ' + id);
  const titles = [], outcomes = [];
  spec.choices.forEach(({ label, title, note, steps, result }, index) => {
    if (steps.length !== 3) throw new Error('Incomplete steps for ' + id);
    const items = steps.map(([stage, value]) =>
      `<li><b>${escapeText(stage)}</b><span>${escapeText(value)}</span></li>`);
    const caption = `<p data-av-note>${escapeText(note)}</p>`;
    titles.push(`<div data-view="${index + 1}"><strong>${escapeText(title)}</strong>${inlineExample ? '' : caption}</div>`);
    outcomes.push(`<div data-view="${index + 1}">${inlineExample ? caption : ''}<ol class="av-cycle" role="list" aria-label="${escapeText(label)} 순서">${items.join('')}</ol><p data-av-status>${escapeText(result)}</p></div>`);
  });
  const steps = `<div class="map-stack">${outcomes.join('\n')}</div>`;
  const lower = inlineExample
    ? `<div class="map-examples">${steps}${inlineExample}</div>`
    : steps;
  return `${picker(id, spec)}
        <div class="av-map project-map" data-av-ready="true" data-phase="done">
          ${connections(spec.choices)}
          <div class="av-vault">
            ${illustration(id, spec.choices)}
            <div class="av-vault-copy map-stack">${titles.join('\n')}</div>
          </div>
          ${lower}
        </div>`;
}

// The catalogue names a project by its tool or by its repository. One that has no slide yet keeps the name of the catalogue.
export function atlasProjects({ referenceAtlas, tools }) {
  return referenceAtlas.projects.map(id => {
    const tool = Object.hasOwn(tools, id) ? id : Object.keys(tools).find(key => tools[key].repository === id);
    const slide = tool && Object.values(projects).find(({ repo }) => repo === tool);
    return { id: escapeText(id), name: escapeText(slide ? plainText(slide.name) : id) };
  });
}

export function renderAtlasPicture(source, metrics) {
  return source.replace('__ATLAS_PICTURE__', () => atlasPicture(atlasProjects(metrics)));
}

// Share the native selection with the original detailed illustrations and PG form.
export function renderProjectMaps(source) {
  // An optional example shares the illustration and takes the place of its explanation.
  return source.replace(/__MAP_([a-z0-9]+)__(?:\s*<template data-inline-example>([\s\S]*?)<\/template>)?/g,
    (_, id, example) => renderMap(id, example));
}
