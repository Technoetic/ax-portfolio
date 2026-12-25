// Visitors with an open tab still ask for the files of the build they loaded. So the files of the
// published build stay in assets/dist for one more release. Every build clears that folder.
//   (no argument)  copies the files of the published build into assets/dist
//   --check        changes nothing and fails when one of those files is missing here or differs
import { createHash, randomUUID } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { setTimeout as pause } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { APP_ROOT } from './build.mjs';

const SITE = 'https://technoetic.github.io/ax-portfolio/';
const DIST_ASSET = /^assets\/dist\/(?:[a-z\d_-]+\/)*[a-z\d_.-]+\.(js|css)$/i;

async function readBoundedBytes(response, maxBytes) {
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const chunks = [];
  let total = 0;
  for await (const chunk of response.body) {
    total += chunk.length;
    if (total > maxBytes) throw new Error('Response exceeded byte limit');
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

function openSite(baseUrl, fetcher) {
  const base = new URL(baseUrl);
  const nonce = randomUUID();
  return async relative => {
    const url = new URL(relative, base);
    url.searchParams.set('_retain', nonce);
    const response = await fetcher(url, {
      cache: 'no-store',
      redirect: 'error',
      signal: AbortSignal.timeout(15000),
    });
    if (response.url && new URL(response.url).origin !== base.origin) {
      throw new Error('Origin redirect rejected');
    }
    return response;
  };
}

async function readManifest(request, allowEmpty = false) {
  const manifestRes = await request('pages-manifest.json');
  if (manifestRes.status === 404 && allowEmpty) return null;
  if (!manifestRes.ok) {
    throw new Error(`Previous pages-manifest.json unavailable: HTTP ${manifestRes.status}`);
  }
  const manifest = JSON.parse((await readBoundedBytes(manifestRes, 512 * 1024)).toString('utf8'));
  if (manifest?.schema !== 1 || !/^axp-[\w-]+$/.test(manifest.buildId) || !manifest.files || typeof manifest.files !== 'object') {
    throw new Error('Invalid pages-manifest.json structure');
  }
  return { buildId: manifest.buildId, assets: Object.entries(manifest.files).filter(([relPath]) => DIST_ASSET.test(relPath)) };
}

export async function retainAssets({ baseUrl = SITE, outDir = APP_ROOT, allowEmpty = false, fetcher = fetch } = {}) {
  const root = path.resolve(outDir);
  const request = openSite(baseUrl, fetcher);
  const manifest = await readManifest(request, allowEmpty);
  if (!manifest) return { retained: 0, previousBuild: null };

  const { assets } = manifest;
  const verified = [];
  let totalBytes = 0;

  for (const [relPath, expectedDigest] of assets) {
    if (!/^[a-f\d]{64}$/i.test(expectedDigest)) {
      throw new Error(`Invalid digest for ${relPath}`);
    }
    const bytes = await readBoundedBytes(await request(relPath), 2 * 1024 * 1024);
    totalBytes += bytes.length;
    if (totalBytes > 8 * 1024 * 1024) throw new Error('Retained assets exceeded total budget');
    const actualDigest = createHash('sha256').update(bytes).digest('hex');
    if (actualDigest !== expectedDigest) {
      throw new Error(`SHA-256 mismatch for ${relPath}`);
    }
    const dest = path.resolve(root, relPath);
    if (!dest.startsWith(root + path.sep)) {
      throw new Error('Path traversal rejected');
    }
    verified.push([dest, bytes]);
  }

  for (const [dest, bytes] of verified) {
    await mkdir(path.dirname(dest), { recursive: true });
    await writeFile(dest, bytes);
  }
  return { retained: verified.length, previousBuild: manifest.buildId };
}

// Without an answer from the published site nothing can be compared. That must not hold back a merge.
export async function checkRetained({
  baseUrl = SITE,
  rootDir = APP_ROOT,
  fetcher = fetch,
  tries = 3,
  sleep = pause,
  log = console.log,
} = {}) {
  let published;
  for (let attempt = 1; !published; attempt++) {
    try {
      published = await readManifest(openSite(baseUrl, fetcher));
    } catch (error) {
      if (attempt >= tries) {
        log(`경고: 공개된 사이트를 ${tries}번 읽지 못해 옛 파일이 남아 있는지 확인하지 못했습니다(${error.message}).`);
        return 0;
      }
      await sleep(attempt * 3000);
    }
  }

  const { buildId, assets } = published;
  const here = JSON.parse(await readFile(path.join(rootDir, 'pages-manifest.json'), 'utf8'));
  if (here.buildId === buildId) {
    log(`공개된 빌드 ${buildId}와 이 폴더의 빌드가 같습니다.`);
    return 0;
  }
  const lost = [];
  for (const [relPath, expectedDigest] of assets) {
    // The repository serves LF. A copy on Windows may hold CRLF.
    const text = await readFile(path.join(rootDir, relPath), 'utf8').catch(error => {
      if (error.code === 'ENOENT') return null;
      throw error;
    });
    if (text === null) lost.push(`- 없음: ${relPath}`);
    else if (createHash('sha256').update(text.replace(/\r\n/g, '\n')).digest('hex') !== expectedDigest) lost.push(`- 내용이 다름: ${relPath}`);
  }
  if (!lost.length) {
    log(`공개된 빌드 ${buildId}의 파일 ${assets.length}개가 모두 남아 있습니다.`);
    return 0;
  }
  log([
    `공개된 빌드 ${buildId}의 파일 ${assets.length}개 중 ${lost.length}개가 assets/dist에 없거나 다릅니다.`,
    '이대로 합치면 이미 화면을 열어 둔 방문자가 이 파일을 받지 못합니다.',
    '마지막 빌드 다음에 npm run retain:assets를 실행하고 assets/dist를 함께 커밋하세요.',
    ...lost,
  ].join('\n'));
  return 1;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (process.argv.includes('--check')) process.exitCode = await checkRetained();
  else console.log(JSON.stringify(await retainAssets({ allowEmpty: process.argv.includes('--allow-empty') })));
}
