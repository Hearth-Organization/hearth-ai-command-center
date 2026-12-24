// The Hearth network replaces Tailscale, and everything connects by itself (the owner, Dec 11, 2026: "Everthing that
// uses tail scale needs to be replace with hearth network, Ithil ai command center ect, all need to just auto connect
// as well"). electron/hearth-network.cjs (Hearth Link's net.status first, Tailscale only as a fallback, each device
// marked with where it came from), the allow-list (electron/hearth-net.cjs), Hearth devices, Ithil and ComfyUI found
// with no typing, and his saved settings never changed by any of it.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const hnet = require('../electron/hearth-net.cjs');
const network = require('../electron/hearth-network.cjs');
const hd = require('../electron/hearth-devices.cjs');
const ithilLib = require('../electron/ithil.cjs');
const comfy = require('../electron/comfy.cjs');

const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
const refused = () => { throw Object.assign(new Error('refused'), { cause: { code: 'ECONNREFUSED' } }); };

// What `hearth-link call net.status` prints (hearth-os docs/TAILSCALE-MOVE.md).
const NET = {
  on: true, running: true, address: '10.77.0.3', host: 'chris-hearth-laptop.hearth',
  peers: [
    { id: 'a1', name: 'chris-hearth', host: 'chris-hearth.hearth', address: '10.77.0.2', connected: true, relay: false },
    { id: 'b2', name: 'rog-ally', host: 'rog-ally.hearth', address: '10.77.0.5', connected: true, relay: true },
    { id: 'c3', name: 'living-room-tv', host: 'living-room-tv.hearth', address: '10.77.0.9', connected: false, relay: false },
    { id: 'd4', name: 'bad', host: 'bad.hearth', address: '8.8.8.8', connected: true, relay: false },
  ],
};
const TS = JSON.stringify({
  Self: { HostName: 'chris-hearth-laptop', UserID: 7, Online: true, TailscaleIPs: ['100.81.119.69'] },
  Peer: {
    a: { HostName: 'chris-hearth', UserID: 7, Online: true, TailscaleIPs: ['100.72.99.97'] },
    b: { HostName: 'dad-hearth', UserID: 7, Online: true, TailscaleIPs: ['100.76.68.83'] },
  },
});
// A fake execFile: hearth-part, hearth-link and tailscale answer as given (null: not installed).
function fakeExec({ part = '/home/chris/.local/share/hearth/store/parts/hearth-link/bin/hearth-link', link = NET, ts = null } = {}) {
  const calls = [];
  const impl = (cmd, args, o, cb) => {
    calls.push([cmd, ...args]);
    const missing = () => cb(Object.assign(new Error('not found'), { code: 'ENOENT' }));
    if (cmd === 'hearth-part') return part ? cb(null, `${part}\n`) : missing();
    if (cmd === 'tailscale') return ts ? cb(null, ts) : missing();
    if (cmd === (part || 'hearth-link')) return link === null ? missing() : link === 'broken' ? cb(new Error('exit 1')) : cb(null, typeof link === 'string' ? link : JSON.stringify(link));
    return missing();
  };
  impl.calls = calls;
  return impl;
}

// ---------- the allow-list ----------
test('the allow-list accepts the Hearth network (10.77.0.0/16 and .hearth names) as his own devices, alongside Tailscale', () => {
  for (const h of ['10.77.0.1', '10.77.255.254', 'chris-hearth.hearth', 'rog-ally.hearth', 'CHRIS-HEARTH.HEARTH.', '::ffff:10.77.0.2']) assert.strictEqual(hnet.isHearthNet(h), true, h);
  for (const h of ['10.78.0.1', '10.76.0.1', '100.72.99.97', 'hearth', '.hearth', 'evil.com', 'hearth.evil.com', 'x.hearth.evil.com', '-bad.hearth']) assert.strictEqual(hnet.isHearthNet(h), false, h);
  assert.strictEqual(hnet.isOwnDevice('10.77.0.2'), true);
  assert.strictEqual(hnet.isOwnDevice('100.72.99.97'), true, 'Tailscale still counts while a PC has it');
  assert.strictEqual(hnet.isOwnDevice('192.168.1.5'), false, 'a home network address is not one of "your devices"');
  assert.deepStrictEqual(['10.77.0.2', 'pc.hearth', '100.72.99.97', 'pc.tail1.ts.net', '192.168.1.2'].map(hnet.networkOf), ['hearth', 'hearth', 'tailscale', 'tailscale', null]);
  assert.strictEqual(hnet.isPrivateHost('chris-hearth.hearth'), true);
  const allow = hd.allowFor({ url: '' });
  for (const h of ['10.77.0.2', 'rog-ally.hearth', '100.72.99.97']) assert.strictEqual(allow(h), true, h);
  for (const h of ['evil.com', '10.78.0.1', '192.168.1.1', 'localhost']) assert.strictEqual(allow(h), false, h);
  assert.strictEqual(hd.allowFor({ tailscale: false })('10.77.0.2'), false, 'his "your devices" switch (saved as tailscale) still turns it off');
});

