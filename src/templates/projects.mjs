// Author-controlled copy. The build expands metric tokens only after rendering the shared structure.
export const projects = {
  sav: {
    repo: 'agentic-vault', name: '에이전틱 볼트', area: 'Project Memory · 설계 결정과 인계',
    intro: '개발 도구를 바꿔도 이전 결정의 근거와 남은 작업을 같은 Markdown 문서에서 이어 봅니다.',
    stats: [['3', '지원 도구'], ['Markdown', '기록 형식'], ['Git', '변경 이력']],
    count: true,
    features: [
      ['결정 기록', '선택한 설계안과 그 이유를 함께 저장합니다.'],
      ['작업 인계', '다음 세션에서 미완료 작업과 주의점을 불러옵니다.'],
      ['근거 추적', '검색 결과에서 원문과 해당 행까지 따라갑니다.'],
    ],
    note: 'Windows 경로별 {{releases.agentic-vault.verification.tests}}건 통과, {{releases.agentic-vault.verification.skipped}}건 제외. 세 도구 격리 설치 확인.',
  },
  sdr: {
    repo: 'agentic-vault-decision-router', name: 'Decision Router', area: 'Decision Routing · 모델 선택과 재평가',
    intro: '요청에 맞춰 판단과 도구 검색을 나눕니다. Jev의 판단이 기준에 미달하면 Gemini가 다시 평가합니다.',
    stats: [['{{releases.agentic-vault-decision-router.models}}', '연결 모델'], ['1', 'API 키'], ['6초', '응답 제한']],
    count: true,
    features: [
      ['입력 최소화', '기본 설정에서는 로컬에서 추출한 의도 표지만 보냅니다.'],
      ['도구 선택', '키워드와 벡터 검색 결과를 합쳐 순위를 정합니다.'],
      ['장애 대응', '모델 호출에 실패해도 원래 작업을 이어 갑니다.'],
    ],
    note: 'Linux 오프라인 시험 {{releases.agentic-vault-decision-router.verification.tests}}건 통과. Claude Code · Codex · Antigravity 지원.',
  },
  sxc: {
    repo: 'semantic-crosscheck', name: 'semantic-<wbr>crosscheck', area: 'Semantic Validation · 의미 일관성 검증',
    intro: '같은 업무 규칙을 서로 다른 모델로 구현하고, 각 결과를 독립적으로 작성한 기준 SQL과 대조합니다.',
    stats: [['4', '비교 모델'], ['SQL', '판정 기준'], ['3', '지원 도구']],
    features: [
      ['관계와 제약', '재귀 쿼리와 RDF·OWL의 관계, SHACL 제약을 대조합니다.'],
      ['추론과 집계', 'HermiT의 추론 결과와 Cube Core의 집계값을 확인합니다.'],
      ['검증 범위', '검사한 범위만 PASS로, 미확인 범위는 not_proven으로 표시합니다.'],
    ],
    note: '통합 시험 {{releases.semantic-crosscheck.verification.tests}}건 통과. Windows 임시 프로필에서 세 도구의 설치 확인.',
  },
  spg: {
    repo: 'node-pg-defense', name: 'Node PG Defense', area: 'Database Security · 쿼리와 권한 검증',
    intro: 'Node.js와 PostgreSQL 사이에서 쿼리와 권한을 점검하고, 운영 환경에서 확인할 조건을 구분합니다.',
    stats: [['{{releases.node-pg-defense.controls.total}}', '점검 항목'], ['{{releases.node-pg-defense.controls.categories}}', '분류'], ['{{releases.node-pg-defense.controls.pqc}}', 'PQC 항목']],
    features: [
      ['값 바인딩', '단순 pg 조회를 SQL 본문과 값 배열로 분리합니다.'],
      ['접근 권한', '{{releases.node-pg-defense.controls.categories}}개 분류의 <a href="{{releases.node-pg-defense.controls.source}}" target="_blank" rel="noopener">{{releases.node-pg-defense.controls.total}}개 항목<span class="sr-only"> (새 탭)</span></a>에서 행 수준 보안과 인증 등을 확인합니다.'],
      ['암호 전환', '하이브리드 TLS 설정과 키 관리 방식을 점검합니다.'],
    ],
    note: 'Windows CI · Node {{releases.node-pg-defense.verification.node}}에서 {{releases.node-pg-defense.verification.tests}}건 통과, {{releases.node-pg-defense.verification.skipped}}건 제외.',
  },
  sref: {
    name: 'Reference Atlas', area: 'Research · 설계 근거와 인용 관계',
    intro: '설계에 참고한 문헌을 고르면 네 프로젝트에서 인용한 문장과 원문을 확인할 수 있습니다.',
    stats: [['{{atlas.sources}}', '고유 출처'], ['{{atlas.citations}}', '인용'], ['4', '프로젝트']],
    features: [
      ['자료 유형', '논문 {{atlas.sourceTypes.paper}}개 · 오픈소스 {{atlas.sourceTypes.project}}개 · 공식 자료 {{atlas.sourceTypes.article}}개 · 규격 {{atlas.sourceTypes.format}}개'],
      ['출처 공유', '공통 {{atlas.shared}}개 중 3축 공통 {{atlas.triShared}}개 · 4축 공통 {{atlas.fourShared}}개'],
      ['판단과 검색', 'Decision Router의 참고 자료 {{atlas.decisionRouter.sources}}개({{atlas.decisionRouter.citations}}건 인용) 중 {{atlas.decisionRouter.shared}}개를 다른 프로젝트와 공유합니다.'],
    ],
    note: '공개 대장 기준 {{atlas.sources}}개 출처 · {{atlas.citations}}건 인용. 각 인용은 고정된 커밋에 연결됩니다.',
    links: [['출처 둘러보기', 'https://technoetic.github.io/reference-atlas/'],
      ['Router 출처', 'https://technoetic.github.io/reference-atlas/?view=sources&amp;plugin=agentic-vault-decision-router']],
  },
  smv: {
    repo: 'md-viz', name: 'md-viz', area: 'Technical Documentation · 문서 시각화',
    intro: 'GitHub 문서의 절차는 흐름도로, 수치는 차트로, 변화는 애니메이션으로 보여 줍니다.',
    stats: [['10', '차트 종류'], ['SVG', '벡터 차트'], ['GIF', '동작 시연']],
    count: true,
    features: [
      ['구조와 관계', 'Mermaid 도식과 수식, GeoJSON 지도를 문서에 넣습니다.'],
      ['수치 비교', 'Python 표준 라이브러리로 막대·도넛·히트맵을 그립니다.'],
      ['상태 변화', '반복 재생용 GIF와 정지 화면용 PNG를 함께 만듭니다.'],
    ],
    note: 'Ubuntu와 Windows에서 각각 {{releases.md-viz.verification.tests}}건 통과. 세 CLI에서 설치 파일 14개 확인.',
  },
  sbt: {
    repo: 'backtick-check-hook', name: '백틱 검사 훅', area: 'Shell Semantics · 명령 실행 전 검사',
    intro: 'Markdown의 백틱을 Bash와 PowerShell이 다르게 해석해 글이 바뀌는 지점을 실행 전에 찾습니다.',
    stats: [['2', '셸 문법'], ['3', '지원 도구'], ['10', 'Windows 조합']],
    features: [
      ['명령 검사', 'Claude Code·Codex·Antigravity의 셸 명령을 확인합니다.'],
      ['오류 위치', '원문을 바꿀 수 있는 백틱의 행과 열을 표시합니다.'],
      ['세션 점검', '도구별 통과·차단·오류·시간 초과 횟수를 집계합니다.'],
    ],
    note: 'Windows CI {{hookExecutions}}건 통과. Codex와 Antigravity의 실제 대화 차단은 미확인.',
  },
  sw7: {
    repo: 'webapp7', name: 'webapp7', area: 'Web Architecture · 웹 애플리케이션 설계',
    intro: '사용자가 작성하던 초안을 지키면서 새 배포를 적용할 수 있도록 화면과 서비스의 책임을 나눕니다.',
    stats: [['7', '설계 원칙'], ['{{releases.webapp7.rule7.matrixChecks}}', '앱 검증 기준'], ['3', '지원 도구']],
    count: true,
    features: [
      ['코드 구성', 'JavaScript와 CSS를 나누고 클래스별 책임을 정합니다.'],
      ['화면 전환', '주소와 화면을 맞추고 늦게 도착한 응답을 구분합니다.'],
      ['배포와 설치', '안전한 시점에 버전을 바꾸고 설치형 앱에는 PWA 원칙을 더합니다.'],
    ],
    note: 'Ubuntu와 Windows에서 각각 {{releases.webapp7.verification.tests}}건 통과. 실제 기기 시험 제외.',
  },
  sctt: {
    repo: 'close-to-tray-helper', name: 'close-to-tray-<wbr>helper', area: 'Windows · 브라우저 자동화',
    intro: 'Aside나 Chromium 창을 닫으면 시스템 트레이로 이동하고, 작업 중인 자동화 세션은 계속 유지됩니다.',
    stats: [['Win32', '창 제어'], ['UIA', '이벤트 감지'], ['3', '연동 도구']],
    features: [
      ['닫기 감지', 'Win32와 UI Automation으로 닫기 요청을 확인합니다.'],
      ['작업 복원', '트레이 아이콘에서 기존 브라우저 창을 다시 엽니다.'],
      ['도구 연동', 'Claude Code·Codex·Antigravity에 aside-repl을 연결합니다.'],
    ],
    note: '격리된 Windows 데스크톱에서 {{releases.close-to-tray-helper.verification.tests}}건 통과. CI는 대화형 시험 1건 제외.',
  },
  snaver: {
    repo: 'naver-blog-seo-geo', name: '네이버 블로그 SEO·GEO', area: 'Technical Writing · 검색과 인용 분석',
    intro: 'Aside의 /naver-blog로 검색 의도에 맞는 글을 쓰고, 원고의 근거와 AI 답변에서의 인용을 점검합니다.',
    stats: [['3', '글쓰기 작업'], ['2', '인용률 기준'], ['{{releases.naver-blog-seo-geo.verification.tests}}', '합성 사례']],
    features: [
      ['초안 작성', '독자가 검색한 질문을 중심으로 글의 순서를 잡습니다.'],
      ['원고 검토', '본문의 주장과 이를 뒷받침하는 근거를 대조합니다.'],
      ['인용 분석', '전체 관측과 AI 답변이 표시된 경우의 인용률을 구분합니다.'],
    ],
    note: '한국어 합성 요청과 저장한 응답으로 점검. 실제 노출과 인용 증가 효과는 미측정.',
  },
};
