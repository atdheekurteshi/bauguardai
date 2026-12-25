// Sends one built-in sample tender through the app's own analysis route to the real Gemini.
// Usage: GEMINI_API_KEY=... npm run check:ai
import {build} from 'esbuild';
import {once} from 'node:events';
import {mkdirSync, mkdtempSync, rmSync} from 'node:fs';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';

if (!process.env.GEMINI_API_KEY?.trim()) { console.error('FAIL Real AI answer: GEMINI_API_KEY is not set'); process.exit(2); }
// Inside the project, so that the bundles can find node_modules.
mkdirSync('.test-build', {recursive: true});
const folder = mkdtempSync(join('.test-build', 'check-ai-'));
let server;
try {
  await build({
    entryPoints: {server: 'server.ts', history: 'src/lib/reportHistory.ts', types: 'src/types.ts'},
    outdir: folder, outExtension: {'.js': '.mjs'}, bundle: true, platform: 'node', format: 'esm', packages: 'external', logLevel: 'warning',
  });
  const load = name => import(pathToFileURL(join(folder, `${name}.mjs`)).href);
  process.env.NODE_ENV = 'test'; // Keeps server.ts from starting its own listener.
  const {createApp} = await load('server');
  const {validateReport} = await load('history');
  const {DUMMY_TEMPLATES} = await load('types');
  process.env.NODE_ENV = 'development'; // Provider errors are printed from here on.
  Object.assign(process.env, {BAUGUARD_AI_ENABLED: 'true', BAUGUARD_AI_USER_DAILY_LIMIT: '1', BAUGUARD_AI_GLOBAL_DAILY_LIMIT: '1'});
  const app = createApp({verifyIdentity: async () => ({uid: 'launch-check'}), reserveUsage: async () => true});
  server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const sample = DUMMY_TEMPLATES[0];
  const metadata = {documentName: sample.fileName, documentType: 'Ausschreibung', companyType: 'Bauunternehmen', viennaDistrict: sample.viennaDistrict};
  const attempts = Number(process.env.CHECK_AI_ATTEMPTS) || 3;
  for (let attempt = 1; ; attempt++) {
    const started = Date.now();
    const response = await fetch(`http://127.0.0.1:${server.address().port}/api/analyze`, {
      method: 'POST', headers: {'Content-Type': 'application/json', Authorization: 'Bearer launch-check'},
      body: JSON.stringify({...metadata, documentText: sample.rawText}),
    });
    const body = await response.json();
    if (response.ok) {
      const report = validateReport({...body, ...metadata, id: 'check', createdAt: new Date().toISOString()});
      const seconds = Math.round((Date.now() - started) / 1000);
      console.log(`OK   Real AI answer: ${report.contractualRisks.length} risks and ${report.missingPositions.length} missing positions in ${seconds} s`);
      break;
    }
    if (attempt >= attempts) throw new Error(`the app answered ${response.status} ${body.code}`);
    // A new key can take a moment to work.
    await new Promise(resolve => setTimeout(resolve, 20_000));
  }
} catch (error) {
  console.error(`FAIL Real AI answer: ${error.message}`);
  process.exitCode = 1;
} finally {
  server?.closeAllConnections(); server?.close();
  rmSync(folder, {recursive: true, force: true});
}
