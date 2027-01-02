// What is run, in which order, and how a result is printed. Both drivers use it.
import { FLOW_WIDTH } from '../../src/js/shared/reading-flow.js';
import { APPENDIX_SLIDE_IDS, LEGACY_SLIDE_ALIASES, MAIN_SLIDE_IDS, SLIDE_IDS } from '../../src/js/shared/routes.js';

const main = MAIN_SLIDE_IDS;
const appendix = APPENDIX_SLIDE_IDS;
const targets = [...SLIDE_IDS.map(id => [id, id]), ...Object.entries(LEGACY_SLIDE_ALIASES)];
const size = (width, height) => ({ width, height });

// Each entry takes less than a minute, because one call of the aside console may last two minutes at most.
// `aside`: that browser belongs to the owner and its window may be covered. Then it draws no frames, so nothing there
// depends on movement, on the switch for scripts or on the list of errors.
export function plan({ url, control, aside = false }) {
  const readingUrl = url ? new URL(url) : null;
  readingUrl?.searchParams.set('view', 'reading');
  return [
    { name: 'read-main', title: 'Space로 본편 읽기', scenario: 'walk', args: { url, ids: main, back: true } },
    { name: 'read-appendix', title: 'Space로 부록 읽기', scenario: 'walk', args: { url, ids: appendix, back: true } },
    { name: 'read-main-moving', title: 'Space로 본편 읽기, 움직임 있음', scenario: 'walk', args: { url, ids: main, motion: true }, chrome: true },
    { name: 'read-appendix-moving', title: 'Space로 부록 읽기, 움직임 있음', scenario: 'walk', args: { url, ids: appendix, motion: true }, chrome: true },
    { name: 'keys-after-click', title: '단추를 누른 뒤의 키보드', scenario: 'keysAfterClick', args: { url, ids: main } },
    { name: 'addresses', title: '주소로 바로 열기', scenario: 'addresses', args: { url, targets } },
    {
      name: 'widths-wide',
      title: '가로 넘침, 넓은 창',
      scenario: 'widths',
      args: { url, flow: FLOW_WIDTH, parts: [main, appendix], sizes: [size(1920, 945), size(1440, 789), size(1366, 641)] },
    },
    {
      name: 'widths-narrow',
      title: '가로 넘침, 좁은 창',
      scenario: 'widths',
      args: { url: readingUrl?.href ?? url, flow: FLOW_WIDTH, parts: [main, appendix], sizes: [size(1024, 768), size(768, 1024), size(390, 844), size(320, 568)] },
    },
    { name: 'phone', title: '휴대폰 390x844', scenario: 'flow', args: { url: readingUrl?.href ?? url, size: size(390, 844), main, appendix, covered: aside } },
    { name: 'tablet-wide', title: '태블릿 1024x768', scenario: 'flow', args: { url, size: size(1024, 768), main, appendix, covered: aside } },
    { name: 'tablet-tall', title: '태블릿 768x1024', scenario: 'flow', args: { url, size: size(768, 1024), main, appendix, covered: aside } },
    { name: 'deployment', title: '열린 화면에 새 버전 배포', scenario: 'deployment', args: { url, control, ids: main } },
    { name: 'typed-text', title: '입력한 글이 있을 때 새 버전 배포', scenario: 'typedText', args: { url, control, ids: ['spg', 'scli'] } },
    // The browser reports the status 404 of this page as an error.
    { name: 'unknown-address', title: '없는 주소', scenario: 'unknownAddress', args: { url }, errors: true },
    { name: 'without-script', title: '스크립트 없이 읽기', scenario: 'withoutScript', args: { url, ids: SLIDE_IDS }, chrome: true, scripts: false },
  ].filter(entry => !aside || !entry.chrome);
}

export function pick(entries, only) {
  const found = only ? entries.filter(entry => entry.name === only) : entries;
  if (!found.length) throw new Error(`--only에는 다음 이름을 쓸 수 있습니다: ${entries.map(entry => entry.name).join(', ')}`);
  return found;
}

export function print({ title }, { problems, note = '' }, milliseconds) {
  const seconds = (milliseconds / 1000).toFixed(1);
  return [
    `${problems.length ? '실패' : '통과'}  ${title} (${seconds}초)${note && `: ${note}`}`,
    ...problems.map(problem => `      - ${problem}`),
  ].join('\n');
}