test('the words say "Hearth network", not Tailscale', async () => {
  const r = await hnet.safeFetch('http://evil.example.com/', { allow: () => false });
  assert.match(r.message, /Hearth network/);
  assert.doesNotMatch(r.message, /Tailscale/);
  const u = await hnet.safeFetch('http://10.77.0.2:1/', { allow: () => true, fetchImpl: async () => refused(), name: 'chris-hearth' });
  assert.match(u.message, /on the Hearth network\?/);
});

// ---------- net.status ----------
test('net.status: this PC and the connected devices on 10.77.x.x, each marked as the Hearth network', () => {
  const r = network.peersFromNet(NET);
  assert.strictEqual(r.state, 'on');
  assert.strictEqual(r.address, '10.77.0.3');
  assert.deepStrictEqual(r.peers.map((p) => [p.name, p.ip, p.host, p.self, p.via]), [
    ['chris-hearth-laptop', '10.77.0.3', 'chris-hearth-laptop.hearth', true, 'hearth'],
    ['chris-hearth', '10.77.0.2', 'chris-hearth.hearth', false, 'hearth'],
    ['rog-ally', '10.77.0.5', 'rog-ally.hearth', false, 'hearth'],
  ], 'offline devices and addresses outside the Hearth network are left out');
  assert.strictEqual(r.peers[2].relay, true);
  assert.strictEqual(network.peersFromNet({ ...NET, on: false }).state, 'off');
  assert.deepStrictEqual(network.peersFromNet({ ...NET, on: false }).peers, []);
  assert.strictEqual(network.peersFromNet(null).state, 'error');
  assert.strictEqual(network.peersFromNet([]).state, 'error');
  assert.strictEqual(network.hearthName('', 'dad-pc'), 'dad-pc.hearth');
  assert.strictEqual(network.hearthName('', 'Bad Name!'), null);
});

test('hearth-link is found with hearth-part (the Store\'s copy) or on PATH; missing or broken is said plainly', async () => {
  const ex = fakeExec();
  const s = await network.netStatus({ execFileImpl: ex });
  assert.strictEqual(s.state, 'on');
  assert.deepStrictEqual(ex.calls[0], ['hearth-part', 'path', 'hearth-link']);
  assert.deepStrictEqual(ex.calls[1], ['/home/chris/.local/share/hearth/store/parts/hearth-link/bin/hearth-link', 'call', 'net.status']);
  const onPath = fakeExec({ part: null });
  assert.strictEqual((await network.netStatus({ execFileImpl: onPath })).state, 'on');
  assert.deepStrictEqual(onPath.calls[1], ['hearth-link', 'call', 'net.status'], 'without hearth-part, the name on PATH');
  assert.strictEqual((await network.netStatus({ execFileImpl: fakeExec({ part: null, link: null }) })).state, 'missing');
  assert.strictEqual((await network.netStatus({ execFileImpl: fakeExec({ link: null }) })).state, 'missing');
  assert.strictEqual((await network.netStatus({ execFileImpl: fakeExec({ link: 'broken' }) })).state, 'error');
  assert.strictEqual((await network.netStatus({ execFileImpl: fakeExec({ link: 'not json' }) })).state, 'error');
  assert.strictEqual((await network.netStatus({ execFileImpl: () => { throw new Error('spawn failed'); } })).state, 'missing', 'never a crash');
});

test('the Hearth network first; Tailscale only for a PC that hasn\'t moved yet, marked as Tailscale', async () => {
  const m = await network.peers({ execFileImpl: fakeExec({ ts: TS }) });
  assert.deepStrictEqual(m.list.map((p) => [p.name, p.ip, p.via]), [
    ['chris-hearth-laptop', '10.77.0.3', 'hearth'],
    ['chris-hearth', '10.77.0.2', 'hearth'],
    ['rog-ally', '10.77.0.5', 'hearth'],
    ['dad-hearth', '100.76.68.83', 'tailscale'],
  ], 'chris-hearth is on both: only its Hearth network address is used');
  assert.deepStrictEqual(m.network, { hearth: 'on', address: '10.77.0.3', host: 'chris-hearth-laptop.hearth', hearthCount: 2, tailscaleCount: 1 });
  // A PC with only Tailscale (Hearth Link not there yet): its devices still work, marked as Tailscale.
  const old = await network.peers({ execFileImpl: fakeExec({ part: null, link: null, ts: TS }) });
  assert.ok(old.list.length === 3 && old.list.every((p) => p.via === 'tailscale'));
  assert.strictEqual(old.network.hearth, 'missing');
  // A PC with only the Hearth network: Tailscale isn't needed at all.
  const only = await network.peers({ execFileImpl: fakeExec() });
  assert.ok(only.list.every((p) => p.via === 'hearth'));
  assert.strictEqual(only.network.tailscaleCount, 0);
});

