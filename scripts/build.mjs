import { createHash } from 'node:crypto';
import { mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { FLOW_WIDTH } from '../src/js/shared/reading-flow.js';
import { LEGACY_SLIDE_ALIASES, SLIDE_IDS } from '../src/js/shared/routes.js';
import { renderMobileContent } from './mobile-content.mjs';
import { renderQuoteMeasurement } from './quote-measurement.mjs';
import { renderCvToolList, renderProjectIntros, renderToolData, renderToolList } from './project-intro.mjs';
import { renderAtlasPicture, renderProjectMaps } from './project-maps.mjs';
import { renderLanguageRows, renderMetrics } from './render-metrics.mjs';

export const APP_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const DECK_STYLES = [
  'tokens.css', 'base.css', 'components.css', 'vault-diagram.css', 'reference-atlas-slide.css',
  'project-diagrams.css', 'verification-atlas-motion.css', 'maker-motion.css', 'backtick-motion.css', 'tray-motion.css',
  'inline-examples.css', 'decision-router-motion.css', 'motion.css',
  'project-orbit.css', 'portfolio-focus.css', 'project-layout.css', 'project-maps.css', 'mobile-flow.css', 'short-screens.css', 'mobile-cards.css',
];
const CV_STYLES = ['cv-tokens.css', 'cv-base.css', 'cv-components.css', 'cv-motion.css'];

const toLf = text => String(text).replace(/\r\n/g, '\n');
const sha256 = value => createHash('sha256').update(value).digest('hex');
const toPosix = p => p.replaceAll('\\', '/');
// The policy in the head names the inline scripts by their hashes. So this needs the finished page.
const allowInlineScripts = html => html.replace('__INLINE_SCRIPTS__', [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)]
  .map(([, code]) => `'sha256-${createHash('sha256').update(code).digest('base64')}'`).join(' '));

async function walkJsFiles(dir) {
  const entries = await readdir(dir, { withFileTypes: true });
  const results = [];
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...(await walkJsFiles(full)));
    } else if (entry.name.endsWith('.js')) {
      results.push(full);
    }
  }
  return results.sort();
}

