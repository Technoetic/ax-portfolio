// CSS draws every scene. This controller steps through tabs in order continuously while in view,
// replays from frame 0 on tab changes, pauses cycling while inspecting tabs or open details,
// and stops off-screen, in hidden tabs, on BFCache hide, or under prefers-reduced-motion.
const ENTRY_RATIO = 0.2;
const CONSOLE_ENTRY_RATIO = 0.6;
const TAB_STEP_MS = 3200;
const CONSOLE_STEP_MS = 4400;

export class ProjectMotion {
  constructor({ root = document, onInteract } = {}) {
    this.root = root;
    this.win = root.defaultView;
    this.onInteract = onInteract;
    this.motion = this.win.matchMedia?.('(prefers-reduced-motion: reduce)');
    this.events = new AbortController();
    this.figure = null;
    this.art = null;
    this.picker = null;
    this.detail = null;
    this.radios = [];
    this.observer = null;
    this.slideEvents = null;
    this.timer = null;
    this.frame = null;
    this.inView = false;
    this.canAutoplay = false;
    this.pickerHover = false;
    this.pickerKeyboardFocus = false;
    this.pageHidden = false;
    this.stepMs = TAB_STEP_MS;

    const options = { signal: this.events.signal };
    const refresh = () => this.syncPlayback();
    this.motion?.addEventListener?.('change', refresh, options);
    root.addEventListener('visibilitychange', refresh, options);
    this.win.addEventListener('pagehide', () => {
      this.pageHidden = true;
      refresh();
    }, options);
    this.win.addEventListener('pageshow', () => {
      if (!this.pageHidden) return;
      this.pageHidden = false;
      refresh();
    }, options);
  }

  get visible() {
    return this.inView && !this.root.hidden && !this.pageHidden && !this.motion?.matches;
  }

  get canCycle() {
    return this.visible
      && this.canAutoplay
      && this.radios.length > 1
      && !this.pickerHover
      && !this.pickerKeyboardFocus
      && !this.detail?.open;
  }

  activateSlide(slide) {
    const next = slide?.querySelector('.project-demo, .work-flow') ?? null;
    if (next === this.figure) return;
    this.stop();
    this.slideEvents?.abort();
    this.observer?.disconnect();
    this.observer = null;
    this.figure = next;
    this.lastChoice = null;
    this.art = next?.querySelector('.demo-art') ?? null;
    this.picker = next?.querySelector('.demo-picker') ?? null;
    this.detail = next?.querySelector('.map-detail') ?? null;
    this.radios = next ? [...(next.querySelectorAll?.('input[type="radio"]') ?? [])] : [];
    this.inView = false;
    this.canAutoplay = false;
    this.pickerHover = false;
    this.pickerKeyboardFocus = Boolean(
      this.picker?.contains?.(this.root.activeElement)
      && this.root.activeElement?.matches?.(':focus-visible'),
    );
    this.stepMs = this.art?.classList.contains('bt-console') && !next?.querySelector('.project-map')
      ? CONSOLE_STEP_MS
      : TAB_STEP_MS;
    // Inline details keep the map illustration instead of mounting a second scene.
    // The quote flow uses the same visibility lifecycle without an interactive picker.
    if (!this.art && !next?.querySelector('.project-map') && !next?.matches?.('.work-flow')) return;

    this.slideEvents = new AbortController();
    const options = { signal: this.slideEvents.signal };
    const select = event => {
      const radio = event.target;
      if (radio.type !== 'radio' || !radio.checked) return;
      // Pointer activation sends both click and change. Native keyboard selection may send change alone.
      if (event.type === 'change' && this.lastChoice === radio) return;
      if (event.type === 'click' && !radio.matches?.(':focus-visible')) {
        this.pickerKeyboardFocus = false;
      }
      this.onInteract?.();
      this.play({ restart: true });
    };
    next.addEventListener('click', select, options);
    next.addEventListener('change', select, options);
    this.picker?.addEventListener('pointerenter', event => {
      if (event.pointerType === 'touch') return;
      this.pickerHover = true;
      this.stopCycle();
    }, options);
    this.picker?.addEventListener('pointerleave', event => {
      if (event.pointerType === 'touch') return;
      this.pickerHover = false;
      this.syncCycle();
    }, options);
    this.picker?.addEventListener('focusin', event => {
      const target = event.target;
      if (typeof target?.matches === 'function' && !target.matches(':focus-visible')) return;
      this.pickerKeyboardFocus = true;
      this.stopCycle();
    }, options);
    this.picker?.addEventListener('focusout', event => {
      if (event.relatedTarget && this.picker?.contains?.(event.relatedTarget)) return;
      this.pickerKeyboardFocus = false;
      this.syncCycle();
    }, options);
    this.detail?.addEventListener('toggle', () => this.syncCycle(), options);
    this.art?.addEventListener('pointermove', event => this.tilt(event), options);
    this.art?.addEventListener('pointerleave', () => this.resetTilt(), options);

    if (!this.win.IntersectionObserver) {
      // Selection still plays on demand in browsers without a viewport observer.
      this.inView = true;
      return;
    }
    // Let visitors reach the command before its first reveal on a scrolling slide.
    const isConsole = this.art?.classList.contains('bt-console');
    const autoplayRatio = isConsole ? CONSOLE_ENTRY_RATIO : ENTRY_RATIO;
    this.observer = new this.win.IntersectionObserver((entries, observer) => {
      if (observer !== this.observer) return;
      const entry = entries[entries.length - 1];
      const visible = entry.isIntersecting && entry.intersectionRatio >= ENTRY_RATIO;
      const canAutoplay = visible && entry.intersectionRatio >= autoplayRatio;
      if (visible === this.inView && canAutoplay === this.canAutoplay) return;
      this.inView = visible;
      this.canAutoplay = canAutoplay;
      if (!visible) this.pickerHover = false;
      this.syncPlayback();
    }, { threshold: isConsole ? [0, ENTRY_RATIO, autoplayRatio] : [0, ENTRY_RATIO] });
    // The overview and detailed artwork alternate inside the same visible figure.
    this.observer.observe(next);
  }

