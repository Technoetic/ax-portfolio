// Stands in for the browser of the CI runner: a program that speaks as much of the DevTools Protocol as chrome.mjs uses.
// Questions run in a context that knows only `calls`, the list of all commands so far, and `flags`.
// A first argument picks a fault: "silent" never gives its address, "broken" ends at once with a message, "old" lacks a command.
import { createHash } from 'node:crypto';
import { createServer } from 'node:http';
import vm from 'node:vm';

const flags = process.argv.slice(2);
const [fault] = flags;
const calls = [];
const page = vm.createContext({ calls, flags });
const SESSION = 'session-1';
let loads = 0;

const answers = {
  'Browser.getVersion': () => ({ product: 'FakeBrowser/1.0' }),
  'Target.getTargets': () => ({ targetInfos: [
    { type: 'page', url: 'chrome://own-page/', targetId: 'own' },
    ...(fault === 'no-page' ? [] : [{ type: 'page', url: 'about:blank', targetId: 'blank' }]),
  ] }),
  'Target.createTarget': () => ({ targetId: 'created' }),
  'Target.attachToTarget': () => ({ sessionId: SESSION }),
  'Page.navigate': ({ url }, event) => {
    if (url.includes('refused')) return { errorText: 'net::ERR_CONNECTION_REFUSED' };
    if (url.includes('#')) return {};
    const loaderId = `loader-${++loads}`;
    setImmediate(() => {
      event('Runtime.exceptionThrown', { exceptionDetails: { text: 'Uncaught', exception: { description: 'Error: broken script' } } });
      event('Runtime.consoleAPICalled', { type: 'error', args: [{ value: 'a console error' }, { value: 7 }] });
      event('Runtime.consoleAPICalled', { type: 'log', args: [{ value: 'only a note' }] });
      event('Log.entryAdded', { entry: { level: 'error', source: 'network', text: 'status 404', url: 'http://127.0.0.1/missing.png' } });
      event('Page.lifecycleEvent', { name: 'load', loaderId });
    });
    return { loaderId };
  },
  'Page.captureScreenshot': () => ({ data: Buffer.from('a picture').toString('base64') }),
  'Runtime.evaluate': async ({ expression }) => {
    try {
      return { result: { value: await vm.runInContext(expression, page) } };
    } catch (error) {
      return { result: {}, exceptionDetails: { text: 'Uncaught', exception: { description: String(error) } } };
    }
  },
};

// One text frame of a WebSocket from the server. Frames from the client are masked.
function frame(text) {
  const body = Buffer.from(text);
  const long = body.length > 125;
  const head = Buffer.alloc(long ? 4 : 2);
  head[0] = 0x81;
  head[1] = long ? 126 : body.length;
  if (long) head.writeUInt16BE(body.length, 2);
  return Buffer.concat([head, body]);
}

function readFrames(data, receive) {
  let rest = data;
  while (rest.length >= 2) {
    const short = rest[1] & 0x7f;
    const start = short === 126 ? 4 : 2;
    if (rest.length < start + 4) break;
    const size = short === 126 ? rest.readUInt16BE(2) : short;
    if (rest.length < start + 4 + size) break;
    const mask = rest.subarray(start, start + 4);
    const body = rest.subarray(start + 4, start + 4 + size).map((byte, index) => byte ^ mask[index % 4]);
    if ((rest[0] & 0x0f) === 1) receive(Buffer.from(body).toString('utf8'));
    rest = rest.subarray(start + 4 + size);
  }
  return rest;
}

const server = createServer().on('upgrade', (request, socket) => {
  const accept = createHash('sha1').update(`${request.headers['sec-websocket-key']}258EAFA5-E914-47DA-95CA-C5AB0DC85B11`).digest('base64');
  socket.write(`HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${accept}\r\n\r\n`);
  const send = message => socket.write(frame(JSON.stringify(message)));
  const event = (method, params) => send({ method, params, sessionId: SESSION });
  let rest = Buffer.alloc(0);
  socket.on('error', () => {});
  socket.on('data', data => {
    rest = readFrames(Buffer.concat([rest, data]), async text => {
      const { id, method, params, sessionId } = JSON.parse(text);
      calls.push({ method, params, sessionId });
      if (method === 'Browser.close') process.exit(0);
      send(method === 'Log.enable' && fault === 'old'
        ? { id, sessionId, error: { message: 'not in this browser' } }
        : { id, sessionId, result: await answers[method]?.(params, event) ?? {} });
    });
  });
});

if (fault === 'broken') {
  process.stderr.write('a library is missing\n', () => process.exit(7));
} else {
  server.listen(0, '127.0.0.1', () => {
    if (fault !== 'silent') process.stderr.write(`\nDevTools listening on ws://127.0.0.1:${server.address().port}/devtools/browser/1\n`);
  });
}
