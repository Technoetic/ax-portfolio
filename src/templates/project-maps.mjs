// Each row contains the picker label, symbol, title, example, three steps and outcome.
// Keep the order aligned with the numbered detailed examples in the deck.
export const maps = {
  sdr: {
    group: 'sdr-route', legend: '살펴볼 라우팅 경로',
    choices: [
      {
        label: '작업 판단', icon: 'split', title: 'Jev로 작업 분류',
        note: '요청의 의도를 읽고 다음 작업을 정합니다.',
        steps: [['요청 분석', '의도 파악'], ['모델 선택', 'Jev 분류'], ['작업 연결', '초안 작성']],
        result: '작업의 종류를 정해 개발 도구로 돌려보냅니다.',
      },
      {
        label: '정밀 재평가', icon: 'scan', title: 'Gemini로 재평가',
        note: '첫 판단이 기준에 미달한 경우입니다.',
        steps: [['재검토 대상', '같은 문항'], ['판단 모델', 'Gemini 검토'], ['평가 결과', '판정 반환']],
        result: '같은 문항을 한 번 더 평가합니다.',
      },
      {
        label: '도구 검색', icon: 'search', title: '도구 후보 정렬',
        note: '요청에 어울리는 도구를 찾습니다.',
        steps: [['요청 분석', '검색어 추출'], ['도구 검색', '후보 검색'], ['후보 정렬', '순위 결정']],
        result: '후보가 여러 개면 관련성이 높은 순서로 정렬합니다.',
      },
      {
        label: '저비용 태깅', icon: 'tag', title: 'Wiz로 태그 분류',
        note: '사용자가 정한 분류표를 따릅니다.',
        steps: [['태그 기준', '분류표 확인'], ['모델 선택', 'Wiz 판단'], ['분류 결과', '태그 부여']],
        result: '분류표에서 요청에 맞는 태그를 고릅니다.',
      },
    ],
  },
  sxc: {
    group: 'sxc-view', legend: '살펴볼 검증 단계',
    choices: [
      {
        label: '모델 생성', icon: 'layers', title: '하나의 명세, 네 모델',
        note: '같은 업무 규칙을 네 가지 방식으로 표현합니다.',
        steps: [['명세 준비', '규칙 정의'], ['모델 변환', '모델 생성'], ['공통 조건', '입력 고정']],
        result: 'PostgreSQL, SHACL, OWL, Cube Core의 예시입니다.',
      },
      {
        label: '결과 대조', icon: 'balance', title: '기준 SQL과 비교',
        note: '같은 데이터에 다른 해석이 있는지 살핍니다.',
        steps: [['비교 준비', '데이터 준비'], ['기준 SQL', '결과 비교'], ['차이 추적', '차이 확인']],
        result: '서로 다른 결과가 나온 지점을 추적합니다.',
      },
      {
        label: '리포트', icon: 'report', title: '검증 범위 표시',
        note: '실행한 검사와 미확인 항목을 구분합니다.',
        steps: [['검사 조건', '가정 확인'], ['확인 범위', '판정 구분'], ['리포트', '근거 기록']],
        result: '확인하지 않은 범위에는 not_proven을 표시합니다.',
      },
    ],
  },
  spg: {
    group: 'pg', legend: '데이터베이스 시연 모드',
    choices: [
      {
        label: '값 바인딩', icon: 'database', title: '쿼리와 입력값 분리',
        note: '입력값이 달라져도 SQL 문장은 일정합니다.',
        steps: [['쿼리', '조회 형식'], ['매개변수', '입력값'], ['조회 결과', '결과 확인']],
        result: '상세 예시에서 입력값을 바꿔 조회 결과를 비교할 수 있습니다.',
      },
      {
        label: 'PQC 검토', icon: 'shield', title: '암호 전환 점검',
        note: '네 가지 구성 예시로 확인할 항목을 살펴봅니다.',
        steps: [['구성 확인', '설정 기록'], ['검증 자료', '근거 확인'], ['운영 조건', '검토 메모']],
        result: '상세 예시에서 구성별 점검 항목을 선택할 수 있습니다.',
      },
    ],
  },
  spgt: {
    group: 'spgt-view', legend: '제조 이력 추적 예시',
    choices: [
      {
        label: '회수 범위', icon: 'flow', title: '어디까지 출하됐을까?',
        note: '분할 전 원료 로트로 완제품을 찾는 예시입니다.',
        steps: [['원료 로트', 'SPLIT'], ['완제품', '2개'], ['출하처', 'CUST-A']],
        result: '1개는 이미 출하됐고, 공장에 남은 1개만 보류할 수 있습니다.',
      },
      {
        label: '출하 시점', icon: 'clock', title: '출하할 때도 이 부품이 있었을까?',
        note: '오전 10시, 출하와 동시에 부품을 뗀 경우입니다.',
        steps: [['출하 직전', '장착'], ['10시 정각', '탈거'], ['현재', '미장착']],
        result: '과거 사용 이력은 남고, 출하 시점의 부품 목록에서는 빠집니다.',
      },
      {
        label: '재전송', icon: 'sync', title: '같은 측정 ID를 또 받았다면?',
        note: '같은 시각에 측정한 온도가 세 번 도착한 예시입니다.',
        steps: [['최초 24°C', '저장'], ['다시 24°C', '중복 확인'], ['다시 28°C', '충돌 격리']],
        result: '저장한 24°C를 유지하고 28°C는 따로 보관합니다.',
      },
    ],
  },
  sbqa: {
    group: 'sbqa-view', legend: '바코드 품질 보증과 복구 예시',
    choices: [
      {
        label: '인쇄 전 게이트', icon: 'shield', title: '1.5-dot이나 SST 4 조합이라면?',
        note: '203 dpi(8 dpmm) 헤드에서 소수 도트와 GS1 SST 4를 검사합니다.',
        steps: [['1.5-dot', '출력 차단'], ['8 dpmm SST 4', '300 dpi 권고'], ['3-dot SVG', '이중 통과']],
        result: '물리 헤드 정수 도트와 10X Quiet Zone이 맞을 때만 SHA-256으로 봉인합니다.',
      },
      {
        label: '열화 복구', icon: 'scan', title: '잉크 번짐과 4° 기울기가 있다면?',
        note: '13종 열화 시나리오에서 Naive와 T-거리·15라인 각도 팬을 비교합니다.',
        steps: [['잉크 번짐', 'T-거리 복구'], ['회전·글레어', '15라인 팬'], ['13종 시험', '오판독 0건']],
        result: '선명한 프레임에는 블러 게이트로 디블러를 막고, 오판독 없이 판독합니다.',
      },
      {
        label: '입력 보호', icon: 'term', title: '한글 IME나 0x1D가 끼어들면?',
        note: 'Web Serial 청크 분할과 2벌식 한글 IME 입력을 동시에 검증합니다.',
        steps: [['0x1D 청크', '조기 절단 방지'], ['한글 IME', '스캔코드 복원'], ['GS1 파서', 'AI·Mod-10']],
        result: '0x1D 구분자와 선행 0을 보존해 원시 GS1·시리얼 데이터를 그대로 넘깁니다.',
      },
    ],
  },
  svb6: {
    group: 'svb6-view', legend: '합성 VB6 예제로 살펴보는 복원과 검증',
    choices: [
      {
        label: 'P-Code', icon: 'code', title: '함수에 어떤 값이 남아 있을까?',
        note: '합성 P-Code 예제에서 수량을 다루는 코드를 찾습니다.',
        steps: [['모듈', 'Calculator'], ['프로시저', 'Quantity'], ['대입 값', '42']],
        result: '복원한 코드에서 var_14 = 42를 확인할 수 있습니다.',
      },
      {
        label: 'Native', icon: 'search', title: '본문을 복원하지 못했다면?',
        note: '합성 Native 예제에는 본문이 비어 있는 프로시저가 있습니다.',
        steps: [['분석 형식', 'Native'], ['빈 본문', '1곳'], ['검토 표시', 'empty-body']],
        result: '빈 본문의 위치를 기록해 이관 전에 검토할 수 있게 합니다.',
      },
      {
        label: '파일 검증', icon: 'scan', title: '결과를 한 줄 고쳤다면?',
        note: '저장한 검토본에 주석을 한 줄 추가한 뒤 다시 검사합니다.',
        steps: [['첫 검사', '일치'], ['주석 추가', '1줄'], ['다시 검사', '불일치']],
        result: 'verify가 파일의 SHA-256 변경을 감지합니다.',
      },
    ],
  },
  sref: {
    group: 'sref-view', legend: '인용 경로를 살펴볼 자료',
    choices: [
      {
        label: '논문', icon: 'book', title: 'A-MEM과 노트 연결',
        note: '연구 아이디어가 쓰인 문장을 찾습니다.',
        steps: [['자료 선택', 'A-MEM'], ['설계 주제', '노트 연결'], ['출처 확인', '인용 문장']],
        result: 'Agentic Vault의 설계 근거로 이어집니다.',
      },
      {
        label: '오픈소스', icon: 'branch', title: 'SHACL 테스트 모음',
        note: '공개 시험 사례가 쓰인 곳을 살핍니다.',
        steps: [['공개 자료', 'W3C'], ['테스트 모음', '공개 예제'], ['인용 추적', '참조 위치']],
        result: 'Semantic Crosscheck의 참조 기록을 보여 줍니다.',
      },
      {
        label: '공식 자료', icon: 'doc', title: 'Decisions API',
        note: '공식 문서를 공유하는 프로젝트를 찾습니다.',
        steps: [['공식 문서', '문서 선택'], ['참조 대상', '두 프로젝트'], ['근거 비교', '인용 비교']],
        result: 'Agentic Vault와 Decision Router가 인용한 자료입니다.',
      },
      {
        label: '보안 규격', icon: 'globe', title: 'Unicode UTS #39',
        note: '여러 프로젝트가 공유하는 표준입니다.',
        steps: [['공통 규격', '표준 선택'], ['참조 대상', '네 프로젝트'], ['인용 추적', '원문 대조']],
        result: '같은 규격을 각 프로젝트가 어떻게 인용했는지 봅니다.',
      },
      {
        label: 'EPCIS & CBV', icon: 'flow', title: 'GS1 EPCIS 2.0.1',
        note: '원료가 어떤 제품으로 바뀌었는지 기록하는 규격입니다.',
        steps: [['제조 규격', 'GS1'], ['변환 기록', '투입과 산출'], ['인용 추적', '구현 근거']],
        result: 'EPCIS & CBV의 사건 수집과 조회 기능을 설계할 때 참고한 규격입니다.',
      },
    ],
  },
  smv: {
    group: 'smv-format', legend: '미리 볼 시각화 형식',
    choices: [
      {
        label: '흐름도', icon: 'flow', title: 'Mermaid 흐름도',
        note: '처리 순서와 분기점을 한눈에 봅니다.',
        steps: [['구성 요소', '단계 나열'], ['연결 방식', '관계 연결'], ['결과 형식', '흐름도']],
        result: 'GitHub 문서에서 읽을 수 있는 흐름도 예시입니다.',
      },
      {
        label: 'SVG 차트', icon: 'chart', title: '벡터 차트',
        note: '숫자의 크기와 차이를 도형으로 표현합니다.',
        steps: [['데이터', '수치 입력'], ['표현 방식', '비율 계산'], ['결과 형식', 'SVG 출력']],
        result: '화면을 확대해도 차트의 선이 선명하게 유지됩니다.',
      },
      {
        label: '루프 GIF', icon: 'movie', title: '반복 재생 애니메이션',
        note: '시간에 따른 변화를 순서대로 보여 줍니다.',
        steps: [['작업 정의', '상태 정의'], ['화면 구성', '장면 생성'], ['결과 형식', 'GIF와 PNG']],
        result: '움직이는 예시와 함께 정지 화면을 제공합니다.',
      },
    ],
  },
  sbt: {
    group: 'sbt-case', legend: '예상 판정을 살펴볼 예시',
    choices: [
      {
        label: 'Bash 명령', icon: 'term', title: 'Bash 해석 확인',
        note: '백틱의 역할은 셸과 인용 문맥에 따라 달라집니다.',
        steps: [['실행 환경', '셸 확인'], ['명령 확인', '문맥 판독'], ['검사 결과', '실행 전 차단']],
        result: '백틱 안의 글자가 명령으로 실행될 수 있어 차단합니다.',
      },
      {
        label: '릴리스 노트', icon: 'doc', title: '릴리스 노트 검사',
        note: 'PowerShell이 바꿀 수 있는 코드 표기를 찾습니다.',
        steps: [['초안 작성', '게시 문구'], ['문구 확인', '백틱 위치'], ['검사 결과', '게시 전 차단']],
        result: '표기가 변할 수 있는 두 위치를 알려 줍니다.',
      },
      {
        label: '탭 출력', icon: 'indent', title: 'PowerShell 표기',
        note: '같은 기호가 다른 방식으로 해석되는 예시입니다.',
        steps: [['표기 방식', '문자 입력'], ['셸 문법', '의미 확인'], ['결과 확인', '출력 비교']],
        result: '공백과 탭이 다르게 보이는 위치를 확인합니다.',
      },
    ],
  },
  sw7: {
    group: 'sw7-rule', legend: '살펴볼 웹앱 개발 원칙',
    choices: [
      {
        label: 'JS', icon: 'code', title: 'JavaScript 모듈',
        note: '기능별로 코드를 나눕니다.',
        steps: [['시작', '진입점'], ['화면 표시', '화면 모듈'], ['공통 처리', '공통 함수']],
        result: '화면과 공통 함수가 맡는 일을 구분합니다.',
      },
      {
        label: 'CSS', icon: 'layers', title: 'CSS 구성',
        note: '색과 간격부터 화면 구성 요소까지 연결합니다.',
        steps: [['색과 간격', '토큰'], ['기본 표현', '기본 스타일'], ['화면 조합', '구성 요소']],
        result: '공통 값부터 화면별 표현까지 순서를 정합니다.',
      },
      {
        label: '라우팅', icon: 'route', title: '주소와 화면',
        note: '같은 주소로 같은 화면을 다시 엽니다.',
        steps: [['화면 주소', '주소 해석'], ['콘텐츠', '화면 선택'], ['방문 기록', '이력 복원']],
        result: '뒤로 가면 직전에 보던 화면으로 돌아갑니다.',
      },
      {
        label: '비동기', icon: 'sync', title: '응답 순서',
        note: '늦게 온 이전 응답을 구분합니다.',
        steps: [['데이터 요청', '요청 시작'], ['응답 비교', '순서 확인'], ['화면 표시', '최신 결과']],
        result: '가장 최근에 요청한 내용을 화면에 표시합니다.',
      },
      {
        label: '클래스', icon: 'blocks', title: '역할 분리',
        note: '화면 표시와 데이터 처리를 나눕니다.',
        steps: [['입력과 표시', '화면'], ['데이터 처리', '서비스'], ['재사용', '공통 기능']],
        result: '각 역할의 입력과 출력을 따로 확인할 수 있습니다.',
      },
      {
        label: '배포', icon: 'upload', title: '배포 버전 전환',
        note: '작성 중인 내용을 보호하며 새 버전을 엽니다.',
        steps: [['새 버전', '변경 감지'], ['작성 중인 글', '초안 보호'], ['버전 전환', '다음 이동']],
        result: '안전한 이동 시점에 새 문서를 불러옵니다.',
      },
      {
        label: '설치형', icon: 'phone', title: '설치형 웹앱',
        note: '설치와 재방문의 흐름을 확인합니다.',
        steps: [['환경 확인', '설치 조건'], ['앱 시작', '화면 실행'], ['재방문', '다시 열기']],
        result: 'PWA로 제공할 때 적용하는 추가 원칙입니다.',
      },
    ],
  },
  sctt: {
    group: 'tray-view', legend: '트레이 도우미의 동작 선택',
    choices: [
      {
        label: '창 닫기', icon: 'window', title: '닫기 요청 감지',
        note: '창을 닫을 때 실행 중인 작업을 보존합니다.',
        steps: [['닫기 동작', '요청 감지'], ['창 상태', '창 숨김'], ['작업 상태', '세션 유지']],
        result: '창을 숨긴 뒤에도 기존 세션이 이어집니다.',
      },
      {
        label: '트레이 보관', icon: 'tray', title: '트레이에서 대기',
        note: '작업을 계속할 수 있게 세션을 유지합니다.',
        steps: [['브라우저', '창 숨김'], ['트레이', '아이콘 표시'], ['작업 상태', '복원 대기']],
        result: '트레이 아이콘에서 기존 창을 다시 열 수 있습니다.',
      },
      {
        label: '창 복원', icon: 'restore', title: '기존 창으로 복귀',
        note: '이전에 사용하던 세션과 다시 연결합니다.',
        steps: [['사용자 동작', '아이콘 선택'], ['브라우저', '창 복원'], ['작업 상태', '작업 재개']],
        result: '처음부터 다시 시작할 필요 없이 작업을 이어 갑니다.',
      },
    ],
  },
  snaver: {
    group: 'snaver-task', legend: '미리 볼 글쓰기 작업',
    choices: [
      {
        label: '초안 작성', icon: 'pen', title: '검색 질문에서 출발',
        note: '폭 90cm 현관, 신발장 문이 열릴까?',
        steps: [['독자 분석', '검색 의도'], ['글의 순서', '질문 구성'], ['작성 결과', '초안 작성']],
        result: '독자가 궁금해하는 질문을 제목과 본문에 연결합니다.',
      },
      {
        label: '문단 검토', icon: 'report', title: '주장과 근거 대조',
        note: '문을 닫았을 때 통로 폭은 64cm입니다.',
        steps: [['주장 검토', '수치 확인'], ['근거 대조', '조건 확인'], ['원고 수정', '표현 수정']],
        result: '치수를 측정한 조건을 문장에 함께 표시합니다.',
      },
      {
        label: '인용 분석', icon: 'chart', title: '같은 인용, 다른 비율',
        note: '유효 관측 2/8 = 25% · 답변 표시 2/5 = 40%',
        steps: [['유효 표본', '관측 8건'], ['AI 답변', '답변 5건'], ['인용 횟수', '인용 2건']],
        result: '어떤 관측을 분모로 썼는지 함께 보여 주는 예시입니다.',
      },
    ],
  },
};
