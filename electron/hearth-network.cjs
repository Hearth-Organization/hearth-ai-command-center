// The Hearth network: the owner's devices and the AI on them, found by themselves (the owner, Dec 11, 2026:
// "Everthing that uses tail scale needs to be replace with hearth network, Ithil ai command center ect, all need to
// just auto connect as well"; before that, Nov 21: "should just launch do a auto scan or whatever and pick the stuff up").
//
// Hearth Link (hearth-os hosts/hearth-link) gives each of his devices an address in 10.77.0.0/16 on hearth0 and a name
// <device>.hearth. `hearth-link call net.status` answers
//   { on, running, address, host, peers: [{ id, name, host, address, connected, relay }] }.
// hearth-link is found with `hearth-part path hearth-link` (the Hearth Store's copy) or on PATH; when it's missing or
// off the app says so and keeps working. Tailscale's `status --json` (tailnet-scan.cjs) is asked only as a fallback
// while a PC still has it, and each device is marked with the network it came from (via: 'hearth' | 'tailscale').
//
// Each device is then asked, with the careful requests of hearth-net.cjs (only his own devices' addresses, no
// redirects, a timeout, a size cap):
//   - its Hearth AI list (docs/AI-SHARE.md in hearth-os, protocol 1: GET http://<address>:8189/v1/hearth/ai);
//   - if it has none, the AI servers on their usual ports: Ollama (11434), ComfyUI (8188), Kokoro-FastAPI (8880);
//   - Ithil (Hearth AI, 47860: GET /v1/hello with app: 'hearth-ai'; keyless: true means she lets this device in with
//     no key, as one of the devices Hearth Link lists as his).
// Nothing found is ever saved: his own settings (an address he typed, his device order) still win.
const { execFile } = require('node:child_process');
const hnet = require('./hearth-net.cjs');
const tailscale = require('./tailnet-scan.cjs');

const SHARE_PORT = 8189;
const PORTS = Object.freeze({ ollama: 11434, comfyui: 8188, kokoro: 8880, ithil: 47860 });
const MAX_PEERS = 16;
const TIMEOUT = { link: 4000, device: 3000, probe: 2500 };
const MAX_ANSWER = 256 * 1024;
const NAME_RE = /^[A-Za-z0-9][A-Za-z0-9._-]{0,62}$/;
const LABEL_RE = /^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?$/;

// One command, no shell: { ok, out } or { ok: false, missing } (missing: the program isn't there).
const run = (cmd, args, { execFileImpl = execFile, timeout = TIMEOUT.link } = {}) => new Promise((resolve) => {
  try {
    execFileImpl(cmd, args, { timeout, maxBuffer: 4 * 1024 * 1024 }, (err, stdout) => {
      if (err) resolve({ ok: false, missing: err.code === 'ENOENT' });
      else resolve({ ok: true, out: String(stdout || '') });
    });
  } catch { resolve({ ok: false, missing: true }); }
});

// Where hearth-link is: the Hearth Store's copy (hearth-part path hearth-link), else the name on PATH.
async function linkPath(o = {}) {
  const r = await run('hearth-part', ['path', 'hearth-link'], o);
  const p = r.ok ? r.out.split('\n').map((x) => x.trim()).find(Boolean) : '';
  return p && p.startsWith('/') && p.length < 4096 && !/[\0\r\n]/.test(p) ? p : 'hearth-link';
}

// net.status read: { state: 'on' | 'off' | 'missing' | 'error', address, host, peers: [...] }.
async function netStatus(o = {}) {
  const bin = await linkPath(o);
  const r = await run(bin, ['call', 'net.status'], o);
  if (!r.ok) return { state: r.missing ? 'missing' : 'error', address: null, host: null, peers: [] };
  let j;
  try { j = JSON.parse(r.out); } catch { return { state: 'error', address: null, host: null, peers: [] }; }
  return { ...peersFromNet(j), raw: true };
}

