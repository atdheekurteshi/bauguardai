import {test} from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {createReportCopies,createReportClipboardGate} from '../.test-build/reportActions.mjs';
const deferred=()=>{let resolve,reject;const promise=new Promise((r,j)=>{resolve=r;reject=j;});return{promise,resolve,reject};};
const controller=(gate,write,events=[],timer=()=>{})=>({events,c:createReportCopies(write,id=>events.push(['copied',id]),error=>events.push(['error',error]),timer,gate,busy=>events.push(['pending',busy]))});
test('report exit/remount cannot overlap a physical write; old completion publishes no feedback',async()=>{const gate=createReportClipboardGate(),d=deferred();let calls=0;const old=controller(gate,()=>{calls++;return d.promise;}),fresh=controller(gate,async()=>{calls++;});const pending=old.c.copy('Old saved letter','letter');old.c.invalidate();assert.equal(await fresh.c.copy('New answer','ai-0'),false);assert.equal(calls,1);assert.match(fresh.events.at(-1)[1],/läuft noch/);d.resolve();assert.equal(await pending,false);assert.ok(!old.events.some(x=>x[1]==='letter'));assert.equal(await fresh.c.copy('New answer','ai-0'),true);assert.equal(calls,2);});
test('rejection releases physical gate for explicit retry without exposing raw error',async()=>{const gate=createReportClipboardGate(),d=deferred(),old=controller(gate,()=>d.promise);const pending=old.c.copy('Unicode Ë 😀','letter');d.reject(Error('private permission detail'));assert.equal(await pending,false);assert.ok(!JSON.stringify(old.events).includes('private'));const fresh=controller(gate,async()=>{});assert.equal(await fresh.c.copy('retry','ai-0'),true);});
test('empty output never reserves clipboard or calls writer',async()=>{let calls=0;const x=controller(createReportClipboardGate(),async()=>calls++);assert.equal(await x.c.copy(' ','letter'),false);assert.equal(calls,0);assert.equal(await x.c.copy('saved','letter'),true);});
test('write acknowledgement drives exact pending transitions and exact Unicode bytes',async()=>{const d=deferred(),sent=[],x=controller(createReportClipboardGate(),text=>{sent.push(text);return d.promise;});const pending=x.c.copy('Është\nGrüße 😀','letter');assert.deepEqual(x.events.filter(x=>x[0]==='pending'),[['pending',true]]);d.resolve();assert.equal(await pending,true);assert.deepEqual(sent,['Është\nGrüße 😀']);assert.deepEqual(x.events.filter(x=>x[0]==='pending'),[['pending',true],['pending',false]]);});
test('output replacement invalidates acknowledgement while physical gate remains held',async()=>{for(const fail of [true,false]){const gate=createReportClipboardGate(),d=deferred(),x=controller(gate,()=>d.promise);const pending=x.c.copy('old letter','letter');x.c.invalidate();assert.equal(await x.c.copy('replacement','letter'),false);fail?d.reject(Error()):d.resolve();assert.equal(await pending,false);assert.ok(!x.events.some(x=>x[0]==='copied'&&x[1]==='letter'));}});
test('feedback scheduler failure cannot turn confirmed copy into failure',async()=>{const x=controller(createReportClipboardGate(),async()=>{},[],()=>{throw Error('timer');});assert.equal(await x.c.copy('saved','letter'),true);assert.ok(x.events.some(x=>x[0]==='copied'&&x[1]==='letter'));assert.deepEqual(x.events.filter(x=>x[0]==='error'),[['error',null]]);});
test('actual App owns report gate outside keyed view; controls stable named/pending and generated-letter feedback reset',()=>{const app=readFileSync('src/App.tsx','utf8'),ui=readFileSync('src/components/AnalysisReport.tsx','utf8');assert.match(app,/reportClipboardGate=useRef\(createReportClipboardGate\(\)\)/);assert.match(app,/clipboardGate=\{reportClipboardGate.current\}/);assert.match(ui,/clipboardGate,setCopyPending/);assert.match(ui,/disabled=\{copyPending\} aria-label="Text in Zwischenablage kopieren"/);assert.match(ui,/disabled=\{copyPending\} aria-label=\{`Antwort/);assert.match(ui,/tools.current.begin\('letter'\)/);assert.ok(!ui.includes('setCustomGeneratedLetter(null);setLetterError(null)'));assert.match(ui,/resetCopyFeedback\(\);setCustomGeneratedLetter\(generated\)/);});

for (const outcome of ['resolve','reject']) {
 test(`a stalled browser clipboard write reports an unconfirmed copy and preserves its physical reservation: ${outcome}`, {timeout:1000}, async () => {
  const gate = createReportClipboardGate(), waiting = deferred(), events = [];
  let writes = 0;
  const copy = createReportCopies(() => { writes++; return waiting.promise; },
   id => events.push(['copied',id]), message => events.push(['error',message]), () => {},
   gate, busy => events.push(['pending',busy]), 20);

  assert.equal(await copy.copy('Previous text','letter'),false);
  assert.match(events.findLast(([event])=>event==='error')[1],/TXT sichern/);
  assert.deepEqual(events.filter(([event])=>event==='pending'),[['pending',true],['pending',false]]);
  const fresh = controller(gate, async () => { writes++; });
  assert.equal(await fresh.c.copy('New text','letter'),false);
  assert.equal(writes,1);

  if (outcome === 'resolve') waiting.resolve();
  else waiting.reject(Error('private clipboard details'));
  await new Promise(setImmediate);
  assert.deepEqual(events.filter(([event])=>event==='copied'),[['copied',null]]);
  assert.ok(!JSON.stringify(events).includes('private clipboard details'));
  assert.equal(await fresh.c.copy('New text','letter'),true);
  assert.equal(writes,2);
 });
}
