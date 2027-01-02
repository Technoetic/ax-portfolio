// Drives the browser that is installed on the CI runner, over the Chrome DevTools Protocol and without packages.
import { spawn } from 'node:child_process';
import { rmSync } from 'node:fs';
import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { aim } from './scenarios.mjs';

const FLAGS = [
  '--headless=new',
  '--remote-debugging-port=0',
  '--no-first-run',
  '--no-default-browser-check',
  '--disable-background-networking',
  '--disable-component-update',
  '--disable-default-apps',
  '--disable-extensions',
  '--disable-sync',
  '--disable-background-timer-throttling',
  '--disable-backgrounding-occluded-windows',
  '--disable-renderer-backgrounding',
  '--enable-smooth-scrolling',
  '--mute-audio',
  '--password-store=basic',
];

const KEYS = {
  // Without the text the page gets the key, but the browser itself does not scroll with it.
  Space: { key: ' ', code: 'Space', windowsVirtualKeyCode: 32, text: ' ' },
  ArrowLeft: { key: 'ArrowLeft', code: 'ArrowLeft', windowsVirtualKeyCode: 37 },
  ArrowRight: { key: 'ArrowRight', code: 'ArrowRight', windowsVirtualKeyCode: 39 },
};
const SHIFT = { key: 'Shift', code: 'ShiftLeft', windowsVirtualKeyCode: 16 };

const seconds = milliseconds => `${milliseconds / 1000}초`;
const wait = milliseconds => new Promise(done => { setTimeout(done, milliseconds); });

// On the owner's PC only one browser may be used, and that is not this one. So a path in the environment is not enough there.
export function chooseBrowser({ flag, env }) {
  if (flag) return flag;
  if (env.CI && env.CI !== 'false') return env.CHROME_PATH || 'google-chrome';
  throw new Error('CI가 아니면 브라우저를 시작하지 않습니다. Aside로 시험하려면 "node tests/browser/aside.mjs"를, 다른 브라우저로 시험하려면 --browser 뒤에 실행 파일의 경로를 쓰십시오.');
}

// The browser writes its address to stderr. When it stops before that, its last lines say why.
function addressOf(child, limit) {
  return new Promise((done, fail) => {
    let text = '';
    const giveUp = problem => {
      clearTimeout(timer);
      fail(new Error(`${problem}\n${text.trim().split('\n').slice(-6).join('\n')}`.trim()));
    };
    const timer = setTimeout(() => giveUp(`브라우저가 ${seconds(limit)} 안에 준비되지 않았습니다.`), limit);
    child.once('error', error => giveUp(`브라우저를 시작하지 못했습니다: ${error.message}`));
    // Unlike "exit", this waits for the last lines.
    child.once('close', (code, signal) => giveUp(`브라우저가 시작하다가 끝났습니다(${signal ?? code}).`));
    child.stderr.setEncoding('utf8').on('data', part => {
      text = (text + part).slice(-8000);
      const found = /DevTools listening on (ws:\S+)/.exec(text);
      if (!found) return;
      clearTimeout(timer);
      done(found[1]);
    });
  });
}

async function connect(address, limit) {
  const socket = new WebSocket(address);
  const waiting = new Map();
  let last = 0;
  let open = true;
  let listen = () => {};
  await new Promise((done, fail) => {
    const timer = setTimeout(() => fail(new Error(`브라우저와 ${seconds(limit)} 안에 연결되지 않았습니다.`)), limit);
    socket.addEventListener('open', () => { clearTimeout(timer); done(); });
    socket.addEventListener('error', () => { clearTimeout(timer); fail(new Error('브라우저와 연결하지 못했습니다.')); });
  });
  socket.addEventListener('message', ({ data }) => {
    const message = JSON.parse(data);
    const call = waiting.get(message.id);
    if (!message.id) listen(message);
    else if (message.error) call?.fail(new Error(`${call.method}: ${message.error.message}`));
    else call?.done(message.result);
  });
  socket.addEventListener('close', () => {
    open = false;
    for (const call of waiting.values()) call.fail(new Error(`${call.method}: 브라우저와 연결이 끊겼습니다.`));
  });

  return {
    onEvent(listener) { listen = listener; },
    send(method, params = {}, sessionId = undefined) {
      const id = ++last;
      return new Promise((done, fail) => {
        const timer = setTimeout(() => fail(new Error(`${method}: ${seconds(limit)} 안에 답이 없습니다.`)), limit);
        waiting.set(id, { method, done, fail, timer });
        if (open) socket.send(JSON.stringify({ id, method, params, sessionId }));
        else fail(new Error(`${method}: 브라우저와 연결이 끊겼습니다.`));
      }).finally(() => {
        clearTimeout(waiting.get(id).timer);
        waiting.delete(id);
      });
    },
  };
}

const explain = ({ exception, text }) => String(exception?.description ?? exception?.value ?? text);

