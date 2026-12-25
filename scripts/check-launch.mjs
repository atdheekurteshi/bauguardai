// Checks a running deployment from the outside: node scripts/check-launch.mjs https://your-address
const base = process.argv[2]?.replace(/\/$/, '');
if (!base) { console.error('Usage: npm run check:launch -- https://your-address'); process.exit(2); }
const results = [];
const check = async (name, work) => {
  try { const problem = await work(); results.push([!problem, name, problem || '']); }
  catch (error) { results.push([false, name, error.message]); }
};
const get = path => fetch(base + path, {signal: AbortSignal.timeout(20_000)});
await check('Uses HTTPS', () => base.startsWith('https://') ? '' : 'address does not start with https://');
await check('Server is healthy', async () => (await get('/health')).ok ? '' : 'no healthy answer');
await check('Security headers are set', async () => (await get('/')).headers.get('content-security-policy') ? '' : 'content security policy is missing');
await check('Server code is not public', async () => (await (await get('/server.cjs')).text()).includes('GoogleGenAI') ? 'server.cjs can be downloaded' : '');
await check('Sign-in is configured', async () => {
  const {auth} = await (await get('/config.json')).json();
  return !auth ? 'app runs as a local demo' : auth.emulatorHost ? 'emulator is configured' : '';
});
await check('Imprint is complete', async () => {
  const {operator} = await (await get('/config.json')).json();
  const missing = ['name', 'address', 'email', 'business'].filter(key => !operator[key]);
  return missing.length ? `missing: ${missing.join(', ')}` : '';
});
await check('AI is on and closed to anonymous callers', async () => {
  const response = await fetch(`${base}/api/analyze`, {method: 'POST', headers: {'Content-Type': 'application/json'}, body: '{}'});
  const {code} = await response.json();
  return response.status === 401 && code === 'SIGN_IN_REQUIRED' ? '' : `answered ${response.status} ${code}`;
});
for (const [ok, name, problem] of results) console.log(`${ok ? 'OK  ' : 'FAIL'} ${name}${problem ? `: ${problem}` : ''}`);
process.exit(results.every(([ok]) => ok) ? 0 : 1);
