const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { createGithub } = require('../electron/github.cjs');

test('the repo picker includes personal and organization repos across GitHub pages', async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hearth-gh-repos-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const gh = path.join(dir, 'gh');
  fs.writeFileSync(gh, `#!/bin/sh
set -eu
test "$1" = api
test "$2" = --paginate
test "$3" = --slurp
test "$4" = 'user/repos?affiliation=owner,collaborator,organization_member&sort=pushed&per_page=100'
cat <<'JSON'
[
  [{"full_name":"owner/personal","private":false,"default_branch":"main","pushed_at":"2026-12-10T00:00:00Z"}],
  [{"full_name":"team/command-center","private":true,"default_branch":"dev","pushed_at":"2026-12-12T00:00:00Z","description":"The app"}]
]
JSON
`, { mode: 0o755 });

  const result = await createGithub({ ghBin: gh }).repos();
  assert.deepEqual(result, {
    ok: true,
    repos: [
      { full: 'team/command-center', private: true, default: 'dev', pushedAt: '2026-12-12T00:00:00Z', description: 'The app' },
      { full: 'owner/personal', private: false, default: 'main', pushedAt: '2026-12-10T00:00:00Z', description: '' },
    ],
  });
});
