import { MOBILE_QUERY, MOBILE_MAIN_ORDER } from './mobile-cards.axp-71a594e67f4c.js';
import { FLOW_QUERY } from '../shared/reading-flow.axp-71a594e67f4c.js';
import { BOOTSTRAP_PARAM, buildReloadUrl, cleanBootstrapUrl, parseSlideHash } from '../shared/routes.axp-71a594e67f4c.js';
import { VaultInteraction } from '../visuals/vault-interaction.axp-71a594e67f4c.js';
import { ProjectMotion } from '../visuals/project-motion.axp-71a594e67f4c.js';
import { PgBindingDemo } from '../visuals/pg-binding-demo.axp-71a594e67f4c.js';

const APPENDIX = 'appendix';
const LINE_SCROLL = 56;
const WHEEL_PAUSE = 250;

// How far an element can still scroll up (-1) or down (1).
const remaining = (el, direction) =>
  direction > 0 ? el.scrollHeight - el.clientHeight - el.scrollTop : el.scrollTop;

export class DeckScreen {
  constructor({
    root = document,
    version,
    charts = null,
    countUp = null,
    reveal = null,
    reducedMotion = false,
    cards = null,
    assign = url => location.assign(url),
    replace = url => location.replace(url),
  }) {
    this.root = root;
    this.version = version;
    this.charts = charts;
    this.countUp = countUp;
    this.reveal = reveal;
    this.reducedMotion = reducedMotion;
    this.cards = cards;
    this.mobile = false;
    this.assign = assign;
    this.replace = replace;
    this.abort = new AbortController();
    this.leaveTimers = new Map();
    this.slides = [...this.root.querySelectorAll('#deck > .slide')];
    this.slideIds = this.slides.map(slide => slide.id);
    this.total = this.slides.length;
    this.currentIndex = 0;
    this.navSeq = 0;
    this.touchSeq = 0;
    this.wheelTimer = null;
    this.wheelLocked = false;
    this.wheelAt = -Infinity;
    this.wheelSlide = null;
    this.wheelReading = false;
    this.hasUserInteracted = false;
    this.editState = { dirty: false, saving: false };
    this.disposed = false;
    this.flowFrame = null;
    this.handledHref = null;
  }

  setEditState(patch) {
    this.editState = { ...this.editState, ...patch };
    this.syncUpdateBanner();
  }

  readEditState() {
    return { ...this.editState };
  }

  mount() {
    const interactions = { root: this.root, onInteract: () => { this.hasUserInteracted = true; } };
    this.vault = new VaultInteraction(interactions);
    this.projectMotion = new ProjectMotion(interactions);
    // Typed text stops the reload for a new deployment. It never stops a move or a link of the visitor.
    this.pgBinding = new PgBindingDemo({ ...interactions, onEdit: dirty => this.setEditState({ dirty }) });
    this.counter = this.root.getElementById('counter');
    this.progress = this.root.getElementById('progress');
    this.dotsWrap = this.root.getElementById('dots');
    this.sectionSelect = this.root.getElementById('section-select');
    this.sectionStatus = this.root.getElementById('section-status');
    this.updateBanner = this.root.getElementById('update-status');
    this.prevBtn = this.root.getElementById('prev');
    this.nextBtn = this.root.getElementById('next');
    this.tabIcon = this.root.querySelector('link[rel="icon"]');
    this.defaultIcon = this.tabIcon?.getAttribute('href');

    this.cardActions = {
      onDetail: () => this._toggleMobileDetail(true),
      onClose: () => this._toggleMobileDetail(false),
      onFeatured: () => this.navigateToIndex(this.slideIds.indexOf('sdhis'), { focus: true, mobileDetail: false }),
    };
    this._bindReadingFlow();
    this._buildNavigationControls();
    this._bindEvents();

    this.root.documentElement.classList.add('js');
    this._syncInitialHash();
    this.root.getElementById('loader')?.remove();
  }

  _part(slide) {
    return slide.dataset.part || 'main';
  }

  // Previous, next, the dots and the counter stay inside the part that holds the current slide.
  _peers(slide = this.slides[this.currentIndex]) {
    const part = this._part(slide);
    if (this.mobile && part !== APPENDIX) return MOBILE_MAIN_ORDER.map(id => this.slides.find(item => item.id === id)).filter(Boolean);
    return this.slides.filter(other => this._part(other) === part);
  }