const v4 = (a) => (typeof a === 'string' && /^\d+\.\d+\.\d+\.\d+$/.test(a) && hnet.isHearthNet(a) ? a : null);
// A device's .hearth name: the one Hearth Link gave, else <name>.hearth when the name is a plain label.
function hearthName(host, name) {
  const h = String(host || '').toLowerCase().replace(/\.$/, '');
  if (h && hnet.isHearthNet(h) && !/^\d/.test(h)) return h;
  const n = String(name || '').toLowerCase();
  return LABEL_RE.test(n) ? `${n}.hearth` : null;
}
const safeName = (n, fallback) => {
  const s = String(n || '').replace(/\.hearth$/i, '').replace(/[^A-Za-z0-9._-]/g, '-').replace(/^[^A-Za-z0-9]+/, '').slice(0, 63);
  return NAME_RE.test(s) ? s : fallback;
};

// net.status's answer as this PC and the connected devices: { state, address, host, peers: [{ name, ip, host, self,
// via: 'hearth', relay }] }. Untrusted: only 10.77.x.x addresses are kept.
function peersFromNet(j) {
  if (!j || typeof j !== 'object' || Array.isArray(j)) return { state: 'error', address: null, host: null, peers: [] };
  const on = j.on !== false && j.running !== false;
  const address = v4(j.address);
  const host = hearthName(j.host, null);
  const out = [];
  const seen = new Set();
  if (on && address) { seen.add(address); out.push({ name: safeName(host || j.host, 'this-pc'), ip: address, host, self: true, via: 'hearth', relay: false }); }
  for (const p of (on && Array.isArray(j.peers) ? j.peers : []).slice(0, 64)) {
    if (out.length >= MAX_PEERS) break;
    if (!p || typeof p !== 'object' || p.connected !== true) continue;
    const ip = v4(p.address);
    if (!ip || seen.has(ip)) continue;
    seen.add(ip);
    const name = safeName(p.name || p.host, ip.replace(/\./g, '-'));
    out.push({ name, ip, host: hearthName(p.host, p.name), self: false, via: 'hearth', relay: p.relay === true });
  }
  return { state: on ? 'on' : 'off', address: on ? address : null, host: on ? host : null, peers: out };
}

// The Hearth network's devices first; Tailscale's only for a device the Hearth network doesn't have (a PC that hasn't
// moved yet). { list, network: { hearth, address, host, hearthCount, tailscaleCount } }.
function merge(net, tsList = []) {
  const list = [...net.peers];
  const names = new Set(list.map((p) => p.name.toLowerCase()));
  let ts = 0;
  for (const p of tsList) {
    if (list.length >= MAX_PEERS) break;
    const short = String(p.name || '').toLowerCase();
    if (names.has(short) || (p.self && list.some((x) => x.self))) continue;
    names.add(short);
    list.push({ ...p, name: safeName(p.name, p.ip.replace(/\./g, '-')), host: null, via: 'tailscale', relay: false });
    ts += 1;
  }
  return { list, network: { hearth: net.state, address: net.address, host: net.host, hearthCount: net.peers.filter((p) => !p.self).length, tailscaleCount: ts } };
}

async function peers({ execFileImpl } = {}) {
  const [net, ts] = await Promise.all([netStatus({ execFileImpl }), tailscale.peers({ execFileImpl })]);
  return merge(net, ts);
}

// ---------- asking each device ----------
const allow = (h) => hnet.isOwnDevice(h);
const ask = (url, name, fetchImpl, timeoutMs = TIMEOUT.probe) => hnet.fetchJson(url, { allow, fetchImpl, name, timeoutMs, max: MAX_ANSWER, init: { headers: { accept: 'application/json' } } });
const strList = (v, n = 200) => [...new Set((Array.isArray(v) ? v : []).filter((x) => typeof x === 'string' && x.length <= 200))].slice(0, n);

