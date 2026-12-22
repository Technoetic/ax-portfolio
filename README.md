# AX 엔지니어 전문준 · 포트폴리오

산업 현장에서 시스템이 산출할 범위와 사람이 결정할 조건을 어떻게 나누는지 소개합니다. 빌딩 자동제어 11년의 경험, 변압기 견적 자동화 PoC, 데이터 모델 교차 검증과 설계 근거를 담았습니다.

[포트폴리오](https://technoetic.github.io/ax-portfolio/) · [이력서](https://technoetic.github.io/ax-portfolio/cv.html) · [PDF](https://technoetic.github.io/ax-portfolio/jeon-munjun-portfolio.pdf)

## 구성

- `src/templates/` — `index.html`(22개 섹션 덱)과 `cv.html`(웹 이력서) 원본 템플릿
- `src/css/` — 디자인 토큰(`tokens.css`), 기본 스타일(`base.css`), 컴포넌트(`components.css`, `reference-atlas-slide.css`), 이력서 레이어(`cv-*.css`)
- `src/js/` — 책임별 ES 모듈(`main.js`, `cv-main.js`, `DeckScreen`, `CvScreen`, `VersionService`, `EntryService`, `AmbientVisuals`, `ActivityCharts`, 공통 유틸리티)
- `scripts/build.mjs` — 외부 빌드 의존성 없이 내용 해시 정적 자산(`assets/dist/*`), `index.html`, `cv.html`, `version.json`, `pages-manifest.json` 생성
- `cv.html`, `jeon-munjun-portfolio.pdf` — 웹 이력서와 검색·북마크·태그를 갖춘 A4 3쪽 PDF
- `assets/metrics.json` — 공개 수치·릴리스 버전의 출처와 항목별 확인일(`asOf`)
- [실측치 입력 방법](docs/quote-measurement.md)과 [공개 수치 갱신 방법](docs/public-metrics.md)

## 프로젝트 소개 화면

프로젝트 13개의 소개 문구, 대표 지표 3개와 핵심 기능 3개는 `src/templates/projects.mjs`에서 관리합니다. `scripts/project-intro.mjs`가 빌드할 때 같은 정보 순서와 링크 형식을 적용하고 `src/css/project-layout.css`가 화면 크기에 따라 배치합니다. 에이전틱 볼트의 무테 캔버스를 기준으로 다른 12개 프로젝트의 선택 아이콘, 연결선, 입체 그림과 세 단계 결과를 맞췄습니다.

`src/templates/project-maps.mjs`에서 42개 항목의 문구와 단계를 관리합니다. `scripts/project-maps.mjs`와 `scripts/project-map-art.mjs`는 빌드 시 각 항목을 HTML과 SVG로 만듭니다. 상단에서 항목을 선택하고 ‘상세 예시’를 열면 `index.template.html`에 있는 같은 항목의 예제, 근거 링크와 입력 폼을 사용할 수 있습니다. `Tab`으로 상세 예시로 이동하고 `Enter`로 열거나 닫습니다. EPCIS & CBV, BarcodeQA, VB6 Recovery, 네이버 블로그에서는 그림과 제목을 유지한 채 세 단계 설명과 상세 예시를 전환합니다. `상세 예시 닫기`를 선택하면 같은 작업의 설명이 다시 나타납니다.

릴리스 배지는 공개 버전을 표시하고 검증 문구와 링크는 시험한 버전을 따로 가리킵니다. Reference Atlas는 대장 기준일을 표시합니다. 세로 공간이 부족한 모바일에서는 고정 탐색 막대와 겹치지 않도록 소개 직후에 외부 링크를 배치합니다.

## 사례와 탐색

목차, 슬라이드 점, 이전/다음 버튼, 키보드 `←` `→` / `Space` / `PageUp` / `PageDown` / `Home` / `End`, 마우스 휠로 이동합니다. 화면 폭이 760px 이하이면 22개 장을 한 문서처럼 세로로 읽을 수 있습니다. 스크롤 위치에 맞춰 목차와 주소가 바뀌며, 하단 링크 복사를 누르면 현재 장의 주소만 복사합니다. 각 섹션은 고유한 해시 주소(표지 `#s0`, 백틱 검사 훅 `#sbt` 등)로 공유하고 새로고침·뒤로 가기로 복원할 수 있습니다. 은퇴한 이전 섹션 주소(`#s4`, `#s5`)는 `#sav`로, `reference-atlas.html`은 `index.html#sref`로 자동 연결됩니다.

각 HTML 문서는 빌드 식별자(`<meta name="app-build-id">`)를 내장하고 `version.json`(`cache: 'no-store'`)과 동일성(`serverBuild !== loadedBuild`)으로 배포 변경을 확인합니다. 이미 열린 탭에서 새 배포가 감지되면 강제 새로고침 대신 다음 안전한 화면 이동에서 대상 URL을 전체 문서로 자동 로드합니다.

첫 화면에서 Reference Atlas와 BarcodeQA를 비롯한 여섯 프로젝트의 관계를 보여 줍니다. 캔버스가 지원되지 않아도 SVG 지도와 일곱 개의 링크가 동작합니다. JavaScript가 비활성화되면 전체 문서를 세로로 읽을 수 있고, `prefers-reduced-motion` 설정을 존중합니다.

[EPCIS & CBV](https://technoetic.github.io/ax-portfolio/#spgt)의 [CBV 어휘 실습](https://github.com/Technoetic/EPCIS-CBV/releases/download/v0.5.0/epcis-cbv-v0.5.0.html)에서 업무 단계와 상태를 구분합니다. 출하 이력 실습에서는 합성 데이터로 원료 한 로트가 쓰인 완제품과 출하처를 찾습니다. ‘출하 시점’의 상세 예시에서는 부품을 뗀 시각에 따라 출하품의 구성이 어떻게 달라지는지 확인합니다. ‘재전송’에서는 같은 측정 ID로 다른 값이 들어온 상황을 다룹니다. [저장소](https://github.com/Technoetic/EPCIS-CBV) · [검증 기록](https://github.com/Technoetic/EPCIS-CBV/actions/runs/49781784465) · [제조 이력 추적 출처](https://technoetic.github.io/reference-atlas/?view=sources&plugin=epcis)

[BarcodeQA](https://technoetic.github.io/ax-portfolio/#sbqa)는 인쇄 전 라벨의 형식·원문을 검증하고, 오프라인 사진 판독과 첫 시도·재시도·MES 저장을 구분합니다. 기본 합성 손상 시험 1,170장 중 981장이 일치했습니다. 이 수치는 현장 성능이나 실물 등급이 아닙니다. [저장소](https://github.com/Technoetic/bqa) · [v0.2.1](https://github.com/Technoetic/bqa/releases/tag/v0.2.1) · [참고자료](https://technoetic.github.io/reference-atlas/?view=sources&plugin=bqa) · [웹 이력서](https://technoetic.github.io/ax-portfolio/cv.html#mes-barcode-bqa)

[VB6 Recovery](https://technoetic.github.io/ax-portfolio/#svb6)에서 공개 합성 예제로 VB6 이관 검토 과정을 살펴봅니다. P-Code에서 읽은 `var_14 = 42`, Native에서 복원되지 않은 빈 본문, 검토 파일 변경 시의 해시 불일치를 비교합니다. ‘상세 예시 보기’에서 각 검증 코드를 확인할 수 있습니다. 직접 분석하려면 [Windows x64용 ZIP](https://github.com/Technoetic/vb6-recovery/releases/tag/v0.1.0)을 풀고 분석 권한이 있는 파일을 `Recover.cmd`에 끌어다 놓습니다. [검토 가이드](https://github.com/Technoetic/vb6-recovery/blob/642f4b58931fa7a4ab41e39e960a213153efe611/docs/recovery-28.md) · [이력서](https://technoetic.github.io/ax-portfolio/cv.html#vb6-recovery)

[견적 사례](https://technoetic.github.io/ax-portfolio/#sdhis)에서 데이터센터·지하주차장·해상용을 선택하면 각 사양의 샘플 금액과 표준·긴급 납기를 비교할 수 있습니다. 2026-12-12에 [공개 데모](https://technoetic.github.io/dh-instantquote/)에서 세 가지 문의를 실행하고 [해당 버전의 원본 값](https://github.com/Technoetic/dh-instantquote/blob/dc9c34b3548009b5b1b58b15d0a58002395450ee/src/lib/data/rfqPresets.ts#L24-L150)을 대조했습니다. 현장 소요 시간은 `assets/quote-measurement.json`에 측정값을 채운 뒤에만 표시됩니다.

## 로컬 빌드와 검증

Node.js 22 이상을 사용하며 런타임·빌드 외부 패키지 의존성이 없습니다.

```sh
npm run build
npm test
python -m http.server 8000 --bind 127.0.0.1
```

`npm test`와 GitHub Actions(`verify.yml`)는 빌드 산출물 동기화, `assets/dist/` 보유 빌드 세대 상한(`<= 2`), `#s5` 제거 및 구 해시(`#s4`·`#s5`) 치환, `VersionService`·`EntryService` 배포 전환 상태 기계(A→B 전환·시작 경합·B→A 롤백·루프 방지·입력 보호), 외부 CDN SRI 해시, 내부 자산 참조 무결성, `index.html`↔`cv.html`↔`metrics.json` 동적 수치 정합성, 비밀·로컬 경로 미포함, PDF 구조 무결성을 검증합니다.

`npm run audit:metrics`는 도구 12종의 공개 릴리스와 Atlas 대장, GitHub 저장소 수를 비교합니다. [매일 오전 7시 17분(KST) 검사](.github/workflows/audit-metrics.yml)는 읽기 전용입니다. 변경 내역을 검토한 뒤 `node scripts/sync-metrics.mjs --apply`로 수치 파일을 갱신합니다.

## PDF 재생성

Aside CLI가 설치되고 브라우저가 준비되어 있어야 합니다. Windows에서는 검토한 시작 helper를 `ASIDE_BOOTSTRAP`에 지정합니다.

```powershell
$env:ASIDE_BOOTSTRAP = 'C:/tools/aside-up.ps1'
npm run refresh
```

`npm run refresh`는 HTML 빌드, PDF 생성, 전체 검증을 차례로 실행합니다. 기존 탭의 캐시를 보호하려면 공개 직전 `npm run retain:assets`로 직전 공개본의 해시를 대조하고 자산을 보존한 뒤 `npm test`를 다시 실행합니다.

exporter는 로컬 `127.0.0.1` 루프백 서버에서 `cv.html`을 열어 상대 링크를 공개 주소로 변환한 뒤 A4 태그드 PDF(`generateTaggedPDF: true`, `generateDocumentOutline: true`)를 생성하고 자신이 연 탭만 닫습니다. 최신 이력서는 [GitHub Pages의 PDF](https://technoetic.github.io/ax-portfolio/jeon-munjun-portfolio.pdf)에서 내려받을 수 있습니다. GitHub Release `v1.0`의 첨부 파일은 이전 발행본입니다.

## 주요 갱신 기록

- **2026-12-22** — 프로젝트 소개의 기본 버튼을 ‘GitHub에서 보기’로, Reference Atlas의 버튼을 ‘출처 둘러보기’로 정리했습니다. 웹 이력서와 3쪽 PDF에도 같은 링크 변경을 반영했습니다.
- **2026-12-22** — 웹 포트폴리오와 웹 이력서의 BarcodeQA 소개를 갱신했습니다. v0.2.1의 GS1 교차 시험을 연결하고 v0.2.0 합성 영상·라벨 수치는 판정한 버전에 고정했습니다.

- **2026-12-21** — [MES Barcode BQA v0.1.0](https://github.com/Technoetic/mes-barcode-bqa/releases/tag/v0.1.0)(1D 5종 + QR v1–v10 + Data Matrix ECC200 인쇄 전 6단계 BQA 게이트, 3계층 카메라 캐스케이드·13종 열화 오판독 0건, Web Serial `0x1D`·한글 IME 가드, 21종 정적 통제, Node 22 CI 38건 통과)을 `#sbqa`와 도구 목록(`#scv` 3×4 12종), 웹·PDF 이력서(`cv.html#mes-barcode-bqa`, 2×6 12카드), `assets/metrics.json`(공개 도구 12종·저장소 175개·Pages 149개)에 추가했습니다. [프로젝트 슬라이드](https://technoetic.github.io/ax-portfolio/#sbqa) · [저장소](https://github.com/Technoetic/mes-barcode-bqa) · [검증 기록](https://github.com/Technoetic/mes-barcode-bqa/actions/runs/50753455789)
- **2026-12-18** — `agentic-vault-decision-router`의 정식 개명([Decision Router `#sdr`, v0.15.0](https://technoetic.github.io/ax-portfolio/#sdr), 583시험)과 최신 [Reference Atlas](https://technoetic.github.io/reference-atlas/)(출처 720개·인용 1,410건, 스냅샷 `f126d12a`) 및 공개 릴리스 지표(`agentic-vault` v0.81.0 · `semantic-crosscheck` v0.56.0 · `node-pg-defense` v0.24.0 · `EPCIS & CBV` v0.6.0)를 슬라이드·이력서(`cv.html#decision-router`)·`assets/metrics.json`·태그드 A4 PDF에 반영했습니다. [저장소](https://github.com/Technoetic/decision-router) · [v0.15.0 릴리스](https://github.com/Technoetic/decision-router/releases/tag/v0.15.0)
- **2026-12-17** — 표지, 제조 이력 추적 상세, 도구 목록, Reference Atlas 소개와 웹·PDF 이력서에 [EPCIS & CBV v0.5.0](https://github.com/Technoetic/EPCIS-CBV/releases/tag/v0.5.0)을 반영했습니다. CBV 어휘 실습을 추가하고 PostgreSQL 17 검증 기록을 Full 37건과 Lite 8건으로 갱신했습니다.
- **2026-12-16** — [VB6 Recovery v0.1.0](https://github.com/Technoetic/vb6-recovery/releases/tag/v0.1.0)을 `#svb6`와 도구 목록, 웹·PDF 이력서에 추가했습니다. 공개 도구는 11종이며 Reference Atlas의 5개 프로젝트에서 출처 651개와 인용 1,265건을 집계했습니다. Node PG Defense v0.23.0의 점검 항목과 Windows 시험 기록도 갱신했습니다.
- **2026-12-16** — [EPCIS v0.4.0](https://github.com/Technoetic/EPCIS-CBV/releases/tag/v0.4.0)으로 이름과 공개 근거를 갱신했습니다. PostgreSQL 17에서 Full 36건과 Lite 8건이 통과했습니다. 기존 `#spgt`와 이전 이력서 링크도 유지합니다.
- **2026-12-16** — EPCIS v0.2.0을 `#spgt`에 추가했습니다. 표지와 Reference Atlas 지도를 5개 프로젝트로 늘리고, 제조 이력 추적의 출처 35개와 인용 39건을 포함한 전체 출처 580개와 인용 1,134건을 반영했습니다. GS1 EPCIS 2.0.1 인용 예시와 웹·PDF 이력서의 추적 예시 링크도 추가했습니다.

- **2026-12-13** — 프로젝트 10개의 제목·버전·주요 지표·기능·검증 근거와 시연 영역을 통일했습니다. Agentic Vault v0.75.0, Decision Router v0.7.0, Node PG Defense v0.20.0, 백틱 검사 훅 v0.3.0과 Reference Atlas의 출처 511개·인용 1,006건을 포트폴리오와 이력서에 반영했습니다.

- **2026-12-12** 첫 화면 프로젝트 지도, 견적 샘플 세 건, 여섯 묶음의 목차, 모바일 연속 스크롤과 섹션 링크 복사를 추가했습니다. 웹·PDF에 공개 도구 9종과 Reference Atlas 출처 508개, 인용 1,002건을 반영했습니다.

- **2026-12-11** — `Agentic Vault Prompt Router`의 정식 개명([Agentic Vault Decision Router `#sdr`, v0.4.0](https://technoetic.github.io/ax-portfolio/#sdr), 87시험·구 `#spr` 북마크 자동 리다이렉트)과 최신 [Reference Atlas](https://technoetic.github.io/reference-atlas/)(출처 478개·인용 949건·4축 공통 UTS #39 포함, 스냅샷 `54043d8a`)를 슬라이드·이력서(`cv.html#decision-router`)·`assets/metrics.json`·A4 3쪽 태그드 PDF에 일괄 반영했습니다. [저장소](https://github.com/Technoetic/agentic-vault-decision-router) · [v0.4.0 릴리스](https://github.com/Technoetic/agentic-vault-decision-router/releases/tag/v0.4.0)

- **2026-12-11** — [Agentic Vault Prompt Router(`#spr`, v0.2.1)](https://technoetic.github.io/ax-portfolio/#spr) 전용 슬라이드(4경로 인터랙티브 라우팅 시연: Jev 작업 판단 · Gemini 정밀 재평가 · OpenToolSearch 검색/재정렬 · Wiz 저비용 태깅/무차단), 도구 목록(`#scv` 3×3 9종), 이력서 카드(`cv.html#prompt-router`), `assets/metrics.json`, A4 3쪽 태그드 PDF를 추가했습니다. [저장소](https://github.com/Technoetic/agentic-vault-prompt-router) · [v0.2.1 릴리스](https://github.com/Technoetic/agentic-vault-prompt-router/releases/tag/v0.2.1)

- **2026-12-11** — [Reference Atlas 슬라이드](https://technoetic.github.io/ax-portfolio/#sref)에 네 번째 축인 Prompt Router를 추가했습니다. 웹 이력서와 PDF에도 2026-12-10 공개 대장 기준 출처 431개·인용 891건을 반영했습니다. [공개 대장 스냅샷](https://github.com/Technoetic/reference-atlas/blob/b3050d2301b48a925f3720c426b97b5884426f1d/data/catalog.json)

- **2026-12-06:** 웹앱 원칙 플러그인을 `webapp7`([v0.4.0](https://github.com/Technoetic/webapp7/releases/tag/v0.4.0))로 개명했습니다. 원칙이 일곱 개가 되어 저장소·플러그인 폴더·스킬 이름(`/webapp7`, `$webapp7:webapp7`)·마켓플레이스 id까지 한 번에 맞췄고, 예전 `Technoetic/webapp6` 주소는 새 주소로 넘어갑니다. `#sw6` 슬라이드와 이력서 카드의 제목·링크·버전을 갱신하고, README에는 md-viz 표준 라이브러리 그림(배너·지표·원칙별 검증 막대·처리 루프)을 더했습니다. [프로젝트 슬라이드](https://technoetic.github.io/ax-portfolio/#sw6) · [v0.4.0 릴리스](https://github.com/Technoetic/webapp7/releases/tag/v0.4.0)

- **2026-12-04:** Node PG Defense 소개(`#spg`), 도구 목록(`#scv`), 이력서 카드(`cv.html#node-pg-defense`), `assets/metrics.json`, A4 3쪽 태그드 PDF를 [v0.9.0](https://github.com/Technoetic/node-pg-defense/releases/tag/v0.9.0)(10개 분류·46개 통제, 포스트퀀텀 암호 39–46번 정적 분석, 무의존성 `verify-pqc.cjs` 런타임·루프백 TLS·ACVP·CBOM 검증, 249개 테스트, 3라운드 독립 감사 통과)으로 최신화하고, `#spg` 우측 인터랙티브 시연을 **SQL 인젝션(`$1`) + PQC 방어(하이브리드 TLS·봉투 암호/TOAST·ML-DSA/PQ-JWT·KMS/FIPS/CBOM)** 2모드 라이브 시뮬레이터 및 6단계 전체 완주 자동재생(3단계 1.4초 펄스 완주·모드 탭 포커스 중단·백그라운드 탭 복귀 기동)으로 확장했습니다. [프로젝트 슬라이드](https://technoetic.github.io/ax-portfolio/#spg) · [이력서 카드](https://technoetic.github.io/ax-portfolio/cv.html#node-pg-defense)
- **2026-12-02:** [네이버 블로그 SEO·GEO](https://technoetic.github.io/ax-portfolio/#snaver)에서 초안 작성, 문단 검토, 인용 분석을 선택하면 `/naver-blog`가 각 요청을 처리하는 과정을 애니메이션으로 볼 수 있습니다. [소스와 설치 안내](https://github.com/Technoetic/naver-blog-seo-geo)

- **2026-11-29:** `#sref` 3축 별자리 도식의 플러그인 라벨을 우측 전용 배지(`viewBox 0 0 468 224`)로 재배치해 궤도·연결선 겹침을 제거하고, [Reference Atlas](https://technoetic.github.io/reference-atlas/) 공개 수치(`280`개 출처·`603`건 인용·공통 `40`개·3축 공통 `7`개, `agentic-vault v0.61.0` 기준)를 `#sref`·이력서 카드·`assets/metrics.json`·PDF(3쪽)에 동기화했습니다. `#sav`·`#sxc`·`#sref`·`#smv`·`#sbt`·`#sw6`·`#sctt`에도 `#spg`와 동일한 진입 시 탭 자동 순회(직접 조작·포커스·이탈·`prefers-reduced-motion` 시 즉시 중지)를 적용하고, `#spg`에 SQL 인젝션 시도(`' OR '1'='1` → `공격 차단 · 0행`) 시연과 DB 해킹 방어 문구(자동 `$1` 바인딩과 8개 분류·34개 검토 통제 경계 유지)를 보강했습니다. [Reference Atlas 슬라이드](https://technoetic.github.io/ax-portfolio/#sref) · [Node PG Defense 슬라이드](https://technoetic.github.io/ax-portfolio/#spg)
- **2026-11-29:** Reference Atlas 소개(`#sref`)·이력서 카드·`assets/metrics.json`·PDF를 [3축 카탈로그(2026-11-28 기준)](https://technoetic.github.io/reference-atlas/)(`agentic-vault` · `semantic-crosscheck` · `node-pg-defense`, 270개 출처·570건 인용·공통 37개·3축 공통 7개)로 갱신했습니다. 우측 인터랙티브 도식을 3허브·4유형(논문·오픈소스·공식 자료·규격)으로 확장하고 최신 공개 커밋의 파일·행 근거를 연결했습니다. [프로젝트 슬라이드](https://technoetic.github.io/ax-portfolio/#sref) · [이력서 카드](https://technoetic.github.io/ax-portfolio/cv.html#reference-atlas)
- **2026-11-28:** Node PG Defense 소개를 [v0.3.0](https://github.com/Technoetic/node-pg-defense/releases/tag/v0.3.0)으로 다시 갱신했습니다. 보이지 않는 유니코드·양방향 제어 문자가 든 파일은 자동으로 고치지 않고 표시한다는 점, 테스트 64개, PostgreSQL 17 경계값 대조를 반영했습니다. [프로젝트 슬라이드](https://technoetic.github.io/ax-portfolio/#spg) · [이력서 카드](https://technoetic.github.io/ax-portfolio/cv.html#node-pg-defense)
- **2026-11-28:** Node PG Defense 소개를 [v0.2.0](https://github.com/Technoetic/node-pg-defense/releases/tag/v0.2.0)(8개 분류·34개 항목)으로 갱신했습니다. 슬라이드의 조회 예시는 '조회 시연'과 '예시 자동 재생' 버튼 없이 슬라이드를 열 때마다 한 번 자동으로 재생됩니다. 방문자가 직접 입력한 값은 덮어쓰지 않고, 움직임 줄이기 설정에서는 재생하지 않습니다. [프로젝트 슬라이드](https://technoetic.github.io/ax-portfolio/#spg)
- **2026-11-27:** Node.js + PostgreSQL 전용 SQL 인젝션 방어 플러그인 Node PG Defense를 공개 프로젝트로 추가했습니다. 지원되는 `pg` 조회의 값 바인딩 자동 변환과 에이전트가 검토하는 7개 분류·30개 항목을 소개합니다. [프로젝트 슬라이드](https://technoetic.github.io/ax-portfolio/#spg) · [이력서 카드](https://technoetic.github.io/ax-portfolio/cv.html#node-pg-defense) · [v0.1.0 릴리스](https://github.com/Technoetic/node-pg-defense/releases/tag/v0.1.0)
- **2026-11-27:** [백틱 검사 훅 v0.1.0](https://github.com/Technoetic/backtick-check-hook/releases/tag/v0.1.0)의 전용 슬라이드를 md-viz와 webapp6 사이에 추가했습니다. 발표본의 개발 도구 목록에서도 열 수 있습니다. 예시를 고르면 백틱을 찾는 과정, 셸의 해석, 훅의 판정이 차례로 재생됩니다. 셸이 게시 원문을 바꿀 수 있는 사례와 Windows 시험 결과는 [전용 슬라이드](https://technoetic.github.io/ax-portfolio/#sbt)와 [이력서 프로젝트 카드](https://technoetic.github.io/ax-portfolio/cv.html#backtick-check-hook)에서 확인할 수 있습니다.
- **2026-11-24:** 에이전틱 볼트 소개(`#sav`)와 이력서의 버전을 [공개판 v0.57.0](https://github.com/Technoetic/agentic-vault/releases/tag/v0.57.0)으로 갱신했습니다. 소개에는 독립 플러그인으로 분리된 `webapp6`와 [공개판 이후 자비스 Telegram 연동·내장 `/aside-repl` 명령 제거](https://github.com/Technoetic/agentic-vault/blob/435425e02735b32c9d806d8e694c3a22ddac3fc1/docs/releases/unreleased.md)를 반영했습니다.
- **2026-11-23:** 웹앱 제작 6원칙·선택 모션 규칙 3호스트 플러그인 `webapp6`([v0.2.0](https://github.com/Technoetic/webapp6/releases/tag/v0.2.0), `#sw6`) 전용 슬라이드와 통일 `960×640` WebP 구조도(`assets/webapp6/webapp6-hero.webp`)를 추가해 `#sav`·`#sxc`·`#sref`·`#smv`·`#sw6`·`#sctt` 6개 슬라이드의 데스크톱 우측 이미지 좌표를 동일하게 고정했습니다. `md-viz`([v0.4.0](https://github.com/Technoetic/md-viz/releases/tag/v0.4.0), 무설치 Python stdlib 시각화 엔진 및 구조도 갱신), `agentic-vault`([v0.56.0](https://github.com/Technoetic/agentic-vault/releases/tag/v0.56.0)), `semantic-crosscheck`([v0.33.0](https://github.com/Technoetic/semantic-crosscheck/releases/tag/v0.33.0)), [Reference Atlas](https://technoetic.github.io/reference-atlas/)(229개 출처·453건 인용), GitHub 공개 저장소(165개·Pages 146개)·활동 차트(`2026.02.01–11.23`)·언어 분포 및 네이버 기술 블로그(348편)를 `index.html`·`cv.html`(6카드 2×3)·A4 3쪽 태그드 `jeon-munjun-portfolio.pdf`·Release `v1.0`에 일괄 동기화했습니다.
- **2026-11-22:** Markdown 시각화 3호스트 플러그인 `md-viz`([v0.3.0](https://github.com/Technoetic/md-viz/releases/tag/v0.3.0), `#smv`)와 Windows 무DLL 트레이 격납·`aside-repl` 번들 도우미 `close-to-tray-helper`([v0.2.1](https://github.com/Technoetic/close-to-tray-helper/releases/tag/v0.2.1), `#sctt`) 전용 슬라이드 및 통합 `960×640` WebP 구조도를 추가해 `#sav`·`#sxc`·`#sref`·`#smv`·`#sctt` 5개 슬라이드의 데스크톱 우측 이미지 좌표를 동일하게 고정했습니다. `agentic-vault`([v0.54.1](https://github.com/Technoetic/agentic-vault/releases/tag/v0.54.1)), `semantic-crosscheck`([v0.31.1](https://github.com/Technoetic/semantic-crosscheck/releases/tag/v0.31.1)), [Reference Atlas](https://technoetic.github.io/reference-atlas/)(220개 출처·428건 인용), GitHub 공개 저장소(162개·Pages 144개)·활동 차트(`2026.02.01–11.22`)·언어 분포 및 네이버 기술 블로그(344편)를 `index.html`·`cv.html`·A4 3쪽 태그드 `jeon-munjun-portfolio.pdf`·Release `v1.0`에 일괄 동기화했습니다.
- **2026-11-21:** `agentic-vault` [v0.54.0](https://github.com/Technoetic/agentic-vault/releases/tag/v0.54.0), `semantic-crosscheck` [v0.30.0](https://github.com/Technoetic/semantic-crosscheck/releases/tag/v0.30.0), [Reference Atlas](https://technoetic.github.io/reference-atlas/)(197개 출처·367건 인용), GitHub 공개 저장소(158개·Pages 142개)·활동 차트(`2026.02.01–11.21`)·언어 분포 및 네이버 기술 블로그(343편)를 `2026-11-21` 기준으로 `index.html`·`cv.html`·`jeon-munjun-portfolio.pdf`·Release `v1.0`에 일괄 동기화했습니다. `cv.html`/PDF에도 `dh-instantquote` 견적 데모 링크를 연결하고, `#sbcp`·`#scv` 사주경 문구를 소스 공개 기준으로 정렬했으며, `#sdhis` `1440×900` 세로 오버플로 해소와 `assets/dist/` 보유 세대 상한(`<= 2`) 및 `metrics.json` 동적 정합성 테스트를 추가했습니다.
- **2026-11-18:** 표지 CTA와 `#sdhis`를 변압기 제조사 견적 자동화 3단계 사례(`dh-instantquote` 공개 데모 연계) 중심으로 개편하고, 표지 일러스트(`quote-preview`)와 부트캠프 데모 배지·사주경 라이브 링크를 정리했습니다.
- **2026-11-17:** 웹앱 제작 6원칙에 맞춰 JS·CSS 소스를 모듈·레이어로 분리하고 내용 해시 자산과 `version.json` 기반 열린 탭 자동 문서 전환을 적용했습니다. 커스텀 슬래시 커맨드 섹션(`#s5`)과 전용 모달·폰트(`D2Coding`)를 제거하고 `#s5` 주소를 `#sav`로 연결했습니다. `agentic-vault` [v0.51.0](https://github.com/Technoetic/agentic-vault/releases/tag/v0.51.0)(Claude Code · Codex · Antigravity 3호스트), `semantic-crosscheck` [v0.28.0](https://github.com/Technoetic/semantic-crosscheck/releases/tag/v0.28.0), [Reference Atlas](https://technoetic.github.io/reference-atlas/)(190개 출처·350건 인용), 공개 저장소 수(155개·GitHub Pages 배포 139개)를 `index.html`·`cv.html`·`jeon-munjun-portfolio.pdf`·GitHub Release `v1.0`에 일괄 동기화했습니다.
- **2026-11-07:** Reference Atlas 전용 소개 장(`#sref`) 연결 및 빌딩 HMI 경력 요약 연수(11년, 2014.10–2025.10) 정합화.
- **2026-10-31:** 하네스 14 소개 섹션(`#s4`) 정리 및 `#sav` 치환.
- **2026-10-14:** `semantic-crosscheck` 소개 장(`#sxc`) 및 재생/정지 선택형 동작 도식 추가.

## 라이선스

저장소 코드는 [MIT License](LICENSE)를 따릅니다.
