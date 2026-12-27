// Each row contains the picker label, symbol, title, example, three steps and outcome.
// A step has a name and a value. The value is something from the example itself.
// Keep the order aligned with the numbered detailed examples in the deck.
export const maps = {
  sdr: {
    group: 'sdr-route', legend: '살펴볼 라우팅 경로',
    choices: [
      {
        label: '작업 판단', icon: 'split', title: '판단 모델(Jev)로 작업 분류',
        note: '예·아니요, 선택, 점수로 답하는 판단 모델입니다.',
        steps: [['요청', '안내문 초안 작성'], ['보내는 내용', 'draft or rewrite'], ['분류하는 모델', 'Jev']],
        result: '작업의 종류를 정해 개발 도구로 돌려보냅니다.',
      },
      {
        label: '정밀 재평가', icon: 'scan', title: '다른 모델(Gemini)로 재평가',
        note: '첫 판단이 기준에 미달한 경우입니다.',
        steps: [['Jev의 확신', '0.8 미만'], ['다시 묻는 모델', 'Gemini'], ['묻는 횟수', '1회']],
        result: '같은 문항을 한 번 더 평가합니다.',
      },
      {
        label: '도구 검색', icon: 'search', title: '도구 후보 정렬',
        note: '요청에 어울리는 도구를 찾습니다.',
        steps: [['요청', '오전 회의 조회'], ['찾은 후보', '일정 도구'], ['정렬 기준', '요청과의 관련도']],
        result: '후보가 여러 개면 관련성이 높은 순서로 정렬합니다.',
      },
      {
        label: '태그 붙이기', icon: 'tag', title: '분류 모델(Wiz)로 태그 붙이기',
        note: '사용자가 정한 분류표를 따릅니다.',
        steps: [['보내는 글', '배송 문의'], ['태그 후보', '사용자의 분류표'], ['고르는 모델', 'Wiz']],
        result: '분류표에서 요청에 맞는 태그를 고릅니다.',
      },
    ],
  },
  sxc: {
    group: 'sxc-view', legend: '살펴볼 검증 단계',
    choices: [
      {
        label: '규칙 옮기기', icon: 'layers', title: '업무 규칙 하나, 계산 방식 넷',
        note: '같은 업무 규칙을 네 가지 방식으로 표현합니다.',
        steps: [['규칙 파일', 'crosscheck.toml'], ['계산 방식', '네 가지'], ['입력 데이터', '모두 같음']],
        result: '같은 규칙을 PostgreSQL, SHACL, OWL, Cube Core로 옮겨 계산합니다.',
      },
      {
        label: '결과 대조', icon: 'balance', title: '기준 SQL과 비교',
        note: '같은 데이터에 다른 해석이 있는지 살핍니다.',
        steps: [['비교 기준', '사람이 쓴 SQL'], ['비교 대상', 'Cube Core 조회'], ['판정', '일치·불일치']],
        result: '서로 다른 결과가 나온 지점을 추적합니다.',
      },
      {
        label: '리포트', icon: 'report', title: '검증 범위 표시',
        note: '실행한 검사와 미확인 항목을 구분합니다.',
        steps: [['교차 검사', 'V1–V5'], ['검사 결과', '일치·불일치'], ['증명 못 한 범위', 'not_proven']],
        result: '통과해도 증명하지 못한 범위는 not_proven으로 적습니다.',
      },
    ],
  },
  spg: {
    group: 'pg', legend: '데이터베이스 시연 모드',
    choices: [
      {
        label: '값 바인딩', icon: 'database', title: '쿼리와 입력값 분리',
        note: '입력값이 달라져도 SQL 문장은 일정합니다.',
        steps: [['SQL 문장', 'WHERE email = $1'], ['따로 보내는 값', 'min@example.org'], ['예시 조회 결과', '1행']],
        result: '상세 예시에서 입력값을 바꿔 조회 결과를 비교할 수 있습니다.',
      },
      {
        label: 'PQC 검토', icon: 'shield', title: '암호 전환 점검',
        note: '양자컴퓨터에 대비한 암호(PQC)의 구성 예시 네 가지입니다.',
        steps: [['첫 예시', '하이브리드 TLS'], ['예시 구성', '모두 네 가지'], ['점검 항목', '39·42–46번']],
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
        steps: [['원료 로트', '로트 A'], ['완제품', '2개'], ['출하처', '고객사 A']],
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
    group: 'sbqa-view', legend: 'BarcodeQA에서 바코드 품질을 확인하는 세 단계',
    choices: [
      {
        label: '인쇄 전 승인', icon: 'shield', title: '원문과 라벨이 정말 같은가?',
        note: '인쇄하기 전에 선의 굵기와 여백, GS1 규격의 항목을 검사합니다.',
        steps: [['시험 요청', '311건'], ['인쇄 승인', '296건'], ['인쇄 거부', '15건']],
        result: '검증을 통과한 라벨로만 프린터 명령을 만듭니다. 거부한 요청은 파일을 남기지 않습니다.',
      },
      {
        label: '사진 판독', icon: 'scan', title: '카메라에 라벨이 두 장 잡힌다면?',
        note: '합성 이미지로 라벨이 한 장일 때와 두 장일 때를 시험했습니다.',
        steps: [['라벨 한 장', '32장 일치'], ['라벨 두 장', '8장 보류'], ['손상 시험', '{{measured.mes-barcode-bqa.degradations}}가지 방법']],
        result: '라벨이 둘 이상이면 판정을 보류합니다. 현장 카메라의 성능은 따로 재야 합니다.',
      },
      {
        label: '첫 판독과 저장', icon: 'term', title: '두 번째에 읽었으면 첫 판독 성공인가?',
        note: '한 작업 안에서도 스캐너를 누른 횟수와 저장 확인을 따로 기록합니다.',
        steps: [['첫 시도', '못 읽음'], ['재시도', '원문 일치'], ['MES 저장', 'MES가 확인']],
        result: '재시도가 성공해도 첫 시도의 실패는 남습니다. 저장은 MES가 확인해야 성공으로 셉니다.',
      },
    ],
  },
  svb6: {
    group: 'svb6-view', legend: '합성 VB6 예제로 살펴보는 복원과 검증',
    choices: [
      {
        label: 'P-Code(중간 코드)', icon: 'code', title: '함수에 어떤 값이 남아 있을까?',
        note: '합성 P-Code 예제에서 수량을 다루는 코드를 찾습니다.',
        steps: [['모듈', 'Calculator'], ['함수', 'Quantity'], ['대입 값', '42']],
        result: '복원한 코드에서 var_14 = 42를 볼 수 있습니다. 원래 변수 이름은 알 수 없습니다.',
      },
      {
        label: '네이티브(기계어)', icon: 'search', title: '본문을 복원하지 못했다면?',
        note: '합성 네이티브 예제에는 본문이 비어 있는 함수가 있습니다.',
        steps: [['분석 형식', '네이티브'], ['빈 본문', '1곳'], ['검토 표시', 'empty-body']],
        result: '빈 본문의 위치를 기록해 이관 전에 검토할 수 있게 합니다.',
      },
      {
        label: '파일 검증', icon: 'scan', title: '결과를 한 줄 고쳤다면?',
        note: '저장한 검토본에 주석을 한 줄 추가한 뒤 다시 검사합니다.',
        steps: [['첫 검사', '일치'], ['주석 추가', '1줄'], ['다시 검사', '불일치']],
        result: '검증 명령(verify)이 파일이 바뀐 것을 찾아 알립니다.',
      },
    ],
  },
  scli: {
    group: 'scli-view', legend: '재고 조회 결과에 따라 달라지는 답변',
    choices: [
      {
        label: '재고 20개', icon: 'blocks', title: '재고가 몇 개 남았나요?',
        note: '요청한 품목과 단위, 자료 기준일이 모두 맞습니다.',
        steps: [['품목', '부품 A'], ['조회 결과', '1건'], ['재고', '20개']],
        result: '“이십 개입니다.” 확인한 수량에 단위를 붙여 읽습니다.',
      },
      {
        label: '재고 0개', icon: 'scan', title: '한 개도 남지 않았다면?',
        note: '부품 A의 재고 기록에 수량이 0으로 적혀 있습니다.',
        steps: [['품목', '부품 A'], ['조회 결과', '1건'], ['재고', '0개']],
        result: '“영 개입니다.” 기록에 적힌 0도 유효한 수량입니다.',
      },
      {
        label: '결과 없음', icon: 'search', title: '조회된 기록이 없다면?',
        note: '같은 질문이라도 조회 결과가 0건이면 수량을 알 수 없습니다.',
        steps: [['품목', '부품 A'], ['조회 결과', '0건'], ['재고', '미확인']],
        result: '재고를 확인할 수 없어 수량을 말하지 않습니다.',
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
        note: 'SHACL은 그래프 데이터를 검사하는 표준입니다.',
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
        note: '제품이 거친 사건을 기록하고 조회하는 규격입니다.',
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
        steps: [['쓰는 글', 'Markdown'], ['적는 것', '단계와 분기'], ['GitHub 화면', '흐름도']],
        result: 'GitHub 문서에서 읽을 수 있는 흐름도 예시입니다.',
      },
      {
        label: 'SVG 차트', icon: 'chart', title: '벡터 차트',
        note: '숫자의 크기와 차이를 도형으로 표현합니다.',
        steps: [['그리는 도구', 'Python'], ['차트와 도식', '{{measured.md-viz.pictureTypes}}가지'], ['결과 파일', 'SVG']],
        result: '화면을 확대해도 차트의 선이 선명하게 유지됩니다.',
      },
      {
        label: '반복 재생 GIF', icon: 'movie', title: '단계별 변화를 보여 주는 GIF',
        note: '시간에 따른 변화를 순서대로 보여 줍니다.',
        steps: [['화면', '여러 장'], ['움직이는 그림', 'GIF89a'], ['정지 화면', 'PNG']],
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
        steps: [['큰따옴표 안의 글', '`x`'], ['Bash의 해석', '명령 x 실행'], ['훅의 판정', '실행 전 차단']],
        result: '백틱 안의 글자가 명령으로 실행될 수 있어 차단합니다.',
      },
      {
        label: '릴리스 노트', icon: 'doc', title: '릴리스 노트 검사',
        note: 'PowerShell이 바꿀 수 있는 코드 표기를 찾습니다.',
        steps: [['쓴 글', 'probe `x` text'], ['게시될 글', 'probe x text'], ['훅의 판정', '게시 전 차단']],
        result: '표기가 변할 수 있는 두 위치를 알려 줍니다.',
      },
      {
        label: '탭 출력', icon: 'indent', title: 'PowerShell 표기',
        note: '같은 기호가 다른 방식으로 해석되는 예시입니다.',
        steps: [['쓴 글', 'a`tb'], ['PowerShell의 해석', '탭 문자'], ['훅의 판정', '통과']],
        result: '뜻이 분명한 탭 표기라서 막지 않습니다.',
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
        note: '마지막 창을 닫아도 실행 중인 작업을 보존합니다.',
        steps: [['누른 단추', '마지막 창의 ×'], ['브라우저 창', '숨김'], ['자동화', '계속 실행']],
        result: '창을 숨긴 뒤에도 기존 세션이 이어집니다.',
      },
      {
        label: '트레이 보관', icon: 'tray', title: '트레이에서 대기',
        note: '작업을 계속할 수 있게 세션을 유지합니다.',
        steps: [['브라우저 창', '보이지 않음'], ['트레이', '아이콘'], ['aside-repl', '연결 유지']],
        result: '트레이 아이콘에서 기존 창을 다시 열 수 있습니다.',
      },
      {
        label: '창 복원', icon: 'restore', title: '기존 창으로 복귀',
        note: '숨겨 둔 창을 그대로 다시 보여 줍니다.',
        steps: [['누른 곳', '트레이 아이콘'], ['다시 보이는 창', '숨겼던 창'], ['자동화', '계속 실행']],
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
        steps: [['글감', '폭 90cm 현관'], ['독자의 질문', '문이 열릴까?'], ['질문이 들어갈 곳', '제목과 첫 문장']],
        result: '독자가 궁금해하는 질문을 제목과 본문에 연결합니다.',
      },
      {
        label: '문단 검토', icon: 'report', title: '주장과 근거 대조',
        note: '문을 닫았을 때 통로 폭은 64cm입니다.',
        steps: [['고치기 전', '공간이 넉넉합니다'], ['글쓴이가 잰 값', '64cm'], ['함께 적을 조건', '문을 닫았을 때']],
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