// ---------- the scan: AI servers found by themselves ----------
const PC_SHARE = { protocol: 1, device: 'chris-hearth', available: true, gpu: { vendor: 'nvidia' }, services: [
  { kind: 'chat', engine: 'ollama', url: 'http://10.77.0.2:11434', models: ['qwen3:30b-a3b'], healthy: true },
] };
function lanFetch(map) {
  const asked = [];
  const f = async (url) => { asked.push(url); for (const [k, v] of Object.entries(map)) if (url.startsWith(k)) return v(url); return refused(); };
  f.asked = asked;
  return f;
}

test('the scan finds the AI on his devices with no typing: Hearth AI lists, Ollama, ComfyUI, Kokoro and Ithil', async () => {
  const fetchImpl = lanFetch({
    'http://10.77.0.2:8189/v1/hearth/ai': () => json(PC_SHARE),
    'http://10.77.0.2:47860/v1/hello': () => json({ app: 'hearth-ai', name: 'Ithil', version: '0.4.0' }),
    // The Ally shares no Hearth AI list, but runs Ollama, ComfyUI and Kokoro on their usual ports.
    'http://10.77.0.5:11434/api/tags': () => json({ models: [{ name: 'llama3.2:3b' }] }),
    'http://10.77.0.5:8188/system_stats': () => json({ system: { comfyui_version: '0.44' }, devices: [] }),
    'http://10.77.0.5:8880/v1/audio/voices': () => json({ voices: ['af_heart', { id: 'am_adam' }] }),
    'http://10.77.0.5:47860/v1/hello': () => json({ app: 'something-else' }),
  });
  const r = await network.scan({ fetchImpl, execFileImpl: fakeExec() });
  assert.ok(r.ok, r.message);
  assert.strictEqual(r.asked, 3);
  assert.deepStrictEqual(r.devices.map((d) => [d.device, d.network]), [['chris-hearth', 'hearth'], ['rog-ally', 'hearth']]);
  const ally = hd.cleanDevices({ devices: r.devices }).find((d) => d.device === 'rog-ally');
  assert.strictEqual(ally.network, 'hearth');
  assert.deepStrictEqual(ally.services.map((s) => [s.kind, s.engine, s.url]), [['chat', 'ollama', 'http://10.77.0.5:11434'], ['image', 'comfyui', 'http://10.77.0.5:8188'], ['voice', 'kokoro-fastapi', 'http://10.77.0.5:8880']]);
  assert.deepStrictEqual(ally.services[0].models, ['llama3.2:3b']);
  assert.deepStrictEqual(ally.services[2].voices, ['af_heart', 'am_adam']);
  assert.deepStrictEqual(r.ithil, [{ device: 'chris-hearth', host: '10.77.0.2', port: 47860, via: 'hearth', keyless: false, name: 'Ithil' }], 'only a real Hearth AI counts');
  assert.ok(!fetchImpl.asked.some((u) => u.startsWith('http://10.77.0.2:11434')), 'a device with a Hearth AI list isn\'t probed port by port');
  assert.ok(fetchImpl.asked.every((u) => /^http:\/\/10\.77\./.test(u)), 'only his devices are asked');
});

test('nothing to ask: plain words for Hearth network off, Hearth Link missing, nobody else on', async () => {
  const off = await network.scan({ execFileImpl: fakeExec({ link: { ...NET, on: false } }) });
  assert.strictEqual(off.kind, 'network_off');
  assert.match(off.message, /Settings › Your devices › Hearth network/);
  const missing = await network.scan({ execFileImpl: fakeExec({ part: null, link: null }) });
  assert.strictEqual(missing.kind, 'no_network');
  assert.strictEqual(missing.network.hearth, 'missing');
  assert.match(missing.message, /Hearth Store/);
  assert.strictEqual(network.noneMessage({ hearth: 'on' }).kind, 'no_devices');
  assert.strictEqual(network.noneMessage({ hearth: 'error' }).kind, 'network_error');
  for (const k of ['on', 'off', 'missing', 'error']) assert.doesNotMatch(network.noneMessage({ hearth: k }).message, /Tailscale/);
});

