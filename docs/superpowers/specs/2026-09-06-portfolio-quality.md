# Portfolio quality specification

> **이 문서는 2026년 9월 6일 계획의 요구 사항입니다.** 지금 구조와 맞지 않습니다. 여기에 나오는 Playwright와 axe-core는 더 이상 쓰지 않습니다. 현재의 구성과 시험 방법은 저장소 첫 화면의 `README.md`에 있습니다.

The user requested improvements after the 2026-09-06 live portfolio audit. Preserve the dark blue visual identity, working project demos, and Claude Code / Codex support claims. Publish the verified result to the existing GitHub Pages site.

- All content must remain reachable and readable at 320, 390, 768, 1280, and 1440px widths. Reserve space for navigation; no lost content above scroll origins.
- Touch gestures inside dialogs and nested scrollers must not navigate the background deck. Keyboard activation, focus containment/restoration, Escape, and reduced motion must work.
- Provide visible project, CV, PDF, and contact entry points; support section URLs and browser history. Without JavaScript, portfolio content must remain readable.
- Lead with real work: landing, DHIS scope, Harness50, Agentic Vault, tutorial results, deployed projects, then background and activity. Remove duplicate basic-profile/experience slides whose information remains in the CV.
- Describe only the public DHIS facts: July–August 2026, four-week contracted AX work, sales database, quotation generation automation, export-work AI application. Request any additional outcome evidence from the user; never invent measurements or customer artifacts.
- Public GitHub repository snapshot: 136 on 2026-09-06. Previous activity chart and 255-post snapshot: 2026-08-07. Display dates and remove conflicting 95/128 counts and undated cumulative-commit claims.
- Align the Saju demo name and thumbnail with its current public brand, 사주경. Maintain its existing source/demo links.
- CV and downloadable PDF must reflect the same current facts. Generate the PDF from text HTML, with selectable Korean text, correct pagination, and working links.
- Add meaningful browser regression checks, accessibility checks, a repeatable PDF exporter, and CI. Test tools are development dependencies only; deployment remains static.

Primary evidence: the read-only audit artifacts in `../ax-portfolio-audit/`, existing project source repositories, and the user's published CV. No claims of guaranteed hiring outcomes or objectively perfect ratings.