  _sectionTitle(slide) {
    return slide.dataset.title || slide.querySelector('h1, h2')?.textContent.trim() || slide.id;
  }

  _sectionLabel(slide) {
    const prefix = this._part(slide) === APPENDIX ? '부록 ' : '';
    return `${prefix}${this._peers(slide).indexOf(slide) + 1}. ${this._sectionTitle(slide)}`;
  }

  _buildNavigationControls() {
    const signal = this.abort.signal;
    this.dotsWrap?.replaceChildren();
    this.slides.forEach((slide, index) => {
      slide.tabIndex = -1;
      if (!this.dotsWrap) return;
      const button = this.root.createElement('button');
      button.type = 'button';
      button.setAttribute('aria-label', this._sectionLabel(slide));
      button.setAttribute('aria-controls', slide.id);
      button.addEventListener('click', event => {
        this.hasUserInteracted = true;
        this.navigateToIndex(index);
        this._returnKeys(event);
      }, { signal });
      this.dotsWrap.appendChild(button);
    });
    this.dots = this.dotsWrap ? [...this.dotsWrap.children] : [];

    if (this.sectionSelect) {
      this._renderSectionSelect();
      this.sectionSelect.addEventListener('change', () => {
        this.hasUserInteracted = true;
        const index = this.slides.findIndex(slide => slide.id === this.sectionSelect.value);
        if (index >= 0) this.navigateToIndex(index);
      }, { signal });
    }
  }

  _renderSectionSelect() {
    if (!this.sectionSelect) return;
    this.sectionSelect.replaceChildren();
    let group;
    const slides = this.mobile ? [...this._peers(this.slides[0]), ...this.slides.filter(slide => this._part(slide) === APPENDIX)] : this.slides;
    for (const slide of slides) {
      const label = this.mobile && this._part(slide) !== APPENDIX ? '포트폴리오 카드' : slide.dataset.group;
      if (!label) group = null;
      else if (group?.label !== label) {
        group = this.root.createElement('optgroup');
        group.label = label;
        this.sectionSelect.appendChild(group);
      }
      (group || this.sectionSelect).appendChild(new Option(this._sectionLabel(slide), slide.id));
    }
    this.sectionSelect.value = this.slides[this.currentIndex].id;
    this.dots?.forEach((dot, index) => dot.setAttribute('aria-label', this._sectionLabel(this.slides[index])));
  }

  _mobileDetailForHistory(index) {
    const id = this.slides[index].id;
    const saved = history.state?.mobileCard;
    // Existing explicit section links still open their full detail.
    return saved?.id === id ? Boolean(saved.detail) : id !== 's0';
  }

  _toggleMobileDetail(detail) {
    if (!this.mobile || this.cards.detail === detail) return;
    this.hasUserInteracted = true;
    this.touchSeq++;
    const slide = this.slides[this.currentIndex];
    this.cards.show(slide, detail);
    history.replaceState({ ...history.state, mobileCard: { id: slide.id, detail } }, '');
    slide.scrollTop = 0;
    this.cards.focusToggle(slide);
    this._activateContent(slide);
  }

