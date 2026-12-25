// Builds every module under test once, then runs all node:test suites in one go.
// The individual test:* scripts in package.json still work for a focused run.
import {build} from 'esbuild';
import {spawnSync} from 'node:child_process';
import {mkdirSync, readdirSync, rmSync} from 'node:fs';

rmSync('.test-build', {recursive: true, force: true});
mkdirSync('.test-build', {recursive: true});
const names = (dir, pattern) => readdirSync(dir).filter(name => pattern.test(name)).map(name => `${dir}/${name}`);
const base = {bundle: true, platform: 'node', format: 'esm', logLevel: 'warning', outdir: '.test-build', outExtension: {'.js': '.mjs'}};
await Promise.all([
  build({...base, packages: 'external', entryPoints: [...names('server', /\.ts$/), ...names('src/lib', /\.ts$/)], entryNames: '[name]'}),
  build({...base, packages: 'external', entryPoints: names('tests', /\.test\.tsx$/)}),
  build({...base, packages: 'external', entryPoints: {'ai-server': 'server.ts'}, alias: {'@google/genai': './tests/ai-provider-stub.ts'}}),
]);
const suites = [...names('tests', /\.test\.mjs$/), ...names('.test-build', /\.test\.mjs$/)];
const run = spawnSync(process.execPath, ['--test', ...suites], {stdio: 'inherit'});
process.exit(run.status ?? 1);
