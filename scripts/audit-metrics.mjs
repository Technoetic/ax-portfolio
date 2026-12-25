// Compares assets/metrics.json with the public sources its numbers were taken from.
// Every check stands alone: one that fails becomes a result with a reason, and the others still run.
import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { realpathSync } from 'node:fs';
import { open, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { setTimeout as pause } from 'node:timers/promises';
import { isDeepStrictEqual, parseArgs, promisify } from 'node:util';
import { fileURLToPath } from 'node:url';
import { repositoryUrl } from './render-metrics.mjs';

const METRICS_FILE = fileURLToPath(new URL('../assets/metrics.json', import.meta.url));
const USAGE = '사용법: node scripts/audit-metrics.mjs [--json 파일] [--apply] [--gh]';
const API = 'https://api.github.com';
const OWNER = new URL(repositoryUrl({ repository: '' })).pathname.split('/')[1];

// What a person does about a result.
const TODO = {
  apply: '--apply로 반영한 뒤 다시 빌드합니다.',
  archived: '목록에 계속 둘지 정합니다. 두기로 하면 이 도구에 "archived": true를 적습니다.',
  catalog: '대장 저장소의 파일을 확인합니다.',
  commit: '남아 있는 커밋에서 잰 기록으로 measured를 고칩니다.',
  later: '다음 점검에서도 같으면 직접 열어 확인합니다.',
  link: '열리는 근거로 주소를 바꿉니다.',
  owner: '소유 계정이 바뀌었습니다. 화면의 저장소 주소를 고칩니다.',
  projects: '--apply로 반영하고 화면의 프로젝트 설명도 확인합니다.',
  release: '릴리스 글과 시험 기록을 읽고 measured를 손으로 고칩니다.',
  repository: '저장소 상태를 확인하고, 없어졌다면 목록과 화면에서 뺍니다.',
  rollback: '릴리스가 지워졌는지 확인하고 measured를 손으로 고칩니다.',
  tag: 'measured의 버전과 커밋이 같은 시험의 것인지 확인합니다.',
  totals: '대장 저장소에서 합계를 바로잡은 뒤 다시 점검합니다.',
  unarchived: '이 도구에 적은 archived를 지웁니다.',
};

// Shown on the pages but not checked here. Counting tests, posts and tools stays with a person.
export const NOT_COMPARED = '시험 건수, 블로그 글 수, 활동 차트, 도구 수';

const inSeoul = time => new Date(time + 9 * 3600_000).toISOString();
export const koreanDate = time => inSeoul(time).slice(0, 10);
export const koreanMinute = time =>
  `${inSeoul(time).slice(0, 10).replaceAll('-', '.')} ${inSeoul(time).slice(11, 16)}(한국 시간)`;
const amount = (value, unit) => Number.isSafeInteger(value) ? value.toLocaleString('en-US') + unit : '기록 없음';
const amounts = value => Object.entries(value ?? {}).map(([name, count]) => `${name} ${amount(count, '')}`).join(', ');
const short = commit => String(commit).slice(0, 10);

// Text from outside is printed, stored and published. Line breaks, control and invisible characters go,
// the length is bounded, and nothing can pass for a command in the log of GitHub Actions.
export function plain(value, limit = 200) {
  const text = String(value ?? '').slice(0, 5000).replace(/[\p{C}\p{Z}]+/gu, ' ').replaceAll('##[', '## [').trim();
  const signs = [...text];
  return signs.length > limit ? signs.slice(0, limit - 1).join('') + '…' : text;
}

// A reason written for the reader. `missing`: the thing is gone. `temporary`: worth another look tomorrow.
export class Problem extends Error {
  constructor(reason, facts = {}) {
    super(reason);
    Object.assign(this, facts);
  }
}

export const currentText = ({ status, current, reason }) =>
  status === 'broken' ? `문제: ${reason}${current ? ` · ${current}` : ''}` : current;

function limiter(places) {
  const queue = [];
  return async task => {
    if (places > 0) places--;
    else await new Promise(resolve => queue.push(resolve));
    try {
      return await task();
    } finally {
      // A finished task hands its place over, so there are never more than `places` at once.
      if (queue.length) queue.shift()();
      else places++;
    }
  };
}

// Why an answer is worth asking for again, and after how long. Null means that the answer is final.
function trouble({ error, status, headers }, attempt, time) {
  const backoff = 1000 * 2 ** (attempt - 1);
  if (error) {
    return error instanceof Problem ? null : { wait: backoff, reason: `연결하지 못했습니다(${error.cause?.code ?? error.name})` };
  }
  const after = headers.get('retry-after');
  const named = (/^\d+$/.test(after) ? Number(after) * 1000 : Date.parse(after) - time) || 0; // 0 without a time
  if (status >= 500 && status !== 501) {
    return { wait: Math.max(named, backoff), reason: `서버 오류로 확인하지 못했습니다(응답 ${status})` };
  }
  if (status !== 429 && status !== 403) return null;
  const reset = headers.get('x-ratelimit-reset');
  // GitHub sends x-ratelimit-reset with every answer. A 403 is a rate limit only when nothing remains.
  const usedUp = reset !== null && Number(headers.get('x-ratelimit-remaining') ?? 0) === 0;
  if (status === 403 && after === null && !usedUp) return null;
  let wait = 60_000; // GitHub asks for a minute when it names no time
  if (after !== null) wait = named;
  else if (usedUp) wait = Number(reset) * 1000 - time + 1000;
  return { wait: Math.max(wait || 0, 1000), reason: `요청 한도에 걸려 확인하지 못했습니다(응답 ${status})`, refused: true };
}

export function createClient({
  fetch = globalThis.fetch, token = '', now = Date.now, sleep = pause, waitLimit = 180_000, runLimit = 360_000, parallel = 4, tries = 5,
} = {}) {
  const inTurn = limiter(parallel);
  const lastWait = now() + waitLimit;
  const lastStart = now() + runLimit;

  async function send(url, { method = 'GET', accept = 'application/vnd.github+json', body }) {
    for (let hop = 0; hop < 5; hop++) {
      // Hosts that answer slowly or not at all must not hold the run until the workflow cancels the job,
      // because a cancelled job hands no report over.
      if (now() > lastStart) throw new Problem('점검 시간이 다 되어 확인하지 못했습니다', { temporary: true });
      if (!URL.canParse(url)) throw new Problem('올바른 주소가 아닙니다');
      const api = new URL(url).origin === API;
      const headers = { 'user-agent': 'ax-portfolio-metrics-audit' };
      if (api) headers.accept = accept;
      if (api && token) headers.authorization = 'Bearer ' + token;
      if (body) headers['content-type'] = 'application/json';
      // Redirects of the API are followed here, so that the token never leaves api.github.com.
      const response = await fetch(url, {
        method, headers, body, redirect: api ? 'manual' : 'follow', signal: AbortSignal.timeout(30_000),
      });
      const target = api && response.status >= 300 && response.status < 400 && response.headers.get('location');
      if (api && !target) {
        return { status: response.status, headers: response.headers, body: Buffer.from(await response.arrayBuffer()) };
      }
      await response.body?.cancel();
      if (!target) return { status: response.status, headers: response.headers };
      url = new URL(target, url).href;
    }
    throw new Problem('주소가 계속 다른 곳으로 넘어갑니다');
  }

  // Rate limits, server errors and lost connections are asked again. Waiting ends at one moment for the
  // whole run, so a limit that never ends costs only the answers that depend on it.
  async function request(url, options = {}) {
    for (let attempt = 1; ; attempt++) {
      const answer = await inTurn(() => send(url, options)).catch(error => ({ error }));
      const again = trouble(answer, attempt, now());
      if (!again) {
        if (answer.error) throw answer.error;
        return answer;
      }
      // After a lost answer a new issue or comment may already exist. Only a refused one is sent again.
      const repeatable = again.refused || options.method !== 'POST';
      if (!repeatable || attempt >= (options.tries ?? tries) || now() + again.wait > lastWait) {
        throw new Problem(again.reason, { temporary: true });
      }
      await sleep(again.wait);
    }
  }

  return { request, hide: text => token ? String(text).replaceAll(token, '***') : String(text) };
}

// The GitHub CLI answers API requests with the login of the person at this PC. Pages are still fetched directly.
export function githubCli({ run = promisify(execFile), fetch = globalThis.fetch } = {}) {
  return async (url, init) => {
    const { origin, pathname, search } = new URL(url);
    if (origin !== API) return fetch(url, init);
    const args = ['api', '--include', '--method', init.method, '--header', 'Accept: ' + init.headers.accept, pathname.slice(1) + search];
    const { stdout } = await run('gh', args, { encoding: 'buffer', maxBuffer: 2 ** 26, timeout: 60_000, windowsHide: true })
      .catch(error => {
        if (error.stdout?.length) return error; // an answer such as 404 ends gh with an error as well
        throw new Problem('GitHub CLI(gh)를 쓰지 못했습니다. gh auth status로 로그인을 확인합니다');
      });
    const end = stdout.indexOf('\r\n\r\n');
    const [first, ...lines] = stdout.subarray(0, end).toString('latin1').split(/\r?\n/);
    const headers = lines.map(line => [line.slice(0, line.indexOf(':')), line.slice(line.indexOf(':') + 1).trim()]);
    return new Response(stdout.subarray(end + 4), { status: Number(first.split(' ')[1]), headers });
  };
}

// The same question for the API, for the kinds of github.com pages that the record links to.
function apiTwin(link) {
  const { origin, pathname } = new URL(link);
  const [, owner, name, kind, ...rest] = pathname.split('/');
  const base = `${API}/repos/${owner}/${name}`;
  if (origin !== 'https://github.com') return null;
  if (kind === 'blob') return `${base}/contents/${rest.slice(1).join('/')}?ref=${rest[0]}`;
  if (kind === 'releases' && rest[0] === 'tag') return `${base}/releases/tags/${rest[1]}`;
  if (kind === 'actions' && rest[0] === 'runs') return `${base}/actions/runs/${rest[1]}`;
  return null;
}

function* httpsLinks(value, field = '') {
  if (typeof value === 'string') {
    if (value.startsWith('https://')) yield [field, value];
  } else if (value && typeof value === 'object') {
    for (const [key, inner] of Object.entries(value)) yield* httpsLinks(inner, field ? `${field}.${key}` : key);
  }
}

// Positive when the tag is newer than the version, negative when it is older, NaN when one cannot be read.
export function compareVersions(tag, version) {
  const parts = text => /^v?(\d+)\.(\d+)\.(\d+)$/.exec(text)?.slice(1).map(Number);
  const [left, right] = [parts(tag), parts(version)];
  if (!left || !right) return NaN;
  return left.map((part, i) => part - right[i]).find(difference => difference !== 0) ?? 0;
}

// Counts the catalogue from its entries, for any number of projects. Its own totals are only compared.
export function countAtlas(catalog, knownKinds = []) {
  if (catalog?.schemaVersion !== 1 || !Array.isArray(catalog.sources) || !catalog.sources.length) {
    throw new Problem('대장 형식이 바뀌어 다시 셀 수 없습니다');
  }
  const updated = Date.parse(catalog.updatedAt);
  if (!Number.isFinite(updated)) throw new Problem('대장의 갱신 날짜를 읽지 못했습니다');

  const entries = new Map(); // a source listed twice is one source with the citations of both
  let incomplete = 0;
  for (const { id, kind, uses } of catalog.sources) {
    const entry = entries.get(id) ?? { kind, citations: new Map() };
    entries.set(id, entry);
    const list = Array.isArray(uses) ? uses : [];
    if (!list.length || list.some(use => !use.evidence?.length)) incomplete++;
    for (const { plugin, evidence } of list) {
      entry.citations.set(plugin, (entry.citations.get(plugin) ?? 0) + (evidence?.length ?? 0));
    }
  }

  const tally = () => ({ sources: 0, citations: 0, shared: 0, sharedByThree: 0, kinds: new Map(knownKinds.map(kind => [kind, 0])) });
  const add = (group, kind, users, citations) => {
    group.sources++;
    group.citations += citations;
    group.kinds.set(kind, (group.kinds.get(kind) ?? 0) + 1);
    if (users >= 2) group.shared++;
    if (users >= 3) group.sharedByThree++;
  };
  const all = tally();
  const projects = new Map();
  for (const { kind, citations } of entries.values()) {
    for (const [project, count] of citations) {
      if (!projects.has(project)) projects.set(project, tally());
      add(projects.get(project), kind, citations.size, count);
    }
    add(all, kind, citations.size, [...citations.values()].reduce((sum, count) => sum + count, 0));
  }

  const contradictions = incomplete ? [`프로젝트나 인용이 빠진 출처 ${incomplete}개`] : [];
  const compare = (stated, group, owner = '') => {
    const counted = new Map([['total', group.sources], ['citations', group.citations], ['shared', group.shared], ...group.kinds]);
    for (const [key, value] of Object.entries(stated ?? {})) {
      const again = counted.get(key) ?? 0; // any other key is a kind that no entry has
      if (value !== again) contradictions.push(`${owner}${key} 적힌 값 ${value}, 다시 센 값 ${again}`);
    }
  };
  compare(catalog.counts, all);
  const stated = catalog.countsByPlugin ?? {};
  for (const project of new Set([...projects.keys(), ...Object.keys(stated)])) {
    compare(stated[project], projects.get(project) ?? tally(), project + ' ');
  }
  const { sources, citations, shared, sharedByThree, kinds } = all;
  return {
    asOf: koreanDate(updated), sources, citations, projects: [...projects.keys()],
    sourceTypes: Object.fromEntries(kinds), shared, sharedByThree, contradictions,
  };
}

function parseJson({ body }) {
  try {
    return JSON.parse(body);
  } catch {
    throw new Problem('응답을 JSON으로 읽지 못했습니다');
  }
}

// One run. Every check ends as a row, and the checks share the answers that more than one of them needs.
class AuditRun {
  rows = [];
  pages = new Map();

  constructor(metrics, client, time) {
    Object.assign(this, { metrics, client, time });
  }

  // `check` returns nothing while the recorded value holds, or the fields that differ from that.
  async settle(facts, check) {
    try {
      return { ...facts, status: 'same', current: facts.recorded, action: '', ...(await check()) };
    } catch (error) {
      const reason = error instanceof Problem ? error.message : `확인하다가 오류가 났습니다(${error.message})`;
      return { ...facts, status: 'broken', current: error.current, reason, action: error.temporary ? TODO.later : facts.action };
    }
  }

  add(facts, check) {
    this.rows.push(this.settle(facts, check));
  }

  async ask(url, { missing, accept } = {}) {
    const answer = await this.client.request(url.startsWith('/') ? API + url : url, { accept });
    if (answer.status === 200) return answer;
    // An unknown commit is answered with 422.
    const gone = [404, 410, 422, 451].includes(answer.status);
    throw new Problem(gone && missing ? `${missing}(응답 ${answer.status})` : `응답 ${answer.status}`, { missing: gone });
  }

  // The page itself is asked first, because that is what a reader opens. github.com limits visitors without
  // a login and can turn a server away, so only 404 and 410 say that a page is gone. Any other failure there
  // is settled by the same question to the API.
  async visit(page) {
    const twin = apiTwin(page);
    const once = { tries: twin ? 1 : undefined };
    const read = ({ status }) => {
      if (status >= 300) throw new Problem(`열리지 않습니다(응답 ${status})`, { temporary: status !== 404 && status !== 410 });
    };
    try {
      const head = await this.client.request(page, { ...once, method: 'HEAD' });
      read(head.status < 300 ? head : await this.client.request(page, once)); // some servers refuse HEAD
    } catch (error) {
      if (!twin || !error.temporary) throw error;
      const answer = await this.client.request(twin);
      if (![200, 404, 410].includes(answer.status)) throw error; // a refusal says nothing about the page
      read(answer);
    }
  }

  addLink(id, item, link) {
    this.add({ id, item, recorded: link, link, action: TODO.link }, () => {
      const page = link.split('#')[0];
      if (!this.pages.has(page)) this.pages.set(page, this.visit(page));
      return this.pages.get(page);
    });
  }

  // The id survives a rename, so the name is a result and not the way to find the repository.
  async findRepository(id) {
    if (!Number.isSafeInteger(id)) throw new Problem('metrics.json에 저장소 번호(repositoryId)가 없습니다');
    const repository = parseJson(await this.ask(`/repositories/${id}`, { missing: '저장소가 없거나 비공개입니다' }));
    if (repository.private !== false) throw new Problem('비공개 저장소입니다', { missing: true });
    if (!/^[\w.-]+\/[\w.-]+$/.test(repository.full_name)) throw new Problem('저장소 이름을 읽지 못했습니다');
    return repository;
  }

  async commitOf(repository, ref) {
    try {
      return String((await this.ask(`/repos/${repository}/commits/${ref}`, { accept: 'application/vnd.github.sha' })).body).trim();
    } catch (error) {
      if (error.missing) return null;
      throw error;
    }
  }

  addTool(key, tool) {
    const measured = tool.measured ?? {};
    const facts = (part, item, recorded, action) => ({ id: `tools.${key}.${part}`, item: `${key} ${item}`, recorded, action });
    const found = this.findRepository(tool.repositoryId);
    const name = found.then(repository => repository.full_name, error => {
      if (error.missing) throw new Problem('저장소를 열 수 없어 확인하지 못했습니다');
      return `${OWNER}/${tool.repository}`; // the lookup failed today, the other checks can still try
    });

    const named = facts('repository', '저장소', tool.repository, TODO.repository);
    this.add({ ...named, group: named.id }, async () => {
      const [owner, current] = (await found).full_name.split('/');
      if (owner.toLowerCase() !== OWNER.toLowerCase()) return { status: 'changed', current: `${owner}/${current}`, action: TODO.owner };
      if (current === tool.repository) return {};
      return { status: 'changed', current, action: TODO.apply, update: [[['tools', key, 'repository'], current]] };
    });

    // An archived repository still opens and its numbers still hold, so this is a change and not a fault.
    const state = archived => archived ? '보관됨' : '사용 중';
    this.add(facts('archived', '보관 상태', state(tool.archived), TODO.repository), async () => {
      const { archived } = await found;
      if (state(archived) === state(tool.archived)) return {};
      return { status: 'changed', current: state(archived), action: archived ? TODO.archived : TODO.unarchived };
    });

    const release = facts('release', '최신 릴리스', 'v' + measured.version, TODO.rollback);
    this.add({ ...release, link: repositoryUrl(tool) + '/releases/latest' }, async () => {
      const latest = parseJson(await this.ask(`/repos/${await name}/releases/latest`, { missing: '공개된 릴리스가 없습니다' }));
      const difference = compareVersions(latest.tag_name, measured.version);
      if (difference > 0) return { status: 'changed', current: latest.tag_name, action: TODO.release };
      if (difference < 0) throw new Problem('기록한 버전보다 오래된 릴리스입니다', { current: latest.tag_name });
      if (Number.isNaN(difference)) throw new Problem('버전을 비교할 수 없습니다', { current: latest.tag_name });
    });

    this.add(facts('commit', '측정 커밋', short(measured.commit), TODO.commit), async () => {
      if (!/^[0-9a-f]{40}$/.test(measured.commit)) throw new Problem('커밋 번호가 40자리가 아닙니다');
      const tagged = await this.commitOf(await name, 'v' + measured.version);
      if (tagged === measured.commit) return {};
      if (!await this.commitOf(await name, measured.commit)) throw new Problem('저장소에 없는 커밋입니다');
      return tagged ? { status: 'changed', current: `v${measured.version} 태그는 ${short(tagged)}`, action: TODO.tag } : {};
    });

    for (const [field, link] of httpsLinks(measured)) this.addLink(`tools.${key}.measured.${field}`, `${key} 근거 링크 ${field}`, link);
  }

  async readCatalog({ source, sourceTypes }) {
    // https://<owner>.github.io/<repository>/<file> is published from the file of the same name.
    const { hostname, pathname } = new URL(source);
    const owner = /^([a-z0-9-]+)\.github\.io$/.exec(hostname)?.[1];
    const [, repository, ...file] = pathname.split('/');
    if (!owner || !file.length) throw new Problem('대장 주소에서 저장소를 읽지 못했습니다');
    const base = `/repos/${owner}/${repository}`;
    const missing = '대장 파일이 없거나 비공개입니다';
    const [last] = parseJson(await this.ask(`${base}/commits?path=${encodeURIComponent(file.join('/'))}&per_page=1`, { missing }));
    if (!/^[0-9a-f]{40}$/.test(last?.sha)) throw new Problem('대장 파일의 커밋을 찾지 못했습니다');
    const raw = await this.ask(`${base}/contents/${file.join('/')}?ref=${last.sha}`, { missing, accept: 'application/vnd.github.raw+json' });
    const sha256 = createHash('sha256').update(raw.body).digest('hex');
    return { commit: last.sha, sha256, ...countAtlas(parseJson(raw), Object.keys(sourceTypes ?? {})) };
  }

  addAtlas(atlas) {
    this.addLink('referenceAtlas.source', 'Reference Atlas 대장 주소', atlas.source);
    this.rows.push(this.compareCatalog(atlas));
    for (const [name, link] of httpsLinks(atlas.evidence)) {
      this.addLink(`referenceAtlas.evidence.${name}`, `Reference Atlas 인용 예시 ${name}`, link);
    }
  }

  async compareCatalog(atlas) {
    const group = 'referenceAtlas';
    const facts = (field, item, recorded, action) => ({ id: `${group}.${field}`, item: `Reference Atlas ${item}`, recorded, action, group });
    let found;
    const version = await this.settle(facts('commit', '대장', `${atlas.asOf} · ${short(atlas.commit)}`, TODO.catalog), async () => {
      const catalog = await this.readCatalog(atlas);
      const current = `${catalog.asOf} · ${short(catalog.commit)}`;
      if (catalog.commit === atlas.commit && catalog.sha256 !== atlas.sha256) throw new Problem('같은 커밋인데 파일 내용이 기록한 sha256과 다릅니다');
      if (catalog.asOf < atlas.asOf) throw new Problem('기록한 대장보다 오래된 대장입니다', { current });
      found = catalog;
      const update = ['asOf', 'commit', 'sha256'].map(field => [[group, field], catalog[field]]);
      return catalog.commit === atlas.commit ? { update } : { status: 'changed', current, action: TODO.apply, update };
    });
    // Nothing to compare. One row says why, and what else that leaves open.
    if (!found) return [{ ...version, reason: version.reason + '. 출처, 인용, 자료 유형, 프로젝트는 비교하지 못했습니다' }];

    const compare = (field, item, show, value = found[field], action = TODO.apply) => {
      const update = [[[group, field], value]];
      return this.settle(facts(field, item, show(atlas[field])), () =>
        isDeepStrictEqual(atlas[field], value) ? { update } : { status: 'changed', current: show(value), action, update });
    };
    const count = unit => value => amount(value, unit);
    const known = atlas.projects ?? [];
    const added = found.projects.filter(project => !known.includes(project));
    const gone = known.filter(project => !found.projects.includes(project));
    const projects = [...known.filter(project => !gone.includes(project)), ...added];
    const changes = [added.length && `추가: ${added.join(', ')}`, gone.length && `빠짐: ${gone.join(', ')}`].filter(Boolean).join(' / ');
    const rows = await Promise.all([
      this.settle(facts('totals', '대장의 자체 합계', '다시 센 값과 같음', TODO.totals), () => {
        const [first, ...others] = found.contradictions;
        if (first) throw new Problem(`적힌 합계가 다시 센 값과 다릅니다(${first}${others.length ? ` 외 ${others.length}건` : ''})`);
      }),
      compare('sources', '출처', count('개')),
      compare('citations', '인용', count('건')),
      compare('sourceTypes', '자료 유형', amounts),
      compare('shared', '두 프로젝트 이상이 쓴 출처', count('개')),
      compare('sharedByThree', '세 프로젝트 이상이 쓴 출처', count('개')),
      compare('projects', '프로젝트', value => amount(value?.length, '개') + (value === projects && changes ? ` (${changes})` : ''), projects, TODO.projects),
    ]);
    // The catalogue file also changes when no count does. That asks nobody to act, so it is no change here.
    // As soon as a count differs, the file is reported with it, and --apply writes both.
    const counted = rows.some(row => row.status === 'changed');
    return [version.status === 'changed' && !counted ? { ...version, status: 'same', action: '' } : version, ...rows];
  }

  addRepositories({ publicRepos, githubPagesRepos }) {
    const total = this.ask(publicRepos.source).then(answer => {
      const count = parseJson(answer).public_repos;
      if (!Number.isSafeInteger(count)) throw new Problem('저장소 수를 읽지 못했습니다');
      return count;
    });
    const list = this.readRepositories(githubPagesRepos.source, total);
    // These numbers appear on the page under one date, so they are written together or not at all.
    const add = (field, key, item, show, value) => this.add({
      id: field, item, recorded: show(this.metrics[field][key]), action: TODO.later, group: 'repositories',
    }, async () => {
      const current = await value;
      const update = [[[field, key], current], [[field, 'asOf'], koreanDate(this.time)]];
      return isDeepStrictEqual(current, this.metrics[field][key]) ? { update } : { status: 'changed', current: show(current), action: TODO.apply, update };
    });
    const count = value => amount(value, '개');
    add('publicRepos', 'value', '공개 저장소 수', count, total);
    add('githubPagesRepos', 'value', 'Pages 설정 저장소 수', count, list.then(({ pages }) => pages));
    add('languages', 'repositories', '저장소의 주 언어', amounts, list.then(({ languages }) => languages));
  }

  async readRepositories(source, total) {
    const listed = new Map();
    let url = source + '?type=owner&per_page=100';
    for (let page = 1; url; page++) {
      if (page > 50) throw new Problem('저장소 목록이 끝나지 않습니다');
      const answer = await this.ask(url);
      for (const repository of parseJson(answer)) {
        const { id, has_pages: pages, language } = repository; // the language is null when a repository has no code
        const known = repository.private === false && typeof pages === 'boolean' && (language === null || typeof language === 'string');
        if (!known) throw new Problem('저장소 목록의 형식이 바뀌었습니다');
        listed.set(id, { pages, language });
      }
      url = /<([^>]+)>;\s*rel="next"/.exec(answer.headers.get('link') ?? '')?.[1];
    }
    const expected = await total.catch(() => listed.size);
    if (listed.size !== expected) throw new Problem(`저장소 목록이 온전하지 않습니다(목록 ${listed.size}개, 계정 정보 ${expected}개)`);
    const all = [...listed.values()];
    const byLanguage = Map.groupBy(all.filter(({ language }) => language), ({ language }) => language);
    const ranked = [...byLanguage].map(([name, { length }]) => [name, length]).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1));
    return { pages: all.filter(({ pages }) => pages).length, languages: Object.fromEntries(ranked) };
  }
}