export async function computeBuildArtifacts({ rootDir = APP_ROOT, tag = '' } = {}) {
  if (tag && !/^[a-z\d-]{1,20}$/i.test(tag)) {
    throw new Error('Invalid build tag');
  }
  const srcJsDir = path.join(rootDir, 'src', 'js');
  const srcCssDir = path.join(rootDir, 'src', 'css');
  const templatesDir = path.join(rootDir, 'src', 'templates');

  const jsPaths = await walkJsFiles(srcJsDir);
  const jsModules = await Promise.all(
    jsPaths.map(async fullPath => ({
      relName: toPosix(path.relative(srcJsDir, fullPath)),
      source: toLf(await readFile(fullPath, 'utf8')),
    })),
  );

  // The first paint and the module router use the same slide IDs and bookmarks.
  const entryRoutes = Object.fromEntries(SLIDE_IDS.map(id => [id, id]));
  const entrySelectors = SLIDE_IDS.map(id => `html[data-entry-slide="${id}"]:not(.js) #${id}`).join(',\n');
  const deckCss = (
    await Promise.all(DECK_STYLES.map(async name => toLf(await readFile(path.join(srcCssDir, name), 'utf8'))))
  ).join('\n').replace('__ENTRY_SLIDE_SELECTORS__', entrySelectors)
    // A media query cannot read a variable. So the deck and its style sheets get their common border here.
    .replaceAll('__FLOW_WIDTH__', `${FLOW_WIDTH}px`)
    .replaceAll('__PAGED_WIDTH__', `${FLOW_WIDTH + 1}px`);

  const cvCss = (
    await Promise.all(CV_STYLES.map(async name => toLf(await readFile(path.join(srcCssDir, name), 'utf8'))))
  ).join('\n');

  const metrics = JSON.parse(await readFile(path.join(rootDir, 'assets', 'metrics.json'), 'utf8'));
  const measurement = renderQuoteMeasurement(JSON.parse(await readFile(path.join(rootDir, 'assets', 'quote-measurement.json'), 'utf8')));
  async function renderTemplate(name) {
    const source = toLf(await readFile(path.join(templatesDir, name), 'utf8'));
    const page = renderAtlasPicture(renderProjectMaps(renderCvToolList(renderToolList(renderProjectIntros(source)))), metrics);
    return renderToolData(renderMetrics(page, metrics), metrics).replace(/^([ \t]*)__FIELD_MEASUREMENT__$/m, (_, indent) =>
      measurement ? `${indent}<p class="snapshot quote-measurement">${measurement}</p>` : '')
      .replace(/^([ \t]*)__LANGUAGE_ROWS__$/m, (_, indent) => renderLanguageRows(metrics.languages).map(row => indent + row).join('\n'));
  }
  const indexTemplate = (await renderTemplate('index.template.html'))
    .replace('__ENTRY_ROUTES__', JSON.stringify({ ...entryRoutes, ...LEGACY_SLIDE_ALIASES }));
  const cvTemplate = await renderTemplate('cv.template.html');
  const mobileTemplate = toLf(await readFile(path.join(templatesDir, 'mobile.template.html'), 'utf8'))
    .replace('__MOBILE_CONTENT__', () => renderMobileContent(metrics, measurement));
  const mobileCss = toLf(await readFile(path.join(srcCssDir, 'mobile-original.css'), 'utf8'));

  const webManifest = toLf(await readFile(path.join(rootDir, 'src/pwa/manifest.webmanifest'), 'utf8'));
  const workerTemplate = toLf(await readFile(path.join(rootDir, 'src/pwa/sw.template.js'), 'utf8'));
  const fingerprintInput = [
    webManifest,
    workerTemplate,
    indexTemplate,
    cvTemplate,
    mobileTemplate,
    mobileCss,
    deckCss,
    cvCss,
    ...jsModules.map(m => `${m.relName}\n${m.source}`),
  ].join('\n===AXP===\n');

  const buildId = `axp-${sha256(fingerprintInput).slice(0, 12)}${tag ? `-${tag}` : ''}`;

  const moduleMap = new Map(
    jsModules.map(m => [m.relName, m.relName.replace(/\.js$/, `.${buildId}.js`)]),
  );

  const distFiles = new Map();
  const cssRelPath = `assets/dist/portfolio.${buildId}.css`;
  distFiles.set(cssRelPath, deckCss);
  const mobileCssPath = `assets/dist/mobile-original.${buildId}.css`;
  distFiles.set(mobileCssPath, mobileCss);

  for (const mod of jsModules) {
    const hashedRel = moduleMap.get(mod.relName);
    const rewritten = mod.source.replace(
      /\b(from\s*|import\s*)(['"])(\.[^'"]+)\2/g,
      (whole, prefix, quote, specifier) => {
        const targetKey = path.posix.normalize(path.posix.join(path.posix.dirname(mod.relName), specifier));
        const mappedTarget = moduleMap.get(targetKey);
        if (!mappedTarget) {
          throw new Error(`Unresolved relative import "${specifier}" in src/js/${mod.relName}`);
        }
        let rel = path.posix.relative(path.posix.dirname(hashedRel), mappedTarget);
        if (!rel.startsWith('.')) rel = `./${rel}`;
        return `${prefix}${quote}${rel}${quote}`;
      },
    );
    distFiles.set(`assets/dist/${hashedRel}`, rewritten);
  }

  const indexHtml = allowInlineScripts(indexTemplate
    .replaceAll('__BUILD_ID__', buildId)
    .replaceAll('__PORTFOLIO_CSS__', `./${cssRelPath}`)
    .replaceAll('__PORTFOLIO_JS__', `./assets/dist/${moduleMap.get('main.js')}`));

  const cvHtml = allowInlineScripts(cvTemplate
    .replaceAll('__BUILD_ID__', buildId)
    .replaceAll('__CV_CSS__', cvCss.trimEnd())
    .replaceAll('__CV_JS__', `./assets/dist/${moduleMap.get('cv-main.js')}`));

  const mobileHtml = mobileTemplate.replaceAll('__BUILD_ID__', buildId)
    .replaceAll('__MOBILE_CSS__', `./${mobileCssPath}`)
    .replaceAll('__MOBILE_JS__', `./assets/dist/${moduleMap.get('mobile-main.js')}`);

  if ([indexHtml, cvHtml, mobileHtml, deckCss, mobileCss].some(text => /__[A-Z_]+__/.test(text))) {
    throw new Error('Unresolved placeholder in the pages or in the style sheet of the deck');
  }

  const versionJson = `${JSON.stringify({ schema: 1, buildId }, null, 2)}\n`;

  // Cache exactly one complete deployment, including the existing public PDF and images.
  // Exclude version.json (network-only) and retained assets from previous builds.
  const pwaFiles = new Map([
    ['index.html', Buffer.from(indexHtml)],
    ['cv.html', Buffer.from(cvHtml)],
    ['mobile.html', Buffer.from(mobileHtml)],
    ['manifest.webmanifest', Buffer.from(webManifest)],
    ...[...distFiles].map(([name, content]) => [name, Buffer.from(content)]),
  ]);
  async function publicImages(dir) {
    for (const entry of (await readdir(dir, { withFileTypes: true })).sort((a, b) => a.name.localeCompare(b.name))) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory() && entry.name !== 'dist') await publicImages(full);
      else if (entry.isFile() && /\.(?:png|jpe?g|gif|webp|svg|ico)$/i.test(entry.name)) {
        pwaFiles.set(toPosix(path.relative(rootDir, full)), await readFile(full));
      }
    }
  }
  await publicImages(path.join(rootDir, 'assets'));
  for (const name of ['reference-atlas.html', 'jeon-munjun-portfolio.pdf']) {
    pwaFiles.set(name, await readFile(path.join(rootDir, name)));
  }
  const entries = [...pwaFiles].sort(([a], [b]) => a.localeCompare(b)).map(([name, bytes]) => [
    name, 'sha256-' + createHash('sha256').update(bytes).digest('base64'),
  ]);
  const pwaRelease = buildId + '-' + sha256(JSON.stringify(entries)).slice(0, 12);
  const workerJs = workerTemplate.replace('__PWA_RELEASE__', JSON.stringify(pwaRelease))
    .replace('__PWA_FILES__', JSON.stringify(entries, null, 2));
  const manifestEntries = {
    'manifest.webmanifest': sha256(webManifest),
    'sw.js': sha256(workerJs),
    'index.html': sha256(Buffer.from(indexHtml, 'utf8')),
    'cv.html': sha256(Buffer.from(cvHtml, 'utf8')),
    'mobile.html': sha256(Buffer.from(mobileHtml, 'utf8')),
    'version.json': sha256(Buffer.from(versionJson, 'utf8')),
  };
  for (const [relPath, content] of [...distFiles.entries()].sort(([a], [b]) => a.localeCompare(b))) {
    manifestEntries[relPath] = sha256(Buffer.from(content, 'utf8'));
  }

  const manifestJson = `${JSON.stringify(
    {
      schema: 1,
      buildId,
      files: manifestEntries,
    },
    null,
    2,
  )}\n`;

  return {
    buildId,
    indexHtml,
    cvHtml,
    mobileHtml,
    versionJson,
    manifestJson,
    webManifest,
    workerJs,
    distFiles,
  };
}

