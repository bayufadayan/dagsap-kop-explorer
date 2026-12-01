import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import test from 'node:test';

test('CORS and CSRF use the same configured origins and reject other sites', () => {
  const script = `
    import assert from 'node:assert/strict';
    import cors from 'cors';
    import { clientOrigins } from './src/config/clientOrigins.js';
    import { enforceCsrf } from './src/middlewares/csrfProtection.js';
    const token = 'valid-token';
    for (const [origin, allowed] of [['https://kop.spid-dagsap.com', true], ['http://localhost:5173', false], ['https://other.example.com', false]]) {
      const headers = {};
      const req = { method: 'POST', headers: { origin }, cookies: { kop_csrf: token }, get(name) { return name === 'origin' ? origin : token; } };
      const res = { getHeader(name) { return headers[name.toLowerCase()]; }, setHeader(name, value) { headers[name.toLowerCase()] = value; } };
      await new Promise((resolve, reject) => cors({ origin: clientOrigins, credentials: true })(req, res, (error) => error ? reject(error) : resolve()));
      assert.equal(headers['access-control-allow-origin'], allowed ? origin : undefined);
      let result;
      enforceCsrf(req, res, (error) => { result = error || null; });
      assert.equal(result?.code || null, allowed ? null : 'INVALID_ORIGIN');
    }
  `;
  const result = spawnSync(process.execPath, ['--input-type=module', '-e', script], {
    cwd: new URL('..', import.meta.url),
    encoding: 'utf8',
    env: { ...process.env, NODE_ENV: 'production', DATABASE_NAME: 'test', DATABASE_USER: 'test', DATABASE_PASSWORD: '', SESSION_COOKIE_SECURE: 'true', CLIENT_ORIGIN: 'https://kop.spid-dagsap.com,https://dagsap-kop-explorer.vercel.app' },
  });
  assert.equal(result.status, 0, result.stderr);
});

test('configured client origin is used by CORS and CSRF instead of default origins', () => {
  const script = `
    import assert from 'node:assert/strict';
    import { clientOrigins } from './src/config/clientOrigins.js';
    import { enforceCsrf } from './src/middlewares/csrfProtection.js';
    assert.deepEqual(clientOrigins, ['https://client.example.com']);
    const req = { method: 'POST', cookies: { kop_csrf: 'token' }, get(name) { return name === 'origin' ? 'https://client.example.com' : 'token'; } };
    let result;
    enforceCsrf(req, {}, (error) => { result = error || null; });
    assert.equal(result, null);
  `;
  const result = spawnSync(process.execPath, ['--input-type=module', '-e', script], {
    cwd: new URL('..', import.meta.url), encoding: 'utf8',
    env: { ...process.env, NODE_ENV: 'production', DATABASE_NAME: 'test', DATABASE_USER: 'test', DATABASE_PASSWORD: '', SESSION_COOKIE_SECURE: 'true', CLIENT_ORIGIN: 'https://client.example.com' },
  });
  assert.equal(result.status, 0, result.stderr);
});