  syncPlayback() {
    if (!this.visible || !this.canAutoplay) {
      this.stop();
      return;
    }
    if (!this.observer) return;
    if (!this.figure?.hasAttribute('data-playing')) {
      this.play();
    } else {
      this.syncCycle();
    }
  }

  play({ restart = false } = {}) {
    this.lastChoice = this.figure?.querySelector('input:checked') ?? null;
    if (!this.visible || !this.figure) {
      this.stopCycle();
      return;
    }
    if (restart && this.figure.hasAttribute('data-playing')) {
      this.figure.removeAttribute('data-playing');
      // Flush the reset so each tab transition retraces cleanly from frame 0.
      void this.figure.offsetWidth;
    }
    this.figure.setAttribute('data-playing', '');
    this.syncCycle({ reset: restart });
  }

  syncCycle({ reset = false } = {}) {
    if (!this.canCycle) {
      this.stopCycle();
      return;
    }
    if (reset) this.stopCycle();
    if (this.timer !== null) return;
    this.figure.setAttribute('data-touring', '');
    const id = this.win.setTimeout(() => {
      if (this.timer !== id) return;
      this.timer = null;
      this.advanceTab();
    }, this.stepMs);
    this.timer = id;
  }

  advanceTab() {
    if (!this.canCycle || !this.figure) {
      this.stopCycle();
      return;
    }
    const current = this.radios.findIndex(radio => radio.checked);
    const nextIndex = current < 0 ? 0 : (current + 1) % this.radios.length;
    this.radios.forEach((radio, index) => { radio.checked = index === nextIndex; });
    this.play({ restart: true });
  }

  stopCycle() {
    if (this.timer !== null) {
      this.win.clearTimeout(this.timer);
      this.timer = null;
    }
    this.figure?.removeAttribute('data-touring');
  }

  tilt(event) {
    if (!this.visible || event.pointerType !== 'mouse') return;
    this.pointerX = event.clientX;
    this.pointerY = event.clientY;
    if (this.frame !== null) return;
    this.frame = this.win.requestAnimationFrame(() => {
      this.frame = null;
      const rect = this.art.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const x = (this.pointerX - rect.left) / rect.width - 0.5;
      const y = (this.pointerY - rect.top) / rect.height - 0.5;
      this.art.style.setProperty('--demo-yaw', (x * 7).toFixed(2) + 'deg');
      this.art.style.setProperty('--demo-pitch', (-y * 5).toFixed(2) + 'deg');
    });
  }

  resetTilt() {
    if (this.frame !== null) this.win.cancelAnimationFrame(this.frame);
    this.frame = null;
    this.art?.style.removeProperty('--demo-yaw');
    this.art?.style.removeProperty('--demo-pitch');
  }

  stop() {
    this.stopCycle();
    this.figure?.removeAttribute('data-playing');
    this.resetTilt();
  }

  dispose() {
    this.activateSlide(null);
    this.events.abort();
  }
}