// ---------- Hearth devices: network state, Ithil and ComfyUI for the others ----------
const SCAN = { ok: true, asked: 3, network: { hearth: 'on', address: '10.77.0.3', host: 'chris-hearth-laptop.hearth', hearthCount: 2, tailscaleCount: 1 },
  ithil: [{ device: 'dad-hearth', host: '100.76.68.83', port: 47860, via: 'tailscale' }, { device: 'chris-hearth', host: '10.77.0.2', port: 47860, via: 'hearth' }],
  devices: [{ ...PC_SHARE, network: 'hearth', services: [...PC_SHARE.services, { kind: 'image', engine: 'comfyui', url: 'http://10.77.0.2:8188', models: [], healthy: true }] }] };

test('Hearth devices: found on the Hearth network, with its state shown as it is; Ithil and ComfyUI found too; nothing saved', async () => {
  const settings = {};
  const before = JSON.stringify(settings);
  const h = hd.createHearthDevices({ settings: () => settings, secrets: { get: () => null, has: () => false }, fetchImpl: async () => refused(), scanImpl: async () => SCAN });
  assert.strictEqual(h.foundIthil(), null, 'nothing before the first scan');
  assert.strictEqual(h.foundComfy(), null);
  const st = await h.status({ probe: true, fresh: true });
  assert.strictEqual(st.found, 'scan');
  assert.deepStrictEqual(st.network, SCAN.network);
  assert.strictEqual(st.devices[0].network, 'hearth');
  assert.deepStrictEqual(h.foundIthil(), { host: '10.77.0.2', port: 47860, device: 'chris-hearth', via: 'hearth', keyless: false }, 'the Hearth network first');
  assert.deepStrictEqual(st.ithil, h.foundIthil());
  assert.deepStrictEqual(h.foundComfy(), { url: 'http://10.77.0.2:8188', device: 'chris-hearth', via: 'hearth' });
  assert.strictEqual(JSON.stringify(settings), before, 'what was found is never written into his settings');
  // He turned "your devices" off: nothing found is used.
  const off = hd.createHearthDevices({ settings: () => ({ tailscale: false }), secrets: { get: () => null, has: () => false }, scanImpl: async () => SCAN });
  await off.discover();
  assert.strictEqual(off.foundComfy(), null);
});