  _bindReadingFlow() {
    const signal = this.abort.signal;
    const query = window.matchMedia?.(FLOW_QUERY);
    const mobileQuery = this.cards && new URL(location.href).searchParams.get('view') !== 'reading'
      ? window.matchMedia?.(MOBILE_QUERY) : null;
    this.header = this.root.querySelector('.site-header');
    this.mobile = Boolean(mobileQuery?.matches);
    this.flow = Boolean(query?.matches) && !this.mobile;
    this.savedRestoration = history.scrollRestoration;
    this._setReadingMode();
    const changeMode = () => {
      const reading = this.readingPosition;
      const oldMobile = this.mobile;
      const oldFlow = this.flow;
      this.mobile = Boolean(mobileQuery?.matches);
      this.flow = Boolean(query?.matches) && !this.mobile;
      if (oldMobile === this.mobile && oldFlow === this.flow) return;
      this._setReadingMode();
      if (oldMobile !== this.mobile) this._renderSectionSelect();
      // Do not recreate forms or tool demos. Preserve the chapter across screen widths.
      this.showSlide(this.currentIndex, {
        historyMode: 'none', immediate: true, reading,
        mobileDetail: this.mobile && this.slides[this.currentIndex].id !== 's0',
      });
    };
    query?.addEventListener('change', changeMode, { signal });
    mobileQuery?.addEventListener('change', changeMode, { signal });

    const schedule = () => {
      if (!this.flow || this.flowFrame != null) return;
      this.flowFrame = window.requestAnimationFrame(() => {
        this.flowFrame = null;
        if (this.flow && !this.disposed) this._syncReadingPosition();
      });
    };
    window.addEventListener('scroll', schedule, { passive: true, signal });
    window.addEventListener('resize', schedule, { passive: true, signal });
    // On a wide window each slide scrolls by itself, and such an event does not bubble up to the window.
    // A new layout may cut the position back before the change event comes, so this asks the query as well.
    window.addEventListener('scroll', ({ target }) => {
      const slide = this.slides[this.currentIndex];
      if (this.flow || query?.matches || target !== slide) return;
      this.readingPosition = { id: slide.id, width: window.innerWidth, offset: slide.scrollTop };
    }, { passive: true, capture: true, signal });
  }

  _setReadingMode() {
    if (this.cards) {
      this.root.documentElement.dataset.mobileCards = String(this.mobile);
      if (this.mobile && !this.cards.cards.size) this.cards.mount(this.slides, this.cardActions);
      if (!this.mobile) {
        this.cards.unmount();
        delete this.root.documentElement.dataset.mobileDetail;
      }
    }
    if (this.savedRestoration != null) {
      history.scrollRestoration = this.flow ? 'manual' : this.savedRestoration;
    }
    if (this.flow) {
      // Desktop animations observe each slide as its own scroll container.
      // Settle pending content before exposing all sections in document order.
      this.reveal?.revealAll();
      this.countUp?.finishAll();
    }
  }

  _headerBottom() {
    return this.header?.getBoundingClientRect().bottom ?? 0;
  }

  _readingInset(headerBottom) {
    return Math.min(112, Math.max(0, window.innerHeight - headerBottom) / 5);
  }

  _syncReadingPosition() {
    // A width reflow can move earlier chapters by more than an entire viewport.
    // Keep the last reading offset until the new layout has settled.
    const current = this.slides[this.currentIndex];
    if (this.readingPosition?.id === current.id && this.readingPosition.width !== window.innerWidth) {
      this._scrollToSection(current, this.readingPosition);
      return;
    }
    const top = this._headerBottom();
    const marker = top + this._readingInset(top);
    const peers = this._peers(current);
    let slide = peers[0];
    if (window.scrollY + window.innerHeight >= this.root.documentElement.scrollHeight - 1) {
      slide = peers.at(-1);
    } else {
      for (const next of peers.slice(1)) {
        if (next.getBoundingClientRect().top > marker) break;
        slide = next;
      }
    }
    this.readingPosition = { id: slide.id, width: window.innerWidth, offset: top - slide.getBoundingClientRect().top };
    if (slide === current) return;
    // A screen reader or the scroll bar reads on without any other event.
    this.touchSeq++;
    this.hasUserInteracted = true;
    // Reading is not a navigation request. Never run a deployment check, steal
    // focus or add a history entry as a section passes the reading line.
    this.showSlide(this.slides.indexOf(slide), { historyMode: 'replace', fromScroll: true });
  }

  _scrollToSection(slide, saved) {
    const rect = slide.getBoundingClientRect();
    const header = this._headerBottom();
    let offset = 0;
    if (saved?.id === slide.id && Number.isFinite(saved.offset)) {
      // Keep the reading line inside this chapter after a change in width or
      // viewport height. One pixel on each edge covers fractional scroll rounding.
      const inset = this._readingInset(header);
      const first = Math.min(0, 1 - inset);
      const last = Math.max(0, rect.height - inset - 1);
      offset = Math.max(first, Math.min(saved.offset, last));
    }
    const top = window.scrollY + rect.top - header;
    this.readingPosition = { id: slide.id, width: window.innerWidth, offset };
    window.scrollTo({ top: Math.max(0, top + offset), behavior: 'instant' });
  }

  _slideHref(slide) {
    const clean = new URL(cleanBootstrapUrl(location.href, BOOTSTRAP_PARAM));
    clean.hash = encodeURIComponent(slide.id);
    return clean.href;
  }