// The record as --apply writes it. The values of a group share one date on the page, so a group with
// a broken check stays as it was.
function applyRows(metrics, rows) {
  const next = structuredClone(metrics);
  const written = [];
  const held = [];
  for (const group of new Set(rows.map(row => row.group).filter(Boolean))) {
    const members = rows.filter(row => row.group === group);
    const changed = members.filter(row => row.status === 'changed' && row.update).map(row => row.item);
    if (!changed.length) continue;
    if (members.some(row => row.status === 'broken')) {
      held.push(...changed);
      continue;
    }
    written.push(...changed);
    for (const [keys, value] of members.flatMap(row => row.update ?? [])) {
      keys.slice(0, -1).reduce((object, key) => object[key], next)[keys.at(-1)] = value;
    }
  }
  return { next, written, held };
}

// Returns the report, and with `next` the record as --apply would write it. Nothing is written here.
export async function audit(metrics, client, now = Date.now) {
  const run = new AuditRun(metrics, client, now());
  for (const [key, tool] of Object.entries(metrics.tools)) run.addTool(key, tool ?? {});
  run.addAtlas(metrics.referenceAtlas);
  run.addRepositories(metrics);
  const rows = (await Promise.all(run.rows)).flat();

  const tidy = (value, limit) => plain(client.hide(value ?? ''), limit);
  const results = rows.map(({ id, item, status, recorded, current, reason, action, link }) => ({
    id: tidy(id), item: tidy(item), status, recorded: tidy(recorded, 1000), current: tidy(current, 1000),
    ...(reason && { reason: tidy(reason) }), ...(action && { action: tidy(action) }), ...(link && { link: tidy(link, 1000) }),
  }));
  const counts = { same: 0, changed: 0, broken: 0 };
  for (const { status } of results) counts[status]++;
  return { report: { schema: 1, checkedAt: new Date(run.time).toISOString(), counts, results }, ...applyRows(metrics, rows) };
}

