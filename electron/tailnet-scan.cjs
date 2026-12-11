// Tailscale, only as the fallback while a PC still has it (the owner, Dec 11, 2026: "Everthing that uses tail scale
// needs to be replace with hearth network"). electron/hearth-network.cjs asks the Hearth network first and adds the
// devices this file finds, marked via: 'tailscale'. This is the one place to delete when Tailscale is retired.
//
// `tailscale status --json` lists his devices; only the ones signed in to the same Tailscale account as this PC
// (the same UserID) and online are used.
const { execFile } = require('node:child_process');
const hnet = require('./hearth-net.cjs');

const MAX_PEERS = 16;
const TIMEOUT = { status: 4000 };

const runStatus = (execFileImpl = execFile) => new Promise((resolve) => {
  try {
    execFileImpl('tailscale', ['status', '--json'], { timeout: TIMEOUT.status, maxBuffer: 4 * 1024 * 1024 }, (err, stdout) => resolve(err ? null : String(stdout || '')));
  } catch { resolve(null); }
});

const v4 = (ips) => (Array.isArray(ips) ? ips : []).find((x) => typeof x === 'string' && hnet.isTailscale(x) && /^\d+\.\d+\.\d+\.\d+$/.test(x)) || null;

// This PC and the online devices of the same Tailscale account: [{ name, ip, self }]. [] without Tailscale.
function peersFrom(text) {
  let j;
  try { j = JSON.parse(text); } catch { return []; }
  if (!j || typeof j !== 'object' || !j.Self) return [];
  const me = j.Self.UserID;
  const out = [];
  const seen = new Set();
  const add = (p, self) => {
    if (!p || typeof p !== 'object') return;
    const ip = v4(p.TailscaleIPs);
    if (!ip || seen.has(ip)) return;
    if (!self && (p.Online !== true || me === undefined || p.UserID !== me)) return;
    seen.add(ip);
    out.push({ name: String(p.HostName || ip).slice(0, 63), ip, self, via: 'tailscale' });
  };
  add(j.Self, true);
  for (const p of Object.values(j.Peer && typeof j.Peer === 'object' ? j.Peer : {})) { if (out.length >= MAX_PEERS) break; add(p, false); }
  return out;
}

async function peers({ execFileImpl } = {}) {
  const t = await runStatus(execFileImpl);
  return t ? peersFrom(t) : [];
}

module.exports = { peers, peersFrom, runStatus };
