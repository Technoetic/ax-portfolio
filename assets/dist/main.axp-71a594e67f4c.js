import { registerPortfolioPwa } from './services/pwa-service.axp-71a594e67f4c.js';
import { syncKoreanAgeElements } from './shared/korean-age.axp-71a594e67f4c.js';
import { EntryService } from './services/entry-service.axp-71a594e67f4c.js';
import { VersionService } from './services/version-service.axp-71a594e67f4c.js';
import { ActivityCharts } from './visuals/activity-charts.axp-71a594e67f4c.js';
import { ProjectOrbit } from './visuals/project-orbit.axp-71a594e67f4c.js';
import { CountUp } from './visuals/count-up.axp-71a594e67f4c.js';
import { ScrollReveal } from './visuals/scroll-reveal.axp-71a594e67f4c.js';
import { MobileCards } from './screens/mobile-cards.axp-71a594e67f4c.js';
import { DeckScreen } from './screens/deck-screen.axp-71a594e67f4c.js';

function bootPortfolio() {
  const loadedBuild = document.querySelector('meta[name="app-build-id"]')?.content || '';
  const baseUrl = new URL('./', location.href);
  baseUrl.search = '';
  baseUrl.hash = '';
  registerPortfolioPwa(baseUrl);

  const reducedMotion = Boolean(
    window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  );

  syncKoreanAgeElements(document);

  const version = new VersionService({ baseUrl, loadedBuild });
  const charts = new ActivityCharts({ root: document, reducedMotion });
  const countUp = new CountUp({ root: document, reducedMotion, mode: 'slide' });
  const reveal = new ScrollReveal({ root: document, reducedMotion, mode: 'slide' });
  const deck = new DeckScreen({ root: document, version, charts, countUp, reveal, reducedMotion, cards: new MobileCards(document) });

  document.body.dataset.buildId = loadedBuild;
  charts.mount();
  deck.mount();

  new ProjectOrbit(document).mount();

  const entry = new EntryService({
    version,
    currentURL: location.href,
    replace: url => location.replace(url),
    cleanUrl: url => {
      // A visitor may have changed chapters while the version check was in flight.
      const clean = new URL(url, location.href);
      clean.hash = location.hash;
      history.replaceState(history.state, '', clean.href);
    },
  });

  entry.start({
    canReplace: () => !deck.hasUserInteracted,
  }).then(outcome => {
    if (outcome !== 'replaced') deck.syncUpdateBanner();
  });
}

if (document.getElementById('deck')) bootPortfolio();
else document.addEventListener('DOMContentLoaded', bootPortfolio, { once: true });
