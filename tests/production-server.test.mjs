import {test} from 'node:test';
import assert from 'node:assert/strict';
import {once} from 'node:events';
process.env.NODE_ENV = 'test';
const {createApp} = await import('../.test-build/ai-server.mjs');
const {publicConfig, missingForLaunch} = await import('../.test-build/publicConfig.mjs');
const {firebaseDependencies, firestoreUsageStore} = await import('../.test-build/firebase.mjs');
const {reserveProviderUsage} = await import('../.test-build/providerUsage.mjs');

const enabled = {BAUGUARD_AI_ENABLED: 'true', GEMINI_API_KEY: 'secret-provider-key', BAUGUARD_AI_USER_DAILY_LIMIT: '5', BAUGUARD_AI_GLOBAL_DAILY_LIMIT: '50'};
async function serve(run, env = enabled) {
  const before = {...process.env};
  Object.assign(process.env, env);
  const app = createApp({verifyIdentity: async () => ({uid: 'owner'}), reserveUsage: async () => true});
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const base = `http://127.0.0.1:${server.address().port}`;
  const post = (path, body) => fetch(base + path, {method: 'POST', headers: {'Content-Type': 'application/json', Authorization: 'Bearer ok'}, body: typeof body === 'string' ? body : JSON.stringify(body)});
  try { await run({base, post}); }
  finally {
    server.closeAllConnections();
    await new Promise(resolve => server.close(resolve));
    for (const key of Object.keys(process.env)) if (!(key in before)) delete process.env[key];
    Object.assign(process.env, before);
  }
}

test('health and public configuration answer without exposing secrets', () => serve(async ({base}) => {
  assert.equal((await fetch(`${base}/health`)).status, 200);
  const response = await fetch(`${base}/config.json`);
  assert.equal(response.headers.get('cache-control'), 'no-store');
  assert.equal(response.headers.get('x-powered-by'), null);
  assert.doesNotMatch(await response.text(), /secret-provider-key/);
}));

test('sign-in is offered only with a complete Firebase configuration', () => {
  assert.equal(publicConfig({FIREBASE_PROJECT_ID: 'p'}).auth, null);
  assert.equal(publicConfig({FIREBASE_WEB_API_KEY: 'k'}).auth, null);
  assert.equal(publicConfig({FIREBASE_PROJECT_ID: 'p', FIREBASE_WEB_API_KEY: 'k'}).auth.authDomain, 'p.firebaseapp.com');
});

test('launch check names what is missing and never prints a value', () => {
  assert.ok(missingForLaunch({}).includes('BAUGUARD_AI_ENABLED=true'));
  const missing = missingForLaunch({...enabled, FIREBASE_PROJECT_ID: 'p'});
  assert.ok(missing.includes('OPERATOR_NAME'));
  assert.ok(!missing.includes('GEMINI_API_KEY'));
  assert.ok(!missing.join().includes('secret-provider-key'));
});

test('missing Firebase settings keep AI closed and emulators are refused on a deployed service', () => {
  assert.deepEqual(firebaseDependencies({}), {});
  assert.throws(() => firebaseDependencies({FIREBASE_PROJECT_ID: 'p', K_SERVICE: 'app', FIREBASE_AUTH_EMULATOR_HOST: 'x:1'}));
});

test('malformed, oversized and out-of-bounds tool input never reaches the provider', () => serve(async ({post}) => {
  globalThis.__bauProviderCalls = 0;
  for (const [path, body] of [
    ['/api/voice-chat', {}], ['/api/voice-chat', {history: 'text'}], ['/api/voice-chat', {history: []}], ['/api/voice-chat', {history: [{role: 'user', text: 'x'.repeat(10_001)}]}],
    ['/api/ai/optimize-clause', {clauseText: 'x'.repeat(20_001)}], ['/api/ai/optimize-clause', {clauseText: {a: 1}}],
    ['/api/ai/benchmark-pricing', {positionName: ['x']}], ['/api/ai/generate-letter', {letterType: 'x', context: 5}], ['/api/analyze', '{broken'],
  ]) {
    const response = await post(path, body);
    assert.equal(response.status, 400, path);
    assert.doesNotMatch(await response.text(), /SyntaxError|node_modules/);
  }
  const large = await post('/api/analyze', JSON.stringify({documentText: 'x'.repeat(21 * 1024 * 1024)}));
  assert.equal(large.status, 413);
  assert.equal((await post('/api/unknown', {})).status, 404);
  assert.equal(globalThis.__bauProviderCalls, 0);
}));

test('many requests from one address are slowed down before sign-in checks', () => serve(async ({post}) => {
  const statuses = [];
  for (let i = 0; i < 121; i++) statuses.push((await post('/api/unknown', {})).status);
  assert.equal(statuses[119], 404);
  assert.equal(statuses[120], 429);
}));

test('Firestore adapter uses one flat document per counter and sets an expiry', async () => {
  const data = new Map();
  const db = {
    collection: name => ({doc: id => { assert.ok(!id.includes('/')); return `${name}/${id}`; }}),
    runTransaction: work => work({getAll: async (...refs) => refs.map(ref => ({data: () => data.get(ref)})), set: (ref, value) => data.set(ref, value)}),
  };
  const now = () => new Date('2026-12-25T10:00:00Z');
  const reserve = reserveProviderUsage(firestoreUsageStore(db, now), now);
  assert.equal(await reserve('owner', {user: 1, global: 5}), true);
  assert.equal(await reserve('owner', {user: 1, global: 5}), false);
  assert.equal(data.size, 2);
  for (const value of data.values()) assert.equal(value.expiresAt.toISOString().slice(0, 10), '2027-01-29');
});
