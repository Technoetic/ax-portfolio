// The public site stays usable when registration is unavailable or storage is full.
export function registerPortfolioPwa(baseUrl) {
  if (!globalThis.isSecureContext || !globalThis.navigator?.serviceWorker) return;
  const scope = new URL(baseUrl);
  // Do not register at the origin root or on a sibling project.
  if (scope.pathname !== '/ax-portfolio/') return;
  navigator.serviceWorker.register(new URL('sw.js', scope), {
    scope: scope.href,
    updateViaCache: 'none',
  }).catch(() => { /* Online portfolio remains available. */ });
}
