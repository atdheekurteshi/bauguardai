import {test} from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

// Runs the real setup script against stand-ins for gcloud, curl, node and npm. Nothing leaves this machine.
const fakeGcloud = `#!/usr/bin/env bash
printf '%s\\0' "$@" >> "$FAKE/calls"; printf '\\n' >> "$FAKE/calls"
has() { [[ -e $FAKE/state-$1 ]]; }; add() { touch "$FAKE/state-$1"; }
case "$*" in
  "config get-value account"*) echo owner@example.test;;
  "projects describe"*projectNumber*) echo 123456;;
  "projects describe"*) has project;;
  "projects create"*) add project;;
  "billing projects describe"*billingEnabled*) has billing && echo True || echo False;;
  "billing projects describe"*) echo 000000-AAAAAA-111111;;
  "billing accounts list"*basename*) [[ -n \${NO_BILLING:-} ]] || echo 000000-AAAAAA-111111;;
  "billing projects link"*) add billing;;
  "billing budgets list"*) has budget && echo budget || true;;
  "billing budgets create"*) add budget;;
  "iam service-accounts describe"*) has "sa-\${4%%@*}";;
  "iam service-accounts create"*) add "sa-$4";;
  "auth print-access-token"*) echo secret-access-token;;
  "services api-keys describe"*) has "key-$4";;
  "services api-keys create"*gemini*) [[ -z \${NO_KEY:-} ]] && add key-bauguardai-gemini;;
  "services api-keys create"*) add key-bauguardai-web;;
  "services api-keys get-key-string"*) echo "string-$4";;
  "firestore databases describe"*) has database;;
  "firestore databases create"*) add database;;
  "secrets versions access"*) has secret && cat "$FAKE/state-secret";;
  "secrets describe"*) has secretname;;
  "secrets create"*) add secretname;;
  "secrets versions add"*) for a in "$@"; do [[ $a == --data-file=* ]] && cp "\${a#*=}" "$FAKE/state-secret"; done; true;;
  "run deploy"*) for a in "$@"; do [[ $a == --env-vars-file=* ]] && cp "\${a#*=}" "$FAKE/env.json"; done; true;;
  "run services describe"*) echo https://app.example.test;;
esac`;
const fakeCurl = `#!/usr/bin/env bash
printf '%s\\n' "$*" >> "$FAKE/curl"
while [[ $# -gt 0 ]]; do [[ $1 == -o ]] && out=$2; [[ $1 == http* ]] && url=$1; [[ $1 == -X ]] && method=$2; shift; done
echo '{"name":"projects/x/rulesets/1","error":{"message":"fixture"}}' > "$out"
case "$method $url" in
  "GET https://firebase."*) [[ -e $FAKE/state-firebase ]];;
  "POST "*:addFirebase) touch "$FAKE/state-firebase";;
  "POST "*/releases) [[ ! -e $FAKE/state-release ]] && touch "$FAKE/state-release";;
  "POST "*:initializeAuth) [[ ! -e $FAKE/state-auth ]] && touch "$FAKE/state-auth";;
esac`;

const answers = ['bauguardai-test', 'Müller & "Söhne" GmbH', "Straße 1, 1010 Wien", 'office@example.test', 'Software $HOME', '', '', '', '', '', '', '', '', 'yes'];
function sandbox() {
  const folder = mkdtempSync(join(tmpdir(), 'go-live-')), bin = join(folder, 'bin');
  mkdirSync(bin);
  for (const [name, body] of [['gcloud', fakeGcloud], ['curl', fakeCurl], ['node', '#!/usr/bin/env bash\nprintf "%s\\n" "$*" >> "$FAKE/node"\n[[ -z ${CHECK_FAILS:-} ]]'], ['npm', '#!/usr/bin/env bash\n']]) {
    writeFileSync(join(bin, name), body); chmodSync(join(bin, name), 0o755);
  }
  return {
    folder,
    run: (input, env = {}) => spawnSync('bash', ['scripts/go-live.sh'], {
      input: input.join('\n') + '\n', encoding: 'utf8',
      env: {...process.env, ...env, FAKE: folder, HOME: folder, SETTINGS: join(folder, 'settings'), PATH: `${bin}:${process.env.PATH}`, RETRY_SECONDS: '0'},
    }),
    read: name => existsSync(join(folder, name)) ? readFileSync(join(folder, name), 'utf8') : '',
    calls() { return this.read('calls').replaceAll('\0', ' '); },
    clear() { for (const name of ['calls', 'curl', 'node']) rmSync(join(folder, name), {force: true}); },
    remove: () => rmSync(folder, {recursive: true, force: true}),
  };
}

test('a first run sets everything up, and a second run only deploys again', () => {
  const box = sandbox();
  try {
    const first = box.run(answers);
    assert.equal(first.status, 0, first.stderr + first.stdout);
    assert.match(first.stdout, /Your app: https:\/\/app\.example\.test/);
    const env = JSON.parse(box.read('env.json'));
    assert.equal(env.OPERATOR_NAME, 'Müller & "Söhne" GmbH');
    assert.equal(env.OPERATOR_BUSINESS, 'Software $HOME');
    assert.equal(env.BAUGUARD_AI_USER_DAILY_LIMIT, '10');
    assert.equal(env.FIREBASE_WEB_API_KEY, 'string-bauguardai-web');
    assert.ok(!('OPERATOR_PHONE' in env));
    // Secrets stay out of the settings, the output and every command line.
    const seen = [JSON.stringify(env), first.stdout, first.stderr, box.calls(), box.read('curl'), box.read('settings'), box.read('node')].join('\n');
    assert.doesNotMatch(seen, /string-bauguardai-gemini|secret-access-token/);
    assert.equal(box.read('state-secret'), 'string-bauguardai-gemini');

    box.clear();
    const second = box.run([...Array(13).fill(''), 'yes']);
    assert.equal(second.status, 0, second.stderr + second.stdout);
    assert.match(box.calls(), /run deploy bauguardai/);
    assert.doesNotMatch(box.calls(), /projects create|billing projects link|service-accounts create|api-keys create|databases create|versions add|budgets create/);
    assert.equal(JSON.parse(box.read('env.json')).OPERATOR_NAME, 'Müller & "Söhne" GmbH');
  } finally { box.remove(); }
});

test('nothing changes in Google Cloud without an explicit yes or with an invalid limit', () => {
  for (const input of [[...answers.slice(0, -1), 'no'], answers.with(10, '50'), answers.slice(0, 3)]) {
    const box = sandbox();
    try {
      assert.equal(box.run(input).status, 1);
      assert.doesNotMatch(box.calls(), /create|link|enable|deploy/);
      assert.equal(box.read('curl'), '');
    } finally { box.remove(); }
  }
});

test('missing billing stops with a link, a blocked key can be pasted, and a failed check is reported', () => {
  let box = sandbox();
  try {
    const run = box.run(answers, {NO_BILLING: '1'});
    assert.equal(run.status, 1);
    assert.match(run.stderr, /billing\/create/);
    assert.doesNotMatch(box.calls(), /run deploy/);
  } finally { box.remove(); }
  box = sandbox();
  try {
    const run = box.run([...answers, 'pasted-key'], {NO_KEY: '1', CHECK_FAILS: '1'});
    assert.equal(box.read('state-secret'), 'pasted-key');
    assert.doesNotMatch(run.stdout + run.stderr + box.calls(), /pasted-key/);
    assert.equal(run.status, 1);
    assert.match(run.stdout, /Your app:/);
    assert.match(run.stderr, /a check above failed/);
  } finally { box.remove(); }
});
