// Keeps one open issue with the findings of scripts/audit-metrics.mjs.
//   --handover FILE  prints the findings as one line for $GITHUB_OUTPUT
//   (no argument)    reads that line from AUDIT_FINDINGS and creates, updates or closes the issue
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { createClient, currentText, isStarted, koreanMinute, NOT_COMPARED, plain, Problem } from './audit-metrics.mjs';

export const TITLE = '공개 수치 점검';
const AUTHOR = 'github-actions[bot]';
const USAGE = '사용법: node scripts/audit-issue.mjs [--handover 보고서파일]';

const findings = report => ['broken', 'changed'].flatMap(status => report.results.filter(row => row.status === status));

// A job output may hold 1 MB, but Linux refuses an environment variable above 128 KiB. The next job
// therefore gets the findings only, and those that do not fit are counted.
export function handover(report, limit = 60_000) {
  const rows = findings(report);
  const pack = kept => JSON.stringify({ ...report, results: rows.slice(0, kept), omitted: rows.length - kept });
  let kept = rows.length;
  while (kept > 0 && Buffer.byteLength(pack(kept)) > limit) kept--;
  return pack(kept);
}

// Names and tags come from outside. In a table cell they are text only: every sign with a meaning in
// Markdown or HTML becomes an entity. Entities are read back before GitHub looks for @names, #numbers,
// GH-numbers and addresses, so a zero-width space separates those signs from what follows.
export function cell(value) {
  return plain(value, 160)
    .replace(/[@#]|:(?=\/\/)|GH-(?=\d)/gi, sign => sign + '\u200b')
    .replace(/[^\p{L}\p{M}\p{N} .,:·…→()/%+-]/gu, sign => `&#${sign.codePointAt(0)};`)
    .replace(/www\./gi, name => name.slice(0, 3) + '&#46;');
}

function safeLink(link) {
  if (!URL.canParse(link)) return '';
  const { protocol, href } = new URL(link);
  return protocol === 'https:' && !/[\s()<>"'|\\`]/.test(href) ? href : '';
}

function tableRow(row) {
  const link = safeLink(row.link);
  const recordedLink = link && row.recorded === row.link;
  const item = link && !recordedLink ? `[${cell(row.item)}](${link})` : cell(row.item);
  const recorded = recordedLink ? `[기록한 주소](${link})` : cell(row.recorded);
  return `| ${item} | ${recorded} | ${cell(currentText(row))} | ${cell(row.action)} |`;
}

// GitHub accepts 65,536 characters in an issue.
export function issueBody(report, repository, limit = 60_000) {
  const found = findings(report);
  const rows = found.map(tableRow);
  const broken = found.filter(row => row.status === 'broken').length;
  let kept = 0;
  for (let size = 0; kept < rows.length && size + rows[kept].length < limit - 2000; kept++) size += rows[kept].length + 1;
  const omitted = rows.length - kept + (report.omitted ?? 0);
  const table = ['| 항목 | 기록한 값 | 지금 값 | 할 일 |', '|---|---|---|---|', ...rows.slice(0, kept)].join('\n');
  // The mark tells the next run whether the findings are the same. The time of the check is not part of it.
  const mark = `<!-- audit-metrics ${createHash('sha256').update(`${table}\n${omitted}`).digest('hex').slice(0, 16)} -->`;
  const body = [
    `\`assets/metrics.json\`에 기록한 값과 공개 자료를 비교했습니다. 문제가 ${broken}건, 바뀐 값이 ${found.length - broken}건 있습니다.`,
    table,
    ...(omitted ? [`이 밖에 ${omitted}건이 더 있습니다. 전체 목록은 점검을 실행한 기록에 있습니다.`] : []),
    `비교하지 않는 값: ${NOT_COMPARED}. 이 값은 사람이 확인합니다.`,
    `확인한 때: ${koreanMinute(Date.parse(report.checkedAt))}. 매일 다시 점검하고, 내용이 달라질 때만 이 글을 고칩니다. 남은 항목이 없으면 닫습니다.`,
    `표의 --apply는 \`node scripts/audit-metrics.mjs --gh --apply\`를 뜻합니다. 항목별 처리 방법과 집계 기준은 [공개 수치 갱신](https://github.com/${repository}/blob/HEAD/docs/public-metrics.md) 문서에 있습니다.`,
    mark,
  ].join('\n\n');
  return { body, mark };
}

export async function syncIssue({ report, repository, client }) {
  const issues = `https://api.github.com/repos/${repository}/issues`;
  async function call(url, method, data) {
    const answer = await client.request(url, { method, body: data && JSON.stringify(data) });
    if (answer.status < 200 || answer.status > 299) throw new Problem(`이슈 요청이 거절됐습니다(응답 ${answer.status})`);
    return { data: JSON.parse(answer.body), next: /<([^>]+)>;\s*rel="next"/.exec(answer.headers.get('link') ?? '')?.[1] };
  }

  // An issue with this title from anyone else is not ours to rewrite.
  let issue;
  for (let url = `${issues}?state=open&sort=created&direction=asc&per_page=100`; url && !issue;) {
    const page = await call(url, 'GET');
    issue = page.data.find(each => each.title === TITLE && each.user?.login === AUTHOR && !each.pull_request);
    url = page.next;
  }

  if (!findings(report).length && !report.omitted) {
    if (!issue) return { action: 'none' };
    const checked = koreanMinute(Date.parse(report.checkedAt));
    await call(`${issues}/${issue.number}/comments`, 'POST', { body: `${checked} 점검에서 남은 항목이 없어 닫습니다.` });
    await call(`${issues}/${issue.number}`, 'PATCH', { state: 'closed', state_reason: 'completed' });
    return { action: 'closed', number: issue.number };
  }
  const { body, mark } = issueBody(report, repository);
  if (!issue) return { action: 'created', number: (await call(issues, 'POST', { title: TITLE, body })).data.number };
  if (issue.body?.includes(mark)) return { action: 'unchanged', number: issue.number };
  await call(`${issues}/${issue.number}`, 'PATCH', { body });
  return { action: 'updated', number: issue.number };
}

const MESSAGES = {
  none: () => '남은 항목이 없고 열린 이슈도 없습니다.',
  created: number => `이슈 #${number}를 만들었습니다.`,
  updated: number => `이슈 #${number}의 내용을 고쳤습니다.`,
  unchanged: number => `이슈 #${number}의 내용이 그대로여서 고치지 않았습니다.`,
  closed: number => `남은 항목이 없어 이슈 #${number}를 닫았습니다.`,
};

function parseReport(text) {
  const report = JSON.parse(text);
  if (report?.schema !== 1 || !Array.isArray(report.results)) throw new Error('schema 1의 점검 보고서가 아닙니다');
  return report;
}

export async function main(args, { env = {}, fetch, now, sleep, log = console.log, warn = console.error } = {}) {
  const { GITHUB_TOKEN: token = '', GITHUB_REPOSITORY: repository = '', AUDIT_FINDINGS: text } = env;
  const handingOver = args.length === 2 && args[0] === '--handover';
  if (args.length && !handingOver) {
    warn(USAGE);
    return 2;
  }
  let report;
  try {
    report = parseReport(handingOver ? await readFile(args[1], 'utf8') : text ?? '');
  } catch (error) {
    warn(`점검 보고서를 읽지 못했습니다: ${plain(error.message)}`);
    return 2;
  }
  if (handingOver) {
    log('findings=' + handover(report));
    return 0;
  }
  if (!token || !/^[\w.-]+\/[\w.-]+$/.test(repository)) {
    warn('GITHUB_TOKEN과 GITHUB_REPOSITORY가 필요합니다.');
    return 2;
  }
  const client = createClient({ fetch, token: token.trim(), now, sleep });
  try {
    const { action, number } = await syncIssue({ report, repository, client });
    log(MESSAGES[action](number));
    return 0;
  } catch (error) {
    warn(`이슈를 갱신하지 못했습니다: ${plain(client.hide(error.message))}`);
    return 1;
  }
}

if (isStarted(import.meta.url)) {
  process.exitCode = await main(process.argv.slice(2), { env: process.env });
}
