// Production build plus Firebase emulators, with only the AI provider replaced.
import {build} from 'esbuild';
import {spawnSync} from 'node:child_process';
const run = (command, args) => { const {status} = spawnSync(command, args, {stdio: 'inherit'}); if (status !== 0) process.exit(status ?? 1); };
run('npm', ['run', '-s', 'build']);
await build({entryPoints: {'account-server': 'server.ts'}, bundle: true, platform: 'node', format: 'esm', packages: 'external',
  alias: {'@google/genai': './tests/account/provider-stub.ts'}, outdir: '.test-build', outExtension: {'.js': '.mjs'}, logLevel: 'warning'});
run('npx', ['--yes', 'firebase-tools@15.40.0', 'emulators:exec', '--project', 'demo-bauguard', '--only', 'auth,firestore', 'npx playwright test --config playwright.account.config.ts']);
