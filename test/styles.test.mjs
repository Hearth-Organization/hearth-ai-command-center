// 1.18.1 Styles: a style for each AI app, Hearth's new looks and the ones from before (the owner, Dec 10).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { STYLES, STYLE_IDS, STYLE_GROUPS, ACCENTS, styleCss, modeFor, styleOf } from '../src/looks.mjs';

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const main = read('src/main.js');
const mainCjs = read('electron/main.cjs');

test('every style he asked for is there: the current one, the AI apps, Nyarch and the ones from before', () => {
  for (const id of ['claude', 'chatgpt', 'grok', 'grokbot', 'gemini', 'perplexity', 'deepseek', 'lechat', 'copilot', 'nyarch', 'hologram', 'dark', 'classic', 'hearth', 'futuristic', 'board']) assert.ok(STYLE_IDS.includes(id), id);
  assert.equal(new Set(STYLE_IDS).size, STYLE_IDS.length);
  for (const s of STYLES) assert.ok(STYLE_GROUPS.includes(s.group), s.id);
});

test('the settings file only keeps a real style, Claude unless he picks another, and the list matches', () => {
  const list = mainCjs.match(/const STYLES = \[([^\]]+)\]/)[1].split(',').map((x) => x.trim().replace(/'/g, ''));
  assert.deepEqual(list, STYLE_IDS);
  assert.match(mainCjs, /style: STYLES\.includes\(s\.style\) \? s\.style : 'claude'/);
  assert.match(mainCjs, /styleAccent: \[[^\]]+\]\.includes\(s\.styleAccent\) \? s\.styleAccent : 'style'/);
  for (const k of Object.keys(ACCENTS)) assert.ok(mainCjs.includes(`'${k}'`), k);
});

