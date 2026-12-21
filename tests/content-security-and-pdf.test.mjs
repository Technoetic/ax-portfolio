import assert from 'node:assert/strict';
import { readdir, readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import test from 'node:test';
import { APP_ROOT } from '../scripts/build.mjs';
import { computeInternationalAge } from '../src/js/shared/korean-age.js';

async function walkFiles(dir) {
  const entries = await readdir(dir, { withFileTypes: true });
  const out = [];
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...(await walkFiles(full)));
    else out.push(full);
  }
  return out;
}

test('index.html, cv.html, activity-charts.js, and metrics.json stay dynamically synchronized', async () => {
  const [indexHtml, cvHtml, metricsRaw, chartsJs] = await Promise.all([
    readFile(path.join(APP_ROOT, 'index.html'), 'utf8'),
    readFile(path.join(APP_ROOT, 'cv.html'), 'utf8'),
    readFile(path.join(APP_ROOT, 'assets', 'metrics.json'), 'utf8'),
    readFile(path.join(APP_ROOT, 'src', 'js', 'visuals', 'activity-charts.js'), 'utf8'),
  ]);
  const metrics = JSON.parse(metricsRaw);

  const av = metrics.pluginReleases['agentic-vault'];
  const dr = metrics.pluginReleases['decision-router'];
  const sxc = metrics.pluginReleases['semantic-crosscheck'];
  const mv = metrics.pluginReleases['md-viz'];
  const w6 = metrics.pluginReleases['webapp7'];
  const hook = metrics.pluginReleases['backtick-check-hook'];
  const hookRepo = 'https://github.com/Technoetic/backtick-check-hook';
  const ctt = metrics.utilityReleases['close-to-tray-helper'];
  const atlas = metrics.referenceAtlas;
  const esc = s => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

  assert.ok(Number.isInteger(metrics.publicRepos.value) && metrics.publicRepos.value > 0);
  assert.ok(Number.isInteger(metrics.githubPagesRepos.value) && metrics.githubPagesRepos.value > 0);
  assert.ok(Number.isInteger(metrics.blogPosts.value) && metrics.blogPosts.value > 0);
  assert.deepEqual(av.hosts, ['Claude Code', 'Codex', 'Antigravity']);
  assert.deepEqual(dr.hosts, ['Claude Code', 'Codex', 'Antigravity']);
  assert.equal(dr.source, `https://github.com/Technoetic/decision-router/releases/tag/v${dr.version}`);
  assert.deepEqual(sxc.hosts, ['Claude Code', 'Codex', 'Antigravity']);
  assert.equal(sxc.source, `https://github.com/Technoetic/semantic-crosscheck/releases/tag/v${sxc.version}`);
  assert.deepEqual(mv.hosts, ['Claude Code', 'Codex', 'Antigravity']);
  assert.deepEqual(w6.hosts, ['Claude Code', 'Codex', 'Antigravity']);
  assert.deepEqual(hook.hosts, ['Claude Code', 'Codex', 'Antigravity']);
  assert.equal(hook.source, `${hookRepo}/releases/tag/v${hook.version}`);
  for (const featured of [metrics.featuredPlugins, metrics.featuredTools]) {
    assert.ok(featured.projects.includes('decision-router'));
    assert.ok(featured.projects.includes('backtick-check-hook'));
    assert.ok(featured.projects.includes('node-pg-defense'));
    assert.ok(featured.projects.includes('epcis'));
    assert.ok(featured.projects.includes('mes-barcode-bqa'));
    assert.ok(featured.projects.includes('vb6-recovery'));
    assert.equal(featured.value, featured.projects.length);
    assert.equal(new Set(featured.projects).size, featured.value);
  }
  const ci = hook.verification;
  assert.equal(ci.windowsTestExecutions,
    ci.windowsPythonVersions.length * ci.windowsCodePages.length * ci.testsPerWindowsJob);
  assert.deepEqual(ctt.hosts, ['Claude Code', 'Codex', 'Antigravity']);
  assert.ok(atlas.sources > 0 && atlas.citations > 0);

  for (const doc of [indexHtml, cvHtml]) {
    assert.match(doc, new RegExp(`v${esc(av.version)}`));
    assert.match(doc, new RegExp(`v${esc(dr.version)}`));
    assert.match(doc, /github\.com\/Technoetic\/decision-router/);
    assert.match(doc, /Antigravity/);
    assert.match(doc, new RegExp(`v${esc(sxc.version)}`));
    assert.match(doc, new RegExp(`v${esc(mv.version)}`));
    assert.match(doc, /github\.com\/Technoetic\/md-viz/);
    assert.match(doc, new RegExp(`v${esc(w6.version)}`));
    assert.match(doc, /github\.com\/Technoetic\/webapp7/);
    assert.match(doc, new RegExp(`v${esc(ctt.version)}`));
    assert.match(doc, /github\.com\/Technoetic\/close-to-tray-helper/);
    assert.match(doc, /Reference[\s\S]{0,40}Atlas/);
    assert.match(doc, new RegExp(esc(atlas.sources)));
    assert.match(doc, new RegExp(esc(atlas.citations)));
    assert.match(doc, new RegExp(esc(metrics.publicRepos.value)));
    assert.match(doc, new RegExp(esc(metrics.githubPagesRepos.value)));
    assert.match(doc, new RegExp(esc(metrics.blogPosts.value)));
    assert.match(doc, /빌딩 HMI 11년/);
    assert.match(doc, /tel:\+821076335021/);
    assert.match(doc, /href="https:\/\/github\.com\/Technoetic\/dh-instantquote"/);
    for (const [, file] of doc.matchAll(/dh-instantquote\/blob\/([^"]+)"/g)) {
      assert.match(file, /^[a-f0-9]{40}\/src\/lib\/data\/rfqPresets\.ts#L24-L150$/,
        'Only the source data for the three public examples may be pinned');
    }
  }

  assert.match(chartsJs, new RegExp(esc(metrics.activityChart.asOf)));

  const scv = indexHtml.match(/<section\b[^>]*\bid="scv"[^>]*>([\s\S]*?)<\/section>/)?.[1] || '';
  const hookTile = [...scv.matchAll(/<a\b[^>]*>[\s\S]*?<\/a>/g)]
    .find(([tag]) => tag.includes('href="#sbt"'))?.[0];
  assert.ok(hookTile, 'missing link from the #scv project list to #sbt');
  const hookLink = hookTile.slice(0, hookTile.indexOf('>') + 1);
  assert.match(hookLink, /\bdata-slide-target\b/);
  assert.doesNotMatch(hookLink, /\btarget="_blank"/);
  assert.ok(hookTile.includes('백틱 검사 훅'));
  assert.ok(hookTile.includes(`v${hook.version}`), '#scv project link needs the current hook version');

  const hookSlide = indexHtml.match(/<section\b[^>]*\bid="sbt"[^>]*>([\s\S]*?)<\/section>/)?.[1];
  assert.ok(hookSlide, 'missing backtick-check-hook slide');
  assert.ok(hookSlide.includes(`v${hook.version}`), '#sbt needs the current hook version');
  assert.ok(hookSlide.includes(`href="${hookRepo}"`), '#sbt must link to the project repository');
  assert.ok(hookSlide.includes(`href="${ci.source}"`), '#sbt must link to the recorded CI run');
  assert.ok(hookSlide.includes(ci.windowsTestExecutions.toLocaleString('ko-KR')), '#sbt needs the CI test total');

  const hookCard = [...cvHtml.matchAll(/<article\b[^>]*>[\s\S]*?<\/article>/g)]
    .find(([tag]) => tag.includes(`href="${hookRepo}"`))?.[0];
  assert.ok(hookCard, 'missing backtick-check-hook project card in the CV');
  assert.ok(hookCard.includes(`v${hook.version}`));
  assert.ok(hookCard.includes(`href="${ci.source}"`), 'hook card must link to the recorded CI run');

  const sbcp = indexHtml.match(/<section\b[^>]*\bid="sbcp"[^>]*>([\s\S]*?)<\/section>/)?.[1] || '';
  assert.ok(sbcp, 'missing #sbcp slide');
  assert.doesNotMatch(sbcp, /운영 중입니다/, '#sbcp must not claim live operation without a live demo link');
  assert.doesNotMatch(sbcp, /Fly\.io 배포/, '#sbcp must not show Fly.io deploy badge without a live demo link');
});

test('Decision Router has reachable deck, CV, and four-route demo entries', async () => {
  const [indexHtml, cvHtml, metricsJson] = await Promise.all([
    readFile(path.join(APP_ROOT, 'index.html'), 'utf8'),
    readFile(path.join(APP_ROOT, 'cv.html'), 'utf8'),
    readFile(path.join(APP_ROOT, 'assets', 'metrics.json'), 'utf8'),
  ]);
  const dr = JSON.parse(metricsJson).pluginReleases['decision-router'];
  const repo = 'https://github.com/Technoetic/decision-router';
  assert.deepEqual(dr.hosts, ['Claude Code', 'Codex', 'Antigravity']);
  assert.equal(dr.models, 6);
  assert.ok(Number.isSafeInteger(dr.verification.tests) && dr.verification.tests > 0);
  assert.equal(dr.source, `${repo}/releases/tag/v${dr.version}`);

  const toolList = indexHtml.match(/<section\b[^>]*\bid="scv"[^>]*>([\s\S]*?)<\/section>/)?.[1] || '';
  const drTile = [...toolList.matchAll(/<a\b[^>]*>[\s\S]*?<\/a>/g)]
    .find(([tag]) => tag.includes('href="#sdr"'))?.[0];
  assert.ok(drTile, 'missing link from #scv project list to #sdr');
  const drLink = drTile.slice(0, drTile.indexOf('>') + 1);
  assert.match(drLink, /\bdata-slide-target\b/);
  assert.doesNotMatch(drLink, /\btarget="_blank"/);
  assert.ok(drTile.includes('Decision Router'));
  assert.ok(drTile.includes(`v${dr.version}`));

  const slide = indexHtml.match(/<section\b[^>]*\bid="sdr"[^>]*>([\s\S]*?)<\/section>/)?.[1];
  const card = cvHtml.match(/<article\b[^>]*\bid="decision-router"[^>]*>([\s\S]*?)<\/article>/)?.[1];
  for (const entry of [slide, card]) {
    assert.ok(entry, 'missing Decision Router entry');
    assert.ok(entry.includes(`href="${repo}"`));
    assert.ok(entry.includes(`href="${dr.source}"`));
    assert.ok(entry.includes(`href="${dr.verification.source}"`));
    assert.ok(entry.includes(`v${dr.version}`));
    assert.ok(entry.includes(`v${dr.verification.version}`) && entry.includes(`${dr.verification.tests}건`));
  }
  for (const token of ['typesafe/jev-latest', 'google/gemini-decision-1', 'perplexity/pplx-decider-v1.3', 'embed-0.6b', 'rerank-0.6b', 'bizrouter/wiz']) {
    assert.ok(slide.includes(token), `#sdr missing model token ${token}`);
  }
});

test('Node PG Defense has reachable deck and CV entries backed by its release and control guide', async () => {
  const [indexHtml, cvHtml, metricsJson] = await Promise.all([
    readFile(path.join(APP_ROOT, 'index.html'), 'utf8'),
    readFile(path.join(APP_ROOT, 'cv.html'), 'utf8'),
    readFile(path.join(APP_ROOT, 'assets', 'metrics.json'), 'utf8'),
  ]);
  const pg = JSON.parse(metricsJson).pluginReleases['node-pg-defense'];
  const repo = 'https://github.com/Technoetic/node-pg-defense';
  assert.deepEqual(pg.hosts, ['Claude Code', 'Codex', 'Antigravity']);
  assert.equal(pg.source, `${repo}/releases/tag/v${pg.version}`);
  assert.equal(pg.controls.source, `${repo}/blob/v${pg.verification.version}/docs/controls.md`);

  const toolList = indexHtml.match(/<section\b[^>]*\bid="scv"[^>]*>[\s\S]*?<\/section>/)?.[0];
  assert.ok(toolList);
  assert.match(toolList, /<a\b(?=[^>]*\bhref="#spg")(?=[^>]*\bdata-slide-target\b)[^>]*>/);
  const slide = indexHtml.match(/<section\b[^>]*\bid="spg"[^>]*>[\s\S]*?<\/section>/)?.[0];
  const card = cvHtml.match(/<article\b[^>]*\bid="node-pg-defense"[^>]*>[\s\S]*?<\/article>/)?.[0];
  for (const entry of [slide, card]) {
    assert.ok(entry, 'missing Node PG Defense project entry');
    assert.ok(entry.includes(`href="${repo}"`));
    assert.ok(entry.includes(`v${pg.version}`));
    const copy = entry.replace(/<[^>]*>/g, ' ');
    assert.match(copy, new RegExp(`${pg.controls.categories}\\s*개\\s*분류`));
    assert.match(copy, new RegExp(`${pg.controls.total}\\s*개`));
  }
  assert.ok(slide.includes(`href="${pg.verification.source}"`));
  assert.ok(slide.includes(`href="${pg.controls.source}"`));
});

test('MES Barcode BQA links verified BQA gate, degradation, and input tests plus CV without adding a research axis', async () => {
  const [index, cv, raw] = await Promise.all(['index.html', 'cv.html', 'assets/metrics.json']
    .map(file => readFile(path.join(APP_ROOT, file), 'utf8')));
  const { pluginReleases, referenceAtlas } = JSON.parse(raw);
  const release = pluginReleases['mes-barcode-bqa'];
  const proof = release.verification;
  const repo = 'https://github.com/Technoetic/mes-barcode-bqa';
  const slide = index.split('id="sbqa"')[1].split('</section>')[0];
  const card = cv.split('id="mes-barcode-bqa"')[1].split('</article>')[0];
  assert.ok(slide.includes('data-title="MES Barcode BQA"') && card.includes('MES Barcode BQA · 1D·2D 바코드 BQA'));
  assert.deepEqual(release.hosts, ['Claude Code', 'Codex', 'Antigravity']);
  assert.equal(release.source, repo + '/releases/tag/v' + release.version);
  assert.equal(referenceAtlas.plugins.includes('mes-barcode-bqa'), false);
  assert.equal(index.split('class="cv-tools-grid"')[1].split('</div>')[0].split('href="#sbqa"').length, 2);
  assert.ok(card.includes('href="./#sbqa"'));
  assert.equal(proof.symbologies, 8);
  assert.equal(proof.controls, 21);
  assert.equal(proof.tests, 38);
  assert.equal(proof.degradations, 13);
  for (const item of [slide, card]) {
    for (const text of [repo, proof.source, 'v' + release.version, 'v' + proof.version, '0x1D', 'IME']) {
      assert.ok(item.includes(text), text);
    }
  }
  assert.ok(slide.includes(proof.guide));
  assert.ok(slide.includes('교정된 15426 검증기'));
  assert.doesNotMatch(slide, /type="file"|<form\b/);
  const pin = repo + '/blob/' + release.commit + '/';
  if (release.version === proof.version) {
    assert.equal(proof.guide, pin + 'docs/controls.md');
    assert.equal(proof.scenarios, pin + 'test/gs1-and-approve.test.mjs');
    assert.equal(proof.degradeTest, pin + 'test/printers-and-degradations.test.mjs');
    assert.equal(proof.inputTest, pin + 'test/scanner-input-ime-serial.test.mjs');
  }
  for (const [i, fileUrl, hash, example] of [
    [1, proof.scenarios, '#L92-L115', 'INVALID_SYMBOL_GRID'],
    [2, proof.degradeTest, '#L56-L78', 'misreads'],
    [3, proof.inputTest, '#L35-L139', 'MSH'],
  ]) {
    const detail = slide.split('id="sbqa-detail-' + i + '"')[1].split('</div>')[0];
    assert.ok(detail.includes(fileUrl + hash) && detail.includes(example), `detail ${i} missing ${example}`);
  }
});

test('VB6 Recovery links reviewed examples, the portable ZIP and the CV without adding a research axis', async () => {
  const [index, cv, raw] = await Promise.all(['index.html', 'cv.html', 'assets/metrics.json']
    .map(file => readFile(path.join(APP_ROOT, file), 'utf8')));
  const { pluginReleases, referenceAtlas } = JSON.parse(raw);
  const release = pluginReleases['vb6-recovery'];
  const proof = release.verification;
  const repo = 'https://github.com/Technoetic/vb6-recovery';
  const slide = index.split('id="svb6"')[1].split('</section>')[0];
  const card = cv.split('id="vb6-recovery"')[1].split('</article>')[0];
  assert.ok(slide.includes('data-title="VB6 Recovery"') && card.includes('VB6 Recovery · VB6 소스 복원'));
  assert.deepEqual(release.hosts, ['Claude Code', 'Codex', 'Antigravity']);
  assert.equal(release.source, repo + '/releases/tag/v' + release.version);
  assert.equal(referenceAtlas.plugins.includes('vb6-recovery'), false);
  assert.equal(index.split('class="cv-tools-grid"')[1].split('</div>')[0].split('href="#svb6"').length, 2);
  assert.ok(card.includes('href="./#svb6"'));
  assert.equal(proof.passes, 28);
  assert.equal(proof.windowsTests, 36);
  for (const item of [slide, card]) {
    for (const text of [repo, proof.source, 'v' + release.version, 'v' + proof.version,
      'Windows 테스트 ' + proof.windowsTests + '건 통과', 'P-Code', 'Native']) assert.ok(item.includes(text), text);
  }
  assert.ok(slide.includes(repo + '/releases/download/v' + proof.version + '/vb6-recovery-v' + proof.version + '-win-x64.zip'));
  assert.ok(slide.includes(proof.guide) && slide.includes('Recover.cmd'));
  assert.ok(slide.includes('컴파일과 동작 일치는 별도 확인'));
  assert.doesNotMatch(slide, /type="file"|<form\b/);
  const pin = repo + '/blob/' + release.commit + '/';
  if (release.version === proof.version) {
    assert.equal(proof.guide, pin + 'docs/recovery-28.md');
    assert.equal(proof.scenarios, pin + 'test/cli.test.mjs');
  }
  for (const [i, hash, example] of [[1, '#L41-L54', 'var_14 = 42'],
    [2, '#L135-L141', 'empty-body'], [3, '#L143-L157', 'SHA256SUMS']]) {
    const detail = slide.split('id="svb6-detail-' + i + '"')[1].split('</div>')[0];
    assert.ok(detail.includes(proof.scenarios + hash) && detail.includes(example));
  }
});

test('EPCIS & CBV keeps the product name and legacy routes consistent', async () => {
  const [index, cv] = await Promise.all(['index.html', 'cv.html']
    .map(file => readFile(path.join(APP_ROOT, file), 'utf8')));
  const name = 'EPCIS &amp; CBV';
  const cover = index.split('id="s0"')[1].split('</section>')[0];
  const slide = index.split('id="spgt"')[1].split('</section>')[0];
  const tools = index.split('class="cv-tools-grid"')[1].split('</div>')[0];
  const atlas = index.split('id="sref"')[1].split('</section>')[0];
  assert.ok(cover.split('data-orbit="trace" href="#spgt"')[1].split('</a>')[0].includes(`<span>${name}</span>`));
  assert.ok(slide.includes(`data-title="${name}"`) && slide.includes(`<h2>${name}</h2>`));
  assert.ok(tools.split('href="#spgt"')[1].split('</a>')[0].includes(`<span class="pn">${name}</span>`));
  assert.ok(atlas.includes(`>${name}</text>`) && atlas.includes(`>${name} 설계 기록`));
  assert.ok(atlas.includes('GS1 EPCIS 2.0.1 인용 사례'), 'keep the original GS1 standard title');
  assert.ok(cv.split('id="epcis"')[1].includes(`id="pg-traceability">${name} · 제조 이력 추적</h3>`));
  for (const page of [index, cv]) {
    assert.doesNotMatch(page, /EPCIS &amp;amp; CBV/);
    assert.doesNotMatch(page, /github\.com\/Technoetic\/epcis(?:\/|")/);
  }
});

test('EPCIS & CBV links the exercises and three synthetic examples to the checked release, Atlas and CV', async () => {
  const [index, cv, raw] = await Promise.all(['index.html', 'cv.html', 'assets/metrics.json']
    .map(file => readFile(path.join(APP_ROOT, file), 'utf8')));
  const { pluginReleases, referenceAtlas } = JSON.parse(raw);
  const release = pluginReleases['epcis'];
  const proof = release.verification;
  const repo = 'https://github.com/Technoetic/EPCIS-CBV';
  const catalog = 'https://technoetic.github.io/reference-atlas/?view=sources&amp;plugin=epcis';
  const slide = index.split('id="spgt"')[1].split('</section>')[0];
  const entry = cv.split('id="epcis"')[1].split('</article>')[0];
  assert.ok(Number.isInteger(proof.terms) && proof.terms > 0);
  assert.ok(slide.includes(`CBV 표준 어휘 ${proof.terms}개`));
  assert.ok(slide.includes(`${repo}/releases/download/v${proof.version}/epcis-cbv-v${proof.version}.html`));
  assert.ok(slide.includes(repo + '/releases/download/v' + proof.version + '/epcis-r7-v' + proof.version + '.html'));
  for (const page of [index, cv]) {
    assert.doesNotMatch(page, /PG Traceability|Technoetic\/pg-traceability|plugin=pg-traceability/);
  }
  assert.deepEqual(release.hosts, ['Claude Code', 'Codex', 'Antigravity']);
  assert.equal(release.source, repo + '/releases/tag/v' + release.version);
  assert.equal(proof.tests, proof.full + proof.lite);
  assert.ok(proof.source.startsWith(repo + '/actions/runs/'));
  for (const body of [slide, entry]) {
    assert.ok(body.includes('href="' + repo + '"') && body.includes('href="' + proof.source + '"'));
    assert.ok(body.includes('v' + release.version) && body.includes('v' + proof.version));
    assert.ok(body.includes('합성 데이터') && body.includes(String(proof.tests)));
  }
  assert.equal(index.split('class="cv-tools-grid"')[1].split('</div>')[0].split('href="#spgt"').length, 2);
  assert.ok(entry.includes('href="./#spgt"') && cv.includes(catalog));
  assert.ok(slide.includes(catalog) && slide.includes('설계 출처 ' + referenceAtlas.traceability.sources + '개'));
  assert.match(slide, /SPLIT[\s\S]*출하품 1개[\s\S]*재고 1개/);
  assert.match(slide, /09:59:59[\s\S]*10:00:00[\s\S]*10:00:01/);
  assert.match(slide, /24°C 재전송[\s\S]*28°C 재전송/);
  assert.equal(slide.match(/class="av-core-art"/g)?.length, 1);
  assert.ok(slide.includes('class="map-examples"'));
  for (const source of [proof.scenarios, proof.guide]) {
    assert.ok(source.startsWith(repo + '/blob/') && /\/blob\/[a-f0-9]{40}\//.test(source));
    assert.ok(slide.includes('href="' + source + '#L'));
  }
});

test('Reference Atlas slide and CV use the same five-axis snapshot and link to pinned evidence', async () => {
  const [indexHtml, cvHtml, metricsRaw] = await Promise.all([
    readFile(path.join(APP_ROOT, 'index.html'), 'utf8'),
    readFile(path.join(APP_ROOT, 'cv.html'), 'utf8'),
    readFile(path.join(APP_ROOT, 'assets', 'metrics.json'), 'utf8'),
  ]);
  const atlas = JSON.parse(metricsRaw).referenceAtlas;
  assert.deepEqual(atlas.plugins, ['agentic-vault', 'semantic-crosscheck', 'node-pg-defense', 'decision-router', 'epcis']);
  assert.deepEqual(Object.keys(atlas.snapshots).sort(), [...atlas.plugins].sort());
  assert.equal(Object.values(atlas.sourceTypes).reduce((sum, count) => sum + count, 0), atlas.sources);
  assert.ok(Number.isInteger(atlas.shared) && atlas.shared > 0);
  assert.ok(Number.isInteger(atlas.triShared) && atlas.triShared > 0 && atlas.triShared <= atlas.shared);
  assert.ok(Number.isInteger(atlas.fourShared) && atlas.fourShared >= 0 && atlas.triShared + atlas.fourShared <= atlas.shared);
  assert.ok(Number.isInteger(atlas.fiveShared) && atlas.fiveShared >= 0);
  assert.ok(atlas.triShared + atlas.fourShared + atlas.fiveShared <= atlas.shared);
  assert.match(atlas.commit, /^[a-f0-9]{40}$/);

  const slide = indexHtml.match(/<section\b[^>]*\bid="sref"[^>]*>([\s\S]*?)<\/section>/)?.[1];
  const card = cvHtml.match(/<article\b[^>]*\bid="reference-atlas"[^>]*>([\s\S]*?)<\/article>/)?.[1];
  assert.ok(slide, 'missing #sref slide');
  assert.ok(card, 'missing #reference-atlas CV card');

  for (const plugin of atlas.plugins) {
    assert.ok(slide.includes(plugin), `#sref missing plugin ${plugin}`);
  }
  for (const [kind, label] of Object.entries({paper: '논문', project: '오픈소스', article: '공식 자료', format: '규격'})) {
    const picker = kind === 'format' ? '보안 규격' : label;
    assert.ok(slide.includes(`</svg>${picker}</span>`), `#sref picker missing ${picker}`);
    assert.ok(slide.includes(`${label} ${atlas.sourceTypes[kind]}개`));
  }
  assert.ok(slide.includes(`${atlas.sources}개 출처`) && slide.includes(`${atlas.citations}건 인용`));
  assert.ok(slide.includes(`공통 ${atlas.shared}개`) && slide.includes(`3축 ${atlas.triShared}개`));
  assert.ok(slide.includes(`4축 ${atlas.fourShared}개 · 5축 ${atlas.fiveShared}개`));
  assert.ok(slide.includes(`<strong>${atlas.plugins.length}</strong><span>프로젝트</span>`));
  assert.ok(slide.includes('data-axis="trace" data-plugin="epcis"'));
  assert.ok(slide.includes(`${atlas.traceability.sources}개(${atlas.traceability.citations}건 인용)`));
  const epcis = slide.split('id="sref-detail-5"')[1].split('</div>')[0];
  assert.ok(epcis.includes(atlas.evidence.epcis) && epcis.includes('plugin=epcis'));
  assert.ok(slide.includes('</svg>EPCIS &amp; CBV</span>'));
  assert.ok(card.includes(`${atlas.sources} 출처`) && card.includes(`${atlas.citations} 인용`));
  assert.ok(card.includes(`공통 ${atlas.shared}개(3축 ${atlas.triShared}·4축 ${atlas.fourShared}·5축 ${atlas.fiveShared})`));
  for (const project of ['Agentic Vault', 'Semantic Crosscheck', 'Node PG Defense', 'Decision Router', 'EPCIS &amp; CBV']) {
    assert.ok(card.includes(project), `CV Reference Atlas card missing ${project}`);
  }
  assert.ok(card.includes(atlas.asOf), `CV card missing asOf ${atlas.asOf}`);
  assert.ok(slide.includes(atlas.asOf.replaceAll('-', '.')), `#sref missing formatted date for ${atlas.asOf}`);

  const evidenceLinks = [...slide.matchAll(/href="([^"]+)"/g)].map(match => match[1]);
  assert.equal(Object.keys(atlas.evidence).length, 9);
  for (const pin of Object.values(atlas.evidence)) assert.ok(evidenceLinks.includes(pin));
  assert.match(atlas.sha256, /^[a-f0-9]{64}$/);
  assert.ok(slide.includes(`${atlas.decisionRouter.sources}개(${atlas.decisionRouter.citations}건 인용)`));
  for (const [plugin, snapshot] of Object.entries(atlas.snapshots)) {
    assert.match(snapshot.commit, /^[a-f0-9]{40}$/);
    const repo = plugin === 'epcis' ? 'EPCIS-CBV' : plugin;
    const prefix = `https://github.com/Technoetic/${repo}/blob/${snapshot.commit}/`;
    assert.ok(evidenceLinks.some(url => url.startsWith(prefix) && /#L\d+$/.test(url)), `Missing pinned source line for ${plugin}`);
  }
  assert.ok(slide.includes('plugin=decision-router'), 'Router hub needs a filtered Atlas destination');
});

test('the cover highlights experience and leadership while keeping both case links', async () => {
  const html = await readFile(path.join(APP_ROOT, 'index.html'), 'utf8');
  const cover = html.match(/<section\b[^>]*\bid="s0"[^>]*>([\s\S]*?)<\/section>/)?.[1];
  assert.ok(cover, 'missing cover slide');
  assert.match(cover, /<h1\b[^>]*>[\s\S]*?의사결정[\s\S]*?<\/h1>/);
  const facts = cover.match(/<dl class="cover-facts\b[^"]*">([\s\S]*?)<\/dl>/)?.[1];
  assert.ok(facts);
  assert.deepEqual([...facts.matchAll(/<dt>(.*?)<\/dt><dd>(.*?)<\/dd>/g)]
    .map(([, label, value]) => [label, value.replace(/<[^>]+>/g, '')]), [
    ['빌딩 자동제어', '11년'],
    ['제조기업 전산·AX팀', 'AX Lead'],
  ]);
  assert.doesNotMatch(cover, /PoC|변압기 견적 자동화/);
  const links = [...cover.matchAll(/<a\b[^>]*href="([^"]+)"[^>]*>([^<]+)<\/a>/g)];
  assert.deepEqual(links.slice(0, 2).map(([, href, label]) => [href, label.trim()]), [
    ['#sdhis', '제조 AX 사례'],
    ['#sxc', '데이터 교차 검증'],
  ]);
  assert.doesNotMatch(cover, /\bquote-preview\b/);
});

test('the field case shows a worked quote with a before, automated step, and human review', async () => {
  const html = await readFile(path.join(APP_ROOT, 'index.html'), 'utf8');
  const field = html.match(/<section\b[^>]*\bid="sdhis"[^>]*>([\s\S]*?)<\/section>/)?.[1];
  assert.ok(field, 'missing field case slide');
  const example = field.match(/<figure\b[^>]*>([\s\S]*?)<\/figure>/)?.[1];
  assert.ok(example, 'missing worked quote');
  assert.match(example, /<figcaption\b[^>]*>[\s\S]*?견적[\s\S]*?<\/figcaption>/);
  const steps = [...example.matchAll(/<li\b[^>]*>([\s\S]*?)<\/li>/g)].map(([, step]) => step);
  assert.equal(steps.length, 3);
  assert.match(steps[0], /도입 전[\s\S]*?가정/);
  assert.match(steps[1], /도입 후/);
  assert.match(steps[2], /담당자[\s\S]*?(검토|확인)/);
  assert.match(example, /가상 문의/);
  assert.match(example, /PoC.*가상 데이터/);
  assert.match(example, /href="https:\/\/github\.com\/Technoetic\/dh-instantquote"/);
});

test('computeInternationalAge updates dynamically on birthday in KST (1988-12-20)', () => {
  assert.equal(computeInternationalAge('1988-12-20', new Date('2026-11-17T09:00:00+09:00')), 37);
  assert.equal(computeInternationalAge('1988-12-20', new Date('2026-12-19T23:59:59+09:00')), 37);
  assert.equal(computeInternationalAge('1988-12-20', new Date('2026-12-20T00:00:00+09:00')), 38);
});

test('external CDN resources enforce SRI+CORS, target=_blank uses noopener, and local assets exist', async () => {
  const [indexHtml, cvHtml] = await Promise.all([
    readFile(path.join(APP_ROOT, 'index.html'), 'utf8'),
    readFile(path.join(APP_ROOT, 'cv.html'), 'utf8'),
  ]);

  for (const [name, html] of [['index.html', indexHtml], ['cv.html', cvHtml]]) {
    const extTags = [
      ...html.matchAll(/<(?:script|link)\b[^>]*(?:src|href)=["']https?:\/\/[^"']+["'][^>]*>/gi),
    ].map(m => m[0]);

    for (const tag of extTags) {
      if (/rel=["'](?:canonical|icon)["']/i.test(tag)) continue;
      assert.match(tag, /\bintegrity=["']sha384-[A-Za-z0-9+/=]+["']/, `${name} tag missing SRI: ${tag}`);
      assert.match(tag, /\bcrossorigin=["']anonymous["']/, `${name} tag missing crossorigin: ${tag}`);
    }

    for (const blankTag of html.matchAll(/<a\b[^>]*\btarget=["']_blank["'][^>]*>/gi)) {
      assert.match(blankTag[0], /\brel=["'][^"']*\bnoopener\b[^"']*["']/, `${name} missing rel=noopener`);
    }

    assert.match(html, /property="og:image"\s+content="https:\/\/technoetic\.github\.io\/ax-portfolio\/assets\/og-card\.png"/);
    assert.match(html, /name="twitter:image"\s+content="https:\/\/technoetic\.github\.io\/ax-portfolio\/assets\/og-card\.png"/);

    const localRefs = [
      ...html.matchAll(/\b(?:src|href)=["'](?!https?:\/\/|mailto:|tel:|data:|#)([^"'?#]+)["']/gi),
    ].map(m => m[1]);

    for (const ref of localRefs) {
      const resolved = path.resolve(APP_ROOT, ref);
      const info = await stat(resolved);
      assert.ok(info.isFile() && info.size > 0, `${name} references missing local file: ${ref}`);
    }
  }

  // Verify og-card.png dimensions (1200x630 PNG IHDR) and hdclabs-t.png lightweight budget (< 60 KB)
  const ogBytes = await readFile(path.join(APP_ROOT, 'assets', 'og-card.png'));
  assert.equal(ogBytes.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
  assert.equal(ogBytes.readUInt32BE(16), 1200);
  assert.equal(ogBytes.readUInt32BE(20), 630);

  const hdcStat = await stat(path.join(APP_ROOT, 'assets', 'logos', 'hdclabs-t.png'));
  assert.ok(hdcStat.size < 60 * 1024, `hdclabs-t.png should be lightweight (<60KB), got ${hdcStat.size}`);
});

test('source and public HTML contain no secret values or local filesystem paths', async () => {
  const files = [
    path.join(APP_ROOT, 'index.html'),
    path.join(APP_ROOT, 'cv.html'),
    path.join(APP_ROOT, 'README.md'),
    ...(await walkFiles(path.join(APP_ROOT, 'src'))),
  ];
  const banned = [
    [/[A-Za-z]:[\\/]Users[\\/]/i, 'Windows user path'],
    [/(^|[\s"'`(])\/(Users|home)\/[A-Za-z]/m, 'Unix home path'],
    [/\b(sk-[A-Za-z0-9-]{12,}|ghp_[A-Za-z0-9]{20,}|github_pat_\w{20,}|AKIA[0-9A-Z]{16})/, 'credential token'],
  ];

  for (const file of files) {
    const text = await readFile(file, 'utf8');
    for (const [pattern, label] of banned) {
      assert.ok(!pattern.test(text), `${path.relative(APP_ROOT, file)}: ${label}`);
    }
  }
});

test('jeon-munjun-portfolio.pdf is a valid tagged 3-page PDF with updated links and zero retired URLs', async () => {
  const pdfBytes = await readFile(path.join(APP_ROOT, 'jeon-munjun-portfolio.pdf'));
  assert.equal(pdfBytes.subarray(0, 5).toString('ascii'), '%PDF-');
  assert.ok(pdfBytes.length > 50 * 1024 && pdfBytes.length < 2 * 1024 * 1024);

  const latin = pdfBytes.toString('latin1');
  assert.match(latin, /\/StructTreeRoot\b/, 'PDF must include tagged structure');
  assert.match(latin, /\/Outlines\b/, 'PDF must include document outlines');

  const pageMatches = latin.match(/\/Type\s*\/Page\b/g) || [];
  assert.equal(pageMatches.length, 3, `Expected 3 A4 pages, found ${pageMatches.length}`);

  assert.ok(latin.includes('/URI (https://github.com/Technoetic/dh-instantquote)'), 'PDF must link the dh-instantquote repository root');
  assert.ok(latin.includes('/URI (https://technoetic.github.io/dh-instantquote/)'), 'PDF must link to the interactive demo');
  assert.ok(!latin.includes('dh-instantquote/blob/'), 'PDF must not keep the commit-pinned README link');
  assert.match(latin, /https:\/\/github\.com\/Technoetic\/agentic-vault/);
  assert.ok(latin.includes('/URI (https://github.com/Technoetic/decision-router)'));
  assert.ok(!latin.includes('agentic-vault-decision-router'), 'PDF must not keep pre-rename decision-router URI');
  assert.match(latin, /https:\/\/github\.com\/Technoetic\/semantic-crosscheck/);
  assert.match(latin, /https:\/\/github\.com\/Technoetic\/md-viz/);
  assert.match(latin, /https:\/\/github\.com\/Technoetic\/webapp7/);
  assert.match(latin, /https:\/\/github\.com\/Technoetic\/close-to-tray-helper/);
  assert.ok(latin.includes('/URI (https://github.com/Technoetic/node-pg-defense)'));
  assert.ok(latin.includes('/URI (https://github.com/Technoetic/naver-blog-seo-geo)'));
  const metrics = JSON.parse(await readFile(path.join(APP_ROOT, 'assets', 'metrics.json'), 'utf8'));
  const drCi = metrics.pluginReleases['decision-router'].verification.source;
  const hookCi = metrics.pluginReleases['backtick-check-hook'].verification.source;
  for (const url of [
    'https://github.com/Technoetic/decision-router',
    metrics.pluginReleases['decision-router'].source,
    ...['agentic-vault', 'semantic-crosscheck', 'md-viz', 'webapp7', 'backtick-check-hook']
      .map(name => metrics.pluginReleases[name].source),
    metrics.utilityReleases['close-to-tray-helper'].source,
    metrics.pluginReleases['node-pg-defense'].controls.source,
    'https://technoetic.github.io/ax-portfolio/#spgt',
    'https://github.com/Technoetic/EPCIS-CBV',
    metrics.pluginReleases['epcis'].verification.source,
    'https://technoetic.github.io/ax-portfolio/#sbqa',
    'https://github.com/Technoetic/mes-barcode-bqa',
    metrics.pluginReleases['mes-barcode-bqa'].verification.source,
    'https://technoetic.github.io/ax-portfolio/#svb6',
    'https://github.com/Technoetic/vb6-recovery',
    metrics.pluginReleases['vb6-recovery'].verification.source,
    'https://technoetic.github.io/reference-atlas/?view=sources&plugin=epcis',
    drCi,
    'https://github.com/Technoetic/backtick-check-hook',
    hookCi,
  ]) {
    assert.ok(latin.includes(`/URI (${url})`), `missing printed card link: ${url}`);
  }
  assert.match(latin, /https:\/\/technoetic\.github\.io\/reference-atlas\//);

  assert.ok(!latin.includes('nova.igrowth.kr'), 'PDF must not contain dead nova.igrowth.kr URI');
  assert.ok(!latin.includes('claude-code-commands'), 'PDF must not contain retired claude-code-commands URI');
  assert.ok(!latin.includes('harness20'), 'PDF must not contain retired harness20 URI');
});

test('#sav explains the shared vault and session flow in native HTML', async () => {
  const html = await readFile(path.join(APP_ROOT, 'index.html'), 'utf8');
  const slide = html.match(/<section\b[^>]*\bid="sav"[^>]*>([\s\S]*?)<\/section>/)?.[1];
  const figure = slide?.match(/<figure\b[^>]*>([\s\S]*?)<\/figure>/)?.[1];
  assert.ok(figure, 'missing Agentic Vault figure');
  assert.doesNotMatch(figure, /<(?:img|picture|canvas|image)\b/i);
  assert.doesNotMatch(figure, /<figcaption\b/i);
  assert.match(slide, /<figure\b[^>]*aria-label="[^"]+"/);
  for (const host of ['claude', 'codex', 'antigravity']) {
    assert.match(figure, new RegExp(`<button\\b[^>]*data-av-host="${host}"`));
    assert.match(figure, new RegExp(`data-pulse="${host}"`));
  }
  assert.equal([...figure.matchAll(/<button\b/g)].length, 3, 'only the three host selectors are needed');
  assert.match(figure, /aria-live="polite"/);

  const listItems = list => [...list.matchAll(/<li\b[^>]*>([\s\S]*?)<\/li>/g)]
    .map(([, item]) => item.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim());
  const hosts = figure.match(/<ul\b[^>]*>([\s\S]*?)<\/ul>/)?.[1];
  assert.ok(hosts, 'the tools sharing the vault need a list');
  const names = listItems(hosts);
  assert.equal(names.length, 3);
  for (const host of ['Claude Code', 'Codex', 'Antigravity']) {
    assert.ok(names.some(name => name.includes(host)), 'missing host ' + host);
  }
  assert.match(figure.replace(/<[^>]+>/g, ' '), /공유\s+Markdown\s+볼트/);

  const flow = figure.match(/<ol\b[^>]*>([\s\S]*?)<\/ol>/)?.[1];
  assert.ok(flow, 'the session flow needs an ordered list');
  const steps = listItems(flow);
  assert.equal(steps.length, 3);
  assert.match(steps[0], /세션 시작/);
  assert.match(steps[1], /작업 기록/);
  assert.match(steps[2], /다음 세션 인계/);
  for (const [svg] of figure.matchAll(/<svg\b[^>]*>/g)) {
    assert.match(svg, /\baria-hidden="true"/, 'diagram connectors and icons are decorative');
  }
});

test('each project demo offers native controls, a visual example and a matching description for every choice', async () => {
  const html = await readFile(path.join(APP_ROOT, 'index.html'), 'utf8');
  const groups = new Set();
  for (const id of ['sdr', 'sxc', 'spgt', 'sbqa', 'svb6', 'sref', 'smv', 'sbt', 'sw7', 'sctt', 'snaver']) {
    const slide = html.match(new RegExp(`<section\\b[^>]*\\bid="${id}"[^>]*>([\\s\\S]*?)<\\/section>`))?.[1];
    assert.ok(slide, `missing #${id}`);
    const figure = slide.match(/<figure\b[^>]*aria-label="[^"]+"[^>]*>([\s\S]*?)<\/figure>/)?.[1];
    assert.ok(figure, `#${id} needs a named figure`);
    assert.doesNotMatch(slide, /<(?:img|picture|canvas|image)\b|\.webp\b/i);
    assert.match(figure, /<legend\b[^>]*>[^<]+<\/legend>/);
    const radios = [...figure.matchAll(/<input\b[^>]*\btype="radio"[^>]*>/g)].map(match => match[0]);
    assert.ok(radios.length >= 2);
    assert.equal(radios.filter(radio => /\schecked\b/.test(radio)).length, 1);
    const names = new Set(radios.map(radio => radio.match(/\bname="([^"]+)"/)?.[1]));
    assert.equal(names.size, 1);
    const [name] = names;
    assert.ok(name && !groups.has(name), 'each slide needs an independent radio group');
    groups.add(name);
    const values = radios.map(radio => radio.match(/\bvalue="(\d+)"/)?.[1]);
    assert.ok(values.every(Boolean));
    assert.equal(new Set(values).size, radios.length);
    const readoutStart = figure.indexOf('class="demo-readout"');
    assert.notEqual(readoutStart, -1, `#${id} needs a description area`);
    const readout = figure.slice(readoutStart);
    if (id === 'sbt') {
      assert.equal(values.length, 3, '#sbt demonstrates three shell commands');
      const artwork = figure.slice(figure.indexOf('class="demo-art bt-console"'), readoutStart);
      assert.doesNotMatch(figure, /data-demo-replay|다시\s*재생/);
      const examples = [...artwork.matchAll(/<div\b[^>]*\bdata-view="(\d+)"[^>]*>/g)];
      assert.deepEqual(examples.map(([, value]) => value), values, '#sbt needs a code sample for each choice');
      // Keep tab characters intact when reading the printed PowerShell example.
      const plainText = markup => markup.replace(/<[^>]+>/g, '')
        .replace(/&#(?:96|x60);/gi, '\x60').replace(/&#(?:9|x0?9);/gi, '\t');
      const outcomes = ['명령 x', 'probe x text', 'a\tb'];
      for (const [index, example] of examples.entries()) {
        const body = artwork.slice(example.index, examples[index + 1]?.index);
        const code = body.match(/<pre\b[^>]*>\s*<code\b[^>]*>([\s\S]*?)<\/code>\s*<\/pre>/)?.[1];
        assert.ok(code?.trim(), `#sbt example ${example[1]} needs readable code`);
        assert.match(code, /<mark\b[^>]*>[\s\S]*?<\/mark>/);
        if (example[1] === '2') {
          const columns = [...plainText(code).matchAll(/\x60/g)].map(tick => tick.index + 1);
          assert.deepEqual(columns, [61, 63], 'the two marked backticks must stay at the reported positions');
        }
        const output = body.match(/<samp\b[^>]*>[\s\S]*?<\/samp>/)?.[0];
        assert.ok(output, `#sbt example ${example[1]} needs a shell interpretation`);
        assert.equal(plainText(output).trim(), outcomes[index]);
      }
    } else {
      const art = ['spgt', 'sbqa', 'svb6', 'snaver'].includes(id)
        ? figure.match(/<svg class="av-core-art"[^>]*>[\s\S]*?<\/svg>/)?.[0]
        : figure.match(/<div class="demo-art">\s*(<svg\b[^>]*>[\s\S]*?<\/svg>)/)?.[1];
      assert.ok(art);
      assert.match(art, /<svg\b[^>]*aria-hidden="true"/);
      for (const value of values) {
        assert.ok(art.includes(`data-view="${value}"`), `#${id} has no drawing for choice ${value}`);
      }
    }
    for (const value of values) {
      const radio = radios.find(input => input.includes(`value="${value}"`));
      const descriptionId = radio.match(/\baria-describedby="([^"]+)"/)?.[1];
      assert.ok(descriptionId && readout.includes(`data-view="${value}" id="${descriptionId}"`),
        `#${id} choice ${value} needs its own accessible description`);
    }
  }
  assert.doesNotMatch(html, /sxc-animation-toggle/);
});

test('#snaver offers three writing tasks and explains both citation denominators', async () => {
  const html = await readFile(path.join(APP_ROOT, 'index.html'), 'utf8');
  const slide = html.match(/<section\b[^>]*\bid="snaver"[^>]*>([\s\S]*?)<\/section>/)?.[1];
  assert.ok(slide);
  assert.match(slide, /<figure\b[^>]*\bclass="[^"]*\bproject-demo\b/);
  assert.match(slide, /\/naver-blog\b/);
  const picker = slide.match(/<fieldset\b[^>]*>([\s\S]*?)<\/fieldset>/)?.[1];
  assert.ok(picker);
  const labels = [...picker.matchAll(/<label\b[^>]*>([\s\S]*?)<\/label>/g)]
    .map(([, label]) => label.replace(/<[^>]+>/g, '').trim());
  assert.equal(labels.length, 3);
  for (const task of [/초안/, /검토/, /인용/]) assert.ok(labels.some(label => task.test(label)));
  const readout = slide.split('class="demo-readout"')[1]?.split('</figure>')[0];
  assert.ok(readout);
  const citation = readout.match(/<div\b[^>]*\bdata-view="3"[^>]*>([\s\S]*?)<\/div>/)?.[1];
  assert.ok(citation, 'the citation example needs its own result');
  const text = citation.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
  assert.match(text, /2\s*\/\s*8\s*=\s*25\s*%/);
  assert.match(text, /2\s*\/\s*5\s*=\s*40\s*%/);
});

test('#sw7 presents the seven webapp7 principles in order with matching controls and scenes', async () => {
  const html = await readFile(path.join(APP_ROOT, 'index.html'), 'utf8');
  const slide = html.match(/<section\b[^>]*\bid="sw7"[^>]*>([\s\S]*?)<\/section>/)?.[1];
  assert.ok(slide, 'missing webapp7 slide');
  const controls = [...slide.matchAll(/<label>\s*<input\b[^>]*\bvalue="(\d+)"[^>]*>\s*<span class="map-option"><svg\b[^>]*>[\s\S]*?<\/svg>([^<]+)<\/span>/g)];
  const principles = [
    ['JS', /JavaScript/], ['CSS', /CSS/], ['라우팅', /클라이언트 사이드 라우팅/],
    ['비동기', /비동기/], ['클래스', /클래스/], ['배포', /하드 리프레시/], ['설치형', /설치형 웹앱/],
  ];
  assert.equal(controls.length, principles.length);
  for (const [index, [label, heading]] of principles.entries()) {
    const number = index + 1;
    assert.equal(controls[index][1], String(number));
    assert.equal(controls[index][2], label);
    const detail = slide.match(new RegExp(`\\bid="sw7-detail-${number}"[^>]*>\\s*<strong>([^<]+)</strong>`));
    assert.ok(detail, `missing heading for principle ${number}`);
    assert.match(detail[1], heading);
  }
  const art = slide.match(/<div class="demo-art">\s*(<svg\b[\s\S]*?<\/svg>)/)?.[1];
  assert.ok(art, 'missing principles artwork');
  const scenes = art.split(/(?=<g data-view=")/);
  assert.match(scenes.find(scene => scene.startsWith('<g data-view="3">')) ?? '', />404</);
  assert.match(scenes.find(scene => scene.startsWith('<g data-view="5">')) ?? '', /QuoteView[\s\S]*QuoteService/);
  const scene7 = scenes.find(scene => scene.startsWith('<g data-view="7">')) ?? '';
  assert.match(scene7, />PWA</);
  assert.match(scene7, />SW</);
  assert.match(scene7, />iOS</);
  assert.match(scene7, />Android</);
  assert.match(scene7, />API · 404</);
  const css = await readFile(path.join(APP_ROOT, 'assets/dist', (await readdir(path.join(APP_ROOT, 'assets/dist'))).find(name => /^portfolio\.axp-.*\.css$/.test(name))), 'utf8');
  for (const value of controls.map(([, v]) => v)) {
    assert.match(css, new RegExp(`input\\[value="${value}"\\]:checked\\) \\[data-view="${value}"\\]`), `choice ${value} must reveal its own scene`);
  }
  const revealRules = new Set(css.match(/:has\(input\[value="\d+"\]:checked\) \[data-view="\d+"\]/g) ?? []);
  assert.equal(revealRules.size, controls.length, 'every choice needs its own reveal rule');
  const metrics = JSON.parse(await readFile(path.join(APP_ROOT, 'assets', 'metrics.json'), 'utf8'));
  const webapp = metrics.pluginReleases.webapp7;
  assert.ok(slide.includes(`href="${webapp.verification.source}"`));
  assert.ok(slide.includes(`v${webapp.version}`));
  assert.match(slide, /data-countup-target="7"/);
});
