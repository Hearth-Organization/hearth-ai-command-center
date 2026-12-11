// 3.16 bridge: after 3.16 the app uses the Hearth Store numbers (1.18.1, 1.18.2, 1.19.1…), which are lower than 3.x.
// Both in-app updaters must still offer them (RED FLAG: in-app updates must always work) and never an older release.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const deb = require('../electron/updater-deb.cjs');

test('every Store number is newer than every old number, and each kind still counts up', () => {
  for (const old of ['3.15.0', '3.16.0', 'v3.9.0', '2.2.1', '1.9.0', '0.2.0']) {
    assert.equal(deb.oldNumber(old), true, old);
    assert.equal(deb.newer('1.18.1', old), true, `1.18.1 after ${old}`);
    assert.equal(deb.newer(old, '1.18.1'), false, `${old} not after 1.18.1`);
  }
  for (const s of ['1.18.1', '1.18.2', '1.19.1', '2.0.1', '3.0.1']) assert.equal(deb.oldNumber(s), false, s);
  assert.equal(deb.newer('3.16.0', '3.15.0'), true, '3.15 gets the bridge');
  assert.equal(deb.newer('1.18.2', '1.18.1'), true);
  assert.equal(deb.newer('1.19.1', '1.18.9'), true);
  assert.equal(deb.newer('1.18.1', '1.18.1'), false);
});

test('the .deb updater picks the Store number over 3.16 and never goes back', () => {
  const rel = (t) => ({ tag_name: t, draft: false, prerelease: false, assets: [{ name: `x-${t}.deb` }] });
  assert.equal(deb.pickRelease([rel('v3.15.0'), rel('v3.16.0'), rel('v1.18.1')], '3.15.0').tag_name, 'v1.18.1');
  assert.equal(deb.pickRelease([rel('v3.16.0'), rel('v1.18.1')], '3.16.0').tag_name, 'v1.18.1');
  assert.equal(deb.pickRelease([rel('v3.16.0'), rel('v1.18.1')], '1.18.1'), null);
});

test('the AppImage updater allows the one lower Store number only when it is newer by the app\'s rule', () => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'electron/updater.cjs'), 'utf8');
  assert.match(src, /autoUpdater\.allowDowngrade = false;\n\s+const r = await autoUpdater\.checkForUpdates\(\);/);
  assert.match(src, /if \(remote && status\.state !== 'available' && debUp\.newer\(remote, app\.getVersion\(\)\)\) \{\n\s+autoUpdater\.allowDowngrade = true;/);
  assert.equal((src.match(/allowDowngrade = true/g) || []).length, 1);
});
