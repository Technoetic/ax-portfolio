// Each mark is also a tab icon. Use paths, not fonts or third-party favicon requests.
const marks = {
  sav: ['#70c8ff', '<g stroke="none"><path fill="#8783ff" d="m6 22 14 7 14-7v5l-14 7-14-7z"/><path fill="#51d7ff" d="m6 15 14 7 14-7v5l-14 7-14-7z"/><path fill="#f1f7ff" fill-rule="evenodd" d="m6 12 14-7 14 7-14 7zM15 12l5 2.5 5-2.5-5-2.5z"/></g>'],
  sdr: ['#59daff', '<path d="M9 20h3c8 0 6-10 14-10h5m-5-5 5 5-5 5"/><path stroke="#97a2ff" d="M12 20c8 0 6 10 14 10h5m-5-5 5 5-5 5"/><circle fill="#f1fbff" stroke="none" cx="9" cy="20" r="4"/>'],
  sbt: ['#ffae69', '<path d="M12 8l5 6M7 29h8"/><path stroke="#ffdb9b" stroke-width="4" d="m16 22 5 5 11-13"/>'],
  sw7: ['#76aaff', '<rect x="6" y="8" width="28" height="24" rx="4" stroke-width="2.5"/><path d="M7 14h26" stroke-width="2"/><path d="M11 11h.1m4 0h.1" stroke-width="2"/><path stroke="#e6f5ff" stroke-width="3.5" d="M15 19h10l-6 9"/>'],
  sctt: ['#c49bff', '<path d="M20 7v15m-7-7 7 7 7-7" stroke="#ebdcff"/><path d="M7 21v6a4 4 0 0 0 4 4h18a4 4 0 0 0 4-4v-6"/><path d="M16 31h8" stroke="#f5eeff"/>'],
  sxc: ['#51e4c6', '<path d="M8 12h4c6 0 10 16 16 16h4M8 28h4c6 0 10-16 16-16h4"/><path d="m27 7 5 5-5 5m0 6 5 5-5 5" stroke="#d6fff3"/><circle cx="8" cy="12" r="2"/><circle cx="8" cy="28" r="2"/>'],
  spg: ['#ffce6b', '<path d="m20 5 13 5v8q0 10-13 17Q7 28 7 18v-8z" stroke-width="2.8"/><g stroke="#ffebba" stroke-width="2.3"><ellipse cx="20" cy="15" rx="6" ry="2.6"/><path d="M14 15v7c0 4 12 4 12 0v-7"/></g>'],
  scli: ['#67e6f5', '<path d="M6 13l7 7-7 7m6 1h6" stroke-width="3.2"/><path d="M19 17v6m4-11v16m4-20v24m4-18v12m4-8v4" stroke="#d1faff" stroke-width="2.3"/>'],
  sref: ['#d3fc70', '<circle cx="20" cy="20" r="14" stroke-width="2.4"/><path stroke="#f6fff0" stroke-width="4" d="M15 26V15m0 6q1-6 7-6"/><path d="M22 18 32 8m-7 0h7v7"/>'],
  smv: ['#65dfff', '<path d="m6 20 14-14 7 7"/><path stroke="#eb91ff" d="m27 13 7 7-7 7"/><path stroke="#ffdc78" d="m27 27-7 7-7-7"/><path stroke="#a2ffbb" d="m13 27-7-7"/><path stroke="#f1fbff" stroke-width="2.4" d="M12 21h4l3-7 3 12 3-7h3"/>'],
  snaver: ['#56e68e', '<path fill="#56e68e" stroke="none" d="M12 7h16q6 0 6 6v11q0 6-6 6h-4l-5 5v-5h-7q-6 0-6-6V13q0-6 6-6z"/><path stroke="none" fill="#083322" d="M13 25V12h4.5l5 7v-7H27v13h-4.5l-5-7v7z"/>'],
};

export function toolIcon(id) {
  const [ink, glyph] = marks[id];
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40" width="40" height="40">
    <rect width="40" height="40" rx="10" fill="#0b1220"/>
    <rect x=".5" y=".5" width="39" height="39" rx="9.5" fill="${ink}" fill-opacity=".1" stroke="${ink}" stroke-opacity=".32"/>
    <g fill="none" stroke="${ink}" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round">${glyph}</g>
  </svg>`.replace(/>\s+</g, '><');
  const src = `data:image/svg+xml,${encodeURIComponent(svg)}`;
  return `<img class="tool-icon" id="tool-icon-${id}" width="36" height="36" alt="" aria-hidden="true" src="${src}">`;
}
