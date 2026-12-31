import assert from 'node:assert/strict';
import { readdir, readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import test from 'node:test';
import { APP_ROOT } from '../scripts/build.mjs';
import { computeInternationalAge } from '../src/js/shared/korean-age.js';
import { APPENDIX_SLIDE_IDS, MAIN_SLIDE_IDS } from '../src/js/shared/routes.js';
import { projects } from '../src/templates/projects.mjs';
import { readPdf } from './pdf-text.mjs';

const OWNER_URL = 'https://github.com/Technoetic/';
const DEMO_NOTICE = '준비된 예시이며 AI를 부르지 않습니다.';

const read = file => readFile(path.join(APP_ROOT, file), 'utf8');
const [deck, cv, metrics] = [await read('index.html'), await read('cv.html'), JSON.parse(await read('assets/metrics.json'))];

const section = id => deck.match(new RegExp(`<section\\b[^>]*\\bid="${id}"[^>]*>([\\s\\S]*?)</section>`))?.[1];
const cvEntry = id => cv.match(new RegExp(`<(article|li)\\b[^>]*\\bid="${id}"[^>]*>([\\s\\S]*?)</\\1>`))?.[2];
const words = html => html.replace(/<svg\b[\s\S]*?<\/svg>/g, ' ').replace(/<[^>]+>/g, '').replace(/&#(?:96|x60);/g, '\x60')
  .replaceAll('&amp;', '&').replaceAll('&lt;', '<').replaceAll('&gt;', '>').replace(/\s+/g, ' ');
const count = value => value.toLocaleString('en-US');
const dotted = date => date.replaceAll('-', '.');
const measuredLabel = ({ version, date }) => `v${version} · ${dotted(date)} 측정`;
const toolOf = key => metrics.tools[key];
const repositoryOf = key => OWNER_URL + toolOf(key).repository;
// One line of the tool list names the number of sources, so it holds a token.
const printedLine = text => text.replace('{{atlas.sources}}', count(metrics.referenceAtlas.sources));
const slideOf = key => Object.entries(projects).find(([, project]) => project.repo === key)?.[0];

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

test('every tool in metrics.json names its repository, the counted version and the run it was counted from', () => {
  assert.equal(metrics.schema, 2);
  assert.ok(Object.keys(metrics.tools).length >= 12);
  for (const [key, tool] of Object.entries(metrics.tools)) {
    const { measured } = tool;
    assert.match(tool.repository, /^[\w.-]+$/, key);
    assert.ok(Number.isSafeInteger(tool.repositoryId) && tool.repositoryId > 0, key);
    assert.ok(['plugin', 'utility'].includes(tool.kind), key);
    assert.ok(tool.hosts.length && tool.hosts.every(host => ['Aside', 'Claude Code', 'Codex', 'Antigravity'].includes(host)), key);
    assert.match(measured.version, /^\d+\.\d+\.\d+$/, key);
    assert.match(measured.date, /^\d{4}-\d{2}-\d{2}$/, key);
    assert.ok(measured.date <= metrics.updatedAt, `${key} was counted after the file was updated`);
    assert.match(measured.commit, /^[a-f0-9]{40}$/, key);
    // GitHub deletes a run after 90 days at most, so the pages link a file of the counted commit or the release.
    // Once the run is gone, the source is the record as well.
    assert.ok(measured.source === measured.record || new RegExp(`^${OWNER_URL}${tool.repository}/actions/runs/\\d+$`).test(measured.source), key);
    const home = OWNER_URL + tool.repository;
    assert.ok([`${home}/blob/${measured.commit}/`, `${home}/releases/tag/v${measured.version}`].some((start, exact) =>
      exact ? measured.record === start : measured.record?.startsWith(start)), `${key} needs a permanent record`);
    assert.ok((measured.tests ?? measured.testsPerJob) > 0, key);
  }
  const { executions, passed, skipped, testsPerJob, jobs } = toolOf('backtick-check-hook').measured;
  assert.equal(executions, testsPerJob * jobs);
  assert.equal(executions, passed + skipped);
  const { tests, full, lite } = toolOf('epcis').measured;
  assert.equal(tests, full + lite);
  const bqa = toolOf('mes-barcode-bqa').measured;
  assert.equal(bqa.degradedTotal, bqa.degradedCorrect + bqa.degradedMiss + bqa.misread);
});

test('the deck and the CV show the same public counts, contact links and demo source', async () => {
  const charts = await read('src/js/visuals/activity-charts.js');
  assert.ok(charts.includes(metrics.activityChart.asOf) && charts.includes(metrics.activityChart.from));
  // The languages come from the record as well, with a title that says what is counted.
  const activity = section('s6');
  const shown = [...activity.matchAll(/<li class="lang-row">(.*?)<\/li>/g)].map(([, row]) => row.replace(/<[^>]+>/g, ' ').trim().split(/\s+/));
  const recorded = Object.entries(metrics.languages.repositories).map(([name, repositories]) => [name, String(repositories)]);
  assert.deepEqual(shown, recorded.slice(0, 6));
  assert.match(words(activity), /저장소의 주 언어 상위 6개\s*저장소 수/);
  assert.equal(metrics.languages.asOf, metrics.publicRepos.asOf, 'the page names one date for both');
  for (const page of [deck, cv]) {
    const text = words(page);
    for (const key of ['publicRepos', 'githubPagesRepos', 'blogPosts']) {
      assert.ok(Number.isInteger(metrics[key].value) && metrics[key].value > 0);
      assert.ok(text.includes(count(metrics[key].value)), `missing ${key}`);
      assert.ok(text.includes(dotted(metrics[key].asOf)), `${key} needs the day it was counted`);
    }
    assert.match(page, /tel:\+821076335021/);
    assert.ok(page.includes(`href="${OWNER_URL}dh-instantquote"`));
    for (const [, file] of page.matchAll(/dh-instantquote\/blob\/([^"]+)"/g)) {
      assert.match(file, /^[a-f0-9]{40}\/src\/lib\/data\/rfqPresets\.ts#L\d+-L\d+$/,
        'Only the source data for the three public examples may be pinned');
    }
  }
  const teamProjects = section('sbcp');
  assert.doesNotMatch(teamProjects, /운영 중입니다|Fly\.io 배포/, '#sbcp must not claim live operation without a live demo link');
});

// The READMEs of the two team repositories publish these roles. The third repository names none, so its card says nothing.
test('two team cards, the CV and its printout name the published role of the owner', async () => {
  const roles = {
    'seoul-smartcity-dashboard': ['데이터 수집·분석, 전처리, 시각화', 'S-DoT에서는 데이터 수집·분석과 전처리, 시각화를'],
    'skeleton-analysis': ['풀스택 개발, 인프라, LLM 파이프라인', '썰매 경기 기록 분석에서는 풀스택 개발과 인프라, LLM 파이프라인을 맡았습니다'],
    'saju-mbti-fusion': [],
  };
  const cards = section('sbcp').split('<div class="bcp-card"').slice(1);
  assert.equal(cv.split('S-DoT').length, cv.split('<span class="nw">S-DoT').length, 'S-DoT is not cut at its hyphen');
  assert.equal(cards.length, 3);
  const { pages } = readPdf(await readFile(path.join(APP_ROOT, 'jeon-munjun-portfolio.pdf')));
  const printed = pages.join('').replace(/\s+/g, '');
  for (const [repository, [onCard, inCv]] of Object.entries(roles)) {
    const [card] = cards.filter(text => text.includes(`href="${OWNER_URL}${repository}"`));
    assert.deepEqual([...card.matchAll(/<div class="pr"><b>맡은 일<\/b> ([^<]+)<\/div>/g)].map(([, role]) => role), onCard ? [onCard] : [], repository);
    if (inCv) {
      assert.ok(words(cv).includes(inCv), repository);
      assert.ok(printed.includes(inCv.replace(/\s+/g, '')), `the printout is older than the CV: ${repository}`);
    }
  }
});

test('every version number on the pages carries its measuring date, and every badge follows the latest release', () => {
  for (const [name, page] of [['deck', deck], ['CV', cv]]) {
    const rest = words(page.split('<body')[1]).replace(/v\d+\.\d+\.\d+ · \d{4}\.\d{2}\.\d{2} 측정/g, '')
      // A model name and the sample command of the backtick example are not versions of these tools.
      .replaceAll('pplx-decider-v1.3', '').replaceAll('v0.0.0-probe', '');
    assert.deepEqual(rest.match(/.{0,30}\bv\d+\.\d+[\d.]*/g) ?? [], [], `${name} shows a version without a date`);
  }
  for (const key of Object.keys(metrics.tools)) {
    const slide = section(slideOf(key));
    assert.ok(slide, `missing slide for ${key}`);
    assert.equal(slide.split(`<a class="project-version" href="${repositoryOf(key)}/releases/latest"`).length, 2, key);
    assert.ok(words(slide).includes(measuredLabel(toolOf(key).measured)), `${key} needs its measured version and date`);
    assert.doesNotMatch(slide, /releases\/tag\//, `${key} must not link to one old release`);
  }
});

test('the tool list opens every appendix slide once and says what each tool does', () => {
  const list = section('stools');
  const targets = [...list.matchAll(/<a href="#([\w-]+)" data-slide-target><img class="tool-icon" [^>]+><b>([\s\S]*?)<\/b><span>([^<]+)<\/span><\/a>/g)];
  assert.deepEqual(targets.map(([, id]) => id).sort(), [...APPENDIX_SLIDE_IDS].sort());
  for (const [, id, , does] of targets) assert.equal(does, printedLine(projects[id].does));
  assert.doesNotMatch(list, /target="_blank"/);
  assert.match(words(list), /직접 개발한 오리지널 도구 11종/);
  assert.match(words(list), /문제 정의부터 설계·구현·검증까지 직접 만든 오리지널 도구입니다\./);
  assert.doesNotMatch(words(list), /이름을 누르면 설명이 열립니다|외부 도구가 아닙니다/);
  assert.match(list, /class="tool-origin-strip\b/);
  for (const id of APPENDIX_SLIDE_IDS) {
    assert.match(section(id), /<a class="project-back" href="#stools" data-slide-target>개발 도구 목록<\/a>/, `#${id} needs a way back`);
  }
  const toolSlides = MAIN_SLIDE_IDS.filter(id => Object.hasOwn(projects, id) || id === 'stools');
  assert.ok(toolSlides.length <= 5, 'the main flow keeps at most five tool slides');
  assert.ok(MAIN_SLIDE_IDS.indexOf('s3') < 5, 'field experience belongs to the first five slides');
});

test('the deck and CV share one distinct, self-contained, decorative icon per appendix tool', () => {
  const urls = new Set();
  for (const id of APPENDIX_SLIDE_IDS) {
    const row = cvEntry(projects[id].repo ?? 'reference-atlas');
    const img = new RegExp(`<img class="tool-icon" id="tool-icon-${id}" [^>]+>`, 'g');
    const tags = section('stools').match(img);
    assert.equal(tags?.length, 1, id);
    assert.deepEqual(row.match(img), tags, id);
    const [tag] = tags;
    assert.match(tag, /alt="" aria-hidden="true"/);
    const svg = decodeURIComponent(tag.match(/src="data:image\/svg\+xml,([^"]+)"/)[1]);
    assert.match(svg, /^<svg [^>]*viewBox="0 0 40 40".*<\/svg>$/);
    assert.doesNotMatch(svg, /<(?:script|image|foreignObject|text)|href=|url\(|\bon\w+=/i);
    urls.add(svg);
  }
  assert.equal(urls.size, APPENDIX_SLIDE_IDS.length);
});

test('the CV lists the 14 public tools with a link to the slide and the repository', () => {
  for (const [id, { repo }] of Object.entries(projects)) {
    const entry = cvEntry(repo ?? 'reference-atlas');
    assert.ok(entry, `missing CV entry for ${id}`);
    assert.ok(entry.includes(`href="./#${id}"`), `CV entry must open #${id}`);
    assert.ok(entry.includes(`href="${repo ? repositoryOf(repo) : 'https://github.com/Technoetic/reference-atlas'}"`), id);
  }
  for (const key of ['epcis', 'mes-barcode-bqa', 'vb6-recovery']) {
    const card = cvEntry(key);
    const { measured } = toolOf(key);
    assert.ok(words(card).includes(measuredLabel(measured)) && words(card).includes(`${count(measured.tests)}건`), key);
    assert.ok(card.includes(`href="${measured.record}"`), `${key} needs a link to the permanent record`);
  }
});

test('no page links to a run of GitHub Actions, because GitHub deletes the runs', async () => {
  const pages = (await readdir(APP_ROOT)).filter(name => name.endsWith('.html'));
  assert.ok(pages.includes('index.html') && pages.includes('cv.html'));
  for (const name of pages) assert.deepEqual((await read(name)).match(/[^"]*\/actions\/runs\/[^"]*/g) ?? [], [], name);
});

test('Decision Router names its six models and four routes', () => {
  const { measured } = toolOf('decision-router');
  const slide = section('sdr');
  assert.equal(measured.models, 6);
  assert.ok(words(slide).includes(`${count(measured.tests)}건`));
  for (const token of ['typesafe/jev-latest', 'google/gemini-decision-1', 'perplexity/pplx-decider-v1.3', 'embed-0.6b', 'rerank-0.6b', 'bizrouter/wiz']) {
    assert.ok(slide.includes(token), `#sdr missing model token ${token}`);
  }
  assert.equal(slide.match(/name="sdr-route"/g).length, 4);
});

test('Node PG Defense shows the counted controls and links their list', () => {
  const { measured } = toolOf('node-pg-defense');
  const slide = section('spg');
  assert.equal(measured.controlsSource, `${repositoryOf('node-pg-defense')}/blob/v${measured.version}/docs/controls.md`);
  assert.ok(slide.includes(`href="${measured.controlsSource}"`));
  const text = words(slide);
  assert.match(text, new RegExp(`${measured.controls}\\s*개`));
  assert.match(text, new RegExp(`${measured.categories}\\s*개 분류`));
});

test('BarcodeQA says which formats and which images its numbers cover', () => {
  const { measured } = toolOf('mes-barcode-bqa');
  const slide = section('sbqa');
  const text = words(slide);
  assert.deepEqual([measured.symbologies, measured.controls, measured.degradations], [8, 21, 13]);
  assert.ok(text.includes(`세 형식의 합성 이미지 시험에서 원본 ${measured.cleanCorrect}/${measured.cleanTotal}장`));
  assert.ok(text.includes(`세 형식(Code 128·QR·Data Matrix)에서 ${count(measured.degradedCorrect)}장`));
  assert.ok(text.includes(`손상 ${count(measured.degradedCorrect)}/${count(measured.degradedTotal)}장을 맞게 읽었습니다`));
  // Labels that were not read are told as well, and the three counts add up.
  assert.ok(text.includes(`못 읽은 것은 ${measured.degradedMiss}장, 잘못 읽은 것은 ${measured.misread}장`));
  assert.equal(measured.degradedCorrect + measured.degradedMiss + measured.misread, measured.degradedTotal);
  assert.ok(text.includes('현장 첫 판독률과 인쇄 등급은 재지 않았습니다'));
  assert.ok(text.includes(`${count(measured.extendedTotal)}장 중 ${count(measured.extendedCorrect)}장`));
  assert.ok(text.includes(`합성 입력 ${measured.gs1Cases}건 중 ${measured.gs1Agreement}건 일치`));
  const pin = `${repositoryOf('mes-barcode-bqa')}/blob/${measured.commit}/`;
  assert.deepEqual([measured.guide, measured.integration], [pin + 'docs/verification.md', pin + 'docs/mes-integration.md']);
  for (const url of [measured.guide + '#interpretation-of-the-benchmark', measured.gs1Source, measured.integration]) {
    assert.ok(slide.includes(`href="${url}"`), url);
  }
  assert.ok(slide.includes('0x1D') && slide.includes('IME'));
  assert.doesNotMatch(slide, /type="file"|<form\b/);
  assert.ok(!deck.includes('github.com/Technoetic/mes-barcode-bqa') && !cv.includes('github.com/Technoetic/mes-barcode-bqa'));
});

test('VB6 Recovery links the three tests behind its examples and says what the numbers do not mean', () => {
  const { measured } = toolOf('vb6-recovery');
  const slide = section('svb6');
  const text = words(slide);
  assert.equal(measured.perspectives, 28);
  assert.ok(text.includes(`Windows 시험 ${count(measured.tests)}건 통과`));
  assert.ok(text.includes(`P-Code(중간 코드) ${measured.pcodePrograms}개에서 ${measured.pcodeExact}`)
    && text.includes(`네이티브(기계어) ${measured.nativePrograms}개에서 ${measured.nativeExact}`), 'each rate names the number of programs behind it');
  assert.ok(text.includes(`예제 ${measured.samplePrograms}개를 원본 소스와`));
  assert.equal(measured.pcodePrograms + measured.nativePrograms, measured.samplePrograms);
  assert.ok(text.includes(`표식 없이 원본과 다른 ${measured.unmarkedLines}줄`), 'differences without a mark are told next to the rates');
  assert.ok(text.includes('실제 업무 프로그램의 복원율은 아닙니다') && text.includes('컴파일과 동작 일치는 별도 확인'));
  assert.ok(slide.includes('Recover.cmd') && slide.includes(`href="${measured.guide}"`));
  const pin = `${repositoryOf('vb6-recovery')}/blob/${measured.commit}/`;
  assert.deepEqual([measured.guide, measured.scenarios], [pin + 'docs/recovery-28.md', pin + 'test/cli.test.mjs']);
  for (const [i, example] of [[1, 'var_14 = 42'], [2, 'empty-body'], [3, 'SHA256SUMS']]) {
    const detail = slide.split(`id="svb6-detail-${i}"`)[1].split('</div>')[0];
    assert.match(detail, new RegExp(measured.scenarios.replace(/[.]/g, '\\.') + '#L\\d+-L\\d+"'));
    assert.ok(detail.includes(example));
  }
  assert.doesNotMatch(slide, /type="file"|<form\b/);
  assert.ok(!metrics.referenceAtlas.projects.includes('vb6-recovery'));
});

test('EPCIS & CBV keeps its name, its exercises and three synthetic examples', () => {
  const name = 'EPCIS &amp; CBV';
  const { measured } = toolOf('epcis');
  const repo = repositoryOf('epcis');
  const catalog = 'https://technoetic.github.io/reference-atlas/?view=sources&amp;plugin=epcis';
  const cover = section('s0');
  const slide = section('spgt');
  assert.ok(cover.split('data-orbit="trace" href="#spgt"')[1].split('</a>')[0].includes(`<small>${name}</small>`));
  assert.ok(deck.includes(`id="spgt" data-title="${name}"`) && slide.includes(`<h2>${name}</h2>`));
  assert.ok(cv.includes(`id="pg-traceability">${name} · 제조 이력 추적</h3>`), 'keep the old CV bookmark');
  assert.ok(section('sref').includes('GS1 EPCIS 2.0.1 인용 사례'), 'keep the original GS1 standard title');
  for (const page of [deck, cv]) {
    assert.doesNotMatch(page, /EPCIS &amp;amp; CBV|PG Traceability|Technoetic\/pg-traceability|github\.com\/Technoetic\/epcis(?:\/|")/);
  }
  const text = words(slide);
  assert.ok(text.includes(`합성 데이터로 만든 PostgreSQL ${measured.postgres} 시험 ${measured.tests}건`));
  assert.ok(text.includes(`${measured.terms}개`) && text.includes(`${measured.eventTypes}종`) && text.includes(`${measured.controls}개`));
  for (const file of [`epcis-cbv-v${measured.version}.html`, `epcis-r7-v${measured.version}.html`]) {
    assert.ok(slide.includes(`href="${repo}/releases/download/v${measured.version}/${file}"`), file);
  }
  assert.ok(slide.includes(catalog));
  assert.match(slide, /SPLIT[\s\S]*출하품 1개[\s\S]*재고 1개/);
  assert.match(slide, /09:59:59[\s\S]*10:00:00[\s\S]*10:00:01/);
  assert.match(slide, /24°C 재전송[\s\S]*28°C 재전송/);
  assert.equal(slide.match(/class="av-core-art"/g)?.length, 1);
  for (const source of [measured.scenarios, measured.guide]) {
    assert.ok(source.startsWith(`${repo}/blob/${measured.commit}/`));
    assert.ok(slide.includes(`href="${source}#L`));
  }
});

test('Reference Atlas shows one dated snapshot and links the pinned sentences', () => {
  const atlas = metrics.referenceAtlas;
  assert.equal(new Set(atlas.projects).size, atlas.projects.length);
  assert.equal(Object.values(atlas.sourceTypes).reduce((sum, value) => sum + value, 0), atlas.sources);
  assert.ok(atlas.sharedByThree > 0 && atlas.sharedByThree <= atlas.shared && atlas.shared < atlas.sources);
  assert.match(atlas.commit, /^[a-f0-9]{40}$/);
  assert.match(atlas.sha256, /^[a-f0-9]{64}$/);

  const slide = section('sref');
  const text = words(slide);
  for (const [kind, label] of Object.entries({ paper: '논문', project: '오픈소스', article: '공식 자료', format: '규격' })) {
    const picker = kind === 'format' ? '보안 규격' : label;
    assert.ok(slide.includes(`</svg>${picker}</span>`), `#sref picker missing ${picker}`);
    assert.ok(text.includes(`${label} ${count(atlas.sourceTypes[kind])}개`));
  }
  assert.ok(text.includes(`출처 ${count(atlas.sources)}개와 인용 ${count(atlas.citations)}건`));
  assert.ok(text.includes(`출처 ${atlas.shared}개, 그중 세 개 이상이 인용한 출처 ${atlas.sharedByThree}개`));
  assert.ok(text.includes(`${atlas.projects.length}개 프로젝트`) && text.includes(`${dotted(atlas.asOf)} 집계`));
  assert.ok(slide.includes('인용은 참고했다는 기록이며 코드 복사나 결과 재현을 뜻하지 않습니다'));

  const links = [...slide.matchAll(/href="([^"]+)"/g)].map(match => match[1]);
  assert.equal(Object.keys(atlas.evidence).length, 9);
  for (const pin of Object.values(atlas.evidence)) {
    assert.match(pin, /^https:\/\/github\.com\/Technoetic\/[\w-]+\/blob\/[a-f0-9]{40}\/[^#]+#L\d+$/);
    assert.ok(links.includes(pin), pin);
  }
  assert.ok(!slide.includes('plugin=decision-router'), 'Keep only the main Atlas action');
});

test('the cover keeps the lead, experience, resources and map without a separate case button row', () => {
  const cover = section('s0');
  assert.match(cover, /<h1\b[^>]*>[\s\S]*?의사결정[\s\S]*?<\/h1>/);
  assert.match(words(cover), /AX\(AI 전환\)는 AI로 업무 방식을 바꾸는 일입니다/);
  const facts = cover.match(/<dl class="cover-facts\b[^"]*">([\s\S]*?)<\/dl>/)?.[1];
  assert.deepEqual([...facts.matchAll(/<dt>(.*?)<\/dt><dd>(.*?)<\/dd>/g)].map(([, label, value]) => [label, words(value)]), [
    ['빌딩 자동제어', '11년'],
    ['제조기업 전산·AX팀', '리드'],
  ]);
  assert.match(words(cover), /찰나의 판단에 접힌 침묵의 지층을 명징한 질서의 문법으로 펼칩니다\./);
  assert.doesNotMatch(words(cover.match(/<p class="cover-lead\b[^"]*">([\s\S]*?)<\/p>/)?.[1] ?? ''), /코드/);
  assert.doesNotMatch(cover, /hero-actions|변압기 견적 사례|현장 경험 보기/);
  const resources = cover.match(/<div class="cover-resources\b[^"]*">([\s\S]*?)<\/div>/)[1];
  assert.deepEqual([...resources.matchAll(/href="([^"]+)"/g)].map(([, href]) => href),
    ['#s8', 'cv.html', 'jeon-munjun-portfolio.pdf']);
  assert.match(cover, /data-orbit="vault" href="#sav"/);
  assert.doesNotMatch(cover, /data-orbit="quote"|href="#sdhis"|변압기 견적 초안/);
  assert.doesNotMatch(cover, /PoC|변압기 견적 자동화|quote-preview/);
});

test('the finished client work comes before the public sample screen, and neither is taken for the other', () => {
  const field = section('sdhis');
  const [work, rest] = field.split('<figure');
  assert.ok(rest && words(work).includes('변압기 견적 초안 작성을 자동화했습니다'));
  for (const fact of ['4주 위탁 프로젝트', '혼자 수행', '업무 도구 10여 종', '최종 가격과 납기는 영업 담당자가']) {
    assert.ok(words(work).includes(fact), `#sdhis: ${fact}`);
    assert.ok(words(cv.split('id="dhis"')[1].split('</article>')[0]).includes(fact), `cv: ${fact}`);
  }
  assert.doesNotMatch(words(work), /샘플|예시|가상/, 'samples stay in their own box');
  // The picture of the work says which step belongs to the tool and which one to a person.
  const steps = [...work.matchAll(/<li(?: class="([\w-]+)")?><b>([^<]+)<\/b> <small>([^<]+)<\/small><\/li>/g)].map(match => match.slice(1));
  assert.deepEqual(steps, [
    [undefined, '요청 사양', '입력'], [undefined, '자재 구성', '도구'], [undefined, '예상 금액', '도구'],
    [undefined, '견적 초안', '도구'], ['by-person', '최종 가격·납기', '영업 담당자'],
  ]);

  const example = rest.split('</figure>')[0];
  const text = words(example);
  assert.ok(text.includes(DEMO_NOTICE), 'the notice belongs next to the numbers');
  assert.ok(text.includes('4주 프로젝트에 앞서 2026년 6월에 만든 공개 화면이고 프로젝트 결과물이 아닙니다'), 'the public screen predates the project');
  assert.match(example, /<img class="quote-shot" src="assets\/shots\/quote-sample\.jpg" width="720" height="547" loading="lazy" alt="견적 예시 화면\.[^"]*모든 값은 샘플입니다\.">/, 'the picture is told to be a sample');
  assert.ok(example.includes('href="https://technoetic.github.io/dh-instantquote/"') && !work.includes('dh-instantquote'), 'the way to the sample screen starts inside its box');
  const samples = [...example.matchAll(/<p id="estimate-[\w-]+">([\s\S]*?)<\/p>/g)].map(([, body]) => body);
  assert.equal(samples.length, 3);
  for (const sample of samples) assert.match(sample, /^<em>샘플<\/em>/, 'each amount and lead time carries its own label');
  assert.doesNotMatch(words(field), /도입 전|도입 후/);
  assert.ok(words(section('scv')).includes('4주 위탁 프로젝트'));
  assert.ok(words(cv.split('id="dhis"')[1].split('</article>')[0]).includes(DEMO_NOTICE));
});

test('the deck, the CV and the page descriptions tell the client work and the blog in the same words', () => {
  const made = '변압기 견적 초안 작성을 자동화했고, 제조 이력 추적·바코드 검증·옛 프로그램 복원 도구를 만들어 공개했습니다';
  assert.ok(!words(section('s0')).includes(made));
  for (const name of ['name="description"', 'property="og:description"']) {
    assert.ok(deck.split(`<meta ${name} content="`)[1].split('">')[0].includes(made), name);
  }
  assert.doesNotMatch(words(deck) + words(cv), /견적 산출을 자동화|견적 프로세스|시스템이 (?:제안|산출)할 범위|사람이 승인할/);
  for (const page of [section('s0'), cv]) assert.ok(words(page).includes('AI가 제안할 범위와 사람이 확정할 조건'));
  for (const page of [section('s7'), cv]) assert.ok(words(page).includes('알고리즘·자료구조·암호학, 데이터 아키텍처, LLM과 Claude Code 활용을 다룹니다'));
  assert.equal(section('s7').split(`>${metrics.blogPosts.value}</span>`).length, 3, 'the number of posts is written once (and once for screen readers)');
  for (const page of [deck, cv]) assert.doesNotMatch(words(page), /슬라이딩 경기|풀스택 SaaS/);
});

test('computeInternationalAge updates dynamically on birthday in KST (1988-12-20)', () => {
  assert.equal(computeInternationalAge('1988-12-20', new Date('2026-11-17T09:00:00+09:00')), 37);
  assert.equal(computeInternationalAge('1988-12-20', new Date('2026-12-19T23:59:59+09:00')), 37);
  assert.equal(computeInternationalAge('1988-12-20', new Date('2026-12-20T00:00:00+09:00')), 38);
});

test('external CDN resources enforce SRI+CORS, target=_blank uses noopener, and local assets exist', async () => {
  for (const [name, html] of [['index.html', deck], ['cv.html', cv]]) {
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

test('jeon-munjun-portfolio.pdf is a tagged 3-page printout of the current CV', async () => {
  const pdfBytes = await readFile(path.join(APP_ROOT, 'jeon-munjun-portfolio.pdf'));
  assert.equal(pdfBytes.subarray(0, 5).toString('ascii'), '%PDF-');
  assert.ok(pdfBytes.length > 50 * 1024 && pdfBytes.length < 2 * 1024 * 1024);

  const latin = pdfBytes.toString('latin1');
  assert.match(latin, /\/StructTreeRoot\b/, 'PDF must include tagged structure');
  assert.match(latin, /\/Outlines\b/, 'PDF must include document outlines');

  // Compare without spaces: a printed line break is not a space.
  const squash = text => text.replace(/\s+/g, '');
  const { pages } = readPdf(pdfBytes);
  assert.equal(pages.length, 3, `Expected 3 A4 pages, found ${pages.length}`);
  const printed = squash(pages.join(''));
  // A reader of a CV looks for the person first: the career comes before the tools, on the page and on paper.
  const order = [...cv.matchAll(/<(?:section|footer) id="([\w-]+)"/g)].map(([, id]) => id);
  assert.deepEqual(order, ['about', 'dhis', 'career', 'certs', 'projects', 'tools', 'activity', 'contact']);
  assert.ok(squash(pages[1]).startsWith('경력과교육') && squash(pages[2]).startsWith('제조현장을위한공개도구'));
  for (const text of [
    DEMO_NOTICE,
    count(metrics.publicRepos.value), count(metrics.blogPosts.value), dotted(metrics.updatedAt),
    ...['epcis', 'mes-barcode-bqa', 'vb6-recovery'].map(key => measuredLabel(toolOf(key).measured)),
    ...Object.values(projects).filter(({ does }) => does).map(({ does }) => printedLine(does)),
  ]) assert.ok(printed.includes(squash(text)), `the printout is older than the CV: ${text}`);

  const links = new Set([...latin.matchAll(/\/URI \(([^)]+)\)/g)].map(([, url]) => url));
  for (const [id, { repo }] of Object.entries(projects)) {
    assert.ok(links.has(`https://technoetic.github.io/ax-portfolio/#${id}`), `missing printed link to #${id}`);
    assert.ok(links.has(repo ? repositoryOf(repo) : 'https://github.com/Technoetic/reference-atlas'), id);
  }
  for (const key of ['epcis', 'mes-barcode-bqa', 'vb6-recovery']) assert.ok(links.has(toolOf(key).measured.record), `the printout is older than the CV: ${key}`);
  assert.ok(links.has('https://technoetic.github.io/dh-instantquote/') && links.has(OWNER_URL + 'dh-instantquote'));
  for (const url of links) {
    assert.doesNotMatch(url, /releases\/(?:tag|download)\/|dh-instantquote\/blob\/|mes-barcode-bqa$|EPCIS-CBV$/, 'an old address in the PDF');
    assert.doesNotMatch(url, /\/actions\/runs\//, 'a run is deleted after 90 days at most');
    assert.doesNotMatch(url, /agentic-vault-decision-router|nova\.igrowth\.kr|claude-code-commands|harness20|^file:|127\.0\.0\.1/);
  }
});

test('#sav explains the shared vault and session flow in native HTML', () => {
  const slide = section('sav');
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

test('each project demo offers native controls, a visual example and a matching description for every choice', () => {
  const groups = new Set();
  for (const id of ['sdr', 'sxc', 'scli', 'spgt', 'sbqa', 'svb6', 'sref', 'smv', 'sbt', 'sw7', 'sctt', 'snaver']) {
    const slide = section(id);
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
      const art = ['spgt', 'sbqa', 'svb6', 'scli', 'snaver'].includes(id)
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
  assert.doesNotMatch(deck, /sxc-animation-toggle/);
});

test('#snaver offers three writing tasks and explains both citation denominators', () => {
  const slide = section('snaver');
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

test('#snaver reports both judges of the writing comparison', () => {
  const { measured } = toolOf('naver-blog-seo-geo');
  const text = words(section('snaver'));
  assert.ok(text.includes(`${count(measured.comparisons)}건`));
  assert.ok(text.includes(`스킬을 쓴 답을 더 많이 골랐고(${measured.withSkillPercent}% 대 ${measured.withoutSkillPercent}%)`));
  assert.ok(measured.secondJudgeWith < measured.secondJudgeWithout, 'the second judge disagreed');
  assert.ok(text.includes(`쓰지 않은 답을 더 많이 골랐습니다(${measured.secondJudgeWithout}건 대 ${measured.secondJudgeWith}건)`),
    'the opposite result belongs next to the first one');
});

test('#sw7 presents the seven webapp7 principles in order with matching controls and scenes', async () => {
  const slide = section('sw7');
  assert.ok(slide, 'missing webapp7 slide');
  const controls = [...slide.matchAll(/<label>\s*<input\b[^>]*\bvalue="(\d+)"[^>]*>\s*<span class="map-option"><svg\b[^>]*>[\s\S]*?<\/svg>([^<]+)<\/span>/g)];
  const principles = [
    ['JS', /JavaScript/], ['CSS', /CSS/], ['라우팅', /클라이언트 사이드 라우팅/],
    ['비동기', /비동기/], ['클래스', /클래스/], ['배포', /새로고침/], ['설치형', /설치형 웹앱/],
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
  assert.match(slide, /data-countup-target="7"/);
});

test('the structured data lists every public tool with its repository and its author, as plain text', async () => {
  const html = await readFile(path.join(APP_ROOT, 'index.html'), 'utf8');
  const [, json] = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
  const { mainEntity, hasPart } = JSON.parse(json);
  assert.equal(mainEntity['@type'], 'Person');
  assert.match(mainEntity['@id'], /^https:\/\/technoetic\.github\.io\/ax-portfolio\/#/);
  const slides = Object.values(projects);
  assert.equal(slides.length, Object.keys(metrics.tools).length + 1);
  assert.deepEqual(hasPart.map(tool => tool.codeRepository),
    slides.map(({ repo }) => repo ? repositoryOf(repo) : 'https://github.com/Technoetic/reference-atlas'));
  for (const [i, tool] of hasPart.entries()) {
    const { name, does, intro } = slides[i];
    assert.equal(tool['@type'], 'SoftwareSourceCode');
    assert.deepEqual(tool.author, { '@id': mainEntity['@id'] });
    assert.equal(tool.name, name.replace('<wbr>', '').replace('&amp;', '&'));
    if (does) assert.equal(tool.description, printedLine(does));
    else assert.ok(intro.startsWith(tool.description) && /^[^.]+니다\.$/.test(tool.description), tool.name);
    assert.doesNotMatch(tool.name + tool.description, /<[a-z/]|&\w+;|\{\{|__|undefined/i);
  }
});
