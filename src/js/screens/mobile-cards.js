// On a phone, the deck is a collection of short cards. Its existing sections
// remain the detailed views and retain their original URLs, demonstrations and evidence.
export const MOBILE_QUERY = '(max-width: 760px)';
export const MOBILE_MAIN_ORDER = Object.freeze([
  's0', 'sdhis', 'spgt', 'sbqa', 'svb6', 'stools', 's3', 'scv', 'stut', 'sbcp', 's6', 's7', 's8',
]);

// Editorial summaries deliberately avoid unmeasured outcomes or new release claims.
export const CARD_COPY = Object.freeze({
  s0: ['AX ENGINEER', '산업 현장의 의사결정을 설계합니다.', '전문준 · AX 엔지니어. 숙련자의 판단을 규칙으로 정리하고 AI가 제안할 범위와 사람이 확정할 조건을 나눕니다.', ['11년 현장 경험', '제조기업 AX팀 리드'], ['현장 경험', '업무 규칙', 'AI 전환'], 'blue'],
  sdhis: ['01 · 대표 실무 사례', '변압기 견적 자동화', '변압기 견적 초안 작성을 자동화했습니다. 예시 금액과 납기는 준비된 샘플입니다.', ['견적 초안', '사람의 최종 확인'], ['입력 조건', '규칙 적용', '견적 초안'], 'blue', 'assets/shots/quote-sample.jpg'],
  spgt: ['02 · 제조 이력', 'EPCIS & CBV', '불량 원료가 들어간 제품을 찾아 출하품과 공장에 남은 제품을 구분합니다.', ['GS1 EPCIS', 'CBV'], ['원료', '조립 이력', '출하 추적'], 'mint'],
  sbqa: ['03 · 제조 품질', 'BarcodeQA', '인쇄 전에 라벨과 원문을 대조하고, 첫 판독부터 MES 저장까지 기록합니다.', ['바코드 검증', 'MES'], ['라벨 검사', '판독', '저장 확인'], 'gold'],
  svb6: ['04 · 레거시 현대화', 'VB6 Recovery', '소스가 사라진 VB6 프로그램을 분석해 검토용 코드를 만들고, 확정하지 못한 곳을 표시합니다.', ['EXE · DLL · OCX', '검토용 코드'], ['파일 분석', '코드 검토', '이관 준비'], 'violet'],
  stools: ['05 · 공개 프로젝트', '직접 만든 개발 도구', '업무 규칙, AI 에이전트, 데이터 검증과 보안을 위한 공개 도구를 둘러봅니다.', ['오픈소스', '검증 근거'], ['AI', '데이터', '보안'], 'violet'],
  s3: ['경력', '빌딩 자동제어 현장 경험', '빌딩 자동제어와 에너지 관리 시스템의 시공·유지보수에서 제조 AX까지 이어온 경험입니다.', ['빌딩 자동제어 11년', '제조 AX'], ['설비', '업무', 'AX'], 'blue'],
  scv: ['프로필', '경력과 이력 요약', '업무 경험과 공개 프로젝트의 핵심 내용을 살펴보거나 전체 이력서를 열 수 있습니다.', ['경력', '이력서 PDF'], ['경험', '역량', '프로젝트'], 'blue'],
  stut: ['실습', '직접 조작하는 실습', '알고리즘과 도구가 어떻게 동작하는지 준비된 예시를 직접 조작하며 확인합니다.', ['인터랙티브 예시', '알고리즘'], ['입력', '실행', '결과'], 'mint'],
  sbcp: ['협업', '팀 프로젝트', '공개된 팀 프로젝트와 그 안에서 맡은 역할을 소개합니다.', ['데이터', '협업'], ['수집', '분석', '시각화'], 'mint'],
  s6: ['활동', '공개 활동', '공개 저장소, 개발 언어와 활동 기록을 날짜와 함께 확인합니다.', ['GitHub', '기술 기록'], ['저장소', '언어', '활동'], 'blue'],
  s7: ['기술 글', '기술 블로그', '현장 경험과 개발 과정에서 배운 내용을 기술 글로 정리합니다.', ['기술 기록', '블로그'], ['경험', '정리', '공유'], 'violet'],
  s8: ['CONTACT', '함께 해결할 문제', '업무 규칙과 제조 AX, 개발 및 데이터 검증에 관한 이야기를 나눌 수 있습니다.', ['연락처', 'GitHub'], ['업무', '기술', '협업'], 'blue'],
  sav: ['개발 도구', 'Agentic Vault', '결정과 남은 작업을 기록해 다른 AI 개발 도구에서 이어 봅니다.', ['Markdown', 'Git'], ['결정', '저장', '인계'], 'blue', 'assets/agentic-vault/agentic-vault-map.webp'],
  sdr: ['개발 도구', 'Decision Router', '요청과 도구 사이의 판단·검색 절차를 정리하는 프로젝트입니다.', ['도구 검색', '분류'], ['요청', '판단', '도구'], 'violet'],
  sxc: ['개발 도구', 'Semantic Checker', '업무 규칙을 여러 계산 방식으로 비교해 데이터 불일치를 찾습니다.', ['SQL', '의미 검증'], ['규칙', '계산', '대조'], 'mint', 'assets/semantic-crosscheck/semantic-crosscheck-hero.webp'],
  spg: ['개발 도구', 'Node PG Defense', 'Node.js와 PostgreSQL 서비스의 보안 허점을 배포 전에 찾습니다.', ['PostgreSQL', '보안'], ['점검', '검증', '보고'], 'gold'],
  scli: ['개발 도구', 'CLI Kit', 'AI 에이전트가 업무 시스템의 조회 결과를 근거와 함께 다루도록 돕습니다.', ['CLI', '읽기 전용'], ['질문', '조회', '응답'], 'blue'],
  sref: ['설계 근거', 'Reference Atlas', '공개 도구의 인용 기록에서 설계 근거와 원문까지 살펴봅니다.', ['논문', '공식 자료'], ['출처', '인용', '프로젝트'], 'violet', 'assets/reference-atlas/reference-map.webp'],
  smv: ['개발 도구', 'md-viz', '저장소의 실제 내용을 그림으로 정리해 README에서 이해하기 쉽게 보여 줍니다.', ['Markdown', '시각화'], ['자료', '도식', '문서'], 'mint', 'assets/md-viz/md-viz-hero.webp'],
  sbt: ['개발 도구', '백틱 검사 훅', '문자열의 백틱과 셸 해석을 확인해 명령 실행 전 문제를 찾습니다.', ['셸', '검사 훅'], ['입력', '검사', '판정'], 'gold'],
  sw7: ['개발 도구', 'webapp7', '웹앱 개발에서 놓치기 쉬운 원칙을 코드 점검에 연결합니다.', ['웹 개발', '점검'], ['설계', '구현', '검증'], 'blue', 'assets/webapp6/webapp6-hero.webp'],
  sctt: ['Windows 도구', 'close-to-tray-helper', '창을 닫을 때 트레이로 보내는 Windows 도우미입니다.', ['Windows', '시스템 트레이'], ['창', '트레이', '복귀'], 'mint', 'assets/close-to-tray-helper/close-to-tray-hero.webp'],
  snaver: ['개발 도구', '네이버 블로그 SEO·GEO', '블로그 초안과 문단을 검토하고 인용 근거를 정리합니다.', ['SEO', 'GEO'], ['초안', '검토', '분석'], 'violet'],
});

