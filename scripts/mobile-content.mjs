// Independent mobile editorial content. Shared factual records, not desktop markup,
// supply the technical details and pinned verification statements.
import { projects } from '../src/templates/projects.mjs';
import { renderMetrics } from './render-metrics.mjs';

const out = (href, text, cls = '') => `<a class="${cls}" href="${href}" target="_blank" rel="noopener">${text} <span aria-hidden="true">↗</span></a>`;
const route = (id,text,cls='') => `<a class="${cls}" href="#${id}" data-route>${text}</a>`;
const source = id => `<a class="muted-link" href="./?view=reading#${id}">발표 자료의 원본 및 시연 보기 <span aria-hidden="true">↗</span></a>`;
const detail = (id,tab,label,title,lead,body) => `<section class="m-view m-detail" id="${id}" data-view data-tab-owner="${tab}">
  ${route(tab==='work'?'work':tab==='tools'?'stools':'scv','<span aria-hidden="true">←</span> '+(tab==='work'?'프로젝트':tab==='tools'?'도구 목록':'프로필'),'back-link')}
  <p class="overline">${label}</p><h1 tabindex="-1">${title}</h1>
  <p class="detail-lead">${lead}</p>${body}</section>`;
const block = (title, body) => `<section class="detail-block"><h2>${title}</h2>${body}</section>`;
const row = (id,label,description,marker='') => `<a class="list-row" href="#${id}" data-route><span class="row-mark" aria-hidden="true">${marker||'↗'}</span><span class="row-main"><strong>${label}</strong><small>${description}</small></span><span class="row-arrow" aria-hidden="true">›</span></a>`;