  _slideFromHash() {
    const parsed = parseSlideHash(location.hash, this.slideIds);
    return {
      index: Math.max(0, this.slideIds.indexOf(parsed.id)),
      historyMode: parsed.aliased || parsed.unknown ? 'replace' : 'none',
    };
  }

  _syncInitialHash() {
    const { index, historyMode } = this._slideFromHash();
    this.showSlide(index, { historyMode, focus: false, immediate: true, mobileDetail: this._mobileDetailForHistory(index) });
  }

  _onHistoryChange(event) {
    // Back and forward send popstate and then hashchange for one move. The first one has already moved.
    if (event.type === 'hashchange' && this.handledHref === location.href) {
      this.handledHref = null;
      return;
    }
    this.hasUserInteracted = true;
    const { index, historyMode } = this._slideFromHash();
    this.navigateToIndex(index, { historyMode, isHistoryNavigation: true, mobileDetail: this._mobileDetailForHistory(index) });
    this.handledHref = event.type === 'popstate' ? location.href : null;
  }

  _step(delta) {
    const peers = this._peers();
    const next = peers[peers.indexOf(this.slides[this.currentIndex]) + delta];
    if (next) {
      if (this.mobile) this.root.documentElement.dataset.cardDirection = delta < 0 ? 'back' : 'next';
      this.navigateToIndex(this.slides.indexOf(next));
    }
  }

  // Every slide is already in the document, so the move never waits for the network.
  async navigateToIndex(targetIndex, { historyMode = 'push', focus = false, isHistoryNavigation = false, mobileDetail = focus } = {}) {
    if (this.disposed) return;
    const index = Math.max(0, Math.min(this.total - 1, targetIndex));
    if (!this.flow && !isHistoryNavigation && historyMode === 'push' && index === this.currentIndex) {
      if (this.mobile && mobileDetail && !this.cards.detail) this._toggleMobileDetail(true);
      return;
    }
    const seq = ++this.navSeq;
    this.showSlide(index, { historyMode, focus, restore: isHistoryNavigation, mobileDetail });
    await this._applyUpdate(seq);
  }

  // Load a new deployment on the slide that has just opened. Leave the page alone when
  // the reader has moved on or started to use it, or when an input is not saved yet.
  // Without a connection a reload would replace a working page with an error page.
  async _applyUpdate(seq) {
    const touches = this.touchSeq;
    const href = this._slideHref(this.slides[this.currentIndex]);
    const decision = await this.version.navigation(href, () => this.readEditState());
    if (this.disposed || seq !== this.navSeq) return;
    if (decision.kind === 'reload' && touches === this.touchSeq && this.version.status !== 'unavailable') {
      this.replace(buildReloadUrl(href, decision.buildId));
    } else this.syncUpdateBanner();
  }