test('Hearth devices: a saved Home server still answers first, and the scan still runs for Ithil and the network state', async () => {
  let scans = 0;
  const h = hd.createHearthDevices({ settings: () => ({ url: 'http://10.77.0.2:8189' }), secrets: { get: () => null, has: () => false }, fetchImpl: async () => json({ devices: [PC_SHARE] }), scanImpl: async () => { scans += 1; return SCAN; } });
  const st = await h.status({ probe: true, fresh: true });
  assert.strictEqual(st.found, 'server');
  assert.strictEqual(scans, 1);
  assert.strictEqual(st.network.hearth, 'on');
  assert.ok(h.foundIthil());
  // Hearth Link missing: said as it is, the app keeps working.
  const m = hd.createHearthDevices({ settings: () => ({}), secrets: { get: () => null, has: () => false }, scanImpl: async () => network.noneMessage({ hearth: 'missing' }) });
  const ms = await m.status({ probe: true, fresh: true });
  assert.strictEqual(ms.kind, 'no_network');
  assert.strictEqual(ms.network.hearth, 'missing');
  assert.match(ms.error, /Hearth Link isn't on this PC/);
});

// ---------- Ithil connects by herself ----------
const noFile = () => { throw Object.assign(new Error('nope'), { code: 'ENOENT' }); };
const keyStore = (k) => ({ get: (n) => (n === ithilLib.KEY ? k : null), has: (n) => n === ithilLib.KEY && Boolean(k), set: async () => {}, remove: () => {} });
const STATUS = { name: 'Ithil', status: 'awake', mood: 'curious', drives: {} };

test('Ithil: no host typed and no connect.json here: found on the Hearth network by herself', async () => {
  const seen = [];
  const it = ithilLib.createIthil({ settings: () => ({}), secrets: keyStore('k1'), readFile: noFile, findHost: () => ({ host: '10.77.0.2', port: 47860, device: 'chris-hearth', via: 'hearth' }), fetchImpl: async (url, init) => { seen.push([url, init.headers.authorization]); return json(STATUS); } });
  const c = it.conn();
  assert.deepStrictEqual([c.source, c.host, c.port, c.device, c.via], ['network', '10.77.0.2', 47860, 'chris-hearth', 'hearth']);
  const st = await it.status({ fresh: true });
  assert.strictEqual(st.online, true);
  assert.strictEqual(st.source, 'network');
  assert.strictEqual(st.foundOn, 'chris-hearth');
  assert.deepStrictEqual(seen[0], ['http://10.77.0.2:47860/v1/status', 'Bearer k1']);
  // No key saved yet: a plain line saying where she was found and what to paste, once.
  const nokey = ithilLib.createIthil({ settings: () => ({}), secrets: keyStore(null), readFile: noFile, findHost: () => ({ host: '10.77.0.2', port: 47860, device: 'chris-hearth', via: 'hearth' }) });
  const r = await nokey.status({ fresh: true });
  assert.strictEqual(r.online, false);
  assert.strictEqual(r.kind, 'auth');
  assert.match(r.message, /Found Ithil on chris-hearth over the Hearth network/);
  // Not found anywhere: says so, never a crash.
  const none = ithilLib.createIthil({ settings: () => ({}), secrets: keyStore(null), readFile: noFile, findHost: () => { throw new Error('scan broke'); } });
  const n = await none.status({ fresh: true });
  assert.strictEqual(n.source, 'none');
  assert.match(n.message, /wasn't found on your other devices over the Hearth network/);
});

test('Ithil: a host he typed (an old Tailscale address) that doesn\'t answer falls back to the one found; his host is kept', async () => {
  const settings = { host: '100.72.99.97', port: 47860 };
  const before = JSON.stringify(settings);
  const asked = [];
  const fetchImpl = async (url) => { asked.push(url); if (url.startsWith('http://100.72.99.97')) return refused(); return json(STATUS); };
  const it = ithilLib.createIthil({ settings: () => settings, secrets: keyStore('k1'), readFile: noFile, findHost: () => ({ host: '10.77.0.2', port: 47860, device: 'chris-hearth', via: 'hearth' }), fetchImpl });
  const st = await it.status({ fresh: true });
  assert.strictEqual(st.online, true);
  assert.deepStrictEqual(asked, ['http://100.72.99.97:47860/v1/status', 'http://10.77.0.2:47860/v1/status']);
  assert.strictEqual(st.source, 'network');
  assert.strictEqual(st.typedHost, '100.72.99.97:47860');
  assert.strictEqual(JSON.stringify(settings), before, 'his typed host is never changed');
  // Typed host answers: it is used, nothing else is asked.
  const ok = ithilLib.createIthil({ settings: () => ({ host: '10.77.0.2', port: 47860 }), secrets: keyStore('k1'), readFile: noFile, findHost: () => ({ host: '10.77.0.9', port: 47860, device: 'x', via: 'hearth' }), fetchImpl: async (url) => { assert.ok(url.startsWith('http://10.77.0.2')); return json(STATUS); } });
  assert.strictEqual((await ok.status({ fresh: true })).source, 'settings');
  // connect.json on this PC still comes first (she runs here).
  const local = ithilLib.createIthil({ settings: () => ({}), readFile: () => JSON.stringify({ host: '127.0.0.1', port: 47860, token: 't' }), findHost: () => ({ host: '10.77.0.2', port: 47860, device: 'chris-hearth', via: 'hearth' }) });
  assert.strictEqual(local.conn().source, 'file');
});

// ---------- ComfyUI connects by itself ----------
test('ComfyUI: nothing saved -> the one found on the Hearth network; saved and answering -> his; saved and gone -> found, with a note', async () => {
  const found = { url: 'http://10.77.0.2:8188', device: 'chris-hearth', via: 'hearth' };
  const none = comfy.createPicker({ readSettings: () => ({}), findComfy: () => found, fetchImpl: async () => { throw new Error('not asked'); } });
  const t = await none.target();
  assert.deepStrictEqual([t.base, t.name, t.found], ['http://10.77.0.2:8188', 'ComfyUI on chris-hearth', { device: 'chris-hearth', via: 'hearth' }]);
  assert.strictEqual(t.allow('10.77.0.2'), true);
  assert.strictEqual(t.allow('10.77.0.3'), false, 'only that one server');
  assert.strictEqual(none.now().base, 'http://10.77.0.2:8188');
  assert.strictEqual(await comfy.createPicker({ readSettings: () => ({}) }).target(), null, 'nothing anywhere: null (the caller says so plainly)');

  const settings = { comfy: { url: 'http://chris-hearth.tail0e2082.ts.net:8188', checkpoint: 'NoobAI-XL-v1.1.safetensors' } };
  const before = JSON.stringify(settings);
  const up = comfy.createPicker({ readSettings: () => settings, findComfy: () => found, fetchImpl: async () => json({ system: {}, devices: [] }) });
  assert.strictEqual((await up.target()).base, 'http://chris-hearth.tail0e2082.ts.net:8188', 'his saved address wins while it answers');
  let t0 = 0;
  const gone = comfy.createPicker({ readSettings: () => settings, findComfy: () => found, fetchImpl: async () => refused(), now: () => t0 });
  const g = await gone.target();
  assert.strictEqual(g.base, 'http://10.77.0.2:8188');
  assert.match(g.note, /didn't answer, so ComfyUI on chris-hearth, found on the Hearth network, is used\. Your address is kept\./);
  assert.strictEqual(gone.now().base, 'http://10.77.0.2:8188', 'remembered for a minute');
  t0 = 120000;
  assert.strictEqual(JSON.stringify(settings), before, 'his address and model are never changed');
  // A found address outside his devices is never used.
  const odd = comfy.createPicker({ readSettings: () => ({}), findComfy: () => ({ url: 'http://evil.example.com:8188', device: 'x' }) });
  assert.strictEqual(await odd.target(), null);
});

test('Images & Videos: with no ComfyUI address saved, the one found on the Hearth network is used', async () => {
  const { createStudio } = require('../electron/studio.cjs');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cc-studio-net-'));
  const fetchImpl = async (url) => (url === 'http://10.77.0.2:8188/system_stats' ? json({ system: { comfyui_version: '0.44' }, devices: [{ name: 'cuda:0 NVIDIA GeForce RTX 5070', type: 'cuda', vram_total: 12 * 1024 ** 3, vram_free: 9 * 1024 ** 3 }] }) : refused());
  const st = createStudio({ dataDir: () => dir, readSettings: () => ({}), fetchImpl, findComfy: () => ({ url: 'http://10.77.0.2:8188', device: 'chris-hearth', via: 'hearth' }) });
  const r = await st.status();
  assert.ok(r.ok, r.message);
  assert.strictEqual(r.host, '10.77.0.2');
  assert.strictEqual(r.foundOn, 'chris-hearth');
  const none = createStudio({ dataDir: () => dir, readSettings: () => ({}), fetchImpl });
  const n = await none.status();
  assert.strictEqual(n.kind, 'not_set');
  assert.match(n.message, /No ComfyUI was found on your devices over the Hearth network/);
});

test('no Tailscale words left in what the window shows', () => {
  const root = path.join(__dirname, '..');
  const main = fs.readFileSync(path.join(root, 'src', 'main.js'), 'utf8');
  const voice = fs.readFileSync(path.join(root, 'src', 'voice.mjs'), 'utf8');
  for (const t of [voice]) assert.doesNotMatch(t, /Tailscale|100\.64\.0\.5|ts\.net/);
  // main.js only names Tailscale where it marks a device that hasn't moved yet.
  const lines = main.split('\n').filter((l) => /Tailscale/.test(l));
  assert.ok(lines.every((l) => /tailscale'|tailscaleCount|still on Tailscale|Tailscale \(until it moves|Tailscale's while a PC still has it/.test(l)), lines.join('\n'));
  assert.doesNotMatch(main, /ts\.net|100\.64\.0\.5/);
});

// ---------- Ithil with no key (hearth-ai feature/hearth-network: she lets in the devices Hearth Link lists as his) ----------
test('Ithil keyless: found by the scan (hello says keyless), called with no key and no typing', async () => {
  const fetchImpl = lanFetch({ 'http://10.77.0.2:47860/v1/hello': () => json({ app: 'hearth-ai', name: 'Ithil', keyless: true }), 'http://10.77.0.5:47860/v1/hello': () => json({ app: 'hearth-ai', name: 'Ithil' }) });
  const r = await network.scan({ fetchImpl, execFileImpl: fakeExec() });
  assert.deepStrictEqual(r.ithil.map((i) => [i.device, i.keyless]), [['chris-hearth', true], ['rog-ally', false]]);
  const h = hd.createHearthDevices({ settings: () => ({}), secrets: { get: () => null, has: () => false }, scanImpl: async () => ({ ...r, ithil: [...r.ithil].reverse() }) });
  await h.discover();
  assert.deepStrictEqual(h.foundIthil(), { host: '10.77.0.2', port: 47860, device: 'chris-hearth', via: 'hearth', keyless: true }, 'the one that lets this device in comes first');
  const seen = [];
  const it = ithilLib.createIthil({ settings: () => ({}), secrets: keyStore(null), readFile: noFile, findHost: () => h.foundIthil(), fetchImpl: async (url, init) => { seen.push([url, init.headers.authorization]); return json(STATUS); } });
  const st = await it.status({ fresh: true });
  assert.strictEqual(st.online, true, st.message);
  assert.deepStrictEqual([st.source, st.foundOn, st.keyless], ['network', 'chris-hearth', true]);
  assert.deepStrictEqual(seen, [['http://10.77.0.2:47860/v1/status', undefined]], 'no key, no authorization header');
  // Not keyless and no key saved: the live state says where she is and what's missing.
  const locked = ithilLib.createIthil({ settings: () => ({}), secrets: keyStore(null), readFile: noFile, findHost: () => ({ host: '10.77.0.5', port: 47860, device: 'rog-ally', via: 'hearth', keyless: false }) });
  const l = await locked.status({ fresh: true });
  assert.strictEqual(l.kind, 'auth');
  assert.match(l.message, /Found Ithil on rog-ally/);
});

test('Ithil keyless: a key or host he typed still wins and is never overwritten', async () => {
  const settings = { host: '10.77.0.9', port: 47860 };
  const before = JSON.stringify(settings);
  const seen = [];
  const it = ithilLib.createIthil({ settings: () => settings, secrets: keyStore('his-key'), readFile: noFile, findHost: () => ({ host: '10.77.0.2', port: 47860, device: 'chris-hearth', via: 'hearth', keyless: true }), fetchImpl: async (url, init) => { seen.push([url, init.headers.authorization]); return json(STATUS); } });
  const st = await it.status({ fresh: true });
  assert.strictEqual(st.source, 'settings');
  assert.deepStrictEqual(seen, [['http://10.77.0.9:47860/v1/status', 'Bearer his-key']], 'his host and his key');
  // His typed host is gone: the found keyless one is used, still with his key; his settings stay as typed.
  const seen2 = [];
  const it2 = ithilLib.createIthil({ settings: () => settings, secrets: keyStore('his-key'), readFile: noFile, findHost: () => ({ host: '10.77.0.2', port: 47860, device: 'chris-hearth', via: 'hearth', keyless: true }), fetchImpl: async (url, init) => { seen2.push([url, init.headers.authorization]); if (url.includes('10.77.0.9')) return refused(); return json(STATUS); } });
  const s2 = await it2.status({ fresh: true });
  assert.strictEqual(s2.online, true);
  assert.deepStrictEqual(seen2[1], ['http://10.77.0.2:47860/v1/status', 'Bearer his-key']);
  assert.strictEqual(JSON.stringify(settings), before);
  // His typed host but no key: his setting wins over the keyless one found.
  const it3 = ithilLib.createIthil({ settings: () => settings, secrets: keyStore(null), readFile: noFile, findHost: () => ({ host: '10.77.0.2', port: 47860, device: 'chris-hearth', via: 'hearth', keyless: true }), fetchImpl: async (url) => (url.includes('10.77.0.9') ? refused() : json(STATUS)) });
  assert.strictEqual((await it3.status({ fresh: true })).online, false, 'a host he typed with no key saved stays his: it needs his key (the found one isn\'t swapped in for it)');
});

// ---------- Dec 24, 2026: she's found whenever she's opened, with the device she's on ----------
test('Ithil: opened later on his PC, she is found by the next look, with no address or key', async () => {
  let t = 1e6;
  let looks = 0;
  let there = null;
  const it = ithilLib.createIthil({ settings: () => ({}), secrets: keyStore(null), readFile: noFile, now: () => t, findHost: () => there, look: async () => { looks++; if (t >= 1.2e6) there = { host: '10.77.0.2', port: 47860, device: 'chris-hearth', via: 'hearth', keyless: true }; }, fetchImpl: async () => json(STATUS) });
  assert.strictEqual((await it.status({ fresh: true })).online, false);
  assert.strictEqual(looks, 1, 'looked once right away');
  await it.status({ fresh: true });
  assert.strictEqual(looks, 1, 'not again right after');
  // While she stays away it looks less and less often, never more than 5 minutes apart.
  t = 1.2e6;
  const st = await it.status({ fresh: true });
  assert.strictEqual(looks, 2);
  assert.deepStrictEqual([st.online, st.foundOn], [true, 'chris-hearth']);
  const away = [];
  const idle = ithilLib.createIthil({ settings: () => ({}), secrets: keyStore(null), readFile: noFile, now: () => t, look: async () => { away.push(t); } });
  const t0 = t;
  for (; t < t0 + 3600000; t += 10000) await idle.status({ fresh: true });
  assert.ok(away.length <= 16 && away.length >= 11, `${away.length} looks in an hour`);
  assert.ok(away.slice(1).every((x, i) => x - away[i] <= 310000));
  // Test connection looks now.
  const n = away.length;
  await idle.test();
  assert.strictEqual(away.length, n + 1);
});

test('Ithil: Hearth AI is on this PC but not open: the one on his other device is used, and this PC comes first again', async () => {
  let t = 1e6;
  let localUp = false;
  const seen = [];
  const it = ithilLib.createIthil({ settings: () => ({}), secrets: keyStore(null), now: () => t, readFile: () => JSON.stringify({ host: '127.0.0.1', port: 47860, token: 'this-pc' }),
    findHost: () => ({ host: '10.77.0.2', port: 47860, device: 'chris-hearth', via: 'hearth', keyless: true }),
    fetchImpl: async (url, init) => { seen.push([new URL(url).hostname, init.headers.authorization]); return url.includes('127.0.0.1') && !localUp ? refused() : json(STATUS); } });
  const a = await it.status({ fresh: true });
  assert.deepStrictEqual([a.online, a.source, a.foundOn], [true, 'network', 'chris-hearth']);
  assert.deepStrictEqual(seen, [['127.0.0.1', 'Bearer this-pc'], ['10.77.0.2', undefined]], 'this PC\'s key never goes to another device');
  localUp = true;
  t += 61000;
  assert.strictEqual((await it.status({ fresh: true })).source, 'file');
  // The other one doesn't let this device in: this PC's own state is what's said.
  const locked = ithilLib.createIthil({ settings: () => ({}), secrets: keyStore(null), readFile: () => JSON.stringify({ port: 47860, token: 't' }), findHost: () => ({ host: '10.77.0.5', port: 47860, device: 'rog-ally', via: 'hearth', keyless: false }), fetchImpl: async () => refused() });
  const l = await locked.status({ fresh: true });
  assert.deepStrictEqual([l.online, l.source], [false, 'file']);
});

test('Ithil: found, then her PC goes off or stops letting this device in: said plainly, never shown as connected', async () => {
  let mode = 'up';
  const it = ithilLib.createIthil({ settings: () => ({}), secrets: keyStore(null), readFile: noFile, findHost: () => ({ host: '10.77.0.2', port: 47860, device: 'chris-hearth', via: 'hearth', keyless: true }), fetchImpl: async () => (mode === 'up' ? json(STATUS) : mode === 'shut' ? { ok: false, status: 401, headers: { get: () => null }, text: async () => '{}' } : refused()) });
  assert.strictEqual((await it.status({ fresh: true })).online, true);
  mode = 'gone';
  const g = await it.status({ fresh: true });
  assert.strictEqual(g.online, false);
  assert.match(g.message, /isn't running on chris-hearth/);
  mode = 'shut';
  const s = await it.status({ fresh: true });
  assert.strictEqual(s.kind, 'auth');
  assert.match(s.message, /Let my devices on the Hearth network connect/);
});

test('Ithil: the team list, the lead and Live say which device she is on, only while she answers', async () => {
  const m = await import('../src/app/ithil.mjs');
  const up = { online: true, state: 'awake', available: { ok: true, label: 'awake · calm' } };
  assert.strictEqual(m.placeOf({ ...up, source: 'network', foundOn: 'chris-hearth' }), 'on chris-hearth');
  assert.strictEqual(m.placeOf({ ...up, source: 'file' }), 'on this PC');
  assert.strictEqual(m.placeOf({ online: false, source: 'network', foundOn: 'chris-hearth' }), '');
  assert.match(m.leadLines({ ...up, foundOn: 'chris-hearth' }).join('\n'), /Ithil now: awake · calm \(on chris-hearth\)\./);
  assert.strictEqual(m.stationFor({ ...up, foundOn: 'chris-hearth' }, null).place, 'on chris-hearth');
  const main = fs.readFileSync(path.join(__dirname, '..', 'src', 'main.js'), 'utf8');
  assert.ok((main.match(/ithilPlace\(/g) || []).length >= 3);
  assert.match(fs.readFileSync(path.join(__dirname, '..', 'electron', 'main.cjs'), 'utf8'), /look: \(\) => parityApi\?\.hearth\?\.rescan/);
});

test('Ithil works with the team over the Hearth network with no key: talk, a task and its result, her picture', async () => {
  const calls = [];
  const it = ithilLib.createIthil({ settings: () => ({}), secrets: keyStore(null), readFile: noFile, sleep: async () => {}, findHost: () => ({ host: '10.77.0.2', port: 47860, device: 'chris-hearth', via: 'hearth', keyless: true }),
    fetchImpl: async (url, init) => { const p = new URL(url).pathname; calls.push([init.method || 'GET', p, init.headers['x-client'], init.headers.authorization]); return p === '/v1/talk' ? json({ reply: 'hi', mood: 'calm' }) : p === '/v1/tasks' ? json({ taskId: 't1', branch: 'mind/x' }) : p === '/v1/tasks/t1' ? json({ title: 'notes', status: 'done', summary: 'written', branch: 'mind/x', steps: 2 }) : json(STATUS); } });
  assert.strictEqual((await it.talk({ text: 'hello', from: 'Team lead' })).text, 'hi');
  const r = await it.runTask({ goal: 'Write the notes', from: 'Team lead' });
  assert.ok(r.ok && /finished "notes"/.test(r.text), r.message);
  assert.ok(calls.length >= 3 && calls.every(([, , who, key]) => who && key === undefined), 'she needs to know who asks when there is no key');
  assert.strictEqual((await it.startTask({ goal: 'Merge it into main' })).kind, 'limit', 'her hard limits hold here too');
});