const SITE = 'https://technoetic.github.io/ax-portfolio/';
const PDF = 'jeon-munjun-portfolio.pdf';
const todayInKorea = () => new Date(Date.now() + 9 * 60 * 60 * 1000).toISOString().slice(0, 10);

// The day beside an address changes only when the content does. The mark beside the day is a hash of that content:
// the next build and the tests compare it, so the day cannot go stale unnoticed.
export async function computeSitemap({ indexHtml, cvHtml, buildId }, today = todayInKorea()) {
  const previous = toLf(await readFile(path.join(APP_ROOT, 'sitemap.xml'), 'utf8').catch(() => ''));
  const days = new Map([...previous.matchAll(/<loc>(.+)<\/loc>\n\s*<lastmod>(.+)<\/lastmod> <!-- (.+) -->/g)]
    .map(([, address, day, mark]) => [`${address} ${mark}`, day]));
  // The build id is in both pages and changes with every source file. It is no content.
  const urls = [
    ['', indexHtml.replaceAll(buildId, '')],
    ['cv.html', cvHtml.replaceAll(buildId, '')],
    [PDF, await readFile(path.join(APP_ROOT, PDF))],
  ].map(([name, content]) => {
    const address = SITE + name;
    const mark = sha256(content).slice(0, 12);
    const day = days.get(`${address} ${mark}`) ?? today;
    return `  <url>\n    <loc>${address}</loc>\n    <lastmod>${day}</lastmod> <!-- ${mark} -->\n  </url>\n`;
  });
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('')}</urlset>\n`;
}

export async function build({ outDir = APP_ROOT, tag = '', cleanDist = true } = {}) {
  const outRoot = path.resolve(outDir);
  const artifacts = await computeBuildArtifacts({ rootDir: APP_ROOT, tag });
  const distRoot = path.join(outRoot, 'assets', 'dist');

  if (cleanDist) {
    await rm(distRoot, { recursive: true, force: true });
  }

  for (const [relPath, content] of artifacts.distFiles.entries()) {
    const dest = path.join(outRoot, relPath);
    await mkdir(path.dirname(dest), { recursive: true });
    await writeFile(dest, content, 'utf8');
  }

  await writeFile(path.join(outRoot, 'index.html'), artifacts.indexHtml, 'utf8');
  await writeFile(path.join(outRoot, 'cv.html'), artifacts.cvHtml, 'utf8');
  await writeFile(path.join(outRoot, 'mobile.html'), artifacts.mobileHtml, 'utf8');
  await writeFile(path.join(outRoot, 'manifest.webmanifest'), artifacts.webManifest, 'utf8');
  await writeFile(path.join(outRoot, 'sw.js'), artifacts.workerJs, 'utf8');
  await writeFile(path.join(outRoot, 'version.json'), artifacts.versionJson, 'utf8');
  await writeFile(path.join(outRoot, 'pages-manifest.json'), artifacts.manifestJson, 'utf8');
  await writeFile(path.join(outRoot, 'sitemap.xml'), await computeSitemap(artifacts), 'utf8');

  const summary = {
    buildId: artifacts.buildId,
    outRoot,
    hashedAssets: artifacts.distFiles.size,
  };
  return summary;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const getArg = flag => {
    const idx = process.argv.indexOf(flag);
    return idx >= 0 ? process.argv[idx + 1] : undefined;
  };
  const result = await build({
    outDir: getArg('--out') ? path.resolve(APP_ROOT, getArg('--out')) : APP_ROOT,
    tag: getArg('--tag') || '',
    cleanDist: !process.argv.includes('--keep-dist'),
  });
  console.log(JSON.stringify(result));
}
