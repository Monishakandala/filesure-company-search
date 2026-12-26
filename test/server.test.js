import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { fileURLToPath } from 'node:url';

test('local server delivers the page, modules and supplied CSV', async () => {
  const root = fileURLToPath(new URL('../', import.meta.url));
  const child = spawn(process.execPath, ['scripts/serve.js'], {
    cwd: root, env: { ...process.env, PORT: '0' }, stdio: ['ignore', 'pipe', 'pipe']
  });
  try {
    const [output] = await once(child.stdout, 'data', { signal: AbortSignal.timeout(10000) });
    const base = String(output).match(/http:\/\/127\.0\.0\.1:\d+/)?.[0];
    assert.ok(base, 'server announces its port');
    const page = await fetch(base);
    assert.equal(page.status, 200);
    assert.match(await page.text(), /Company search/);
    const module = await fetch(base + '/src/search.js');
    assert.match(module.headers.get('content-type'), /javascript/);
    const csv = await fetch(base + '/companies.csv');
    assert.match(csv.headers.get('content-type'), /text\/csv/);
    assert.match(await csv.text(), /^company_number,name,old_name/);
    assert.equal((await fetch(base + '/missing-file')).status, 404);
    for (const path of ['/.git/config', '/ai-chats/README.md', '/README.md', '/scripts/serve.js',
      '/src/%2e%2e%2fREADME.md']) {
      assert.equal((await fetch(base + path)).status, 404, path);
    }
    assert.equal((await fetch(base + '/assets/styles.css')).status, 200);
    assert.equal((await fetch(base + '/src/app.js', { method: 'HEAD' })).status, 200);
  } finally { child.kill(); }
});
