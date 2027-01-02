import { registerPortfolioPwa } from './services/pwa-service.axp-d52e3f8b9cad.js';
import { syncKoreanAgeElements } from './shared/korean-age.axp-d52e3f8b9cad.js';
import { EntryService } from './services/entry-service.axp-d52e3f8b9cad.js';
import { VersionService } from './services/version-service.axp-d52e3f8b9cad.js';
import { ActivityCharts } from './visuals/activity-charts.axp-d52e3f8b9cad.js';
import { ProjectOrbit } from './visuals/project-orbit.axp-d52e3f8b9cad.js';
import { CountUp } from './visuals/count-up.axp-d52e3f8b9cad.js';
import { ScrollReveal } from './visuals/scroll-reveal.axp-d52e3f8b9cad.js';
import { MobileCards } from './screens/mobile-cards.axp-d52e3f8b9cad.js';
import { DeckScreen } from './screens/deck-screen.axp-d52e3f8b9cad.js';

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