function element(root, tag, cls, content) {
  const node = root.createElement(tag);
  if (cls) node.className = cls;
  if (content) node.textContent = content;
  return node;
}

export class MobileCards {
  constructor(root) {
    this.root = root;
    this.cards = new Map();
    this.detail = false;
  }

  mount(slides, { onDetail, onClose, onFeatured }) {
    for (const slide of slides) {
      const copy = CARD_COPY[slide.id];
      if (!copy) continue;
      const [eyebrow, title, desc, tags, steps, theme, picture] = copy;
      const card = element(this.root, 'div', 'mobile-card');
      card.dataset.theme = theme;
      const label = element(this.root, 'p', 'mobile-card-kicker', eyebrow);
      if (slide.id === 's0') label.textContent = '전문준 · AX ENGINEER';
      const heading = element(this.root, slide.id === 's0' ? 'h1' : 'h2', 'mobile-card-title', title);
      const description = element(this.root, 'p', 'mobile-card-desc', desc);
      const visual = element(this.root, 'div', 'mobile-card-visual');
      visual.setAttribute('aria-hidden', 'true');
      if (picture) {
        const image = element(this.root, 'img', 'mobile-card-image');
        image.src = './' + picture;
        image.alt = '';
        image.loading = 'lazy';
        visual.appendChild(image);
      }
      const line = element(this.root, 'div', 'mobile-card-steps');
      for (const step of steps) line.appendChild(element(this.root, 'span', '', step));
      visual.appendChild(line);
      const badges = element(this.root, 'ul', 'mobile-card-tags');
      for (const tag of tags) badges.appendChild(element(this.root, 'li', '', tag));
      const actions = element(this.root, 'div', 'mobile-card-actions');
      const detail = element(this.root, 'button', 'mobile-card-button', '상세 보기');
      detail.type = 'button';
      detail.addEventListener('click', () => onDetail());
      if (slide.id === 's0') {
        const featured = element(this.root, 'button', 'mobile-card-button primary', '대표 작업 보기 →');
        featured.type = 'button';
        featured.addEventListener('click', onFeatured);
        actions.appendChild(featured);
        detail.textContent = '소개 상세';
      } else detail.classList.add('primary');
      actions.appendChild(detail);
      const extra = slide.id === 's0' || slide.id === 'scv' ? element(this.root, 'a', 'mobile-card-secondary', '이력서 보기') : null;
      if (extra) { extra.href = 'cv.html'; actions.appendChild(extra); }
      if (slide.id === 's0') {
        const reading = element(this.root, 'a', 'mobile-card-secondary continuous', '전체 문서로 읽기');
        const url = new URL(location.href);
        url.searchParams.set('view', 'reading');
        url.hash = 's0';
        reading.href = url.href;
        actions.appendChild(reading);
      }
      card.append(label, heading, description, visual, badges, actions);
      const back = element(this.root, 'button', 'mobile-card-back', '← 카드로 돌아가기');
      back.type = 'button';
      back.addEventListener('click', onClose);
      slide.prepend(back, card);
      this.cards.set(slide.id, { slide, card, detail, back });
    }
  }

  unmount() {
    for (const { card, back } of this.cards.values()) { card.remove(); back.remove(); }
    this.cards.clear();
  }

  show(slide, detail) {
    this.detail = Boolean(detail);
    this.root.documentElement.dataset.mobileDetail = this.detail ? 'true' : 'false';
    // CSS keeps the card UI out of the desktop and no-script view. Focus only
    // moves on an explicit detail toggle, not on scroll or viewport resize.
  }

  focusToggle(slide) {
    const nodes = this.cards.get(slide.id);
    (this.detail ? nodes?.back : nodes?.detail)?.focus({ preventScroll: true });
  }
}
