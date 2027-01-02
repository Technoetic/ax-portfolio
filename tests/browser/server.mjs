// The site on 127.0.0.1, under the same path as on GitHub Pages and with the same answer for unknown addresses.
// A scenario can ask for a slow version.json and for another build. It does so from the page, with a POST to `control`.
import { readFile, stat } from 'node:fs/promises';
import { createServer } from 'node:http';
import path from 'node:path';

export const PREFIX = '/ax-portfolio/';
export const CONTROL = '/browser-test';

const TYPES = {
  '.css': 'text/css; charset=utf-8',
  '.gif': 'image/gif',
  '.html': 'text/html; charset=utf-8',
  '.ico': 'image/x-icon',
  '.jpg': 'image/jpeg',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.pdf': 'application/pdf',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.txt': 'text/plain; charset=utf-8',
  '.webmanifest': 'application/manifest+json',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
  '.xml': 'application/xml',
};

export const contentType = file => TYPES[path.extname(file).toLowerCase()] ?? 'application/octet-stream';

// The file for an address, or null for everything that the public site does not show.
export function siteFile(root, pathname) {
  let name;
  try {
    name = decodeURIComponent(pathname);
  } catch {
    return null;
  }
  // A backslash, a colon or a NUL can name another place on some systems. Pages has no such file either.
  if (!name.startsWith(PREFIX) || /[\\:\0]/.test(name)) return null;
  const parts = name.slice(PREFIX.length).split('/');
  const last = parts.pop();
  if (parts.includes('') || [...parts, last].some(part => part.startsWith('.'))) return null;
  const base = path.resolve(root);
  const file = path.resolve(base, ...parts, last || 'index.html');
  return file.startsWith(base + path.sep) ? file : null;
}

const withBuild = (html, build) => html.replace(/(<meta name="app-build-id" content=")[^"]*/, `$1${build}`);

export async function startServer({ root, later = setTimeout } = {}) {
  const state = { build: '', delay: 0 };
  let networkOffline = false;
  const seen = { pages: 0, asked: 0, answered: 0 };
  const report = () => ({ ...state, ...seen, waiting: seen.asked - seen.answered });

  const set = ({ build, delay, offline }) => {
    if (typeof offline === 'boolean') networkOffline = offline;
    if (typeof build === 'string') state.build = build;
    if (Number.isFinite(delay) && delay >= 0) state.delay = delay;
    return report();
  };

  async function read(file) {
    try {
      return (await stat(file)).isDirectory() ? 'folder' : await readFile(file);
    } catch {
      return null;
    }
  }

  async function control(request) {
    let text = '';
    for await (const part of request) {
      text += part;
      if (text.length > 4096) throw new Error('too long');
    }
    return set(JSON.parse(text || '{}'));
  }

  async function answer(request, response) {
    const { pathname } = new URL(request.url, 'http://127.0.0.1');
    const send = (status, body, type, headers = {}) => {
      response.writeHead(status, {
        'Cache-Control': 'no-store',
        'Content-Length': Buffer.byteLength(body),
        'Content-Type': type,
        'X-Content-Type-Options': 'nosniff',
        ...headers,
      });
      response.end(request.method === 'HEAD' ? undefined : body);
    };
    const plain = (status, text, headers) => send(status, text, TYPES['.txt'], headers);

    if (networkOffline) { request.socket.destroy(); return; }
    if (pathname === CONTROL) {
      if (request.method !== 'POST') return plain(405, 'POST only', { Allow: 'POST' });
      try {
        return send(200, JSON.stringify(await control(request)), TYPES['.json']);
      } catch {
        return plain(400, 'not a small JSON object');
      }
    }
    if (request.method !== 'GET' && request.method !== 'HEAD') return plain(405, 'GET only', { Allow: 'GET, HEAD' });
    if (`${pathname}/` === PREFIX) return plain(301, '', { Location: PREFIX });
    if (!pathname.startsWith(PREFIX)) return plain(404, 'outside of the site');

    const file = siteFile(root, pathname);
    const body = file && await read(file);
    if (body === 'folder') return plain(301, '', { Location: `${pathname}/` });
    if (!body) return send(404, await read(path.join(root, '404.html')) ?? 'no 404.html', TYPES['.html']);

    const name = path.basename(file);
    if (file === path.resolve(root, 'version.json')) {
      seen.asked++;
      const { build, delay } = state;
      const version = build ? JSON.stringify({ ...JSON.parse(body), buildId: build }) : body;
      const reply = () => {
        seen.answered++;
        send(200, version, contentType(name));
      };
      if (delay) later(reply, delay);
      else reply();
      return undefined;
    }
    if (file === path.resolve(root, 'index.html') && request.method === 'GET') seen.pages++;
    if (state.build && name.endsWith('.html')) return send(200, withBuild(body.toString('utf8'), state.build), contentType(name));
    return send(200, body, contentType(name));
  }

  const server = createServer((request, response) => {
    answer(request, response).catch(error => {
      if (!response.headersSent) response.writeHead(500);
      response.end(String(error));
    });
  });
  await new Promise((done, fail) => {
    server.once('error', fail);
    server.listen(0, '127.0.0.1', done);
  });
  const origin = `http://127.0.0.1:${server.address().port}`;

  return {
    origin,
    url: origin + PREFIX,
    control: origin + CONTROL,
    report,
    set,
    close() {
      server.closeAllConnections();
      return new Promise(done => server.close(() => done()));
    },
  };
}