// Returns the page interface of scenarios.mjs, and what only this driver can do: scripts, errors and picture.
// `lead` stands before the other arguments, so that a test can start a script of Node instead of a browser.
export async function startChrome({ command, lead = [], limit = 30000 }) {
  const profile = await mkdtemp(path.join(os.tmpdir(), 'axp-browser-'));
  const child = spawn(command, [...lead, ...FLAGS, `--user-data-dir=${profile}`, 'about:blank'], {
    stdio: ['ignore', 'ignore', 'pipe'],
    detached: process.platform !== 'win32',
    windowsHide: true,
  });
  const ended = new Promise(done => { child.once('exit', done).once('error', done); });
  let connection = null;

  const kill = () => {
    try {
      // On Linux the browser leads a group of its own, so its helper processes end with it.
      if (process.platform === 'win32') child.kill();
      else if (child.pid) process.kill(-child.pid, 'SIGKILL');
    } catch { /* It has ended already. */ }
  };
  // The last chance, when this program is stopped or fails somewhere else.
  const leave = () => {
    kill();
    // Helper processes of the browser can end a moment later than the browser. This tries for about two seconds.
    try { rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }); } catch { /* Something still holds a file. */ }
  };
  const interrupt = () => process.exit(130);
  process.once('exit', leave).once('SIGINT', interrupt).once('SIGTERM', interrupt);

  async function close() {
    const timer = setTimeout(kill, 5000);
    if (connection) connection.send('Browser.close').catch(() => {});
    else kill();
    await ended;
    clearTimeout(timer);
    kill();
    process.off('exit', leave).off('SIGINT', interrupt).off('SIGTERM', interrupt);
    await rm(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
  }

  try {
    connection = await connect(await addressOf(child, limit), limit);
    const { product } = await connection.send('Browser.getVersion');
    const { targetInfos } = await connection.send('Target.getTargets');
    // The browser can have pages of its own as well.
    const tab = targetInfos.find(({ type, url }) => type === 'page' && url === 'about:blank') ?? await connection.send('Target.createTarget', { url: 'about:blank' });
    const { sessionId } = await connection.send('Target.attachToTarget', { targetId: tab.targetId, flatten: true });
    const call = (method, params) => connection.send(method, params, sessionId);

    const loaded = new Set();
    let errors = [];
    connection.onEvent(({ method, params, sessionId: from }) => {
      if (from !== sessionId) return;
      if (method === 'Page.lifecycleEvent' && params.name === 'load') loaded.add(params.loaderId);
      if (method === 'Runtime.exceptionThrown') errors.push({ text: explain(params.exceptionDetails) });
      if (method === 'Runtime.consoleAPICalled' && ['error', 'assert'].includes(params.type)) {
        errors.push({ text: params.args.map(({ value, description }) => value ?? description).join(' ') });
      }
      if (method === 'Log.entryAdded' && params.entry.level === 'error') {
        const { text, url, source } = params.entry;
        errors.push({ text, url, source });
      }
    });
    await call('Page.enable');
    await call('Page.setLifecycleEventsEnabled', { enabled: true });
    await call('Runtime.enable');
    await call('Log.enable');
    // The page counts as the one in use, also without a window.
    await call('Emulation.setFocusEmulationEnabled', { enabled: true });

    const evaluate = async (question, argument = null) => {
      const { result, exceptionDetails } = await call('Runtime.evaluate', {
        expression: `(${question})(${JSON.stringify(argument)})`,
        awaitPromise: true,
        returnByValue: true,
      });
      if (exceptionDetails) throw new Error(explain(exceptionDetails));
      return result.value;
    };

    return {
      version: product,
      appManifest: () => call('Page.getAppManifest'),
      close,
      wait,
      evaluate,
      async goto(url) {
        const { loaderId, errorText } = await call('Page.navigate', { url });
        if (errorText) throw new Error(`${url}: ${errorText}`);
        // Without a loader only the fragment has changed.
        const end = Date.now() + limit;
        while (loaderId && !loaded.has(loaderId)) {
          if (Date.now() > end) throw new Error(`${url}: ${seconds(limit)} 안에 다 불러오지 못했습니다.`);
          await wait(20);
        }
      },
      setViewport: ({ width, height }) => call('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: width <= 760 }),
      media: ({ reducedMotion }) => call('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: reducedMotion }] }),
      async press(name) {
        const shift = name.startsWith('Shift+');
        const modifiers = shift ? 8 : 0;
        const { text, ...key } = KEYS[name.replace('Shift+', '')];
        if (shift) await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', ...SHIFT, modifiers });
        await call('Input.dispatchKeyEvent', { type: text ? 'keyDown' : 'rawKeyDown', ...key, text, unmodifiedText: text, modifiers });
        await call('Input.dispatchKeyEvent', { type: 'keyUp', ...key, modifiers });
        if (shift) await call('Input.dispatchKeyEvent', { type: 'keyUp', ...SHIFT });
      },
      async touchSwipe({ x, y, dx, dy, steps = 8 }) {
        await call('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 2 });
        await call('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
        for (let i = 1; i <= steps; i++) {
          await call('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x + dx * i / steps, y: y + dy * i / steps }] });
          await wait(18);
        }
        await call('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
        await wait(350);
      },
      async click(selector) {
        const { x, y, error } = await evaluate(aim, selector);
        if (error) throw new Error(`${selector}: ${error}`);
        await call('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y });
        await call('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', buttons: 1, clickCount: 1 });
        await call('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', buttons: 0, clickCount: 1 });
      },
      // Off: the page gets no scripts of its own. The questions of the scenarios are still answered.
      scripts: on => call('Emulation.setScriptExecutionDisabled', { value: !on }),
      // The errors since the last call.
      errors() {
        const found = errors;
        errors = [];
        return found;
      },
      picture: async () => Buffer.from((await call('Page.captureScreenshot', { format: 'png' })).data, 'base64'),
    };
  } catch (error) {
    await close();
    throw error;
  }
}
