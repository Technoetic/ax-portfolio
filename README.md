# AX 엔지니어 전문준 · 포트폴리오

산업 현장에서 AI가 제안할 범위와 사람이 확정할 조건을 나누는 일을 소개하는 웹 포트폴리오입니다. 변압기 견적 사례, 빌딩 자동제어 11년의 현장 경험, 직접 만들어 공개한 도구 14종을 담았습니다. AX(AI 전환)는 AI로 업무 방식을 바꾸는 일을 뜻합니다.

[포트폴리오](https://technoetic.github.io/ax-portfolio/) · [이력서](https://technoetic.github.io/ax-portfolio/cv.html) · [PDF](https://technoetic.github.io/ax-portfolio/jeon-munjun-portfolio.pdf)

## 어디부터 볼까요

| 궁금한 것 | 여는 화면 |
| --- | --- |
| 어떤 일을 했는지 | [현장 경험](https://technoetic.github.io/ax-portfolio/#s3), [이력 요약](https://technoetic.github.io/ax-portfolio/#scv), [변압기 견적 사례](https://technoetic.github.io/ax-portfolio/#sdhis) |
| 불량 원료가 어느 제품에 들어갔는지 찾는 방법 | [EPCIS & CBV](https://technoetic.github.io/ax-portfolio/#spgt) |
| 바코드가 한 번에 읽히지 않는 원인 | [BarcodeQA](https://technoetic.github.io/ax-portfolio/#sbqa) |
| 소스가 사라진 VB6 프로그램을 옮기는 방법 | [VB6 Recovery](https://technoetic.github.io/ax-portfolio/#svb6) |
| AI가 재고 0개와 조회 결과 없음을 어떻게 구분할까 | [CLI Kit](https://technoetic.github.io/ax-portfolio/#scli) |
| 개발 도구 11종 | [개발 도구 목록](https://technoetic.github.io/ax-portfolio/#stools) |
| 연락 방법 | [연락](https://technoetic.github.io/ax-portfolio/#s8) |

본편은 13장이고, 개발 도구 11종의 설명은 부록에 있습니다. 목록에서 이름을 누르면 부록이 열립니다.

## 화면을 넘기는 방법

- `→`와 `←`는 다음 장과 이전 장을 엽니다.
- `Space`와 `PageDown`은 화면보다 긴 장을 끝까지 읽어 내려간 다음에 다음 장을 엽니다. `Shift`+`Space`와 `PageUp`은 거꾸로 움직입니다.
- `Home`과 `End`는 첫 장과 마지막 장을 엽니다. 부록에서는 부록 안에서만 움직입니다.
- 휴대폰(760px 이하)에서는 독립 모바일 포트폴리오로 연결됩니다. 화면 하단의 홈·프로젝트·도구·프로필 탭, 대표 작업의 네이티브 좌우 스와이프, 검색 가능한 도구 목록 및 모바일 상세 페이지를 사용합니다.
- 화면 폭 761~1050px의 태블릿에서는 발표 자료를 한 문서로 이어 읽습니다. 모바일 메뉴 하단의 **발표 자료 원본**(`?view=reading`)에서도 기존 자료와 시연을 모두 열 수 있습니다.
- 장마다 주소가 따로 있습니다. 브라우저 주소창의 `#` 주소로 지금 보는 장을 바로 공유할 수 있습니다. 예전에 쓰던 `#s4`, `#s5`, `#spr`, `#sw6` 주소도 해당 도구의 설명으로 이어집니다.

움직임을 줄이도록 설정한 기기에서는 애니메이션을 재생하지 않습니다. JavaScript가 꺼져 있으면 전체 내용이 한 문서로 나옵니다.

## 앱으로 설치하기 (PWA)

- Windows의 Chrome·Edge: 주소창에서 앱 설치 메뉴를 선택합니다.
- iPhone: Safari에서 공유 → 홈 화면에 추가를 선택합니다.
- Android: Chrome 메뉴에서 홈 화면에 추가 또는 앱 설치를 선택합니다.

첫 온라인 방문 뒤 서비스 워커가 전체 공개 화면·이미지·PDF의 검증된 복사본을 저장하면 연결 없이도 포트폴리오와 이력서를 읽을 수 있습니다. 외부 사이트와 외부 웹폰트는 저장하지 않으며, 오프라인에는 마지막으로 완성된 판이 나타납니다. 온라인에서는 최신 화면과 버전을 확인합니다. 새 오프라인 판은 모든 이전 앱 탭을 닫은 뒤 활성화될 수 있습니다. 저장공간 삭제나 접근 제한이 있으면 다시 연결해 주세요. 같은 도메인의 Reference Atlas 캐시에는 손대지 않습니다.

## 숫자를 읽는 방법

- 도구 이름 옆의 ‘최신 릴리스’는 언제나 그 저장소의 가장 새 릴리스로 연결됩니다.
- 시험 건수에는 센 버전과 날짜가 붙습니다. 새 릴리스가 나와도 그 문장은 적힌 버전의 기록입니다.
- 시험 건수와 저장소 수 같은 집계는 [`assets/metrics.json`](assets/metrics.json)에서 가져옵니다. 도구 설명의 일부 숫자는 원본 문장에 직접 적습니다.
- 저장소 수, 릴리스 버전, 인용 집계, 근거 링크는 매일 한 번 공개 자료와 비교하고, 달라지면 이슈로 알립니다. 시험 건수, 블로그 글 수, 활동 차트, 도구 수는 자동으로 비교하지 않습니다. 자세한 기준은 [공개 수치 갱신](docs/public-metrics.md)에 있습니다.

## 견적 화면의 금액

견적 사례와 [공개 예시 화면](https://technoetic.github.io/dh-instantquote/)의 금액과 납기는 준비된 샘플이며, 화면은 AI를 부르지 않습니다. 예시 화면은 4주 위탁 프로젝트에 앞서 2026년 6월에 만들었습니다. 실제 업무에서 잰 소요 시간은 아직 없습니다. 재게 되면 [입력 방법](docs/quote-measurement.md)에 따라 `assets/quote-measurement.json`에 적고, 그때부터 화면에 나타납니다.

## 직접 실행하고 시험하기

Node.js 22 이상이 필요합니다. 설치할 패키지는 없습니다.

```sh
npm run build          # src/의 원본으로 index.html, cv.html, assets/dist/를 만듭니다
npm test               # 화면 내용, 주소, 배포 전환, PDF가 원본과 맞는지 봅니다
npm run audit:metrics  # 기록한 숫자를 공개 자료와 비교합니다
```

브라우저 시험은 1366×641 창에서 Space만 눌러 모든 장이 끝까지 읽히는지, 주소마다 맞는 장이 열리는지, 휴대폰과 태블릿 폭에서 넘치지 않는지 봅니다. GitHub에서는 실행기에 설치된 Chrome으로 매번 돌고, PC에서는 쓸 브라우저를 직접 정합니다.

```sh
node tests/browser/aside.mjs                       # Aside에서 시험합니다
npm run test:browser -- --browser "/usr/bin/chromium"   # 실행 파일의 위치를 적은 브라우저에서 시험합니다
```

만든 화면은 로컬 서버로 엽니다.

```sh
python -m http.server 8000 --bind 127.0.0.1
```

## 파일 구성

| 위치 | 내용 |
| --- | --- |
| `src/templates/` | 포트폴리오와 이력서의 원본입니다. 도구 설명은 `projects.mjs`, 도구 그림의 문구는 `project-maps.mjs`에 있습니다. |
| `src/css/`, `src/js/` | 화면 모양과 동작입니다. 장의 순서와 주소는 `src/js/shared/routes.js`에서 정합니다. |
| `scripts/` | 빌드, 수치 점검, PDF 만들기입니다. |
| `assets/metrics.json` | 화면에 나오는 숫자와 근거 링크입니다. |
| `tests/` | 자동 시험입니다. 브라우저 시험은 `tests/browser/`에 있습니다. |
| `docs/` | 수치 갱신 방법, [시험 건수 기록](docs/test-counts.md), [바뀐 기록](docs/changelog.md)입니다. |

`index.html`, `cv.html`, `mobile.html`, `version.json`, `pages-manifest.json`, `manifest.webmanifest`, `sw.js`, `sitemap.xml`, `assets/dist/`는 빌드가 만드는 파일이므로 직접 고치지 않습니다. 화면은 이 저장소의 스크립트만 실행합니다. HTML 안에 든 스크립트는 빌드가 해시를 계산해 보안 정책(CSP)에 적으므로, 만들어진 HTML에서 고치면 실행되지 않습니다.

## PDF와 배포

PDF는 `cv.html`을 A4 3쪽으로 인쇄한 파일입니다. [Aside](https://aside.com/) CLI가 필요하고, Windows에서는 브라우저를 켜는 스크립트의 위치를 `ASIDE_BOOTSTRAP`에 적습니다.

```powershell
$env:ASIDE_BOOTSTRAP = 'C:/tools/aside-up.ps1'
npm run refresh   # 화면과 PDF를 만들고, 공개된 옛 파일을 받아 두고, 시험합니다
```

`main`에 합치면 GitHub Pages에 바로 올라갑니다. 이미 화면을 열어 둔 방문자는 그 뒤에도 옛 파일을 요청하므로, 공개하기 전에 `npm run retain:assets`로 지금 공개된 파일을 `assets/dist/`에 받아 함께 커밋합니다. 빌드는 이 폴더를 비우기 때문에 반드시 마지막 빌드 다음에 실행합니다. `npm run refresh`는 이 순서를 지키고, GitHub에서 합치기 전에 도는 시험은 빠진 파일이 있으면 실패합니다.

열린 화면은 장을 넘길 때 새 버전이 있는지 확인하고, 쓰던 내용이 없을 때만 새 화면으로 바꿉니다.

## 바뀐 기록

- **2027-01-03:** 모바일 전용 독립 앱 레이아웃을 공개했습니다. 홈·프로젝트·도구·프로필과 별도 상세 구조, 스와이프 및 검색을 제공하며 PC 발표형 페이지, 경력 PDF, 기존 주소와 근거 기록을 유지합니다.
- **2027-01-02:** 휴대폰에 좌우 스와이프 카드와 세로 상세 읽기를 추가했습니다. 주요 실무 사례를 먼저 보여주며 기존 장 주소, PC 발표, 태블릿 연속 읽기, PWA·PDF를 유지합니다.
- **2027-01-02:** 웹 포트폴리오와 이력서를 홈 화면에 설치할 수 있게 만들고, 검증된 공개 파일을 오프라인에서 읽을 수 있게 했습니다. 기존 주소와 PDF는 유지합니다.
- **2026-12-31:** 팀 프로젝트 두 곳에 맡은 일을 적었습니다. S-DoT 대시보드와 썰매 경기 기록 분석의 저장소 README에 이미 공개한 역할을 화면, 이력서, PDF로 옮긴 것입니다.
- **2026-12-26:** 표지와 사례를 실제로 한 일인 변압기 견적 초안 작성 자동화부터 적었습니다. 견적 화면은 준비된 예시임을 화면과 이력서, PDF에 밝혔습니다. 본편을 13장으로 줄이고 현장 경험을 앞에 두었습니다. 도구마다 하는 일과 시험한 규모를 적고, 시험 건수에 센 버전과 날짜를 붙여 [로그에서 옮긴 기록](docs/test-counts.md)으로 이었습니다. 긴 장은 끝까지 읽은 뒤에 넘어가고, 태블릿과 휴대폰에서는 모든 장을 이어서 읽습니다. 화면은 이 저장소의 스크립트만 실행합니다.

이전 기록은 [바뀐 기록](docs/changelog.md)에 있습니다.

## 라이선스

저장소의 코드는 [MIT License](LICENSE)를 따릅니다.
