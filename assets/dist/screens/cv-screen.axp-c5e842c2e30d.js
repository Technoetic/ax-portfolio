import { buildReloadUrl, cleanBootstrapUrl } from '../shared/routes.axp-c5e842c2e30d.js';

export class CvScreen {
  constructor({
    root = document,
    version,
    countUp = null,
    reveal = null,
    assign = url => location.assign(url),
    replace = url => location.replace(url),
  }) {
    this.root = root;
    this.version = version;
    this.countUp = countUp;
    this.reveal = reveal;
    this.assign = assign;
    this.replace = replace;
    this.abort = new AbortController();
    this.navSeq = 0;
    this.touchSeq = 0;
    this.hasUserInteracted = false;
    this.disposed = false;
  }

  mount() {
    this.banner = this.root.getElementById('cv-update-status');
    const signal = this.abort.signal;

    // A screen reader can send a click without a key or a pointer.
    const touched = () => {
      this.touchSeq++;
      this.hasUserInteracted = true;
    };
    for (const type of ['pointerdown', 'touchstart', 'keydown', 'wheel', 'click']) {
      window.addEventListener(type, touched, { passive: true, capture: true, signal });
    }

    const backgroundCheck = async () => {
      await this.version.refresh();
      if (!this.disposed) this.syncBanner();
    };
    window.addEventListener('focus', backgroundCheck, { signal });
    window.addEventListener('pageshow', event => {
      if (event.persisted) backgroundCheck();
    }, { signal });
    this.root.addEventListener('visibilitychange', () => {
      if (!this.root.hidden) backgroundCheck();
    }, { signal });

    this.root.addEventListener('click', event => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const anchor = event.target instanceof Element ? event.target.closest('a[href]') : null;
      if (!anchor || anchor.hasAttribute('download') || anchor.target === '_blank') return;

      let target;
      try {
        target = new URL(anchor.getAttribute('href'), location.href);
      } catch {
        return;
      }
      // Mail and phone links have no origin either.
      if (target.origin !== location.origin) return;

      const sameDocument = target.pathname === location.pathname && target.search === location.search;
      // The browser follows a link inside the page by itself. It adds the history entry, moves the
      // start of the Tab order and scrolls as the style sheet says, without waiting for the network.
      if (sameDocument && target.hash) this._applyUpdate(target.href);
      else this._openDocument(event, target);
    }, { signal });
    window.addEventListener('hashchange', () => {
      this.hasUserInteracted = true;
      this.reveal?.syncScope(null, { immediate: true });
      this.countUp?.syncScope(null, { settleAbove: true });
    }, { signal });

    if (location.hash && location.hash.length > 1) {
      let hashId = '';
      try {
        hashId = decodeURIComponent(location.hash.slice(1));
      } catch {
        hashId = '';
      }
      const targetEl = hashId ? this.root.getElementById(hashId) : null;
      targetEl?.scrollIntoView({ behavior: 'instant', block: 'start' });
      this.reveal?.syncScope(null, { immediate: true });
      this.countUp?.syncScope(null, { settleAbove: true });
    }
  }

  // Load a new deployment in the section that has just opened. Leave the page alone when the
  // reader has moved on or started to use it. There is no input on this page that could be lost.
  // Without a connection a reload would replace a working page with an error page.
  async _applyUpdate(href) {
    const seq = ++this.navSeq;
    const touches = this.touchSeq;
    const decision = await this.version.navigation(href);
    if (this.disposed || seq !== this.navSeq) return;
    const stayed = touches === this.touchSeq && cleanBootstrapUrl(location.href) === cleanBootstrapUrl(href);
    if (decision.kind === 'reload' && stayed && this.version.status !== 'unavailable') {
      this.replace(buildReloadUrl(href, decision.buildId));
    } else this.syncBanner();
  }

  // Another page checks the version by itself when it opens, so only a known deployment changes
  // the address. Other projects on this server never get the parameter.
  _openDocument(event, target) {
    if (!this.version.pendingBuild || !target.pathname.startsWith(new URL('./', location.href).pathname)) return;
    event.preventDefault();
    this.assign(buildReloadUrl(target.href, this.version.pendingBuild));
  }

  syncBanner() {
    if (!this.banner) return;
    if (this.version.pendingBuild) {
      this.banner.hidden = false;
      this.banner.textContent = '새 버전이 배포됐습니다. 다음 목차 또는 페이지 이동 시 최신 문서로 자동 전환됩니다.';
    } else {
      this.banner.hidden = true;
      this.banner.textContent = '';
    }
  }

  dispose() {
    this.disposed = true;
    this.countUp?.dispose();
    this.reveal?.dispose();
    this.abort.abort();
  }
}
