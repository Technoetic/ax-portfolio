import { EntryService } from './services/entry-service.axp-d36c626ef89d.js';
import { VersionService } from './services/version-service.axp-d36c626ef89d.js';
import { CountUp } from './visuals/count-up.axp-d36c626ef89d.js';
import { ScrollReveal } from './visuals/scroll-reveal.axp-d36c626ef89d.js';
import { CvScreen } from './screens/cv-screen.axp-d36c626ef89d.js';

function bootCv() {
  const loadedBuild = document.querySelector('meta[name="app-build-id"]')?.content || '';
  const baseUrl = new URL('./', location.href);
  baseUrl.search = '';
  baseUrl.hash = '';

  const reducedMotion = Boolean(
    window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  );

  const version = new VersionService({ baseUrl, loadedBuild });
  const countUp = new CountUp({ root: document, reducedMotion, mode: 'viewport' });
  const reveal = new ScrollReveal({ root: document, reducedMotion, mode: 'viewport' });
  const screen = new CvScreen({ root: document, version, countUp, reveal });
  document.body.dataset.buildId = loadedBuild;
  screen.mount();

  const entry = new EntryService({
    version,
    currentURL: location.href,
    replace: url => location.replace(url),
    cleanUrl: url => history.replaceState(history.state, '', url),
  });

  entry.start({
    canReplace: () => !screen.hasUserInteracted && !screen.readEditState().dirty && !screen.readEditState().saving,
  }).then(outcome => {
    if (outcome !== 'replaced') screen.syncBanner();
  });
}

if (document.getElementById('main')) bootCv();
else document.addEventListener('DOMContentLoaded', bootCv, { once: true });
