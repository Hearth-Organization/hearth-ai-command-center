// Registry and window side of Cursor, Lovable and Replit.
import test from 'node:test';
import assert from 'node:assert';
import { AGENTS, AGENT_IDS, EDITORS, HEADLESS, aliasOf } from '../src/registry.mjs';
import { teammateStatus } from '../src/app/errors.mjs';
import { CORES, LIVE_AIS } from '../src/live.mjs';
import { CAPS } from '../src/ops/extras.mjs';

test('Cursor is a full CLI teammate that can edit files', () => {
  assert.ok(AGENT_IDS.includes('cursor'));
  assert.equal(AGENTS.cursor.kind, 'cli');
  assert.ok(HEADLESS.includes('cursor'));
  assert.ok(EDITORS.includes('cursor'));
  assert.equal(aliasOf('@Cursor'.slice(1)), 'cursor');
});

test('Lovable and Replit are web sign-in AIs: never run as a CLI, never editors', () => {
  for (const id of ['lovable', 'replit']) {
    assert.ok(AGENT_IDS.includes(id));
    assert.equal(AGENTS[id].kind, 'web');
    assert.ok(!HEADLESS.includes(id));
    assert.ok(!EDITORS.includes(id));
    assert.equal(aliasOf(id), id);
  }
});

test('Status of a web sign-in AI that is off says how to turn it on', () => {
  const s = teammateStatus('lovable', { inTeam: true, kind: 'web', ready: false });
  assert.equal(s.label, 'web sign-in off');
  assert.match(s.why, /Lovable's web sign-in bridge/);
  assert.equal(teammateStatus('lovable', { inTeam: true, kind: 'web', ready: true }).label, 'connected');
});

test('Each new AI has its own Live core and capabilities', () => {
  for (const id of ['cursor', 'lovable', 'replit']) {
    assert.ok(CORES[id], id);
    assert.ok(LIVE_AIS.includes(id), id);
    assert.ok(CAPS[id], id);
  }
  assert.equal(CAPS.lovable.edits, false);
  assert.equal(CAPS.cursor.edits, true);
});
