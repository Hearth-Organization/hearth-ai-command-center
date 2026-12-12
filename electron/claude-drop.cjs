// 1.18.2: the message drop between the Command Center and the owner's Claude session ("it needs a bridge to this
// chat", the owner, Dec 12, 2026).
//
// The Claude session that runs his projects can't be called from another app, and it isn't running all the time.
// So the bridge is a mailbox both sides can reach with his own GitHub sign-in: issues labelled "to-claude" in his
// private repo (Dragongamer9/hearth-logs by default; Settings can change it). The Command Center posts a message
// (and files, saved next to it in that repo); the session reads open "to-claude" issues when it next runs and
// answers with a comment; the Command Center shows those answers. Not instant, and the app says so.
//
// Everything goes through his own GitHub CLI sign-in (gh), with argument arrays and JSON files (never a shell).
// Secrets that look like keys or tokens are blanked out of every message before it leaves this PC.
const { execFile } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { redact } = require('./store.cjs');

const DEFAULT_REPO = 'Dragongamer9/hearth-logs';
const LABEL = 'to-claude';
const MARK = '<!-- hearth-cc:from-owner -->';
// The session starts its answers with this, so they show as Claude's; anything else (him on github.com) shows as
// "on GitHub".
const CLAUDE_MARK = '<!-- claude-session -->';
const MAX_TEXT = 20000;
const MAX_FILE = 10 * 1024 * 1024;
const MAX_FILES = 5;
const REPO_RE = /^[A-Za-z0-9-]{1,39}\/[A-Za-z0-9._-]{1,100}$/;
const validRepo = (r) => typeof r === 'string' && REPO_RE.test(r) && !r.endsWith('.git') && !r.includes('..');
const cleanRepo = (r) => (validRepo(r) ? r : DEFAULT_REPO);

// A file name that's safe as a path in the repo: letters, digits, dot, dash, underscore; no leading dot.
function safeName(n) {
  const base = String(n || 'file').split(/[\\/]/).pop().replace(/[^A-Za-z0-9._-]+/g, '-').replace(/^[.-]+/, '').slice(0, 80);
  return base || 'file';
}
const today = (d = new Date()) => d.toISOString().slice(0, 10);

// The issue text: his message (secrets blanked), links to the files, and a plain line saying where it came from.
function issueBody(text, links = [], version = '') {
  const t = redact(String(text || '').replace(/\r/g, '')).slice(0, MAX_TEXT);
  const files = links.length ? `\n\n**Files**\n${links.map((l) => `- [${l.name}](${l.url})`).join('\n')}` : '';
  return `${MARK}\n${t}${files}\n\n_Sent from the Hearth AI Command Center${version ? ` ${version}` : ''} for the Claude session. The session reads this when it next runs and answers here._`;
}
function replyBody(text) { return `${MARK}\n${redact(String(text || '').replace(/\r/g, '')).slice(0, MAX_TEXT)}`; }
// A title from the first line of the message when he didn't give one.
function titleFor(title, text) {
  const t = String(title || '').trim() || String(text || '').trim().split('\n')[0] || 'Message from the Command Center';
  return redact(t).replace(/\s+/g, ' ').slice(0, 120);
}
// Who wrote a post: him from the Command Center, the Claude session, or someone on github.com.
const fromOwner = (body) => String(body || '').startsWith(MARK);
const whoWrote = (body) => (fromOwner(body) ? 'you' : String(body || '').trimStart().startsWith(CLAUDE_MARK) ? 'claude' : 'github');
const stripMark = (body) => String(body || '').replace(MARK, '').replace(CLAUDE_MARK, '').trim();

function parseIssues(list) {
  return (Array.isArray(list) ? list : []).filter((i) => i && !i.pull_request && Number.isInteger(i.number)).map((i) => ({
    number: i.number, title: String(i.title || ''), open: i.state === 'open', url: String(i.html_url || ''),
    created: i.created_at || null, updated: i.updated_at || null, comments: Number(i.comments) || 0,
  }));
}
function parseThread(issue, comments) {
  const msgs = [];
  if (issue) msgs.push({ who: whoWrote(issue.body), at: issue.created_at || null, text: stripMark(issue.body), url: issue.html_url || '' });
  for (const c of Array.isArray(comments) ? comments : []) msgs.push({ who: whoWrote(c.body), at: c.created_at || null, text: stripMark(c.body), url: c.html_url || '' });
  return { number: issue?.number || null, title: String(issue?.title || ''), open: issue?.state === 'open', url: issue?.html_url || '', messages: msgs, replies: msgs.filter((m) => m.who === 'claude').length };
}

function defaultRun(bin, args, { input = null, timeoutMs = 60000 } = {}) {
  return new Promise((resolve) => {
    const child = execFile(bin, args, { timeout: timeoutMs, maxBuffer: 32 * 1024 * 1024, env: { ...process.env, GH_PROMPT_DISABLED: '1', NO_COLOR: '1' } },
      (error, stdout, stderr) => resolve({ ok: !error, out: String(stdout).trim(), err: String(stderr).trim() || (error ? error.message : '') }));
    if (input !== null) { child.stdin.on('error', () => {}); child.stdin.end(input); }
  });
}

