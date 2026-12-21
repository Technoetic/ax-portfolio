# 공개 수치 갱신

`assets/metrics.json`은 포트폴리오와 웹 이력서의 공통 자료입니다. 빌드는 검토한 로컬 값만 읽으며 숫자·버전·링크가 바뀌면 HTML과 빌드 ID가 함께 바뀝니다.

## 공개 자료 확인

```sh
node scripts/sync-metrics.mjs --check
```

GitHub 공개 API로 소개한 도구 12종의 최신 정식 릴리스와 태그 커밋, Reference Atlas의 공개 대장, 공개 저장소 수와 Pages 설정 여부를 확인합니다. GitHub Actions는 매일 한국 시간 오전 7시 17분에 이 검사를 예약합니다. 저장소 읽기 권한으로만 동작하며 자동 커밋·배포를 하지 않습니다.

- 종료 코드 0은 공개 자료와 기록이 일치함을 뜻합니다.
- 1이면 변경된 항목과 릴리스 버전을 확인합니다.
- 2이면 조회 실패나 검토가 필요한 이상이 있습니다. 같은 버전의 태그 이동, 대장 스키마 변경, 예시 출처 누락, 집계 불일치 등은 갱신을 중단합니다.
- 로컬에서 공개 API 호출 한도를 만난 경우 기존 GitHub CLI로 `node scripts/sync-metrics.mjs --check --gh`를 실행할 수 있습니다.

## 변경 검토와 반영

1. `node scripts/sync-metrics.mjs --apply`로 수치 파일을 갱신하고 `git diff -- assets/metrics.json`에서 변경을 확인합니다. 확인이 모두 끝난 뒤에만 수치 파일을 교체합니다. `--gh`는 이 명령에도 쓸 수 있습니다.
2. 릴리스 변경 시 공식 공개 기록에서 테스트한 버전, 시험 범위와 수, 실제 사람의 환경에서 확인하지 않은 항목을 대조합니다. `verification`, `controls`, `rule7`과 프로젝트 설명은 검토를 거쳐 수정합니다. 자료가 없으면 이전 검증 버전과 근거를 유지합니다. 예를 들어 PQC 동작 시연은 v0.9.0의 39–46번 예시입니다.
3. `npm run build`로 HTML을 생성합니다. CV가 바뀌면 PDF도 다시 내보내고 세 쪽의 배치, 링크, 수치와 검증 기준일을 확인합니다. `npm test`는 주요 PDF 링크와 웹의 릴리스·검증 근거를 대조합니다. PDF의 시각적 품질 검토는 별도로 진행합니다.

## 수치의 범위

- Atlas는 `data/catalog.json`을 마지막으로 바꾼 커밋에 고정하고 원문 SHA-256을 기록합니다. 고유 출처 수와 분류는 `sources`, 인용은 각 출처의 모든 공개 `uses[].evidence` 건수로 다시 계산합니다. 두 축 이상 공통은 서로 다른 플러그인이 2개 이상인 출처입니다. 3축·4축·5축은 각각 해당 개수의 프로젝트에서 인용한 출처만 셉니다. 한 출처가 다섯 프로젝트 모두에 쓰인 적이 없으면 5축 공통은 0개입니다. 각 프로젝트의 고유 출처·공통 출처·인용 건수를 `countsByPlugin`과 대조하고, 지도의 인용 예시 아홉 건은 스냅샷의 커밋·문서·원본 행까지 확인합니다.
- [EPCIS & CBV](https://github.com/Technoetic/EPCIS-CBV/releases/tag/v0.5.0)의 [PostgreSQL 17 시험](https://github.com/Technoetic/EPCIS-CBV/actions/runs/49781784465)은 Full 37건과 Lite 8건입니다. [CBV 사전](https://github.com/Technoetic/EPCIS-CBV/blob/9b0557d4f6ea4c9db19120f0cb0a1a2fbf6cef6b/kits/full/epcis/cbv/terms.json)의 8개 분류에 어휘 180개가 있습니다. 정적 점검 24항목은 별도로 표시합니다. 회수 범위와 시점 비교는 공개 합성 시나리오를 따르고, 온도는 재전송 규칙을 설명하는 가상 값입니다.
- [MES Barcode BQA v0.1.0](https://github.com/Technoetic/mes-barcode-bqa/releases/tag/v0.1.0)은 [21종 정적 통제](https://github.com/Technoetic/mes-barcode-bqa/blob/4df07fac1e1a161c239ed5595dc70c589a65570b/docs/controls.md)와 1D 5종·2D 3종(QR v1–v10 · Data Matrix ECC200 · GS1 DataMatrix) 실 인코더 및 독립 역디코더를 제공합니다. [Ubuntu CI](https://github.com/Technoetic/mes-barcode-bqa/actions/runs/50753455789)는 Node 22에서 자동화 테스트 38건과 13종 열화 시나리오(오판독 0건)를 통과했습니다. 실물 라벨의 ISO/IEC 15416·15415·29158 등급 판정은 교정된 15426 검증기가 필요합니다.
- [VB6 Recovery v0.1.0](https://github.com/Technoetic/vb6-recovery/releases/tag/v0.1.0)은 [한 번 추출한 결과를 검토하는 28가지 관점](https://github.com/Technoetic/vb6-recovery/blob/642f4b58931fa7a4ab41e39e960a213153efe611/docs/recovery-28.md)을 제공합니다. [Windows CI](https://github.com/Technoetic/vb6-recovery/actions/runs/49751289976)는 Node 22.16.0과 24에서 각각 같은 시험 36건을 통과했습니다. 중복을 제외해 36건으로 표시합니다. [합성 예제 테스트](https://github.com/Technoetic/vb6-recovery/blob/642f4b58931fa7a4ab41e39e960a213153efe611/test/cli.test.mjs#L41-L54)와 같이 `demo`에서 대입문을 확인하고, [Native와 파일 검증](https://github.com/Technoetic/vb6-recovery/blob/642f4b58931fa7a4ab41e39e960a213153efe611/test/cli.test.mjs#L135-L157)에서는 `demo --native --strict`의 종료 코드 4와 파일 변경 후 `verify`의 종료 코드 3을 확인했습니다. 복원률과 원본 동작 일치는 측정하지 않습니다.
- [Node PG Defense v0.23.0](https://github.com/Technoetic/node-pg-defense/blob/v0.23.0/docs/controls.md)의 12개 분류 73개 항목 중 PQC 범위는 분류 10과 12를 합한 33개입니다. [Windows CI](https://github.com/Technoetic/node-pg-defense/actions/runs/49742592063)의 Node 22.16.0 결과는 396건 통과, 23건 제외입니다.
- 공개 저장소는 소유자 계정의 공개 저장소 전체이며 포크를 포함합니다. Pages 수는 `has_pages`가 참인 저장소 수입니다. 개별 사이트의 가동 여부를 측정하지 않습니다.
- 블로그 편수와 활동·언어 분포 차트는 별도의 수집일을 유지합니다. 정기 감사가 이 항목을 새로 수집하지 않습니다. 프로젝트 시험 결과는 공개 릴리스 및 CI 기록에 근거하며 이 감사가 직접 재실행하지 않습니다.