function summary({ checkedAt, counts, results }) {
  const lines = [`공개 수치 점검 · ${koreanMinute(Date.parse(checkedAt))}`, `같음 ${counts.same}건 · 바뀜 ${counts.changed}건 · 문제 ${counts.broken}건`, `비교하지 않는 값: ${NOT_COMPARED}`];
  for (const [status, title] of [['broken', '문제'], ['changed', '바뀜']]) {
    const actions = Map.groupBy(results.filter(row => row.status === status), row => row.action);
    for (const [action, rows] of actions) {
      lines.push('', `${title} · 할 일: ${action}`, ...rows.map(row => `- ${row.item}: ${row.recorded} → ${currentText(row)}`));
    }
  }
  return lines.join('\n');
}

async function replaceFile(file, text, before) {
  const temporary = `${file}.${process.pid}.tmp`;
  const handle = await open(temporary, 'wx');
  try {
    try {
      await handle.writeFile(text);
    } finally {
      await handle.close();
    }
    if (await readFile(file, 'utf8') !== before) throw new Problem('점검하는 동안 metrics.json이 바뀌어 쓰지 않았습니다');
    await rename(temporary, file);
  } finally {
    await rm(temporary, { force: true });
  }
}

export async function main(args, { fetch, token = '', now, sleep, file = METRICS_FILE, log = console.log } = {}) {
  let options;
  try {
    options = parseArgs({ args, options: { json: { type: 'string' }, apply: { type: 'boolean' }, gh: { type: 'boolean' } } }).values;
    if (options.json === '') throw new Error('empty file name');
  } catch {
    log(USAGE);
    return 2;
  }
  let text;
  let metrics;
  try {
    text = await readFile(file, 'utf8');
    metrics = JSON.parse(text);
    const parts = [metrics.tools, metrics.referenceAtlas, metrics.publicRepos, metrics.githubPagesRepos, metrics.languages];
    if (metrics.schema !== 2 || !parts.every(part => part && typeof part === 'object')) throw new Error('schema 2의 필수 항목이 없습니다');
  } catch (error) {
    log(`metrics.json을 읽지 못했습니다: ${plain(error.message)}`);
    return 2;
  }
  const client = createClient({ fetch: options.gh ? githubCli({ fetch }) : fetch, token: token.trim(), now, sleep });
  try {
    const { report, next, written, held } = await audit(metrics, client, now);
    log(summary(report));
    if (options.json) await writeFile(options.json, JSON.stringify(report) + '\n');
    if (options.apply) {
      if (written.length) await replaceFile(file, JSON.stringify(next, null, 2) + '\n', text);
      log(written.length ? `\nmetrics.json에 반영했습니다: ${written.join(', ')}` : '\nmetrics.json에 반영할 값이 없습니다.');
      if (held.length) log(`같은 묶음에 문제가 있어 반영하지 않았습니다: ${held.join(', ')}`);
    }
    return report.counts.broken ? 1 : 0;
  } catch (error) {
    log(`점검을 마치지 못했습니다: ${plain(client.hide(error.message))}`);
    return 2;
  }
}

// True when Node.js was started with this file, also through a link to its folder. Doing nothing would end
// with exit code 0, which reads as "nothing is broken".
export function isStarted(url) {
  try {
    return realpathSync(process.argv[1]) === fileURLToPath(url);
  } catch {
    return false; // no script file, as with node -e
  }
}

if (isStarted(import.meta.url)) {
  process.exitCode = await main(process.argv.slice(2), { token: process.env.GITHUB_TOKEN });
}
