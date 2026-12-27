# 시험 건수 기록

포트폴리오와 이력서에 적은 시험 건수를 어디에서 셌는지 보여 주는 기록입니다. GitHub Actions의 기록 보관 기간이 지난 뒤에도 건수를 확인할 수 있게, 버전별로 시험 로그에서 해당 줄을 옮겼습니다.

- 한 버전을 한 번 시험한 기록입니다. 새 버전의 건수와 다를 수 있습니다.
- `Ran 836 tests`는 실행한 수입니다. `skipped`로 표시된 제외 건수가 이 안에 들어 있습니다.
- 실행마다 달라지는 걸린 시간은 뺐고, 같은 줄이 나온 작업은 한 칸에 모았습니다.
- 실행 기록의 링크는 GitHub가 지울 때까지만 열립니다. 커밋 링크는 저장소가 있는 동안 열립니다.

고치는 방법은 [공개 수치 갱신](public-metrics.md)에 있습니다.

## agentic-vault

Agentic Vault v0.86.0 · 2026-12-25 · 커밋 [`c55fda7e7e`](https://github.com/Technoetic/agentic-vault/commit/c55fda7e7e9982b7b1df6e914a5d463704cf649b) · 실행 기록 [Tests](https://github.com/Technoetic/agentic-vault/actions/runs/51699550794)

| 작업 | 로그에 찍힌 줄 |
| --- | --- |
| Stateful lifecycle / ubuntu-latest / Python 3.10<br>Stateful lifecycle / windows-latest / Python 3.14 | `Ran 11 tests`<br>`OK` |
| macos-latest / Python 3.10<br>macos-latest / Python 3.12<br>macos-latest / Python 3.14 | `Ran 5414 tests across 219 modules`<br>`OK (skipped=94)` |
| ubuntu-latest / Python 3.10<br>ubuntu-latest / Python 3.12<br>ubuntu-latest / Python 3.14 | `Ran 5414 tests across 219 modules`<br>`OK (skipped=98)` |
| windows-latest / Python 3.10<br>windows-latest / Python 3.12<br>windows-latest / Python 3.14 | `Ran 5414 tests across 219 modules`<br>`OK (skipped=21)` |

## decision-router

Decision Router v0.26.0 · 2026-12-25 · 커밋 [`71ac527512`](https://github.com/Technoetic/decision-router/commit/71ac5275125b20a4a9c01b3a2d449a95997db324) · 실행 기록 [Plugin tests](https://github.com/Technoetic/decision-router/actions/runs/51713120821)

| 작업 | 로그에 찍힌 줄 |
| --- | --- |
| unittest (ubuntu-latest, 3.10)<br>unittest (ubuntu-latest, 3.12)<br>unittest (windows-latest, 3.10)<br>unittest (windows-latest, 3.12) | `Ran 836 tests`<br>`OK` |

## agent-cli-kit

Agent CLI Kit v0.9.0 · 2026-12-27 · 커밋 [`5291e538b3`](https://github.com/Technoetic/agent-cli-kit/commit/5291e538b3d4fbbef3f7db40e455d40b4a0dcd60) · 실행 기록 [Verify Agent CLI Kit](https://github.com/Technoetic/agent-cli-kit/actions/runs/52115141211)

| 작업 | 로그에 찍힌 줄 |
| --- | --- |
| Tests & Parity (ubuntu-latest · Node 22.16.0)<br>Tests & Parity (ubuntu-latest · Node 24)<br>Tests & Parity (windows-latest · Node 24) | `PASS: 21 test files, 158/158 tests passed, 0 skipped, 0 cancelled.` |
| Tests & Parity (ubuntu-latest · Node 24) · Python | `Ran 16 tests`<br>`OK` |
| Tests & Parity (ubuntu-latest · Node 24) · 점검 항목 | `36/36 controls`<br>`bad=36/36 triggered controls` |

## semantic-crosscheck

Semantic Crosscheck v0.65.0 · 2026-12-25 · 커밋 [`dc6b500541`](https://github.com/Technoetic/semantic-crosscheck/commit/dc6b5005416f5fe7d8ee0c6e2fd63bf82fc65d17) · 실행 기록 [Tests](https://github.com/Technoetic/semantic-crosscheck/actions/runs/51703531607)

| 작업 | 로그에 찍힌 줄 |
| --- | --- |
| integration / PostgreSQL 17, HermiT, Cube, Jena, ELK, Ontop, shacl-engine, demo end to end | `Ran 2907 tests`<br>`OK` |
| unit / macos-15 / Python 3.11<br>unit / macos-15 / Python 3.13 | `Ran 2894 tests`<br>`OK (skipped=509)` |
| unit / macos-15-intel / Python 3.11<br>unit / macos-15-intel / Python 3.13 | `Ran 2894 tests`<br>`OK (skipped=517)` |
| unit / ubuntu-latest / Python 3.11<br>unit / ubuntu-latest / Python 3.13 | `Ran 2894 tests`<br>`OK (skipped=508)` |
| unit / windows-latest / Python 3.11<br>unit / windows-latest / Python 3.13 | `Ran 2898 tests`<br>`OK (skipped=509)` |

## md-viz

md-viz v0.7.0 · 2026-12-23 · 커밋 [`b2f1d1fab4`](https://github.com/Technoetic/md-viz/commit/b2f1d1fab4a45da2abd4db71ce789591222de960) · 실행 기록 [CI](https://github.com/Technoetic/md-viz/actions/runs/51192311505)

| 작업 | 로그에 찍힌 줄 |
| --- | --- |
| Markdown rules against markdown-it-py | `Ran 57 tests`<br>`OK (skipped=1)` |
| Tests on Python 3.10 (ubuntu-latest)<br>Tests on Python 3.11 (ubuntu-latest)<br>Tests on Python 3.13 (ubuntu-latest)<br>Tests on Python 3.14 (ubuntu-latest)<br>Tests on Python 3.9 (ubuntu-24.04)<br>Verify plugin, badges, gallery & deterministic release (ubuntu-latest) | `Ran 590 tests`<br>`OK (skipped=5)` |
| Tests on Python 3.14 (windows-latest)<br>Tests on Python 3.9 (windows-latest)<br>Verify plugin, badges, gallery & deterministic release (windows-latest) | `Ran 590 tests`<br>`OK (skipped=2)` |

## webapp7

webapp7 v0.7.2 · 2026-12-24 · 커밋 [`b59a46e192`](https://github.com/Technoetic/webapp7/commit/b59a46e192328f422b55d4a9b661fcd9581c97dd) · 실행 기록 [CI](https://github.com/Technoetic/webapp7/actions/runs/51483973830)

| 작업 | 로그에 찍힌 줄 |
| --- | --- |
| Deployments in chrome (ubuntu-latest)<br>Deployments in edge (windows-latest)<br>Deployments in firefox (ubuntu-latest) | `Ran 21 tests`<br>`OK` |
| Tests on Python 3.11 and Node 22 (ubuntu-latest)<br>Tests on Python 3.11 and Node 22 (windows-latest) | `# tests 31`<br>`# pass 31`<br>`# fail 0`<br>`# skipped 0`<br>`Ran 143 tests`<br>`OK (skipped=8)` |
| Tests on Python 3.13 and Node 24 (ubuntu-latest)<br>Tests on Python 3.14 and Node 26 (ubuntu-latest)<br>Tests on Python 3.15 and Node 26 (ubuntu-latest)<br>Tests on Python 3.15 and Node 26 (windows-latest)<br>Verify plugin packaging (ubuntu-latest)<br>Verify plugin packaging (windows-latest) | `ℹ tests 31`<br>`ℹ pass 31`<br>`ℹ fail 0`<br>`ℹ skipped 0`<br>`Ran 143 tests`<br>`OK (skipped=8)` |

## close-to-tray-helper

close-to-tray-helper v0.5.0 · 2026-12-24 · 커밋 [`2bc1eaf3ee`](https://github.com/Technoetic/close-to-tray-helper/commit/2bc1eaf3ee0f367093a9d3ac65210b28cdb6f45b) · 실행 기록 [CI](https://github.com/Technoetic/close-to-tray-helper/actions/runs/51540485160)

| 작업 | 로그에 찍힌 줄 |
| --- | --- |
| Real desktop (clicks, windows-2025) | `Ran 13 tests`<br>`OK` |
| Real desktop (recovery, windows-2025) | `Ran 9 tests`<br>`OK` |
| Real desktop (repeat, windows-11-arm)<br>Real desktop (repeat, windows-2022)<br>Real desktop (repeat, windows-2025)<br>Real desktop (restart-off, windows-2025) | `Ran 3 tests`<br>`OK` |
| Real desktop (restart, windows-2025) | `Ran 4 tests`<br>`OK` |
| Real desktop (smoke, windows-11-arm)<br>Real desktop (smoke, windows-2022) | `Ran 11 tests`<br>`OK` |
| Tests (windows-11-arm, Python 3.13)<br>Tests (windows-2022, Python 3.9)<br>Tests (windows-2025, Python 3.14) | `Ran 261 tests`<br>`OK (skipped=33)` |

## backtick-check-hook

백틱 검사 훅 v0.4.0 · 2026-12-23 · 커밋 [`01097a09dd`](https://github.com/Technoetic/backtick-check-hook/commit/01097a09dd3bf8765811c36d21f248266706cf74) · 실행 기록 [Check](https://github.com/Technoetic/backtick-check-hook/actions/runs/51305414936)

| 작업 | 로그에 찍힌 줄 |
| --- | --- |
| posix (macos-latest, 3.11)<br>posix (macos-latest, 3.15) | `Ran 336 tests`<br>`OK (skipped=22)` |
| posix (ubuntu-latest, 3.11)<br>posix (ubuntu-latest, 3.15) | `Ran 336 tests`<br>`OK (skipped=21)` |
| windows (3.11, 65001)<br>windows (3.11, 949)<br>windows (3.12, 65001)<br>windows (3.12, 949)<br>windows (3.13, 65001)<br>windows (3.13, 949)<br>windows (3.14, 65001)<br>windows (3.14, 949)<br>windows (3.15, 65001)<br>windows (3.15, 949) | `Ran 336 tests`<br>`OK (skipped=2)` |

## node-pg-defense

Node PG Defense v0.31.0 · 2026-12-25 · 커밋 [`98c6eba4e4`](https://github.com/Technoetic/node-pg-defense/commit/98c6eba4e489f05029ac850aacf2878b0ffdf755) · 실행 기록 [Verify](https://github.com/Technoetic/node-pg-defense/actions/runs/51703177849)

| 작업 | 로그에 찍힌 줄 |
| --- | --- |
| test (macos-latest, 22.16.0)<br>test (ubuntu-latest, 22.16.0)<br>test (windows-latest, 22.16.0) | `# tests 536`<br>`# pass 490`<br>`# fail 0`<br>`# skipped 46` |
| test (macos-latest, 24)<br>test (ubuntu-latest, 24)<br>test (windows-latest, 24) | `ℹ tests 536`<br>`ℹ pass 536`<br>`ℹ fail 0`<br>`ℹ skipped 0` |

## epcis-cbv

EPCIS & CBV v0.14.1 · 2026-12-25 · 커밋 [`6f8512dc0a`](https://github.com/Technoetic/epcis-cbv/commit/6f8512dc0a84ed0c1792c4d334e17f6c29a38825) · 실행 기록 [Verify EPCIS & CBV on PostgreSQL 17](https://github.com/Technoetic/epcis-cbv/actions/runs/51697807476)

| 작업 | 로그에 찍힌 줄 |
| --- | --- |
| Live PostgreSQL 17 Verification (Full 37 + Lite 8) | `"passed": 37`<br>`"passed": 8`<br>`"totalPassed": 45` |
| Unit Tests, Parity & Static Controls (Node 22 + Python 3.12) | `# tests 233`<br>`# pass 233`<br>`# fail 0`<br>`# skipped 0`<br>`Ran 5 tests`<br>`OK` |

## bqa

BarcodeQA v0.5.0 · 2026-12-25 · 커밋 [`7f12dde00c`](https://github.com/Technoetic/bqa/commit/7f12dde00c026e77cc7e1d7da6bd5fad741eea8a) · 실행 기록 [Verify MES Barcode BQA](https://github.com/Technoetic/bqa/actions/runs/51694130558)

| 작업 | 로그에 찍힌 줄 |
| --- | --- |
| Tests, bundle freshness, parity and audit (Node 22.16.0)<br>Tests, bundle freshness, parity and audit (Node 24) | `"tests": 139` |

## vb6-recovery

VB6 Recovery v0.2.0 · 2026-12-23 · 커밋 [`aabac15530`](https://github.com/Technoetic/vb6-recovery/commit/aabac15530478afbef587aad8ac009ea4aa5bcca) · 실행 기록 [Verify](https://github.com/Technoetic/vb6-recovery/actions/runs/51150698289)

| 작업 | 로그에 찍힌 줄 |
| --- | --- |
| Offline tests on ubuntu-latest / Node 22.16.0 | `# tests 1018`<br>`# pass 995`<br>`# fail 0`<br>`# skipped 23` |
| Offline tests on ubuntu-latest / Node 24.x | `ℹ tests 1018`<br>`ℹ pass 995`<br>`ℹ fail 0`<br>`ℹ skipped 23` |
| Offline tests on windows-latest / Node 22.16.0 | `# tests 1018`<br>`# pass 1018`<br>`# fail 0`<br>`# skipped 0` |
| Offline tests on windows-latest / Node 24.x | `ℹ tests 1018`<br>`ℹ pass 1018`<br>`ℹ fail 0`<br>`ℹ skipped 0` |

## naver-blog-seo-geo

네이버 블로그 SEO·GEO v0.5.0 · 2026-12-25 · 커밋 [`6c394c5762`](https://github.com/Technoetic/naver-blog-seo-geo/commit/6c394c57628b6aeb0aa890fe493860252a3da289) · 실행 기록 [Verify Naver Blog](https://github.com/Technoetic/naver-blog-seo-geo/actions/runs/51719003646)

| 작업 | 로그에 찍힌 줄 |
| --- | --- |
| verify (macos-15-intel, 3.13)<br>verify (ubuntu-22.04, 3.9)<br>verify (ubuntu-latest, 3.14)<br>verify (windows-latest, 3.12) | `Ran 290 tests`<br>`OK` |
