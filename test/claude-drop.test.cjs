// 1.18.2: the message drop to the owner's Claude session ("it needs a bridge to this chat"): GitHub issues labelled
// "to-claude" in his private repo, through his own gh sign-in, with plain errors that say how to fix them.
const test = require('node:test');
const assert = require('node:assert/strict');
const drop = require('../electron/claude-drop.cjs');

// A fake gh: records every call (program, arguments, what went in on stdin) and answers from a table.
function fakeGh(answer = () => ({ ok: true, out: '{}' })) {
  const calls = [];
  const run = async (bin, args, opts = {}) => { calls.push({ bin, args, input: opts.input ?? null }); return answer(args, opts); };
  return { calls, run };
}
const at = () => new Date('2026-12-12T11:40:05Z');

test('sending: the label, then the issue (JSON on stdin), marked as his, secrets blanked', async () => {
  const g = fakeGh((args) => (args[0] === 'api' && args.includes('repos/Dragongamer9/hearth-logs/issues') ? { ok: true, out: JSON.stringify({ number: 507, html_url: 'https://github.com/Dragongamer9/hearth-logs/issues/507' }) } : { ok: true, out: '' }));
  const d = drop.createClaudeDrop({ ghBin: '/usr/bin/gh', run: g.run, version: '1.18.2', now: at });
  const r = await d.post({ title: '', text: 'Please look at the truck app.\nMy token is ghp_abcdefghijklmnopqrstuvwxyz0123 oops' });
  assert.deepEqual(r, { ok: true, number: 507, url: 'https://github.com/Dragongamer9/hearth-logs/issues/507' });
  assert.equal(g.calls[0].bin, '/usr/bin/gh');
  assert.deepEqual(g.calls[0].args.slice(0, 5), ['label', 'create', 'to-claude', '--repo', 'Dragongamer9/hearth-logs']);
  const issue = g.calls[1];
  assert.deepEqual(issue.args, ['api', '-X', 'POST', 'repos/Dragongamer9/hearth-logs/issues', '--input', '-']);
  const body = JSON.parse(issue.input);
  assert.deepEqual(body.labels, ['to-claude']);
  assert.equal(body.title, 'Please look at the truck app.');
  assert.ok(body.body.startsWith(drop.MARK));
  assert.doesNotMatch(body.body, /ghp_/);
  assert.match(body.body, /\[REDACTED\]/);
  assert.match(body.body, /reads this when it next runs/);
  // Never a shell: gh gets an argument array.
  for (const c of g.calls) assert.ok(Array.isArray(c.args) && !c.args.some((a) => /[;&|`$]/.test(a) && !a.startsWith('repos/')));
});

test('files are saved next to the message in the repo and linked from it', async () => {
  const g = fakeGh((args) => (args.includes('PUT') ? { ok: true, out: JSON.stringify({ content: { html_url: 'https://github.com/Dragongamer9/hearth-logs/blob/main/to-claude/2026-12-12/x' } }) } : { ok: true, out: JSON.stringify({ number: 9, html_url: 'u' }) }));
  const d = drop.createClaudeDrop({ ghBin: 'gh', run: g.run, now: at });
  const r = await d.post({ text: 'screenshot', files: [{ name: '../../Screen Shot 1.png', data: Buffer.from('PNGDATA') }] });
  assert.equal(r.ok, true);
  const put = g.calls.find((c) => c.args.includes('PUT'));
  assert.equal(put.args[3], 'repos/Dragongamer9/hearth-logs/contents/to-claude/2026-12-12/20261212T114005-Screen-Shot-1.png');
  assert.equal(JSON.parse(put.input).content, Buffer.from('PNGDATA').toString('base64'));
  const issue = JSON.parse(g.calls.at(-1).input);
  assert.match(issue.body, /\*\*Files\*\*\n- \[Screen-Shot-1\.png\]\(https:\/\/github\.com\//);
});

test('nothing to send, too many or too big files: said plainly, nothing posted', async () => {
  const g = fakeGh();
  const d = drop.createClaudeDrop({ ghBin: 'gh', run: g.run, now: at });
  assert.match((await d.post({ text: '  ' })).message, /Write a message/);
  assert.match((await d.post({ text: 'x', files: Array.from({ length: 6 }, (_, i) => ({ name: `f${i}`, data: Buffer.from('a') })) })).message, /Up to 5 files/);
  const big = await d.post({ text: 'x', files: [{ name: 'big.bin', data: Buffer.alloc(drop.MAX_FILE + 1) }] });
  assert.equal(big.ok, false);
  assert.match(big.message, /bigger than 10 MB/);
  assert.equal(g.calls.filter((c) => c.args.includes('POST')).length, 0);
});

test('threads: his posts, the session\'s answers and anything else on GitHub are told apart', async () => {
  const issue = { number: 5, title: 'Truck app', state: 'open', html_url: 'https://github.com/x/y/issues/5', created_at: '2026-12-12T11:00:00Z', body: `${drop.MARK}\nHello` };
  const comments = [{ body: `${drop.CLAUDE_MARK}\nOn it.`, created_at: '2026-12-12T12:00:00Z' }, { body: 'typed on github.com' }, { body: `${drop.MARK}\nthanks` }];
  const g = fakeGh((args) => ({ ok: true, out: JSON.stringify(args[1].endsWith('/comments?per_page=100') ? comments : issue) }));
  const d = drop.createClaudeDrop({ ghBin: 'gh', run: g.run });
  const t = await d.thread(5);
  assert.equal(t.ok, true);
  assert.deepEqual(t.messages.map((m) => [m.who, m.text]), [['you', 'Hello'], ['claude', 'On it.'], ['github', 'typed on github.com'], ['you', 'thanks']]);
  assert.equal(t.replies, 1);
  assert.equal((await d.thread('5; rm -rf')).ok, false);
});

test('the list skips pull requests; replies and done/reopen go to the right issue', async () => {
  const g = fakeGh((args) => ({ ok: true, out: JSON.stringify(args[1]?.startsWith('repos/Dragongamer9/hearth-logs/issues?labels=to-claude') ? [{ number: 1, title: 'a', state: 'open', comments: 2 }, { number: 2, pull_request: {}, title: 'pr' }, { number: 3, title: 'c', state: 'closed' }] : {}) }));
  const d = drop.createClaudeDrop({ ghBin: 'gh', run: g.run });
  const l = await d.list();
  assert.deepEqual(l.items.map((i) => [i.number, i.open, i.comments]), [[1, true, 2], [3, false, 0]]);
  await d.reply(1, 'more');
  assert.deepEqual(g.calls.at(-1).args, ['api', '-X', 'POST', 'repos/Dragongamer9/hearth-logs/issues/1/comments', '--input', '-']);
  assert.ok(JSON.parse(g.calls.at(-1).input).body.startsWith(drop.MARK));
  await d.setOpen(1, false);
  assert.deepEqual(JSON.parse(g.calls.at(-1).input), { state: 'closed' });
});

test('problems come with their fix: no gh, not signed in, repo not found, offline', async () => {
  const none = drop.createClaudeDrop({ ghBin: () => null, run: async () => assert.fail('gh must not run') });
  assert.equal((await none.list()).fix, 'install-gh');
  const say = (err) => drop.createClaudeDrop({ ghBin: 'gh', run: async () => ({ ok: false, out: '', err }) });
  assert.equal((await say('To get started with GitHub CLI, please run:  gh auth login').list()).fix, 'github');
  const nf = await say('gh: Not Found (HTTP 404)').list();
  assert.equal(nf.fix, 'repo');
  assert.match(nf.message, /Dragongamer9\/hearth-logs/);
  assert.equal((await say('dial tcp: lookup api.github.com: no such host; could not resolve host').list()).fix, 'retry');
});

test('the repo comes from Settings, and a bad one falls back to his private hearth-logs', async () => {
  assert.equal(drop.cleanRepo('Hearth-Organization/hearth-workspace'), 'Hearth-Organization/hearth-workspace');
  for (const bad of ['', 'x', '../etc', 'a/b/c', 'a/b.git', 'a/b;rm']) assert.equal(drop.cleanRepo(bad), drop.DEFAULT_REPO, bad);
  const g = fakeGh(() => ({ ok: true, out: '[]' }));
  await drop.createClaudeDrop({ ghBin: 'gh', run: g.run, repo: () => 'Hearth-Organization/hearth-workspace' }).list();
  assert.match(g.calls[0].args[1], /^repos\/Hearth-Organization\/hearth-workspace\/issues\?labels=to-claude/);
});