test('a style only changes when he picks one', () => {
  assert.match(main, /case 'style-pick': \{ const st = styleOf\(d\.v\); return setSettings\(/);
  assert.match(main, /case 'style-accent': return setSettings\(\{ styleAccent: d\.v \}\)/);
  assert.equal((main.match(/setSettings\(\{ ?style:/g) || []).length, 0, 'no other place sets the style');
  assert.equal((main.match(/\bstyle: st\.id/g) || []).length, 2, 'only the style picker');
});

test('every style has full colours in both modes (or says it is dark only), and makes CSS', () => {
  const hex = /^#[0-9a-f]{6}$/i;
  for (const s of STYLES) {
    for (const m of ['dark', 'light']) {
      const c = s[m];
      if (m === 'light' && c === null) { assert.equal(modeFor(s.id, 'light'), 'dark'); continue; }
      for (const k of ['bg', 'side', 'panel', 'line', 'text', 'muted', 'accent', 'ink', 'bubble']) assert.match(c[k], hex, `${s.id} ${m} ${k}`);
      if (s.id !== 'claude') assert.match(styleCss(s.id, m), /^:root:root:root:root \{ --bg: #/);
    }
  }
  assert.equal(styleCss('claude', 'dark'), '', 'Claude is the stylesheet\'s own look');
  assert.match(styleCss('claude', 'dark', 'teal'), /--accent: #2190a4/);
  assert.equal(styleOf('nope').id, 'claude');
});

test('text stays readable: enough contrast between each style\'s text and its page', () => {
  const lum = (h) => { const v = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((x) => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4)); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; };
  const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
  for (const s of STYLES) for (const m of ['dark', 'light']) {
    const c = s[m]; if (!c) continue;
    assert.ok(ratio(c.text, c.bg) >= 7, `${s.id} ${m} text`);
    assert.ok(ratio(c.muted, c.bg) >= 4.5, `${s.id} ${m} muted`);
    assert.ok(ratio(c.ink, c.accent) >= 3, `${s.id} ${m} button text`);
  }
});

test('no other app\'s logo or pictures: the styles are colours only', () => {
  const src = read('src/looks.mjs');
  assert.doesNotMatch(src, /url\(|<svg|\.png|\.svg/);
  const css = read('src/styles.css');
  assert.doesNotMatch(css.slice(css.indexOf('1.18.1: Pick a style')), /url\(/);
  // The owner's first pictures: the tile previews collapsed to nothing (the settings page centres button contents).
  assert.match(css, /\.sty-pv \{ position: relative; width: 100%; align-self: stretch;/);
  assert.match(css, /\.sty-tile \{ display: flex; flex-direction: column; align-items: stretch;/);
  // And the ChatGPT, Grok and Gemini dark pictures: white text on their white or pale buttons.
  const look = css.slice(css.indexOf('3.14: the Claude app look'));
  for (const line of look.split('\n')) if (/background: var\(--(accent|btn)\)/.test(line)) assert.doesNotMatch(line, /(?<![-\w])color: (#fff|#ffffff|white)\b/, line);
});

test('the picker is in Settings › Appearance, every tile and swatch does something, and the checklist is in the repo', () => {
  assert.match(main, /<h1>Appearance<\/h1>\$\{stylePicker\(s\)\}/);
  assert.match(main, /data-a="style-pick" data-v="\$\{st\.id\}"/);
  assert.match(main, /data-a="style-accent" data-v="\$\{k\}"/);
  assert.match(main, /set\('hearth-style', follow \? '' : styleCss\(style, mode/);
  const list = read('docs/mockups/checklists/styles.md');
  for (const s of STYLES) assert.ok(list.includes(s.name), s.name);
  assert.doesNotMatch(list, /- \[ \]/);
});

test('each AI app style looks like its app: the side strip, answer bubbles and its own shapes (the owner, Dec 10)', async () => {
  const { uiOf, UI } = await import('../src/looks.mjs');
  assert.deepEqual(uiOf('claude'), UI, 'Claude keeps the look it has');
  assert.equal(uiOf('grokbot').side, 'rail', 'Grok Bot: the icon strip from his screenshot');
  assert.equal(uiOf('grokbot').answers, 'bubble', 'Grok Bot: answers in bubbles');
  for (const id of ['chatgpt', 'grok', 'grokbot', 'gemini', 'perplexity', 'deepseek', 'lechat', 'copilot']) {
    const u = uiOf(id);
    assert.ok(['full', 'rail'].includes(u.side) && ['plain', 'bubble'].includes(u.answers), id);
    assert.notDeepEqual(u, UI, `${id} has its own shapes`);
    assert.match(styleCss(id, 'dark'), /--you-r: \d+px; --box-r: \d+px; --nav-r: \d+px; --read-size: [\d.]+px/);
  }
  const css = read('src/styles.css');
  assert.match(main, /document\.documentElement\.dataset\.side = ui\.side;/);
  assert.match(main, /dataset\.answers = ui\.answers;/);
  // In the strip every place keeps a name to hover, and the chats stay under Chats.
  assert.match(main, /data-k="\$\{k\}" \$\{t \? `data-t="\$\{t\}"` : ''\} title="\$\{esc\(label\)\}">/);
  assert.match(main, /<button class="cl-new" data-a="new-chat" title="New chat">/);
  assert.match(css, /:root\[data-design="claude"\]\[data-side="rail"\] \.side \{ width: 76px;/);
  assert.match(css, /:root\[data-design="claude"\]\[data-answers="bubble"\] \.msg-a\.nrow > \.mbody \{ background: var\(--panel\);/);
});

test('one to one with each app: its home line, send button, message box edge, and Perplexity\'s question heading (Dec 10)', async () => {
  const { greetingFor, uiOf } = await import('../src/looks.mjs');
  assert.equal(greetingFor('claude', 'D', 'Good evening, D'), 'Good evening, D', 'Claude keeps its greeting');
  assert.equal(greetingFor('gemini', 'Dragongamer9', ''), 'Hello, Dragongamer9');
  assert.equal(greetingFor('chatgpt', 'D', ''), 'What can I help with?');
  assert.equal(uiOf('perplexity').you2, 'heading');
  assert.equal(uiOf('gemini').gradient, true);
  for (const id of ['chatgpt', 'grok', 'grokbot', 'gemini', 'perplexity', 'deepseek', 'lechat', 'copilot']) {
    assert.ok(uiOf(id).greet, `${id} has its own home line`);
    assert.doesNotMatch(uiOf(id).greet, /ChatGPT|Grok|Gemini|Perplexity|DeepSeek|Mistral|Copilot|Claude/, `${id}: no app names in its words`);
  }
  assert.match(main, /greetingFor\(styleIdOf\(\), ownerName\(\), `\$\{partOfDay\(\)\}, \$\{ownerName\(\)\}`\)/);
  const css = read('src/styles.css');
  assert.match(css, /\[data-you="heading"\] \.uwrap\.nrow > \.msg-u \{ background: none;/);
  assert.match(css, /\[data-greet="gradient"\] \.cl-greet \{/);
});
