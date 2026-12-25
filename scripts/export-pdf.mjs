import { createServer } from 'node:http';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { dirname, resolve, extname, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

// Aside must be installed, signed in and running. ASIDE_BOOTSTRAP can point to
// the user's Windows startup helper; no browser application is launched here.
const exec = promisify(execFile);
const root = fileURLToPath(new URL('../', import.meta.url));
const args = process.argv.slice(2);
if (args.length > 1 || (args[0] && extname(args[0]).toLowerCase() !== '.pdf')) {
  throw new Error('Usage: node scripts/export-pdf.mjs [output.pdf]');
}
if (process.platform === 'win32' && !process.env.ASIDE_BOOTSTRAP) {
  throw new Error('Set ASIDE_BOOTSTRAP to your reviewed Aside startup .ps1 helper before exporting on Windows.');
}
const output = args[0] ? resolve(args[0]) : resolve(root, 'jeon-munjun-portfolio.pdf');
const publicUrl = 'https://technoetic.github.io/ax-portfolio/cv.html';

// The CV uses inline styles; drop the remote font stylesheet for deterministic local PDF export.
// Match it per line: the tag wraps text containing ">", which a single-tag regex would cut short.
const cvHtml = (await readFile(resolve(root, 'cv.html'), 'utf8'))
  .split('\n')
  .filter(line => !/^\s*<link\b[^>]*rel=["']stylesheet["'][^>]*https?:\/\//.test(line))
  .join('\n');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
};

const server = createServer(async (request, response) => {
  const pathname = new URL(request.url || '/', 'http://127.0.0.1').pathname;
  if (pathname === '/cv.html') {
    response.writeHead(200, { 'Content-Type': MIME['.html'], 'Cache-Control': 'no-store' }).end(cvHtml);
    return;
  }
  if (pathname === '/version.json' || pathname.startsWith('/assets/dist/')) {
    const candidate = resolve(root, `.${pathname}`);
    if (!candidate.startsWith(resolve(root) + sep)) {
      response.writeHead(403).end();
      return;
    }
    try {
      const body = await readFile(candidate);
      const ext = extname(candidate).toLowerCase();
      response.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream', 'Cache-Control': 'no-store' }).end(body);
      return;
    } catch {
      response.writeHead(404).end();
      return;
    }
  }
  response.writeHead(404).end();
});

await new Promise((accept, reject) => {
  server.once('error', reject);
  server.listen(0, '127.0.0.1', accept);
});

try {
  if (process.env.ASIDE_BOOTSTRAP) {
    await exec('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', process.env.ASIDE_BOOTSTRAP], { windowsHide: true });
  }
  const url = `http://127.0.0.1:${server.address().port}/cv.html`;
  const footer = '<div style="width:100%;text-align:center;color:#475569;font:12px Arial,sans-serif"><span class="pageNumber"></span> / <span class="totalPages"></span> · technoetic.github.io/ax-portfolio</div>';
  const script = `await (async () => {
    await fs.mkdir('./artifacts', {recursive:true});
    let page=await openTab('about:blank');
    await page.evaluate(() => 1);
    try {
      await page.goto(${JSON.stringify(url)}, { waitUntil: 'domcontentloaded', timeout: 15000 });
      const nodes = await page.evaluate(() => document.getElementsByTagName('*').length).catch(() => 0);
      if (nodes < 50) throw new Error('CV page did not render (' + nodes + ' nodes)');
      await page.evaluate(publicUrl => {
        for (const link of document.querySelectorAll('a[href]')) link.href=new URL(link.getAttribute('href'), publicUrl).href;
      }, ${JSON.stringify(publicUrl)});
      await page.evaluate(() => document.fonts.ready);
      await page.pdf({path:'./artifacts/portfolio-cv.pdf',paperWidth:8.2677165354,paperHeight:11.6929133858,preferCSSPageSize:true,printBackground:true,generateTaggedPDF:true,generateDocumentOutline:true,displayHeaderFooter:true,headerTemplate:'<span></span>',footerTemplate:${JSON.stringify(footer)}, timeout: 60000});
      const pdf=await fs.readFile('./artifacts/portfolio-cv.pdf');
      console.log(JSON.stringify({portfolioPdf:true,data:pdf.toString('base64')}));
    } finally { await closeTab(page).catch(() => {}); }
  })();`;
  const { stdout } = await exec(process.env.ASIDE_CLI || 'aside', [...(process.env.ASIDE_ACCOUNT ? ['--account', process.env.ASIDE_ACCOUNT] : []), 'repl', script], { windowsHide: true, timeout: 120000, maxBuffer: 8 * 1024 * 1024 });
  const receipt = stdout.split(/\r?\n/).map(line => { try { return JSON.parse(line); } catch { return null; } })
    .find(value => value?.portfolioPdf === true);
  if (!receipt || typeof receipt.data !== 'string' || receipt.data.length > 7 * 1024 * 1024
      || !/^[A-Za-z0-9+/]+={0,2}$/.test(receipt.data)) throw new Error('Aside did not report valid PDF bytes');
  const pdf = Buffer.from(receipt.data, 'base64');
  if (pdf.length < 5 || pdf.length > 5 * 1024 * 1024 || pdf.toString('base64') !== receipt.data
      || pdf.subarray(0, 5).toString('ascii') !== '%PDF-') throw new Error('Aside artifact is not a valid bounded PDF');
  await mkdir(dirname(output), { recursive: true });
  await writeFile(output, pdf);
  process.stdout.write(JSON.stringify({ output, bytes: pdf.length, source: 'cv.html', backend: 'aside', tagged_requested: true }) + '\n');
} finally {
  await new Promise(accept => server.close(accept));
}