  showSlide(index, { historyMode = 'push', focus = false, immediate = false, fromScroll = false, restore = false, reading = null, mobileDetail = false } = {}) {
    const previous = this.slides[this.currentIndex];
    const nextIndex = Math.max(0, Math.min(this.total - 1, index));
    const nextSlide = this.slides[nextIndex];
    const changed = previous !== nextSlide;
    const focused = this.root.activeElement;
    if (this.flow && changed && historyMode === 'push') {
      const offset = this._headerBottom() - previous.getBoundingClientRect().top;
      history.replaceState({ ...history.state, readingPosition: { id: previous.id, offset } }, '');
    }

    if (changed && !fromScroll) this.readingPosition = null;
    this.currentIndex = nextIndex;
    this.root.documentElement.dataset.part = this._part(nextSlide);
    if (this.mobile) this.cards.show(nextSlide, mobileDetail);
    // Reuse the list artwork for deep links, history navigation and reading mode.
    if (this.defaultIcon) {
      const mark = this.root.getElementById(`tool-icon-${nextSlide.id}`);
      const href = mark?.getAttribute('src') || this.defaultIcon;
      if (this.tabIcon.getAttribute('href') !== href) this.tabIcon.setAttribute('href', href);
    }

    if (this.flow && fromScroll) {
      previous.classList.remove('active');
      nextSlide.classList.add('active');
    } else if (this.flow || this.mobile || immediate || this.reducedMotion || !changed) {
      for (const timer of this.leaveTimers.values()) clearTimeout(timer);
      this.leaveTimers.clear();
      this.slides.forEach((slide, idx) => {
        const active = idx === nextIndex;
        slide.classList.remove('is-entering', 'is-leaving');
        slide.classList.toggle('active', active);
        slide.inert = !this.flow && !active;
        slide.setAttribute('aria-hidden', String(slide.inert));
      });
      if (changed) nextSlide.scrollTop = 0;
    } else {
      if (previous) {
        clearTimeout(this.leaveTimers.get(previous));
        previous.classList.remove('active', 'is-entering');
        previous.classList.add('is-leaving');
        previous.inert = true;
        previous.setAttribute('aria-hidden', 'true');
        const timer = setTimeout(() => {
          previous.classList.remove('is-leaving');
          this.leaveTimers.delete(previous);
        }, 520);
        this.leaveTimers.set(previous, timer);
      }

      clearTimeout(this.leaveTimers.get(nextSlide));
      this.leaveTimers.delete(nextSlide);
      nextSlide.classList.remove('is-leaving', 'active');
      nextSlide.classList.add('is-entering');
      nextSlide.inert = false;
      nextSlide.setAttribute('aria-hidden', 'false');
      nextSlide.scrollTop = 0;
      void nextSlide.offsetWidth;
      nextSlide.classList.add('active');
      nextSlide.classList.remove('is-entering');
    }

    this._syncControls(nextSlide);

    const hash = `#${encodeURIComponent(nextSlide.id)}`;
    if (historyMode !== 'none' && location.hash !== hash) {
      const state = this.mobile ? { ...history.state, mobileCard: { id: nextSlide.id, detail: Boolean(mobileDetail) } }
        : this.flow ? { ...history.state, readingPosition: null } : history.state;
      history[historyMode === 'replace' ? 'replaceState' : 'pushState'](state, '', hash);
    }

    if (this.mobile && historyMode !== 'none' && location.hash === hash) {
      history.replaceState({ ...history.state, mobileCard: { id: nextSlide.id, detail: Boolean(mobileDetail) } }, '');
    }
    if (this.flow && !fromScroll) this._scrollToSection(nextSlide, reading ?? (restore && history.state?.readingPosition));
    else if (reading?.id === nextSlide.id) nextSlide.scrollTop = Math.max(0, reading.offset);
    if (focus || (!fromScroll && this._losesFocus(focused, nextSlide))) nextSlide.focus({ preventScroll: true });
    this._activateContent(nextSlide);
  }

  _activateContent(slide) {
    // A summary does not start an interactive demonstration that is still hidden.
    const content = this.mobile && !this.cards.detail ? null : slide;
    this.vault?.activateSlide(content);
    this.projectMotion?.activateSlide(content);
    this.pgBinding?.activateSlide(content);
    if (content && !this.flow) {
      this.reveal?.activateSlide(content);
      this.countUp?.activateScope(content);
    }
    if (content?.id === 's6') this.charts?.revealMetrics(content);
  }

  // The move takes away what holds the focus: a slide that is not shown any more, a dot of the
  // other part, or a button at the end of its part. A browser would drop the focus to the page.
  _losesFocus(focused, slide) {
    const holder = this.slides.find(other => other.contains(focused));
    if (!holder) return Boolean(focused?.hidden || focused?.disabled);
    return this.flow ? this._part(holder) !== this._part(slide) : holder !== slide;
  }

  _syncControls(slide) {
    const peers = this._peers(slide);
    const position = peers.indexOf(slide);
    const appendix = this._part(slide) === APPENDIX;
    this.dots.forEach((dot, index) => {
      const active = this.slides[index] === slide;
      dot.hidden = !peers.includes(this.slides[index]);
      dot.classList.toggle('on', active);
      if (active) dot.setAttribute('aria-current', 'step');
      else dot.removeAttribute('aria-current');
    });
    if (this.sectionSelect) this.sectionSelect.value = slide.id;
    const prefix = appendix ? '부록 ' : '';
    if (this.sectionStatus) {
      this.sectionStatus.textContent = `${prefix}${position + 1} / ${peers.length} · ${this._sectionTitle(slide)}`;
    }
    if (this.prevBtn) this.prevBtn.disabled = position === 0;
    if (this.nextBtn) this.nextBtn.disabled = position === peers.length - 1;
    if (this.counter) {
      const digits = value => String(value).padStart(2, '0');
      this.counter.textContent = `${prefix}${digits(position + 1)} / ${digits(peers.length)}`;
    }
    if (this.progress) {
      const ratio = peers.length > 1 ? position / (peers.length - 1) : 1;
      this.progress.style.transform = `scaleX(${ratio})`;
    }
  }

