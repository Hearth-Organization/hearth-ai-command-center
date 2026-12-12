// 1.18.2: "My Claude session" (the owner, Dec 12, 2026: "it needs a bridge to this chat"). Pure, unit tested.
//
// Two parts, both plain about what they are:
//   1. Open my Claude session: his claude.ai session page in the Command Center's own Claude window (signed in
//      there), so he can talk to it from here. The address is his to change in Settings › Accounts › Claude.
//   2. Messages for the session: a mailbox in his private GitHub repo (issues labelled "to-claude"). The session
//      reads them when it next runs (not instantly) and its answers show up here.
import { esc } from './text.mjs';
import { icon } from '../icons.mjs';
import { ago } from './groups.mjs';

const WHO = { you: 'You', claude: 'Claude session', github: 'On GitHub' };

// One thread, opened: every post in order, a reply box, done / reopen, and its GitHub page.
function threadHtml(t, busy) {
  const posts = (t.messages || []).map((m) => `<div class="cs-post cs-${esc(m.who)}"><div class="cs-who"><b>${esc(WHO[m.who] || m.who)}</b><span class="faint">${esc(ago(m.at))}</span></div><div class="cs-text">${esc(m.text)}</div></div>`).join('');
  return `<div class="cs-thread" role="region" aria-label="${esc(t.title)}">
    ${posts || '<p class="fine">Nothing in this thread yet.</p>'}
    ${t.replies ? '' : '<p class="fine">No answer from the session yet. It reads this the next time it runs.</p>'}
    <label class="fine" for="cs-reply">Add to this thread</label>
    <textarea id="cs-reply" rows="3" placeholder="Write more for the session…" ${busy ? 'disabled' : ''}></textarea>
    <div class="mft"><button class="btn p" data-a="cs-reply" data-v="${t.number}" ${busy ? 'disabled' : ''}>${busy ? 'Sending…' : 'Send'}</button>
      <button class="btn" data-a="cs-state" data-v="${t.number}" data-k="${t.open ? 'close' : 'open'}" title="${t.open ? 'The session stops looking at a done thread' : 'Bring it back for the session'}">${t.open ? 'Mark done' : 'Reopen'}</button>
      ${t.url ? `<button class="btn ghost" data-a="cs-github" data-v="${esc(t.url)}">${icon('gh', 'sm')}Open on GitHub</button>` : ''}</div></div>`;
}

// A problem is never a dead end: plain words and the button that fixes it.
function problemHtml(err) {
  if (!err) return '';
  const fix = err.fix === 'github' ? '<button class="btn p" data-a="gh-login">Sign in to GitHub</button>'
    : err.fix === 'repo' ? '<button class="btn" data-a="cs-settings">Change the repo</button>'
      : err.fix === 'install-gh' ? '<button class="btn" data-a="cs-settings">Open Settings</button>' : '';
  return `<div class="note bad" role="alert">${esc(err.message || 'Something went wrong.')}<div class="mft">${fix}<button class="btn" data-a="cs-refresh">Try again</button></div></div>`;
}

export function claudeSessionHtml(st = {}, settings = {}) {
  const cb = settings.claudeBridge || {};
  const d = st.drop || {};
  const items = d.items || [];
  const files = st.files || [];
  return `<div class="col cs-page">
    <h1>My Claude session</h1>
    <p class="fine">The Claude chat that runs your projects. Open it here to talk to it, or leave it a message it picks up the next time it runs.</p>
    <div class="box"><h3>${icon('chat', 'sm')}Talk to it here</h3>
      <div class="srow"><b>Session page</b><span class="d mono">${esc(cb.sessionUrl || '')}</span><span class="grow"></span><button class="mini" data-a="cs-settings" title="Change it in Settings › Accounts › Claude">Change</button></div>
      <p class="fine">It opens in the Command Center's Claude window, signed in with your Claude account. If Claude asks you to sign in, do it there once.</p>
      <div class="mft"><button class="btn p" data-a="cs-open">${icon('chat', 'sm')}Open my Claude session</button><button class="btn" data-a="cl-signin">Sign in to Claude</button><button class="btn ghost" data-a="cl-paste">Paste a sign-in link</button></div>
    </div>
    <div class="box"><h3>${icon('doc', 'sm')}Messages for the session</h3>
      <p class="fine"><b>Not instant:</b> messages wait in your private repo <span class="mono">${esc(cb.repo || '')}</span> (GitHub issues labelled “to-claude”). The session reads them the next time it runs and answers there; the answers show up below. Don't put passwords or keys in a message: anything that looks like one is blanked out.</p>
      <label class="fine" for="cs-title">Subject (optional)</label>
      <input id="cs-title" maxlength="120" placeholder="What it's about" value="${esc(st.title || '')}" ${st.sending ? 'disabled' : ''}>
      <label class="fine" for="cs-text">Message</label>
      <textarea id="cs-text" rows="5" placeholder="What should the session know or do?" ${st.sending ? 'disabled' : ''}>${esc(st.text || '')}</textarea>
      <div class="srow"><button class="mini" data-a="cs-files" ${st.sending ? 'disabled' : ''}>${icon('clip', 'sm')}Add files</button><span class="d">${files.length ? files.map((f) => `${esc(f.name)} <button class="mini ghost" data-a="cs-unfile" data-v="${esc(f.name)}" aria-label="Remove ${esc(f.name)}">${icon('x', 'sm')}</button>`).join(' ') : 'Up to 5 files, 10 MB each (saved next to the message in the repo)'}</span>
        <span class="grow"></span><button class="btn p" data-a="cs-send" ${st.sending ? 'disabled' : ''}>${st.sending ? 'Sending…' : 'Send to the session'}</button></div>
      ${problemHtml(d.err)}
      <div class="srow"><b>Threads</b><span class="d">${d.loading ? 'Loading…' : d.at ? `checked ${esc(ago(d.at))}` : ''}</span><span class="grow"></span><button class="mini" data-a="cs-refresh" ${d.loading ? 'disabled' : ''}>${icon('refresh', 'sm')}Check for answers</button></div>
      ${items.length ? items.map((i) => `<div class="cs-item ${i.open ? '' : 'dim'}"><button class="srow cs-row" data-a="cs-thread" data-v="${i.number}" aria-expanded="${st.openThread === i.number}">
        <b>${esc(i.title)}</b><span class="d">${i.open ? 'waiting or answered' : 'done'} · ${i.comments} ${i.comments === 1 ? 'reply' : 'replies'} · ${esc(ago(i.updated))}</span></button>
        ${st.openThread === i.number ? (st.thread && st.thread.number === i.number ? threadHtml(st.thread, st.replying) : '<p class="fine">Loading…</p>') : ''}</div>`).join('')
        : d.loading || d.err ? '' : '<p class="fine">No messages yet. Write one above.</p>'}
    </div>
  </div>`;
}