// The three original editorial illustrations communicate process, not measured results.
const artwork = {
 quote: `<svg viewBox="0 0 280 132" class="case-art" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="1.7"><rect x="24" y="28" width="74" height="76" rx="8" opacity=".7"/><path d="M40 48h42M40 59h26M40 70h36M40 81h20"/><path d="M104 66h28m-8-8 8 8-8 8"/><rect x="145" y="20" width="112" height="93" rx="9"/><path d="M159 38h84M159 50h35M159 61h35M159 78h84M159 90h84"/><path d="M211 51h27v17h-27z"/></g><circle cx="224" cy="59.5" r="2.5" fill="currentColor"/><path d="M14 115h252" stroke="currentColor" opacity=".25"/></svg>`,
 trace: `<svg viewBox="0 0 280 132" class="case-art" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="1.7"><path d="M49 66h52m40 0h48M141 66V35h48m-48 31v31h48"/><rect x="17" y="49" width="33" height="34" rx="5"/><rect x="102" y="49" width="39" height="34" rx="5"/><rect x="189" y="19" width="68" height="31" rx="5"/><rect x="189" y="81" width="68" height="31" rx="5"/><path d="M198 28h20m-20 10h47M198 90h20m-20 10h47"/><path d="M27 60h13m-13 9h13M111 60h21m-21 9h21"/></g><g fill="currentColor"><circle cx="141" cy="35" r="3"/><circle cx="141" cy="97" r="3"/><circle cx="141" cy="66" r="3"/></g></svg>`,
 barcode: `<svg viewBox="0 0 280 132" class="case-art" aria-hidden="true"><rect x="42" y="21" width="184" height="91" rx="12" fill="none" stroke="currentColor" stroke-width="1.7"/><g stroke="currentColor"><path d="M58 35v58m7-58v58m10-58v58m5-58v58m10-58v58m12-58v58m8-58v58m16-58v58m8-58v58m9-58v58m12-58v58m6-58v58m15-58v58m8-58v58m13-58v58m7-58v58" stroke-width="2"/><path d="M72 35v58m22-58v58m20-58v58m24-58v58m28-58v58m27-58v58" stroke-width="5"/></g><path d="M32 14h24M32 14v22m204-22h-24m24 0v22M32 120h24m-24 0V98m204 22h-24m24 0V98" fill="none" stroke="currentColor" stroke-width="2.5"/><circle cx="234" cy="91" r="20" fill="#f6d675" stroke="#2d241a" stroke-width="2"/><path d="m224 91 7 7 13-15" stroke="#2d241a" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
};
const featured = [
 ['sdhis','01','AUTOMATION','변압기 견적 초안 자동화','숙련자의 판단을 재사용할 수 있는 규칙으로.','quote'],
 ['spgt','02','TRACEABILITY','EPCIS &amp; CBV','문제가 생긴 자재에서 출하품까지 추적.','trace'],
 ['sbqa','03','QUALITY','BarcodeQA','인쇄에서 MES 저장까지 라벨 검증.','barcode'],
];
const caseCard = ([id,num,tag,title,desc,key]) => `<a class="feature-card feature-${key}" href="#${id}" data-route><div class="feature-top"><span>${tag}</span><span>${num} / 03</span></div>${artwork[key]}<div class="feature-copy"><strong>${title}</strong><p>${desc}</p><span class="feature-arrow" aria-hidden="true">↗</span></div></a>`;
function toolDetails(id, project) {
  const { repo, name, area, intro, stats, features, note }=project;
  const owner=['spgt','sbqa','svb6'].includes(id)?'work':'tools';
  const actions = project.links ?? [['GitHub에서 보기',`{{repo.${repo}}}`]];
  const evidence=repo?out(`{{counts.${repo}}}`,`{{measured.${repo}.version}} · {{measured.${repo}.date}} 측정`):'{{atlas.date}} 집계';
  const figure = id==='spgt'?artwork.trace:id==='sbqa'?artwork.barcode:'';
  const hero = figure ? `<div class="detail-art feature-${id==='spgt'?'trace':'barcode'}">${figure}</div>` : '';
  return detail(id,owner,area,name,intro,
    hero+`<div class="detail-actions">${actions.map(([t,h])=>out(h,t,'primary-link')).join('')}${repo?out(`{{latest.${repo}}}`,'최신 릴리스','secondary-link'):''}</div>`+
    block('주요 지표',`<dl class="fact-list">${stats.map(([v,l])=>`<div><dt>${l}</dt><dd>${v}</dd></div>`).join('')}</dl>`)+
    block('어떻게 동작하나요?',`<ol class="steps-list">${features.map(([label,body])=>`<li><strong>${label}</strong><p>${body}</p></li>`).join('')}</ol>`)+
    `<details class="evidence"><summary>검증 기록 및 한계</summary><p>${evidence}</p><p>${note}</p></details>`+source(id));
}
export function renderMobileContent(metrics, measurement='') {
  const home = `<section class="m-view m-home" id="s0" data-view data-tab-owner="home">
    <div class="home-intro"><p class="overline"><span class="signal"></span> FIELD → AI</p><h1 tabindex="-1">현장의 문제를<br><span>작동하는 도구로.</span></h1><p class="home-lead">전문준 · 산업 AX 엔지니어<br>업무 판단을 규칙과 검증 절차로 설계합니다.</p>
    <div class="experience-strip"><div><strong>11<span>년</span></strong><small>빌딩 자동제어</small></div><div><strong>AX<span>팀</span></strong><small>제조기업 리드</small></div>${route('scv','이력 <span aria-hidden="true">↗</span>','profile-link')}</div></div>
    <section class="feature-section" aria-labelledby="feature-heading"><div class="section-head"><div><p class="overline">SELECTED WORK</p><h2 id="feature-heading">대표 작업</h2></div>${route('work','전체 보기 <span aria-hidden="true">→</span>','section-link')}</div>
    <div class="feature-rail" id="feature-rail" tabindex="0" aria-label="대표 프로젝트, 좌우로 스크롤">${featured.map(caseCard).join('')}</div>
    <div class="rail-controls" aria-label="대표 프로젝트 탐색"><span id="rail-position">01 / 03</span><span class="rail-instruction">옆으로 넘겨보세요</span><div><button type="button" id="rail-prev" aria-label="이전 대표 프로젝트">‹</button><button type="button" id="rail-next" aria-label="다음 대표 프로젝트">›</button></div></div></section>
    <section class="home-more"><div class="section-head"><div><p class="overline">BUILD & VERIFY</p><h2>공개된 도구와 근거</h2></div></div>
    ${row('stools','공개 도구','산업 AX · AI · 보안 · 데이터 검증','⌘')}${row('sref','Reference Atlas','설계 근거와 원문까지 연결','◎')}${row('s3','현장 경험','빌딩 자동제어에서 제조 AX로','↗')}
    </section></section>`;
  const work = `<section class="m-view" id="work" data-view data-tab-owner="work"><p class="overline">SELECTED WORK</p><h1 tabindex="-1">프로젝트</h1><p class="view-lead">현장에서 발견한 문제와 해결 과정을 중심으로.</p><div class="work-stack">${featured.map(caseCard).join('')}</div><h2 class="group-heading">그 밖의 작업</h2>${row('svb6','VB6 Recovery','레거시 프로그램 소스 검토 및 이관','04')}${row('sbcp','팀 프로젝트','데이터 수집·분석과 제품 개발','05')}${row('stut','직접 조작하는 실습','알고리즘과 공개 예시','06')}</section>`;
  const tools = `<section class="m-view" id="stools" data-view data-tab-owner="tools"><p class="overline">OPEN SOURCE</p><h1 tabindex="-1">도구 라이브러리</h1><p class="view-lead">공개 저장소·문제 해결 방법·검증 근거를 한 곳에서.</p><label class="search-label" for="tool-search">도구 검색</label><input id="tool-search" class="tool-search" type="search" placeholder="예: PostgreSQL, 바코드, AI" autocomplete="off"><p class="result-count" id="tool-count" aria-live="polite">${Object.keys(projects).length}개 도구</p><div class="tool-directory">${Object.entries(projects).map(([id,p],i)=>`<div data-tool-row>${row(id,p.name,p.area,String(i+1).padStart(2,'0'))}</div>`).join('')}</div><p id="tool-empty" hidden>해당 도구가 없습니다. 다른 검색어를 입력해 주세요.</p></section>`;
  const profile = `<section class="m-view" id="scv" data-view data-tab-owner="profile"><p class="overline">ABOUT</p><h1 tabindex="-1">전문준</h1><p class="view-lead">빌딩 HMI 엔지니어에서 산업 AX 엔지니어로.</p><div class="profile-panel"><strong>제조기업 전산·AX팀 리드</strong><span>빌딩 자동제어 시공·유지보수 11년</span><div class="detail-actions"><a class="primary-link" href="cv.html">전체 이력서 ↗</a><a class="secondary-link" href="jeon-munjun-portfolio.pdf" download>PDF 다운로드</a></div></div>
    <h2 class="group-heading">경력과 활동</h2>${row('s3','현장 경험','시간순으로 읽는 경력','01')}${row('sbcp','팀 프로젝트','공개된 역할 및 결과','02')}${row('s6','공개 활동','저장소와 기술 기록','03')}${row('s7','기술 글','기술 블로그','04')}${row('s8','연락처','이메일 · GitHub · 전화','05')}</section>`;
  const quote = detail('sdhis','work','AUTOMATION · 대표 실무 사례','변압기 견적 초안 자동화','(주)디에이치아이에스의 2026년 7~8월 4주 위탁 프로젝트. 견적 초안 작성 과정을 자동화했습니다.',
    `<div class="detail-art feature-quote">${artwork.quote}</div>`+
    block('접근 방법', '<ol class="steps-list"><li><strong>업무 조건 정리</strong><p>문의와 사양에 필요한 조건을 정리했습니다.</p></li><li><strong>반복되는 판단 자동화</strong><p>업무 규칙을 적용해 견적 초안을 구성했습니다.</p></li><li><strong>사람이 최종 확인</strong><p>제안 범위와 확정 조건을 구분했습니다.</p></li></ol>')+
    block('공개 예시 화면', '<img class="case-shot" src="assets/shots/quote-sample.jpg" width="720" height="547" loading="lazy" alt="견적 샘플 화면"><p>2026년 6월에 만든 공개 예시입니다. 위탁 프로젝트의 결과물이 아니며, 금액과 납기는 모두 샘플입니다. AI를 실시간으로 부르지 않습니다.</p><div class="detail-actions">'+out('https://technoetic.github.io/dh-instantquote/','공개 예시','primary-link')+out('https://github.com/Technoetic/dh-instantquote','화면 소스','secondary-link')+'</div>')+
    (measurement ? block('측정 기록',`<p>${measurement}</p>`):'<details class="evidence"><summary>측정 범위</summary><p>실제 업무에서 잰 소요 시간은 아직 없습니다.</p></details>')+source('sdhis'));
  const career=detail('s3','profile','EXPERIENCE','현장 경험','설비를 이해하고, 그 위에 업무 자동화와 AX를 구축합니다.',
    '<ol class="timeline"><li><time>2026.08–현재</time><strong>제조기업 · 전산·AX팀 리드</strong><p>전산 운영과 AI 전환 업무.</p></li><li><time>2026.07–08</time><strong>(주)디에이치아이에스</strong><p>4주 견적 초안 작성 자동화 위탁 프로젝트.</p></li><li><time>2025.12–2026.06</time><strong>KDT HDC랩스 · AI 엔지니어 과정</strong><p>공개 팀 프로젝트 및 AI 학습.</p></li><li><time>2018.07–2025.10</time><strong>에스티엔비 · 빌딩 HMI 엔지니어</strong><p>빌딩 자동제어 시공·유지보수. 2023년부터 사내 업무에 LLM 적용.</p></li><li><time>2014.10–2018.07</time><strong>웹콘 · 빌딩 HMI 엔지니어</strong><p>대형 건물 자동제어 시스템 시공·유지보수.</p></li></ol>'+source('s3'));
  const team=detail('sbcp','work','COLLABORATION','팀 프로젝트','공개 프로젝트의 역할과 근거를 구분합니다.',
    block('S-DoT 서울 스마트시티 대시보드','<p>데이터 수집·분석, 전처리와 시각화 담당.</p>'+out('https://github.com/Technoetic/seoul-smartcity-dashboard','공개 저장소','secondary-link'))+
    block('썰매 경기 기록 분석','<p>풀스택, 인프라 및 LLM 파이프라인 담당.</p>'+out('https://github.com/Technoetic/skeleton-analysis','공개 저장소','secondary-link'))+
    block('전체 팀 프로젝트','<p>3개 팀 프로젝트의 설명과 링크는 발표 자료에 정리했습니다.</p>'+source('sbcp')));
  const topics=detail('stut','work','PLAYGROUND','직접 조작하는 실습','정렬·탐색·클러스터링 등 알고리즘 예시를 직접 조작합니다.',block('실습 열기','<p>기존 인터랙티브 데모를 그대로 제공하는 전체 실습 자료입니다.</p>'+source('stut')));
  const activity=detail('s6','profile','PUBLIC ACTIVITY','공개 활동','공개 자료를 기록한 시점 기준의 수치입니다.',block('공개 기록','<dl class="fact-list"><div><dt>공개 저장소 · {{repoDate}}</dt><dd>{{publicRepos.value}}</dd></div><div><dt>공개 Pages · {{githubPagesRepos.asOf}}</dt><dd>{{githubPagesRepos.value}}</dd></div><div><dt>기술 블로그 · {{blogDate}}</dt><dd>{{blogPosts.value}}</dd></div></dl>'+out('https://github.com/Technoetic','GitHub','primary-link'))+source('s6'));
  const writing=detail('s7','profile','WRITING','기술 글','개발과 현장 경험에서 정리한 기술 기록.',block('기술 블로그',out('https://blog.naver.com/hdc-labs-nova','기술 글 둘러보기','primary-link'))+source('s7'));
  const contact=detail('s8','profile','CONTACT','함께 일할 문제','제조 AX, 업무 자동화, 데이터 검증에 관한 연락을 기다립니다.','<div class="contact-list"><a href="mailto:technoetic@hotmail.com"><strong>이메일</strong><small>technoetic@hotmail.com</small><span aria-hidden="true">↗</span></a><a href="tel:+821076335021"><strong>전화</strong><small>010-7633-5021</small><span aria-hidden="true">↗</span></a>'+out('https://github.com/Technoetic','GitHub · Technoetic','secondary-link')+'</div><div class="detail-actions"><a class="primary-link" href="cv.html">이력서 보기 ↗</a><a class="secondary-link" href="jeon-munjun-portfolio.pdf" download>PDF 다운로드</a></div>');
  return renderMetrics([home,work,tools,profile,quote,career,team,topics,activity,writing,contact,...Object.entries(projects).map(([id,p])=>toolDetails(id,p))].join('\n'),metrics);
}