  syncUpdateBanner() {
    if (!this.updateBanner) return;
    this.updateBanner.hidden = !this.version.pendingBuild;
    this.updateBanner.textContent = !this.version.pendingBuild ? ''
      : this.editState.dirty || this.editState.saving
        ? '새 버전이 배포됐습니다. 입력한 값이 사라지지 않게 지금 화면을 유지합니다. 새로 고치면 적용합니다.'
        : '새 버전이 배포됐습니다. 다음 슬라이드로 이동하면 적용합니다.';
  }

  _isInteractive(target) {
    return target instanceof Element && Boolean(
      target.closest('a,button,input,textarea,select,summary,[role="button"],[contenteditable=""],[contenteditable="true"]'),
    );
  }

  // True when the focused control itself answers this key. All other keys keep moving the deck.
  _usesKey(target, key) {
    const el = target instanceof Element
      ? target.closest('a[href],button,input,textarea,select,summary,[role="button"],[contenteditable=""],[contenteditable="true"]')
      : null;
    if (!el || el.disabled) return false;
    if (el.matches('input[type="radio"]')) return key.startsWith('Arrow') || (key === ' ' && !el.checked);
    if (el.matches('input:not([type="checkbox"],[type="button"],[type="submit"],[type="reset"]),textarea,select,[contenteditable=""],[contenteditable="true"]')) return true;
    return key === 'Enter' || (key === ' ' && !el.matches('a[href]'));
  }

  // After a mouse click the pressed control keeps the focus, and Space would press it again.
  // Hand the keys back to the slide. Keyboard users keep their place in the controls.
  _returnKeys(event) {
    if (event.detail > 0) this.slides[this.currentIndex].focus({ preventScroll: true });
  }

  // A scroll area inside the slide, such as a long example, keeps the keys and the wheel until its end.
  _canScrollInside(target, direction) {
    const slide = this.slides[this.currentIndex];
    for (let el = target; el instanceof Element && el !== slide && slide.contains(el); el = el.parentElement) {
      if (remaining(el, direction) > 2 && /(auto|scroll)/.test(getComputedStyle(el).overflowY)) return true;
    }
    return false;
  }

  _insideHorizontalScroller(target) {
    for (let el = target; el instanceof Element && el !== this.root.body; el = el.parentElement) {
      if (el.matches('.slide')) continue;
      const style = getComputedStyle(el);
      if (/(auto|scroll)/.test(style.overflowX) && el.scrollWidth > el.clientWidth + 2) return true;
    }
    return false;
  }

  // Space and PageDown read the current slide to its end before they open the next one.
  // The header and the bottom bar cover part of the slide, so a step is smaller than the visible rest.
  _page(direction) {
    const slide = this.slides[this.currentIndex];
    const left = remaining(slide, direction);
    if (left <= 2) {
      this._step(direction);
      return;
    }
    const style = getComputedStyle(slide);
    const covered = (parseFloat(style.scrollPaddingTop) || 0) + (parseFloat(style.scrollPaddingBottom) || 0);
    const step = Math.max(80, (slide.clientHeight - covered) * 0.9);
    this._scrollSlide(direction * Math.min(step, left));
  }

  _scrollSlide(distance) {
    const behavior = this.reducedMotion || this.root.hidden ? 'instant' : 'smooth';
    this.slides[this.currentIndex].scrollBy({ top: distance, behavior });
  }

