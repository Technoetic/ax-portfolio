import { syncKoreanAgeElements } from './shared/korean-age.axp-67e615aa61c2.js';
import { EntryService } from './services/entry-service.axp-67e615aa61c2.js';
import { VersionService } from './services/version-service.axp-67e615aa61c2.js';
import { ActivityCharts } from './visuals/activity-charts.axp-67e615aa61c2.js';
import { ProjectOrbit } from './visuals/project-orbit.axp-67e615aa61c2.js';
import { mountShareLink } from './shared/share-link.axp-67e615aa61c2.js';
import { CountUp } from './visuals/count-up.axp-67e615aa61c2.js';
import { ScrollReveal } from './visuals/scroll-reveal.axp-67e615aa61c2.js';
import { DeckScreen } from './screens/deck-screen.axp-67e615aa61c2.js';

function bootPortfolio() {
  const loadedBuild = document.querySelector('meta[name="app-build-id"]')?.content || '';
  const baseUrl = new URL('./', location.href);
  baseUrl.search = '';
  baseUrl.hash = '';

  const reducedMotion = Boolean(
    window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  );

  syncKoreanAgeElements(document);

  const version = new VersionService({ baseUrl, loadedBuild });
  const charts = new ActivityCharts({ root: document, reducedMotion });
  const countUp = new CountUp({ root: document, reducedMotion, mode: 'slide' });
  const reveal = new ScrollReveal({ root: document, reducedMotion, mode: 'slide' });
  const deck = new DeckScreen({ root: document, version, charts, countUp, reveal, reducedMotion });

  document.body.dataset.buildId = loadedBuild;
  charts.mount();
  deck.mount();

  new ProjectOrbit(document).mount();
  mountShareLink(document);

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
    canReplace: () => !deck.hasUserInteracted && !deck.readEditState().dirty && !deck.readEditState().saving,
  }).then(outcome => {
    if (outcome !== 'replaced') deck.syncUpdateBanner();
  });
}

if (document.getElementById('deck')) bootPortfolio();
else document.addEventListener('DOMContentLoaded', bootPortfolio, { once: true });
