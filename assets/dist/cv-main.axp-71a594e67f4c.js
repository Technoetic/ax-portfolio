import { registerPortfolioPwa } from './services/pwa-service.axp-71a594e67f4c.js';
import { EntryService } from './services/entry-service.axp-71a594e67f4c.js';
import { VersionService } from './services/version-service.axp-71a594e67f4c.js';
import { CountUp } from './visuals/count-up.axp-71a594e67f4c.js';
import { ScrollReveal } from './visuals/scroll-reveal.axp-71a594e67f4c.js';
import { CvScreen } from './screens/cv-screen.axp-71a594e67f4c.js';

function bootCv() {
  const loadedBuild = document.querySelector('meta[name="app-build-id"]')?.content || '';
  const baseUrl = new URL('./', location.href);
  baseUrl.search = '';
  baseUrl.hash = '';
  registerPortfolioPwa(baseUrl);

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
    cleanUrl: url => {
      // The reader may have opened another section while the version check was in flight.
      const clean = new URL(url);
      clean.hash = location.hash;
      history.replaceState(history.state, '', clean.href);
    },
  });

  entry.start({
    canReplace: () => !screen.hasUserInteracted,
  }).then(outcome => {
    if (outcome !== 'replaced') screen.syncBanner();
  });
}

if (document.getElementById('main')) bootCv();
else document.addEventListener('DOMContentLoaded', bootCv, { once: true });