  _keyAction({ key, shiftKey, target }) {
    if (key === 'ArrowRight' || key === 'ArrowLeft') {
      return this._insideHorizontalScroller(target) ? null : () => this._step(key === 'ArrowRight' ? 1 : -1);
    }
    const slide = this.slides[this.currentIndex];
    const edge = { Home: 0, End: -1 }[key];
    const goal = edge === undefined ? slide : this._peers().at(edge);
    if (goal !== slide) return () => this.navigateToIndex(this.slides.indexOf(goal));
    // In the flow the document scrolls by itself.
    if (this.flow) return null;
    const direction = {
      ' ': shiftKey ? -1 : 1, PageDown: 1, PageUp: -1, ArrowDown: 1, ArrowUp: -1, End: 1, Home: -1,
    }[key];
    if (!direction || this._canScrollInside(target, direction)) return null;
    if (edge !== undefined) return () => this._scrollSlide(direction * remaining(slide, direction));
    if (!key.startsWith('Arrow')) return () => this._page(direction);
    // The browser scrolls a slide that holds the focus. Without focus nothing would move.
    if (slide.contains(target)) return null;
    return () => {
      slide.focus({ preventScroll: true });
      slide.scrollBy({ top: direction * LINE_SCROLL, behavior: 'instant' });
    };
  }

  _bindEvents() {
    const signal = this.abort.signal;

    // The rest of the spin that opened the slide is not a new action. A click
    // counts as well, because a screen reader sends it without a key or a pointer.
    // Only the chapter list gets one from the browser itself, after the choice.
    const touched = event => {
      if (event.type === 'wheel' && this._isOldSpin(event)) return;
      if (event.type === 'click' && this.sectionSelect?.contains(event.target)) return;
      this.touchSeq++;
      this.hasUserInteracted = true;
    };
    for (const type of ['pointerdown', 'touchstart', 'keydown', 'wheel', 'click']) {
      window.addEventListener(type, touched, { passive: true, capture: true, signal });
    }

    for (const [button, delta] of [[this.prevBtn, -1], [this.nextBtn, 1]]) {
      button?.addEventListener('click', event => {
        this.hasUserInteracted = true;
        this._step(delta);
        this._returnKeys(event);
      }, { signal });
    }

    const onHistory = event => this._onHistoryChange(event);
    window.addEventListener('popstate', onHistory, { signal });
    window.addEventListener('hashchange', onHistory, { signal });

    // Background deployment checks on focus, visibility restore, and BFCache pageshow
    const backgroundCheck = async () => {
      await this.version.refresh();
      if (!this.disposed) this.syncUpdateBanner();
    };
    window.addEventListener('focus', backgroundCheck, { signal });
    window.addEventListener('pageshow', event => {
      if (event.persisted) backgroundCheck();
    }, { signal });
    this.root.addEventListener('visibilitychange', () => {
      if (!this.root.hidden) backgroundCheck();
    }, { signal });

    // Slide jump links & same-origin HTML links (cv.html)
    this.root.addEventListener('click', event => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const anchor = event.target instanceof Element ? event.target.closest('a[href]') : null;
      if (!anchor) return;

      if (anchor.matches('.skip-link')) {
        event.preventDefault();
        this.slides[this.currentIndex].focus({ preventScroll: true });
        return;
      }

      if (anchor.hasAttribute('data-slide-target')) {
        const parsed = parseSlideHash(anchor.hash, this.slideIds);
        const index = this.slideIds.indexOf(parsed.id);
        if (index >= 0) {
          event.preventDefault();
          this.hasUserInteracted = true;
          this.navigateToIndex(index, { focus: true });
        }
        return;
      }

      if (anchor.hasAttribute('download') || anchor.target === '_blank') return;
      let resolved;
      try {
        resolved = new URL(anchor.getAttribute('href'), location.href);
      } catch {
        return;
      }
      if (resolved.origin === location.origin && /\.html$/i.test(resolved.pathname)) this._openDocument(event, resolved.href);
    }, { signal });

