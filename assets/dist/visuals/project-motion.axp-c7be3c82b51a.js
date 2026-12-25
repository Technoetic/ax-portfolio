// CSS draws every scene. This controller plays the selected one once when the figure comes into view.
// Nothing moves by itself for longer than five seconds (WCAG 2.2.2): the other tabs play when a visitor selects them.
const SCENE_MS = 4600;
const ENTRY_RATIO = 0.2;
const CONSOLE_ENTRY_RATIO = 0.6;

export class ProjectMotion {
  constructor({ root = document, onInteract } = {}) {
    this.root = root;
    this.win = root.defaultView;
    this.onInteract = onInteract;
    this.motion = this.win.matchMedia?.('(prefers-reduced-motion: reduce)');
    this.events = new AbortController();
    this.figure = null;
    this.art = null;
    this.observer = null;
    this.slideEvents = null;
    this.timer = null;
    this.frame = null;
    this.inView = false;
    this.canAutoplay = false;
    this.previewed = false;
    this.pageHidden = false;

    const options = { signal: this.events.signal };
    const refresh = () => this.syncPlayback();
    this.motion?.addEventListener?.('change', () => {
      if (this.motion.matches) this.previewed = true;
      refresh();
    }, options);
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

  activateSlide(slide) {
    const next = slide?.querySelector('.project-demo') ?? null;
    if (next === this.figure) return;
    this.stop();
    this.slideEvents?.abort();
    this.observer?.disconnect();
    this.observer = null;
    this.figure = next;
    this.lastChoice = null;
    this.art = next?.querySelector('.demo-art') ?? null;
    this.inView = false;
    this.canAutoplay = false;
    this.previewed = Boolean(this.motion?.matches);
    // Inline details keep the map illustration instead of mounting a second scene.
    if (!this.art && !next?.querySelector('.project-map')) return;

    this.slideEvents = new AbortController();
    const options = { signal: this.slideEvents.signal };
    const select = event => {
      const radio = event.target;
      if (radio.type !== 'radio' || !radio.checked) return;
      // Pointer activation sends both click and change. Native keyboard selection may send change alone.
      if (event.type === 'change' && this.lastChoice === radio) return;
      this.previewed = true;
      this.onInteract?.();
      this.play();
    };
    next.addEventListener('focusin', () => {
      this.previewed = true;
    }, options);
    next.addEventListener('click', select, options);
    next.addEventListener('change', select, options);
    this.art?.addEventListener('pointermove', event => this.tilt(event), options);
    this.art?.addEventListener('pointerleave', () => this.resetTilt(), options);

    if (!this.win.IntersectionObserver) {
      // Selection still plays on demand in browsers without a viewport observer.
      this.inView = true;
      return;
    }
    // Let visitors reach the command before its first timed reveal on a scrolling slide.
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
    if (!this.observer || this.timer !== null || this.previewed) return;
    this.previewed = true;
    this.play();
  }

  play() {
    this.lastChoice = this.figure?.querySelector('input:checked') ?? null;
    if (!this.visible || !this.figure) return;
    this.win.clearTimeout(this.timer);
    if (this.figure.hasAttribute('data-playing')) {
      this.figure.removeAttribute('data-playing');
      // Flush the reset so tapping a selected radio retraces from frame 0.
      void this.figure.offsetWidth;
    }
    this.figure.setAttribute('data-playing', '');
    this.timer = this.win.setTimeout(() => {
      this.figure.removeAttribute('data-playing');
      this.timer = null;
    }, SCENE_MS);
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
    this.win.clearTimeout(this.timer);
    this.timer = null;
    this.figure?.removeAttribute('data-playing');
    this.resetTilt();
  }

  dispose() {
    this.activateSlide(null);
    this.events.abort();
  }
}
