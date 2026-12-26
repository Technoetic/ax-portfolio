import { parseSlideHash } from './routes.axp-f20236a2f79c.js';

const PUBLIC_DECK = 'https://technoetic.github.io/ax-portfolio/';

function sectionURL(root) {
  const active = root.querySelector('#deck > .slide.active');
  const id = active?.id || parseSlideHash(root.defaultView.location.hash).id;
  const canonical = root.querySelector('link[rel="canonical"]')?.href;
  const url = new URL(canonical || PUBLIC_DECK, PUBLIC_DECK);
  url.search = '';
  url.hash = id;
  return url.href;
}

export function mountShareLink(root = document) {
  const button = root.getElementById('share-link');
  if (!button) return () => {};
  const win = root.defaultView;
  const status = root.getElementById('share-status');
  const label = button.textContent;
  let timer;
  let request = 0;
  status?.setAttribute('aria-live', 'polite');

  const reset = () => {
    win.clearTimeout(timer);
    button.textContent = label;
    if (status) status.textContent = '';
  };

  const copy = async () => {
    const current = ++request;
    reset();
    // Capture the chapter within the user gesture, before awaiting permission.
    const link = sectionURL(root);
    try {
      await win.navigator.clipboard.writeText(link);
    } catch {
      if (request !== current) return;
      if (status) status.textContent = '대화상자에서 링크를 직접 복사하세요.';
      win.prompt('이 슬라이드의 링크를 복사하세요.', link);
      return;
    }
    if (request !== current) return;
    button.textContent = '복사 완료';
    if (status) status.textContent = '이 슬라이드의 링크를 복사했습니다.';
    timer = win.setTimeout(reset, 1800);
  };

  button.addEventListener('click', copy);
  return () => {
    request++;
    button.removeEventListener('click', copy);
    reset();
  };
}