    window.addEventListener('keydown', event => {
      if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey || this._usesKey(event.target, event.key)) return;
      const action = this._keyAction(event);
      if (!action) return;
      event.preventDefault();
      this.hasUserInteracted = true;
      action();
    }, { signal });

    let touch = null;
    window.addEventListener('touchstart', event => {
      touch = null;
      if (this.flow || event.touches.length !== 1 || this._isInteractive(event.target) || this._insideHorizontalScroller(event.target)) return;
      const x = event.touches[0].clientX;
      if (this.mobile && (this.cards.detail || x < 20 || x > window.innerWidth - 20 || !this.slides[this.currentIndex].contains(event.target))) return;
      touch = { x, y: event.touches[0].clientY, vertical: false, index: this.currentIndex, mobile: this.mobile };
    }, { passive: true, signal });

    window.addEventListener('touchmove', event => {
      if (!touch) return;
      if (event.touches.length !== 1) {
        touch = null;
        return;
      }
      const dx = event.touches[0].clientX - touch.x;
      const dy = event.touches[0].clientY - touch.y;
      if (Math.abs(dy) > 15 && Math.abs(dy) > Math.abs(dx)) touch.vertical = true;
    }, { passive: true, signal });

    window.addEventListener('touchcancel', () => {
      touch = null;
    }, { passive: true, signal });

    window.addEventListener('touchend', event => {
      const start = touch;
      touch = null;
      if (!start || start.vertical || start.index !== this.currentIndex || start.mobile !== this.mobile || !event.changedTouches.length) return;
      const dx = event.changedTouches[0].clientX - start.x;
      const dy = event.changedTouches[0].clientY - start.y;
      if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.3) {
        this.hasUserInteracted = true;
        this._step(dx < 0 ? 1 : -1);
      }
    }, { passive: true, signal });

    // Not passive, because the rest of a spin must not scroll the slide that has opened.
    window.addEventListener('wheel', event => this._onWheel(event), { passive: false, signal });
  }

  // One spin of the wheel or one swipe is a run of events without a pause.
  // It is old as soon as another slide is open than the one on which it began.
  _isOldSpin({ timeStamp }) {
    return timeStamp - this.wheelAt <= WHEEL_PAUSE && this.wheelSlide !== this.slides[this.currentIndex];
  }

  _onWheel(event) {
    if (this.flow || this.mobile || event.ctrlKey || Math.abs(event.deltaX) > Math.abs(event.deltaY)) return;
    if (event.timeStamp - this.wheelAt > WHEEL_PAUSE) {
      this.wheelSlide = this.slides[this.currentIndex];
      this.wheelReading = false;
    }
    this.wheelAt = event.timeStamp;
    // The reader starts at the top of a new slide, and only one side scrolls: the deck or the
    // browser. A browser that is already scrolling ignores this.
    if (this._isOldSpin(event) || this._spin(event)) event.preventDefault();
  }

  // Returns true when the deck has scrolled or moved by itself.
  _spin(event) {
    if (event.target instanceof Element && event.target.closest('input,textarea,select')) return false;
    if (this._insideHorizontalScroller(event.target)) return false;
    const slide = this.slides[this.currentIndex];
    const direction = event.deltaY > 0 ? 1 : -1;
    if (this._canScrollInside(event.target, direction) || remaining(slide, direction) > 2) {
      this.wheelReading = true;
      // The browser scrolls what is under the pointer. The header and the bottom bar lie outside the slide.
      if (slide.contains(event.target)) return false;
      slide.scrollBy({ top: event.deltaY, behavior: 'instant' });
      return true;
    }
    // The spin that reached the end of the slide does not also leave it.
    if (this.wheelReading || this.wheelLocked || Math.abs(event.deltaY) < 8) return false;
    this.wheelLocked = true;
    this.wheelReading = true;
    this.hasUserInteracted = true;
    this._step(direction);
    this.wheelTimer = setTimeout(() => {
      this.wheelLocked = false;
    }, 680);
    return true;
  }

  // Another document replaces this one. Its own entry check loads the newest version,
  // so a known deployment is the only reason to change the address here.
  _openDocument(event, href) {
    this.hasUserInteracted = true;
    if (!this.version.pendingBuild) return;
    event.preventDefault();
    this.assign(buildReloadUrl(href, this.version.pendingBuild));
  }

  dispose() {
    this.disposed = true;
    this.navSeq++;
    this.abort.abort();
    if (this.flowFrame != null) window.cancelAnimationFrame(this.flowFrame);
    if (this.savedRestoration != null) history.scrollRestoration = this.savedRestoration;
    this.countUp?.dispose();
    this.vault?.dispose();
    this.projectMotion?.dispose();
    this.pgBinding?.dispose();
    this.reveal?.dispose();
    this.charts?.dispose();
    for (const timer of this.leaveTimers.values()) clearTimeout(timer);
    this.leaveTimers.clear();
    if (this.wheelTimer !== null) clearTimeout(this.wheelTimer);
  }
}
