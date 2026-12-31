// Author-controlled copy. The build expands metric tokens only after rendering the shared structure.
// The three manufacturing tools say first what they do and who uses them. The other intros name the reader and the problem first.
// `does` tells in one line what a tool does; the list slide and the CV show it.
const newTab = '<span class="sr-only"> (새 탭)</span>';

export const projects = {
  sav: {
    repo: 'agentic-vault', name: 'Agentic Vault', area: '프로젝트 기록과 인계',
    does: '지난 결정과 남은 작업을 노트에 남겨 다른 AI 도구에서 이어 봅니다',
    intro: 'AI 개발 도구를 바꿀 때마다 지난 결정을 다시 설명해야 하는 개발자를 위한 플러그인입니다. 결정의 근거와 남은 작업을 Markdown 노트에 남겨 다음 세션이나 다른 도구에서 이어 봅니다.',
    stats: [['3개', '지원 도구'], ['Markdown', '기록 형식'], ['Git', '변경 이력(선택)']],
    count: true,
    features: [
      ['결정 기록', '선택한 설계안과 그 이유를 함께 저장합니다.'],
      ['작업 인계', '다음 세션에서 미완료 작업과 확인할 사항을 불러옵니다.'],
      ['근거 추적', '검색 결과에서 원문 노트와 해당 줄까지 따라갑니다.'],
    ],
    note: 'Windows 자동 시험 {{measured.agentic-vault.tests}}건 실행, 실패 없음({{measured.agentic-vault.skipped}}건 제외). 실제 로그인과 AI 모델과의 대화는 시험하지 않았습니다.',
  },
  sdr: {
    repo: 'decision-router', name: 'Decision Router', area: '작업 분류와 도구 검색',
    does: '요청마다 알맞은 도구를 찾아 AI 개발 도구에 알려 줍니다',
    intro: '연결한 도구가 많아 요청마다 무엇을 쓸지 고르기 번거로운 개발자를 위한 플러그인입니다. 요청의 종류를 판단하거나 알맞은 도구를 찾아 AI 개발 도구에 참고 의견으로 건넵니다.',
    stats: [['{{measured.decision-router.models}}개', '연결 모델'], ['1개', '필요한 API 키'], ['6초', '모델 호출 제한 시간']],
    count: true,
    features: [
      ['입력 최소화', '기본 설정에서는 요청 원문 대신 요청의 종류만 보냅니다. 도구를 찾을 때는 도구 이름과 설명도 보냅니다.'],
      ['도구 검색', '키워드와 벡터 검색 결과를 합쳐 후보를 고르고 관련도 순으로 정렬합니다.'],
      ['장애 대응', '모델 호출이 실패하거나 시간을 넘기면 알리고 원래 작업을 이어 갑니다.'],
    ],
    note: 'Linux와 Windows의 오프라인 시험 {{measured.decision-router.tests}}건 통과. 실제 모델 호출과 대화로는 시험하지 않았습니다.',
  },
  sxc: {
    repo: 'semantic-crosscheck', name: 'Semantic Crosscheck', area: '업무 규칙 교차 검증',
    does: '보고서마다 다르게 나온 지표를 기준 SQL과 대조합니다',
    intro: '같은 지표가 SQL 보고서와 대시보드에서 다르게 나와 원인을 찾는 데이터 팀을 위한 도구입니다. 업무 규칙 하나를 네 가지 방식(PostgreSQL, SHACL, OWL, Cube Core)으로 옮겨 계산한 뒤, 서로의 결과와 사람이 쓴 기준 SQL을 대조합니다.',
    stats: [['4가지', '비교하는 계산 방식'], ['SQL', '사람이 쓴 비교 기준'], ['3개', '지원 도구']],
    features: [
      ['관계와 제약', '상하 관계와 데이터 규칙(SHACL)을 PostgreSQL 계산과 대조합니다.'],
      ['추론과 집계', '온톨로지(OWL) 추론과 Cube Core 집계를 SQL 결과와 비교합니다.'],
      ['검증 범위', '빠진 검사가 있으면 통과시키지 않고, 증명하지 못한 범위를 적습니다.'],
    ],
    note: 'Linux에서 PostgreSQL {{measured.semantic-crosscheck.postgres}}과 연결한 통합 시험 {{measured.semantic-crosscheck.tests}}건 통과. macOS에서는 Cube Core까지 잇는 시험을 하지 않았습니다.',
  },
  spg: {
    repo: 'node-pg-defense', name: 'Node PG Defense', area: 'Node.js·PostgreSQL 보안 점검',
    does: 'Node.js와 PostgreSQL 서비스의 보안 허점을 배포 전에 찾습니다',
    intro: 'Node.js와 PostgreSQL 서비스의 보안 허점을 배포 전에 찾으려는 개발자를 위한 도구입니다. 단순한 조회는 안전한 형태로 고치고, 사람이 확인할 항목은 따로 알려 줍니다.',
    stats: [['{{measured.node-pg-defense.controls}}개', '점검 항목'], ['0회', '점검 중 DB 접속'], ['3개', '지원 도구']],
    features: [
      ['값 바인딩', '단순한 조회를 SQL 본문과 값 배열로 나누고, 고치기 전 원본을 보관합니다.'],
      ['접근 권한', `{{measured.node-pg-defense.categories}}개 분류의 <a href="{{measured.node-pg-defense.controlsSource}}" target="_blank" rel="noopener">{{measured.node-pg-defense.controls}}개 항목${newTab}</a>에서 행 수준 보안과 인증 등을 확인합니다.`],
      ['암호 전환', '양자컴퓨터에 대비한 암호(PQC)로 옮길 때 볼 {{measured.node-pg-defense.pqc}}개 항목을 점검합니다.'],
    ],
    note: 'Windows 자동 시험(Node.js {{measured.node-pg-defense.node}}) {{measured.node-pg-defense.tests}}건 통과(제외 {{measured.node-pg-defense.skipped}}건, 구현 예정 {{measured.node-pg-defense.todo}}건). 실제 운영 DB와 프록시 구간은 시험하지 않았습니다.',
  },
  spgt: {
    repo: 'epcis', name: 'EPCIS &amp; CBV', area: '제조 이력 추적',
    intro: '불량 원료가 들어간 제품을 찾아, 이미 출하된 것과 공장에 남은 것을 나눕니다. 품질 담당자가 회수 범위를 정할 때 쓰는 도구입니다. 기록이 제조·물류 사건의 표준 형식(EPCIS)과 표준 용어(CBV)를 지키는지도 검사합니다.',
    stats: [['{{measured.epcis.eventTypes}}종', '기록하는 사건 유형'], ['{{measured.epcis.terms}}개', '검사하는 표준 용어'], ['{{measured.epcis.controls}}개', '데이터베이스 점검 항목']],
    features: [
      ['회수 범위', '원료 분할과 조립 이력을 따라 출하품과 공장 내 보류 대상을 구분합니다.'],
      ['시점 비교', '부품별 장착·탈거 시각으로 출하 당시와 현재의 구성을 비교합니다.'],
      ['재전송', '같은 측정 ID로 다른 값이 오면 원본을 보존하고 새 값을 따로 격리합니다.'],
    ],
    note: `합성 데이터로 만든 PostgreSQL {{measured.epcis.postgres}} 시험 {{measured.epcis.tests}}건 통과. 실제 공장의 성능과 백업 복구는 시험하지 않았습니다. <a href="https://technoetic.github.io/reference-atlas/?view=sources&amp;plugin=epcis" target="_blank" rel="noopener">설계 출처${newTab}</a> · <a href="{{repo.epcis}}/releases/download/{{measured.epcis.version}}/epcis-cbv-{{measured.epcis.version}}.html">표준 용어 실습<span class="sr-only"> (HTML 파일)</span></a> · <a href="{{repo.epcis}}/releases/download/{{measured.epcis.version}}/epcis-r7-{{measured.epcis.version}}.html">출하 이력 실습<span class="sr-only"> (HTML 파일)</span></a>`,
  },
  sbqa: {
    repo: 'mes-barcode-bqa', name: 'BarcodeQA', area: '바코드 라벨 검증',
    intro: '바코드가 한 번에 읽히지 않을 때 현장 담당자가 라벨, 스캐너, 저장 가운데 어디서 막혔는지 찾는 도구입니다. 인쇄 전에 라벨과 원문을 대조하고, 첫 판독부터 MES(제조 실행 시스템) 저장까지 기록합니다.',
    stats: [['{{measured.mes-barcode-bqa.symbologies}}종', '지원 바코드 형식'], ['{{measured.mes-barcode-bqa.degradations}}가지', '시험한 손상 방법'], ['{{measured.mes-barcode-bqa.misread}}장', '{{measured.mes-barcode-bqa.degradedTotal}}장 중 잘못 읽음']],
    features: [
      ['인쇄 전 승인', '선 굵기·여백·GS1 규격을 검사하고 내장 판독기로 원문을 대조합니다.'],
      ['사진 판독', '라벨 사진을 기기 안에서 읽습니다. 라벨이 둘 이상이면 판정을 보류합니다.'],
      ['첫 판독과 저장', '첫 시도와 재시도, MES 저장 확인을 따로 기록합니다.'],
    ],
    note: '세 형식의 합성 이미지 시험에서 원본 {{measured.mes-barcode-bqa.cleanCorrect}}/{{measured.mes-barcode-bqa.cleanTotal}}장, 손상 {{measured.mes-barcode-bqa.degradedCorrect}}/{{measured.mes-barcode-bqa.degradedTotal}}장을 맞게 읽었습니다. 못 읽은 것은 {{measured.mes-barcode-bqa.degradedMiss}}장, 잘못 읽은 것은 {{measured.mes-barcode-bqa.misread}}장입니다. 현장 첫 판독률과 인쇄 등급은 재지 않았습니다.',
  },
  svb6: {
    repo: 'vb6-recovery', name: 'VB6 Recovery', area: '옛 VB6 프로그램 소스 복원',
    intro: '소스가 사라진 VB6(Visual Basic 6) 프로그램을 읽어 검토용 코드를 만듭니다. 옛 프로그램을 새 시스템으로 옮기는 담당자가 쓰는 도구입니다. 파일을 실행하지 않고, 확정하지 못한 곳에는 표식을 남깁니다.',
    stats: [['{{measured.vb6-recovery.pcodeExact}}', '원본과 같은 문장(중간 코드)'], ['{{measured.vb6-recovery.perspectives}}가지', '검토할 함수를 고르는 필터'], ['3종', '읽는 파일(EXE·DLL·OCX)']],
    features: [
      ['분석 시작', '분석 권한이 있는 EXE·DLL·OCX 파일을 Recover.cmd에 끌어다 놓습니다.'],
      ['코드 검토', `<a href="{{measured.vb6-recovery.guide}}" target="_blank" rel="noopener">{{measured.vb6-recovery.perspectives}}가지 필터${newTab}</a>로 함께 볼 함수를 고르고, 확정하지 못한 줄을 표식으로 찾습니다.`],
      ['이관 준비', '검토용 VB6 프로젝트를 만듭니다. 컴파일과 동작 일치는 별도 확인이 필요합니다.'],
    ],
    // The file name holds the version, and an old file once had a security fault. So this link opens the newest release.
    note: `Windows 시험 {{measured.vb6-recovery.tests}}건 통과. 공개된 작은 VB6 예제 {{measured.vb6-recovery.samplePrograms}}개를 원본 소스와 문장 단위로 대조했습니다. 같은 문장은 P-Code(중간 코드) {{measured.vb6-recovery.pcodePrograms}}개에서 {{measured.vb6-recovery.pcodeExact}}, 네이티브(기계어) {{measured.vb6-recovery.nativePrograms}}개에서 {{measured.vb6-recovery.nativeExact}}입니다. 표식 없이 원본과 다른 {{measured.vb6-recovery.unmarkedLines}}줄은 하나씩 대조했고, 같은 계산을 다른 모양으로 적은 줄이었습니다. 실제 업무 프로그램의 복원율은 아닙니다. <a href="{{latest.vb6-recovery}}" target="_blank" rel="noopener">Windows x64용 ZIP 받기${newTab}</a>`,
  },
  scli: {
    repo: 'agent-cli-kit', name: 'CLI Kit', area: 'AI 에이전트의 업무 조회',
    does: 'AI가 재고 0개와 조회 결과 없음을 구분해 답하도록 돕습니다',
    intro: 'AI를 업무 시스템에 연결하는 개발자를 위한 도구입니다. AI가 조회 전용 명령어(CLI)로 재고를 확인하고, 근거가 있는 수량만 답하도록 돕습니다.',
    stats: [['{{measured.agent-cli-kit.controls}}개', '점검 항목'], ['{{measured.agent-cli-kit.tests}}건', 'Node.js 시험 통과'], ['{{measured.agent-cli-kit.pythonTests}}건', 'Python 시험 통과']],
    features: [
      ['조회 권한', 'AI가 쓸 수 있는 명령과 조회 범위를 정하고, 자료를 바꾸는 명령을 차단합니다.'],
      ['수량 확인', '품목과 단위가 맞는지, 언제 확인한 자료인지 점검합니다.'],
      ['질문 정정', '품목을 바꾸면 이전 답변을 취소합니다. 이미 읽고 있는 음성은 통화 앱이 멈춰야 합니다.'],
    ],
    note: '가상 재고로 만든 예시입니다. 자동 시험은 조회 결과와 답변을 검증하며, 실제 통화 속도는 측정하지 않습니다.',
  },
  sref: {
    name: 'Reference Atlas', area: '설계 근거와 인용 관계',
    does: '공개 도구가 인용한 자료 {{atlas.sources}}개를 원문 링크와 함께 모았습니다',
    intro: '공개 도구의 설계 근거를 찾는 개발자를 위한 출처 지도입니다. {{atlas.projectCount}}개 프로젝트의 인용 기록에서 자료를 고르면 인용 문장과 원문이 열립니다.',
    stats: [['{{atlas.sources}}개', '고유 출처'], ['{{atlas.citations}}건', '인용'], ['{{atlas.projectCount}}개', '프로젝트']],
    features: [
      ['자료 유형', '논문 {{atlas.sourceTypes.paper}}개 · 오픈소스 {{atlas.sourceTypes.project}}개 · 공식 자료 {{atlas.sourceTypes.article}}개 · 규격 {{atlas.sourceTypes.format}}개'],
      ['함께 쓴 출처', '프로젝트 두 개 이상이 인용한 출처 {{atlas.shared}}개, 그중 세 개 이상이 인용한 출처 {{atlas.sharedByThree}}개'],
      ['원문 확인', '인용마다 해당 줄로 가는 고정 주소가 있어 문서가 바뀐 뒤에도 당시 문장을 볼 수 있습니다.'],
    ],
    note: '공개 대장에서 출처 {{atlas.sources}}개와 인용 {{atlas.citations}}건을 셌습니다. 인용은 참고했다는 기록이며 코드 복사나 결과 재현을 뜻하지 않습니다.',
    links: [['출처 둘러보기', 'https://technoetic.github.io/reference-atlas/']],
  },
  smv: {
    repo: 'md-viz', name: 'md-viz', area: 'GitHub 문서 시각화',
    does: '저장소의 실제 내용으로 그림을 그려 README에 넣습니다',
    intro: 'README가 글로만 되어 있어 처음 온 방문자에게 핵심을 보여 주기 어려운 개발자를 위한 도구입니다. 저장소의 실제 내용으로 그림을 그리고 문서의 순서를 다시 잡습니다.',
    stats: [['{{measured.md-viz.pictureTypes}}가지', '차트·도식'], ['2가지', '밝은·어두운 화면용'], ['0개', '추가 설치 패키지']],
    count: true,
    features: [
      ['구조와 관계', 'Mermaid 도식과 수식, GeoJSON 지도를 문서에 넣습니다.'],
      ['수치와 변화', 'Python 표준 라이브러리로 막대·도넛 차트와 반복 재생 GIF를 만듭니다.'],
      ['문서 검사', '끊어진 링크와 고치면서 없어진 제목·숫자·문장을 찾아 줍니다.'],
    ],
    note: 'Ubuntu와 Windows에서 각각 시험 {{measured.md-viz.tests}}건 실행, 실패 없음({{measured.md-viz.skippedWindows}}~{{measured.md-viz.skipped}}건 제외). 결과 문서를 사람이 평가한 적은 없습니다.',
  },
  sbt: {
    repo: 'backtick-check-hook', name: '백틱 검사 훅', area: '명령 실행 전 검사',
    does: '글을 깨뜨리는 백틱(`) 명령을 실행하기 전에 찾아 막습니다',
    intro: 'AI 도구로 릴리스 노트나 커밋 메시지를 쓰다가 백틱(`) 때문에 코드 이름이 사라지는 개발자를 위한 훅(명령 실행 직전에 도는 검사)입니다. 글을 바꿀 수 있는 명령을 막고 이유와 위치를 알려 줍니다.',
    stats: [['2가지', '셸 문법'], ['3개', '지원 도구'], ['실행 전', '검사 시점']],
    features: [
      ['막는 기준', 'Bash는 백틱이 명령으로 실행되는 자리를, PowerShell은 깨진 글이 gh·git·파일로 나가는 자리를 막습니다.'],
      ['오류 위치', '원문을 바꿀 수 있는 백틱의 행과 열을 표시합니다.'],
      ['실행 기록', '도구별 통과·차단·오류·시간 초과 횟수만 집계하고 명령 원문은 저장하지 않습니다.'],
    ],
    note: 'Windows에서 시험 {{measured.backtick-check-hook.testsPerJob}}건을 {{measured.backtick-check-hook.jobs}}개 조합(Python 5종 × 문자 코드 2종)으로 돌려 {{measured.backtick-check-hook.executions}}회 중 {{measured.backtick-check-hook.passed}}회 통과, {{measured.backtick-check-hook.skipped}}회 제외. Antigravity의 실제 대화와 Codex 앱은 미확인입니다.',
  },
  sw7: {
    repo: 'webapp7', name: 'webapp7', area: '웹앱 설계 원칙',
    does: '새 버전을 배포해도 열린 탭과 쓰던 글을 지키는 설계 원칙입니다',
    intro: '새 버전을 배포할 때 열린 탭이 옛 화면에 머물거나 쓰던 글이 사라질까 걱정하는 웹앱 개발자를 위한 도구입니다. AI 개발 도구에 일곱 가지 설계 원칙과 확인 항목을 줍니다.',
    stats: [['7가지', '설계 원칙'], ['{{measured.webapp7.checks}}개', '웹앱 확인 항목'], ['3개', '지원 도구']],
    count: true,
    features: [
      ['코드 구성', 'JavaScript와 CSS를 나누고 클래스별 책임을 정합니다.'],
      ['화면 전환', '주소와 화면을 맞추고 늦게 도착한 응답을 구분합니다.'],
      ['배포와 설치', '쓰던 글을 지키며 버전을 바꾸고, 설치형 웹앱(PWA)에는 전용 원칙을 더합니다.'],
    ],
    note: 'Ubuntu와 Windows에서 각각 Python 시험 {{measured.webapp7.tests}}건({{measured.webapp7.skipped}}건 제외)과 JavaScript 시험 {{measured.webapp7.jsTests}}건 실행, 실패 없음. 휴대전화 실기기는 시험하지 않았습니다.',
  },
  sctt: {
    repo: 'close-to-tray-helper', name: 'close-to-tray-<wbr>helper', area: 'Windows 브라우저 자동화 보조',
    does: 'Aside 브라우저 창을 닫아도 트레이에 숨겨 자동화를 이어 갑니다',
    intro: 'Aside 브라우저의 마지막 창을 닫았다가 돌고 있던 자동화까지 끊기는 사용자를 위한 Windows 도우미입니다. ×를 누르면 창을 시스템 트레이로 숨겨 자동화가 계속 돌게 합니다.',
    stats: [['10·11', '지원 Windows'], ['2개', '메뉴 언어'], ['3개', '연동 도구']],
    features: [
      ['닫기 감지', '마지막 창의 ×를 누르면 닫는 대신 숨깁니다. 브라우저에 코드를 넣지 않습니다.'],
      ['작업 복원', '트레이 아이콘에서 기존 브라우저 창을 다시 엽니다.'],
      ['도구 연동', 'Claude Code·Codex·Antigravity에 aside-repl을 연결합니다.'],
    ],
    note: 'Windows 환경 {{measured.close-to-tray-helper.windowsVersions}}곳에서 각각 {{measured.close-to-tray-helper.tests}}건 실행, 실패 없음({{measured.close-to-tray-helper.skipped}}건 제외). 실제 Aside에서 ×를 누르는 시험과 Windows 10 PC 시험은 하지 않았습니다.',
  },
  snaver: {
    repo: 'naver-blog-seo-geo', name: '네이버 블로그 SEO·GEO', area: '블로그 글쓰기와 인용률 계산',
    does: '메모를 읽기 쉬운 네이버 블로그 글로 옮깁니다',
    intro: '메모를 글로 옮기거나 올리기 전에 고칠 곳을 찾기 어려운 네이버 블로그 운영자를 위한 AI 스킬(AI에게 미리 건네는 설명서)입니다. 초안을 쓰고 문단을 고치며, AI 답변의 출처에 내 글이 걸린 비율을 계산합니다.',
    stats: [['3가지', '글쓰기 작업'], ['2가지', '인용률 기준'], ['3개', '설치해 쓰는 도구']],
    features: [
      ['초안 작성', '메모에 없는 일은 지어내지 않게 하고, 정보 글의 소제목은 독자가 물을 질문으로 짓습니다.'],
      ['원고 검토', '어긋난 숫자와 근거 없는 표현을 짚고 바꿔 넣을 문장을 제안합니다.'],
      ['사용 환경', 'Aside·Claude Code·Codex에 설치하거나, 다른 AI 채팅창에 스킬 글을 붙여 넣습니다.'],
    ],
    note: '지어낸 부탁 {{measured.naver-blog-seo-geo.comparisons}}건의 답을 심사 AI 둘에게 골라 달라고 했습니다. 한 AI는 스킬을 쓴 답을 더 많이 골랐고({{measured.naver-blog-seo-geo.withSkillPercent}}% 대 {{measured.naver-blog-seo-geo.withoutSkillPercent}}%), 다른 회사의 AI는 쓰지 않은 답을 더 많이 골랐습니다({{measured.naver-blog-seo-geo.secondJudgeWithout}}건 대 {{measured.naver-blog-seo-geo.secondJudgeWith}}건). 검색 순위와 실제 블로거의 평가는 재지 않았습니다.',
  },
};

// The list slide and the CV show these tools. The three manufacturing tools have slides of their own in the main flow.
export const toolGroups = [
  { title: 'AI 도구와 함께 일하기', ids: ['sav', 'sdr', 'sbt', 'sw7', 'sctt'] },
  { title: '데이터와 보안 점검', ids: ['sxc', 'spg', 'scli'] },
  { title: '글과 출처', ids: ['sref', 'smv', 'snaver'] },
];