// The AI servers on their usual ports, for a device that doesn't share a Hearth AI list. [services]
async function probeServers(p, fetchImpl) {
  const base = (port) => `http://${p.ip}:${port}`;
  const [ol, cf, ko] = await Promise.all([
    ask(`${base(PORTS.ollama)}/api/tags`, p.name, fetchImpl),
    ask(`${base(PORTS.comfyui)}/system_stats`, p.name, fetchImpl),
    ask(`${base(PORTS.kokoro)}/v1/audio/voices`, p.name, fetchImpl),
  ]);
  const out = [];
  if (ol.ok && Array.isArray(ol.json?.models)) out.push({ kind: 'chat', engine: 'ollama', url: base(PORTS.ollama), openai: `${base(PORTS.ollama)}/v1`, models: strList(ol.json.models.map((m) => m?.name || m?.model)), healthy: true });
  if (cf.ok && cf.json && typeof cf.json === 'object' && cf.json.system) out.push({ kind: 'image', engine: 'comfyui', url: base(PORTS.comfyui), models: [], healthy: true });
  if (ko.ok && ko.json && typeof ko.json === 'object') out.push({ kind: 'voice', engine: 'kokoro-fastapi', url: base(PORTS.kokoro), voices: strList(Array.isArray(ko.json.voices) ? ko.json.voices.map((v) => (typeof v === 'string' ? v : v?.id || v?.name)) : []), healthy: true });
  return out;
}
// Ithil (Hearth AI) on a device: { device, host, port, via } or null. Hello needs no key.
async function probeIthil(p, fetchImpl) {
  const r = await ask(`http://${p.ip}:${PORTS.ithil}/v1/hello`, p.name, fetchImpl);
  return r.ok && r.json?.app === 'hearth-ai' ? { device: p.name, host: p.ip, port: PORTS.ithil, via: p.via, keyless: r.json.keyless === true, name: typeof r.json.name === 'string' ? r.json.name.slice(0, 60) : 'Ithil' } : null;
}

// What a scan says when there's nobody to ask: plain words, never a raw error.
function noneMessage(network) {
  if (network.hearth === 'off') return hnet.fail('The Hearth network is off on this PC, so your devices can\'t be found. Turn it on in Hearth OS Settings › Your devices › Hearth network.', 'network_off', { network });
  if (network.hearth === 'missing') return hnet.fail('Hearth Link isn\'t on this PC, so your devices can\'t be found on the Hearth network. Get Hearth Link from the Hearth Store (it comes with Hearth OS), then this connects by itself.', 'no_network', { network });
  if (network.hearth === 'on') return hnet.fail('None of your other devices is on the Hearth network right now. Turn them on (or wake them) and they\'re found by themselves.', 'no_devices', { network });
  return hnet.fail('Hearth Link didn\'t answer, so your devices can\'t be found right now. It is tried again in a few minutes.', 'network_error', { network });
}

// Every device and what it shares: { ok, devices: [raw device answers, each with network], ithil: [...], asked,
// network, scanned: true }.
async function scan({ fetchImpl, execFileImpl, list, network } = {}) {
  let ps = list;
  let net = network || null;
  if (!ps) { const m = await peers({ execFileImpl }); ps = m.list; net = m.network; }
  net = net || { hearth: 'on', address: null, host: null, hearthCount: ps.filter((p) => p.via === 'hearth' && !p.self).length, tailscaleCount: ps.filter((p) => p.via === 'tailscale').length };
  if (!ps.length) return noneMessage(net);
  const answers = await Promise.all(ps.map(async (p) => {
    const [share, ithil] = await Promise.all([ask(`http://${p.ip}:${SHARE_PORT}/v1/hearth/ai`, p.name, fetchImpl, TIMEOUT.device), probeIthil(p, fetchImpl)]);
    let device = null;
    if (share.ok && share.json && typeof share.json === 'object' && !Array.isArray(share.json)) device = { online: true, ...share.json, network: p.via };
    else {
      const services = await probeServers(p, fetchImpl);
      if (services.length) device = { protocol: 1, device: p.name, online: true, available: true, services, network: p.via, direct: true };
    }
    return { device, ithil };
  }));
  return { ok: true, devices: answers.map((a) => a.device).filter(Boolean), ithil: answers.map((a) => a.ithil).filter(Boolean), asked: ps.length, network: net, scanned: true };
}

module.exports = { peers, peersFromNet, merge, netStatus, linkPath, scan, probeServers, probeIthil, noneMessage, hearthName, PORTS, SHARE_PORT };
