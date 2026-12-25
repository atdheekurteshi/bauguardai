import {test} from 'node:test';
import assert from 'node:assert/strict';
import {apiFetch, setTokenSource} from '../.test-build/apiFetch.mjs';
import {accountError, createAccountSession} from '../.test-build/account.mjs';
import {accountHistoryKey, createReportHistory, HISTORY_KEY} from '../.test-build/reportHistory.mjs';
import {requestAi} from '../.test-build/aiRequest.mjs';
import {createAnalysisRunner} from '../.test-build/analysisLifecycle.mjs';
import {report} from './fixtures/report.mjs';

test('requests carry a fresh token only when sign-in is configured', async () => {
  const original = globalThis.fetch, seen = [];
  globalThis.fetch = async (_url, init) => { seen.push(new Headers(init?.headers).get('authorization')); return new Response(); };
  try {
    await apiFetch('/api/x', {});
    let count = 0;
    setTokenSource(async () => `token-${++count}`);
    await apiFetch('/api/x', {headers: {'Content-Type': 'application/json'}});
    await apiFetch('/api/x');
    setTokenSource(async () => null);
    await apiFetch('/api/x');
    assert.deepEqual(seen, [null, 'Bearer token-1', 'Bearer token-2', null]);
  } finally { setTokenSource(null); globalThis.fetch = original; }
});

test('only a confirmed account opens a session and a failed sign-out is reported', async () => {
  let user = {uid: 'a', email: 'a@example.test', companyName: 'Bau', verified: false}, failures = 0;
  const session = createAccountSession({current: () => user, signOut: async () => { throw Error('offline'); }}, () => failures++);
  assert.equal(session.load(), null);
  user = {...user, verified: true};
  assert.equal(session.load().companyName, 'Bau');
  session.close();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(failures, 1);
});

test('accounts on one browser never share a history with each other or the demo', () => {
  const data = new Map([[HISTORY_KEY, JSON.stringify([report])]]);
  const storage = {getItem: key => data.get(key) ?? null, setItem: (key, value) => data.set(key, value)};
  const a = createReportHistory(storage, accountHistoryKey('a')), b = createReportHistory(storage, accountHistoryKey('b'));
  assert.deepEqual(a.load(), []);
  a.save([{...report, id: 'private-a'}]);
  assert.deepEqual(b.load(), []);
  assert.equal(createReportHistory(storage).load()[0].id, report.id);
  assert.throws(() => accountHistoryKey(null));
});

test('known refusals get a helpful text; unknown ones never show server wording', async () => {
  const refuse = (status, body) => async () => Response.json(body, {status});
  await assert.rejects(requestAi('/x', {}, value => value, refuse(429, {code: 'USAGE_LIMIT', error: 'PRIVATE'})), /tägliche KI-Limit/);
  await assert.rejects(requestAi('/x', {}, value => value, refuse(500, {code: 'toString', error: 'PRIVATE'})), error => !/PRIVATE|native/.test(error.message));
  const payload = {documentType: 'a', companyType: 'b', viennaDistrict: 'c'};
  await assert.rejects(createAnalysisRunner(refuse(401, {code: 'SIGN_IN_REQUIRED'})).run(payload, () => assert.fail()), /Anmeldung ist abgelaufen/);
  await assert.rejects(createAnalysisRunner(refuse(503, {code: 'X', error: 'PRIVATE'})).run(payload, () => assert.fail()), /derzeit nicht verfügbar/);
});

test('sign-in errors do not reveal whether an address has an account', () => {
  assert.equal(accountError({code: 'auth/user-not-found'}), accountError({code: 'auth/wrong-password'}));
  assert.doesNotMatch(accountError(Error('internal detail')), /internal/);
});