function createClaudeDrop({ ghBin, repo = () => DEFAULT_REPO, run = defaultRun, version = '', now = () => new Date() }) {
  const bin = () => (typeof ghBin === 'function' ? ghBin() : ghBin);
  const R = () => cleanRepo(typeof repo === 'function' ? repo() : repo);
  const json = (r) => { try { return JSON.parse(r.out); } catch { return null; } };
  // Plain words for what went wrong, with the fix the page offers.
  function fail(r) {
    const e = `${r.err || ''} ${r.out || ''}`;
    if (/not logged|auth login|authenticat|HTTP 401|Bad credentials/i.test(e)) return { ok: false, fix: 'github', message: 'GitHub isn\'t signed in on this PC. Press Sign in to GitHub, finish in the terminal, then Try again.' };
    if (/HTTP 404|Not Found|Could not resolve to a Repository/i.test(e)) return { ok: false, fix: 'repo', message: `GitHub says ${R()} doesn't exist or this GitHub sign-in can't see it. Check the repo in Settings › Accounts › My Claude session.` };
    if (/could not resolve host|network|timeout|ETIMEDOUT|ENOTFOUND|connection/i.test(e)) return { ok: false, fix: 'retry', message: 'GitHub couldn\'t be reached. Check that this PC is online, then Try again.' };
    return { ok: false, fix: 'retry', message: `GitHub refused it: ${(r.err || r.out || 'no answer').split('\n').filter(Boolean).slice(-1)[0].slice(0, 200)}` };
  }
  function need() { return bin() ? null : { ok: false, fix: 'install-gh', message: 'GitHub CLI (gh) isn\'t installed, so messages can\'t reach the Claude session. Install it (Settings › GitHub), sign in, then Try again.' }; }
  // A JSON body goes in on stdin (--input -), so long messages and files never hit argument limits.
  const api = (args, body = null) => run(bin(), ['api', ...args, ...(body ? ['--input', '-'] : [])], { input: body ? JSON.stringify(body) : null });

  async function list() {
    const n = need(); if (n) return n;
    const r = await api([`repos/${R()}/issues?labels=${LABEL}&state=all&sort=updated&per_page=30`]);
    if (!r.ok) return fail(r);
    return { ok: true, repo: R(), items: parseIssues(json(r)) };
  }
  async function thread(number) {
    const n = need(); if (n) return n;
    if (!/^\d{1,7}$/.test(String(number))) return { ok: false, message: 'Bad message number.' };
    const [i, c] = await Promise.all([api([`repos/${R()}/issues/${number}`]), api([`repos/${R()}/issues/${number}/comments?per_page=100`])]);
    if (!i.ok) return fail(i);
    if (!c.ok) return fail(c);
    return { ok: true, repo: R(), ...parseThread(json(i), json(c)) };
  }
  // Files go next to the message in the repo (to-claude/<date>/…), one commit each, and are linked from it.
  async function putFile(f, stamp) {
    const buf = Buffer.isBuffer(f.data) ? f.data : Buffer.from(f.data instanceof ArrayBuffer ? new Uint8Array(f.data) : f.data || []);
    if (!buf.length) return { ok: false, message: `${f.name || 'A file'} is empty.` };
    if (buf.length > MAX_FILE) return { ok: false, message: `${f.name || 'A file'} is bigger than ${MAX_FILE / 1024 / 1024} MB.` };
    const p = `to-claude/${today(now())}/${stamp}-${safeName(f.name)}`;
    const r = await api(['-X', 'PUT', `repos/${R()}/contents/${p}`], { message: `to-claude: ${safeName(f.name)}`, content: buf.toString('base64') });
    if (!r.ok) return fail(r);
    return { ok: true, name: safeName(f.name), url: json(r)?.content?.html_url || `https://github.com/${R()}/blob/HEAD/${p}` };
  }
  async function post({ title = '', text = '', files = [] } = {}) {
    const n = need(); if (n) return n;
    const body = String(text || '').trim();
    const fl = Array.isArray(files) ? files : [];
    if (!body && !fl.length) return { ok: false, message: 'Write a message or add a file first.' };
    if (fl.length > MAX_FILES) return { ok: false, message: `Up to ${MAX_FILES} files at a time.` };
    // The label is made once; "already exists" is fine.
    await run(bin(), ['label', 'create', LABEL, '--repo', R(), '--color', 'd97757', '--description', 'For the Claude session: from the Hearth AI Command Center']);
    const stamp = now().toISOString().replace(/[-:]/g, '').slice(0, 15);
    const links = [];
    for (const f of fl) { const r = await putFile(f, stamp); if (!r.ok) return { ...r, message: `Not sent: ${r.message}` }; links.push(r); }
    const r = await api(['-X', 'POST', `repos/${R()}/issues`], { title: titleFor(title, body), body: issueBody(body, links, version), labels: [LABEL] });
    if (!r.ok) return fail(r);
    const j = json(r);
    return { ok: true, number: j?.number || null, url: j?.html_url || '' };
  }
  async function reply(number, text) {
    const n = need(); if (n) return n;
    if (!/^\d{1,7}$/.test(String(number))) return { ok: false, message: 'Bad message number.' };
    if (!String(text || '').trim()) return { ok: false, message: 'Write something first.' };
    const r = await api(['-X', 'POST', `repos/${R()}/issues/${number}/comments`], { body: replyBody(text) });
    return r.ok ? { ok: true } : fail(r);
  }
  // Done with a thread: closed on GitHub (the session stops looking at it). Reopen brings it back.
  async function setOpen(number, open) {
    const n = need(); if (n) return n;
    if (!/^\d{1,7}$/.test(String(number))) return { ok: false, message: 'Bad message number.' };
    const r = await api(['-X', 'PATCH', `repos/${R()}/issues/${number}`], { state: open ? 'open' : 'closed' });
    return r.ok ? { ok: true } : fail(r);
  }
  return { list, thread, post, reply, setOpen, repo: R };
}

module.exports = { DEFAULT_REPO, LABEL, MARK, CLAUDE_MARK, whoWrote, MAX_FILE, MAX_FILES, validRepo, cleanRepo, safeName, issueBody, replyBody, titleFor, fromOwner, parseIssues, parseThread, createClaudeDrop };
