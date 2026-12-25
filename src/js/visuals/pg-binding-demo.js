// This slide models both live $1 equality lookup (SQLi defense) and v0.9.0 PQC defense scenarios.
const PEOPLE = new Map([['min@example.org', 12], ["o'neil@example.org", 27]]);
const PLAYBACK_MS = 1600;
// Legacy 3-sample SQLi run: 1700 + 1700 + 1600 = 5000 ms.
const SAMPLE_INTERVAL_MS = 1700;
const ATTACK_PATTERN = /(?:'\s*(?:or|and)\b|;\s*(?:drop|delete|insert|update|alter|copy|create)\b|--|\bunion\s+select\b)/i;

const SQLI_CAPTION = '입력값이 달라져도 SQL 문장은 일정합니다';
const PQC_CAPTION = '전송·저장·서명 단계별로 암호 전환 요건을 비교합니다';

const SQLI_CODE_TOKENS = Object.freeze([
  { kind: 'kw', text: 'SELECT' },
  { kind: 'plain', text: ' id ' },
  { kind: 'kw', text: 'FROM' },
  { kind: 'plain', text: ' people\n' },
  { kind: 'kw', text: 'WHERE' },
  { kind: 'plain', text: ' email = ' },
  { kind: 'hl', text: '$1' },
]);

export const PQC_SCENARIOS = Object.freeze({
  tls: Object.freeze({
    step1Label: '탐지된 취약 설정 · postgresql.conf',
    detected: "ssl_groups = 'X25519Kyber768Draft00'\nssl_min_protocol_version = 'TLSv1.2'",
    step2Label: '권고 전환 · 점검 39번 (RFC 10024)',
    codeTokens: Object.freeze([
      { kind: 'kw', text: 'ssl_min_protocol_version' },
      { kind: 'plain', text: " = 'TLSv1.3'\n" },
      { kind: 'kw', text: 'ssl_groups' },
      { kind: 'plain', text: " = '" },
      { kind: 'hl', text: 'X25519MLKEM768:SecP256r1MLKEM768' },
      { kind: 'plain', text: "'" },
    ]),
    step3Label: '검증 판정 · verify-pqc --loopback-tls',
    verdict: '하이브리드 협상 · 고전 단독 거절',
    explain: '실험적 Kyber 초안과 TLS 1.2 허용을 지적하고, RFC 10024 하이브리드 그룹이 협상되는지 PC 안의 임시 TLS 1.3 서버로 시험합니다. 운영 서버는 따로 확인해야 합니다.',
  }),
  storage: Object.freeze({
    step1Label: '탐지된 취약 스키마 · schema.sql',
    detected: 'CREATE EXTENSION pgcrypto;\nCREATE INDEX ON docs (ml_dsa_sig);',
    step2Label: '권고 전환 · 점검 42번 (TOAST·B-tree)',
    codeTokens: Object.freeze([
      { kind: 'plain', text: 'ml_dsa_sig ' },
      { kind: 'kw', text: 'BYTEA' },
      { kind: 'plain', text: ' ' },
      { kind: 'hl', text: 'STORAGE EXTERNAL' },
      { kind: 'plain', text: ' NOT NULL,\nsig_hash ' },
      { kind: 'kw', text: 'BYTEA GENERATED ALWAYS AS' },
      { kind: 'plain', text: ' (' },
      { kind: 'hl', text: 'sha256(ml_dsa_sig)' },
      { kind: 'plain', text: ') STORED' },
    ]),
    step3Label: '검증 판정 · lib/pqc-scan.cjs',
    verdict: 'pgcrypto 배제 · TOAST/2,704 B 안전',
    explain: 'pgcrypto(CVE-2026-2005)를 배제하고 앱 계층 AES-256-GCM+AAD 봉투 암호화, STORAGE EXTERNAL, 코어 sha256(32 B) 인덱스로 전환합니다.',
  }),
  sign: Object.freeze({
    step1Label: '탐지된 취약 호출 · auth.js',
    detected: "crypto.sign('sha256', msg, priv)\nres.cookie('jwt', mlDsaJwt)",
    step2Label: '권고 전환 · 점검 43·45번 (FIPS 204)',
    codeTokens: Object.freeze([
      { kind: 'kw', text: 'await' },
      { kind: 'plain', text: ' signAsync(' },
      { kind: 'hl', text: 'null' },
      { kind: 'plain', text: ', msg, { key: priv, ' },
      { kind: 'hl', text: 'context' },
      { kind: 'plain', text: ' })\n' },
      { kind: 'kw', text: 'jwtVerify' },
      { kind: 'plain', text: "(token, pub, { algorithms: ['" },
      { kind: 'hl', text: 'ML-DSA-65' },
      { kind: 'plain', text: "'] })" },
    ]),
    step3Label: '검증 판정 · verify-pqc --runtime',
    verdict: '3,309 B 서명 · context·4 KB 준수',
    explain: 'Pure ML-DSA는 null 해시·255 B 이하 context·비동기 오프로딩이 필수이며, 4.8 KB PQ-JWT는 쿠키 대신 BFF 세션 또는 Bearer 화이트리스트로 격리합니다.',
  }),
  kms: Object.freeze({
    step1Label: '탐지된 취약 경계 · kms.js / openssl.cnf',
    detected: 'DecapsulateCommand({ CiphertextBlob })\ndefault_properties = fips=yes',
    step2Label: '권고 전환 · 점검 44·46번 (FIPS 140-3)',
    codeTokens: Object.freeze([
      { kind: 'hl', text: 'SharedSecretCiphertextBlob' },
      { kind: 'plain', text: ' -> ' },
      { kind: 'kw', text: 'AES-256-GCM' },
      { kind: 'plain', text: ' setAAD() 키 확인\n.include ' },
      { kind: 'hl', text: 'fipsmodule.cnf (#5586)' },
      { kind: 'plain', text: ' · ACVP · CBOM · KpqC' },
    ]),
    step3Label: '점검 결과 · pg-defense check',
    verdict: '필드 이름 오류 · FIPS 모듈 누락',
    explain: 'AWS KMS의 공식 필드 이름과 복호화 뒤 키 확인(AEAD) 여부, OpenSSL FIPS Provider 3.5.9(CMVP #5586) 설정 누락을 지적합니다. 실제 배포 환경의 FIPS 증거는 따로 필요합니다.',
  }),
});

// Dual-layer automatic tour covers SQLi (normal + attack) and all four v0.9.0 PQC scenarios.
// Each step completes the 1,400 ms 3-stage CSS pulse (PLAYBACK_MS = 1,600 ms) plus readable dwell
// (2,200 ms × 5 + 1,600 ms = 12,600 ms), matching ProjectMotion's full-sequence tour rhythm.
const DUAL_STEP_MS = 2200;
export const DUAL_TOUR_STEPS = Object.freeze([
  Object.freeze({ mode: 'sqli', sample: 'min@example.org', ms: DUAL_STEP_MS }),
  Object.freeze({ mode: 'sqli', sample: "' OR '1'='1", ms: DUAL_STEP_MS }),
  Object.freeze({ mode: 'pqc', pqc: 'tls', ms: DUAL_STEP_MS }),
  Object.freeze({ mode: 'pqc', pqc: 'storage', ms: DUAL_STEP_MS }),
  Object.freeze({ mode: 'pqc', pqc: 'sign', ms: DUAL_STEP_MS }),
  Object.freeze({ mode: 'pqc', pqc: 'kms', ms: PLAYBACK_MS }),
]);

export function isInjectionProbe(value) {
  return typeof value === 'string' && ATTACK_PATTERN.test(value);
}

export class PgBindingDemo {
  // onEdit(true): the input holds text that the visitor has typed. onEdit(false): it holds an example or nothing.
  constructor({ root = document, onInteract, onEdit } = {}) {
    this.slide = root.getElementById('spg');
    this.figure = this.slide?.querySelector('[data-pg-demo]');
    if (!this.figure) return;
    this.input = this.figure.querySelector('[data-pg-input]');
    this.values = this.figure.querySelector('[data-pg-values]');
    this.result = this.figure.querySelector('[data-pg-result]');
    this.explain = this.figure.querySelector('[data-pg-explain]');
    this.caption = this.figure.querySelector('[data-pg-caption]') || null;
    this.codeEl = this.figure.querySelector('[data-pg-code]') || null;
    this.step1Label = this.figure.querySelector('[data-pg-step1-label]') || null;
    this.step2Label = this.figure.querySelector('[data-pg-step2-label]') || null;
    this.step3Label = this.figure.querySelector('[data-pg-step3-label]') || null;
    this.samples = this.figure.querySelectorAll('[data-pg-sample]');
    this.modeButtons = [...(this.figure.querySelectorAll('[data-pg-mode]') || [])];
    this.pqcSamples = [...(this.figure.querySelectorAll('[data-pg-pqc-sample]') || [])];
    this.sqliPanel = this.figure.querySelector('[data-pg-panel="sqli"]') || null;
    this.pqcPanel = this.figure.querySelector('[data-pg-panel="pqc"]') || null;
    const form = this.form = this.figure.querySelector('[data-pg-form]');
    this.root = root;
    this.win = root.defaultView;
    this.motion = this.win.matchMedia?.('(prefers-reduced-motion: reduce)');
    this.events = new AbortController();
    this.timer = null;
    this.tour = null;
    this.active = false;
    this.inView = false;
    this.mode = 'sqli';
    this.pqcKey = 'tls';
    // previewed: the current visit has already played the examples or the visitor took over.
    this.previewed = false;
    // typed: the visitor wrote their own value, which a later visit must not overwrite.
    this.typed = false;
    this.pageHidden = false;
    const options = { signal: this.events.signal };

    const update = (typing = false) => {
      this.previewed = true;
      onInteract?.();
      this.stopTour();
      this.render();
      if (typing) {
        this.stop();
        if (this.canAnimate && this.input.value !== '') this.timer = this.win.setTimeout(() => this.play(), 180);
      } else {
        this.play();
      }
    };
    this.input.addEventListener('input', () => {
      this.mode = 'sqli';
      this.typed = true;
      onEdit?.(this.input.value !== '');
      update(true);
    }, options);
    // Listen on the whole figure so keyboard focus on .pg-mode-tabs (outside <form>) also halts autoplay.
    this.figure.addEventListener('focusin', () => {
      this.previewed = true;
      onInteract?.();
      this.pause();
    }, options);
    for (const sample of this.samples) {
      sample.addEventListener('click', () => {
        this.mode = 'sqli';
        this.input.value = sample.dataset.pgSample;
        this.typed = false;
        onEdit?.(false);
        update();
      }, options);
    }
    for (const btn of this.modeButtons) {
      btn.addEventListener('click', () => {
        const nextMode = btn.dataset.pgMode === 'pqc' ? 'pqc' : 'sqli';
        this.mode = nextMode;
        update();
      }, options);
    }
    for (const btn of this.pqcSamples) {
      btn.addEventListener('click', () => {
        const key = btn.dataset.pgPqcSample;
        if (Object.hasOwn(PQC_SCENARIOS, key)) {
          this.mode = 'pqc';
          this.pqcKey = key;
          update();
        }
      }, options);
    }
    // Enter in the single field still submits the form without a visible button.
    form.addEventListener('submit', event => {
      event.preventDefault();
      update();
    }, options);
    root.addEventListener('visibilitychange', () => {
      if (root.hidden) this.pause();
      else this.maybeStartTour();
    }, options);
    this.win.addEventListener('pagehide', () => {
      this.pageHidden = true;
      this.pause();
    }, options);
    this.win.addEventListener('pageshow', () => {
      this.pageHidden = false;
      this.render();
      this.maybeStartTour();
    }, options);
    const syncMotion = () => {
      if (!this.motion?.matches) return;
      this.previewed = true;
      this.pause();
    };
    this.motion?.addEventListener('change', syncMotion, options);
    syncMotion();
    if (this.win.IntersectionObserver) {
      this.observer = new this.win.IntersectionObserver(entries => {
        const entry = entries[entries.length - 1];
        this.inView = Boolean(entry.isIntersecting && entry.intersectionRatio >= 0.35);
        if (!entry.isIntersecting) this.pause();
        else if (this.inView) this.maybeStartTour();
      }, { threshold: [0, 0.35] });
    }
    this.render();
    this.figure.dataset.pgReady = '';
  }

  renderCodeTokens(tokens) {
    if (!this.codeEl) return;
    if (typeof this.root.createElement === 'function' && typeof this.codeEl.replaceChildren === 'function') {
      const nodes = tokens.map(tok => {
        if (tok.kind === 'kw' || tok.kind === 'hl') {
          const el = this.root.createElement(tok.kind === 'kw' ? 'span' : 'b');
          el.textContent = tok.text;
          return el;
        }
        return this.root.createTextNode ? this.root.createTextNode(tok.text) : tok.text;
      });
      this.codeEl.replaceChildren(...nodes);
      return;
    }
    this.codeEl.textContent = tokens.map(tok => tok.text).join('');
  }

  render() {
    this.figure.dataset.pgView = this.mode;
    for (const btn of this.modeButtons) {
      btn.setAttribute('aria-pressed', String(btn.dataset.pgMode === this.mode));
    }
    if (this.sqliPanel) this.sqliPanel.hidden = this.mode !== 'sqli';
    if (this.pqcPanel) this.pqcPanel.hidden = this.mode !== 'pqc';

    if (this.mode === 'pqc') {
      const scenario = PQC_SCENARIOS[this.pqcKey] || PQC_SCENARIOS.tls;
      if (this.caption) this.caption.textContent = PQC_CAPTION;
      if (this.step1Label) this.step1Label.textContent = scenario.step1Label;
      if (this.step2Label) this.step2Label.textContent = scenario.step2Label;
      if (this.step3Label) this.step3Label.textContent = scenario.step3Label;
      this.values.textContent = scenario.detected;
      this.renderCodeTokens(scenario.codeTokens);
      this.figure.dataset.pgMatch = 'yes';
      this.figure.dataset.pgAttack = 'no';
      if (this.result.textContent !== scenario.verdict) this.result.textContent = scenario.verdict;
      if (this.explain && this.explain.textContent !== scenario.explain) this.explain.textContent = scenario.explain;
      for (const btn of this.pqcSamples) {
        btn.setAttribute('aria-pressed', String(btn.dataset.pgPqcSample === this.pqcKey));
      }
      return;
    }

    const email = this.input.value;
    const id = PEOPLE.get(email);
    const attack = id === undefined && isInjectionProbe(email);
    if (this.caption) this.caption.textContent = SQLI_CAPTION;
    if (this.step1Label) this.step1Label.textContent = '격리된 값 배열';
    if (this.step2Label) this.step2Label.textContent = '고정된 SQL 본문';
    if (this.step3Label) this.step3Label.textContent = '예시 조회 결과';
    this.renderCodeTokens(SQLI_CODE_TOKENS);
    this.values.textContent = JSON.stringify([email]);
    this.figure.dataset.pgMatch = id === undefined ? 'no' : 'yes';
    this.figure.dataset.pgAttack = attack ? 'yes' : 'no';
    const result = email === ''
      ? '이메일을 입력하세요'
      : attack
        ? '공격 차단 · 0행'
        : id === undefined
          ? '0행'
          : `1행 · id ${id}`;
    if (this.result.textContent !== result) this.result.textContent = result;
    if (this.explain) {
      const note = email === ''
        ? '브라우저의 예시 데이터로 $1 바인딩과 양자내성암호(PQC) 점검 예시 네 가지를 살펴봅니다.'
        : attack
          ? '입력 문자열 전체를 $1에 하나의 값으로 전달합니다. SQL 조건은 그대로이며 예시 데이터에 일치하는 행이 없습니다.'
          : id === undefined
            ? '지정한 값과 일치하는 행이 없습니다. SQL 문장은 그대로 유지됩니다.'
            : '입력값을 $1에 바인딩합니다. 예시 데이터에서 해당 값과 일치하는 한 행을 반환합니다.';
      if (this.explain.textContent !== note) this.explain.textContent = note;
    }
    for (const sample of this.samples) {
      sample.setAttribute('aria-pressed', String(email === sample.dataset.pgSample));
    }
  }

  isSample(value) {
    return [...this.samples].some(sample => sample.dataset.pgSample === value);
  }

  get canAnimate() {
    return this.active && !this.pageHidden && !this.root.hidden && !this.motion?.matches;
  }

  hasActiveFocus() {
    const active = this.root.activeElement;
    if (!active) return false;
    return Boolean(this.figure.contains?.(active) || this.form?.contains?.(active));
  }

  maybeStartTour() {
    if (!this.inView || this.previewed || !this.canAnimate) return;
    this.previewed = true;
    // A browser can restore form state without sending an input event, so only a sample value replays.
    if (!this.typed && this.isSample(this.input.value) && !this.hasActiveFocus()) this.startTour();
    else this.render();
  }

  activateSlide(slide) {
    if (!this.figure || this.active === (slide === this.slide)) return;
    this.active = slide === this.slide;
    this.inView = false;
    if (this.active) {
      // Every visit to the slide plays the examples once while it is visible.
      // A run cut short by scrolling away or hiding the tab starts again on the next visit.
      this.previewed = Boolean(this.motion?.matches);
      this.observer?.observe(this.figure);
    } else {
      this.observer?.disconnect();
      this.pause();
    }
  }

  play(durationMs = PLAYBACK_MS) {
    const replay = 'pgPlaying' in this.figure.dataset;
    this.stop();
    if (!this.canAnimate || (this.mode === 'sqli' && this.input.value === '')) return;
    if (replay) void this.figure.offsetWidth;
    this.figure.dataset.pgPlaying = '';
    const id = this.win.setTimeout(() => {
      if (this.timer === id) this.stop();
    }, durationMs);
    this.timer = id;
  }

  stop() {
    this.win.clearTimeout(this.timer);
    this.timer = null;
    delete this.figure.dataset.pgPlaying;
  }

  startTour() {
    if (!this.canAnimate || this.tour) return;
    const tour = this.tour = { timer: null };
    this.figure.dataset.pgTouring = '';
    this.result.setAttribute('aria-live', 'off');
    const useDual = this.modeButtons.length > 0 && this.pqcSamples.length > 0;
    const steps = useDual
      ? DUAL_TOUR_STEPS
      : [...this.samples].map((sample, idx, arr) => ({
          mode: 'sqli',
          sample: sample.dataset.pgSample,
          ms: idx + 1 === arr.length ? PLAYBACK_MS : SAMPLE_INTERVAL_MS,
        }));
    const show = index => {
      if (this.tour !== tour) return;
      const step = steps[index];
      this.mode = step.mode;
      if (step.mode === 'sqli') {
        this.input.value = step.sample;
      } else {
        this.pqcKey = step.pqc;
      }
      this.render();
      this.play(Math.min(PLAYBACK_MS, step.ms));
      const last = index + 1 === steps.length;
      tour.timer = this.win.setTimeout(() => {
        if (this.tour !== tour) return;
        if (last) {
          this.stopTour();
          this.stop();
        } else {
          show(index + 1);
        }
      }, step.ms);
    };
    show(0);
  }

  stopTour() {
    if (!this.tour) return;
    this.win.clearTimeout(this.tour.timer);
    this.tour = null;
    delete this.figure.dataset.pgTouring;
    this.result.setAttribute('aria-live', 'polite');
  }

  pause() {
    this.stopTour();
    this.stop();
  }

  dispose() {
    if (!this.figure) return;
    this.active = false;
    this.observer?.disconnect();
    this.pause();
    this.events.abort();
    delete this.figure.dataset.pgReady;
  }
}
