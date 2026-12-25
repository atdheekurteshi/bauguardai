import {test} from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {report} from './fixtures/report.mjs';

// Run the actual Dashboard handlers with explicit hook/element and transport doubles.
// This is not React mounting, browser events, layout or device acceptance.
const code=(await build({entryPoints:['src/components/Dashboard.tsx'],write:false,bundle:true,format:'cjs',platform:'node',packages:'external'})).outputFiles[0].text;
function fixture(overrides={}){
 let cursor=0,tree,writes=0,calls=0,cancels=0;const slots=[],effects=[],waits=[],selected=[];
 const React={createElement:(type,props,...children)=>({type,props:{...props,children:children.flat(Infinity)}}),Fragment:'Fragment',useState(init){const i=cursor++;if(!(i in slots))slots[i]=typeof init==='function'?init():init;return[slots[i],v=>{writes++;slots[i]=typeof v==='function'?v(slots[i]):v;}];},useRef(value){const i=cursor++;if(!(i in slots))slots[i]={current:value};return slots[i];},useLayoutEffect(fn){effects.push(fn);},useEffect(fn,deps){const i=cursor++;if(!(i in slots)||deps.some((v,n)=>v!==slots[i].deps[n])){const old=slots[i];slots[i]={deps,cleanup:old?.cleanup};effects.push(()=>{old?.cleanup?.();slots[i].cleanup=fn();});}}};
 const mod={exports:{}};new Function('require','module','exports',code)(name=>name==='react'?React:name==='react/jsx-runtime'?{jsx:(t,p)=>React.createElement(t,p,p.children),jsxs:(t,p)=>React.createElement(t,p,p.children)}:name==='motion/react'?{motion:new Proxy({},{get:(_,name)=>'motion-'+String(name)}),AnimatePresence:'AnimatePresence'}:name==='lucide-react'?new Proxy({},{get:(_,name)=>'icon-'+String(name)}):assert.fail(name),mod,mod.exports);
 const payloads=[];const props={user:{email:'fixture@example.test',companyName:'Fixture',companyType:'Baumeister',subscriptionPlan:'Free'},analysisPending:false,history:[],onLogout(){},onClearHistory(){},onDeleteHistoryItem(){},onSelectReport:r=>selected.push(r),onAnalyzeStart:payload=>{calls++;payloads.push(payload);return new Promise((resolve,reject)=>waits.push({resolve,reject}));},onCancelAnalysis:()=>{cancels++;return true;},...overrides};
 const nodes=n=>!n||typeof n!=='object'?[]:[n,...(n.props?.children??[]).flatMap(nodes)];const text=n=>typeof n==='string'?n:(n?.props?.children??[]).map(text).join('');
 const h={props,waits,selected,payloads,find(predicate){return nodes(tree).find(predicate)?.props;},render(){cursor=0;tree=mod.exports.default(props);effects.splice(0).forEach(fn=>fn());},button(label){const node=nodes(tree).find(n=>n.type==='button'&&text(n)===label);assert.ok(node,label);return node.props;},text:()=>text(tree),exit(){for(const slot of slots)slot?.cleanup?.();},get calls(){return calls;},get cancels(){return cancels;},get writes(){return writes;}};
 h.render();if(overrides.initialDocumentDraft){h.render();return h;}h.button('Oder Text kopieren & einfügen anstatt hochzuladen').onClick();h.render();nodes(tree).find(n=>n.type==='textarea'&&n.props['aria-label']==='Dokumenttext').props.onChange({target:{value:'Synthetic fixture only'}});h.render();return h;
}
test('actual Dashboard duplicate Start, rejected stale Cancel and late old completion preserve the newer analysis',async()=>{
 const h=fixture(),start=h.button('Risiken jetzt finden').onClick;const first=start();await start();assert.equal(h.calls,1);h.render();h.button('Warten auf Analyse beenden').onClick();h.render();const next=h.button('Risiken jetzt finden').onClick();h.render();h.props.onCancelAnalysis=()=>false;h.render();const writes=h.writes;h.button('Warten auf Analyse beenden').onClick();assert.equal(h.writes,writes);h.waits[0].resolve(report);await first;h.render();assert.deepEqual(h.selected,[]);assert.match(h.text(),/Analyse angefordert/);h.waits[1].resolve({...report,id:'new-current'});await next;h.render();assert.equal(h.selected[0].id,'new-current');assert.equal(h.calls,2);
});
test('actual Dashboard exited controls and late success/failure do not write state or navigate',async()=>{
 for(const outcome of ['success','failure']){const h=fixture(),start=h.button('Risiken jetzt finden').onClick;const pending=start();h.render();const stop=h.button('Warten auf Analyse beenden').onClick;h.exit();const writes=h.writes;await start();stop();assert.equal(h.calls,1);assert.equal(h.cancels,0);if(outcome==='success')h.waits[0].resolve(report);else h.waits[0].reject(Error('Synthetic failure'));await pending;assert.equal(h.writes,writes);assert.deepEqual(h.selected,[]);}
});

test('pending analysis keeps the reviewed paste intact until explicit stop, then accepts an edited retry',async()=>{
 const h=fixture();
 const field=()=>h.find(node=>node.type==='textarea'&&node.props['aria-label']==='Dokumenttext');
 const staleEdit=field().onChange;
 const staleDiscard=h.button('Abbrechen').onClick;
 const stalePicker=h.find(node=>node.type==='input'&&node.props.type==='file').onChange;
 const first=h.button('Risiken jetzt finden').onClick();
 // Verify the guards before React can replace the prior controls.
 staleEdit({target:{value:'Replacement before render'}});
 staleDiscard();
 stalePicker({target:{files:[{name:'new.docx'}]},currentTarget:{value:'picked'}});
 h.render();
 assert.ok(field(),'the reviewed text stays open');
 assert.equal(field().value,'Synthetic fixture only');
 assert.equal(field().disabled,true);
 assert.equal(h.button('Abbrechen').disabled,true);
 assert.equal(h.find(node=>node.type==='input'&&node.props.type==='file').disabled,true);
 assert.equal(h.payloads[0].documentText,'Synthetic fixture only');
 h.button('Warten auf Analyse beenden').onClick();
 h.render();
 assert.equal(field().disabled,false);
 assert.equal(field().value,'Synthetic fixture only');
 field().onChange({target:{value:'Reviewed retry'}});
 h.render();
 const next=h.button('Risiken jetzt finden').onClick();
 h.waits[0].resolve(report);
 await first;
 assert.deepEqual(h.selected,[]);
 h.waits[1].resolve({...report,id:'reviewed-retry'});
 await next;
 assert.equal(h.payloads[1].documentText,'Reviewed retry');
 assert.deepEqual(h.selected.map(item=>item.id),['reviewed-retry']);
 h.exit();
});

test('reviewed sample cannot be removed while pending and is available after an analysis failure',async()=>{
 const h=fixture();
 h.button('Abbrechen').onClick();
 h.render();
 h.button('Ausschreibung Baumeisterarbeit (Wohnbau Favoriten)1100 Favoriten').onClick();
 h.render();
 const remove=h.button('Entfernen').onClick;
 const task=h.button('Risiken jetzt finden').onClick();
 remove();
 h.render();
 assert.equal(h.button('Entfernen').disabled,true);
 assert.notEqual(h.payloads[0].documentName,'Eingefügter Text');
 h.waits[0].reject(Error('Fixture unavailable'));
 await task;
 h.render();
 assert.equal(h.button('Entfernen').disabled,false);
 assert.match(h.text(),/Fixture unavailable/);
 assert.deepEqual(h.selected,[]);
 h.button('Entfernen').onClick();
 h.render();
 assert.equal(h.button('Risiken jetzt finden').disabled,true);
 h.exit();
});

test('document actions reject old Start after an edit and preserve the reviewed input',async()=>{
 const h=fixture();
 const field=()=>h.find(node=>node.type==='textarea'&&node.props['aria-label']==='Dokumenttext');
 const oldStart=h.button('Risiken jetzt finden').onClick;
 const oldEdit=field().onChange;
 oldEdit({target:{value:'Reviewed revision'}});
 const stale=oldStart();
 if(h.calls)h.waits[0].resolve(report);
 await stale;
 assert.equal(h.calls,0,'the edited draft retired the queued Start before rendering');
 h.render();
 oldEdit({target:{value:'Obsolete draft'}});
 h.render();
 assert.equal(field().value,'Reviewed revision');
 const current=h.button('Risiken jetzt finden').onClick();h.render();
 assert.equal(h.calls,1);
 assert.equal(h.payloads[0].documentText,'Reviewed revision');
 h.waits[0].resolve({...report,id:'reviewed'});await current;
 assert.deepEqual(h.selected.map(item=>item.id),['reviewed']);h.exit();
});

test('document actions reject an older Stop after a new analysis begins',async()=>{
 const h=fixture();
 const first=h.button('Risiken jetzt finden').onClick();h.render();
 const oldStop=h.button('Warten auf Analyse beenden').onClick;
 oldStop();h.render();
 assert.equal(h.cancels,1);
 const second=h.button('Risiken jetzt finden').onClick();h.render();
 oldStop();h.render();
 assert.equal(h.cancels,1,'old Stop must not call cancellation for the new request');
 h.waits[0].resolve({...report,id:'obsolete'});await first;
 assert.deepEqual(h.selected,[]);
 h.waits[1].resolve({...report,id:'current'});await second;
 assert.deepEqual(h.selected.map(item=>item.id),['current']);h.exit();
});

test('an invalid replacement leaves the reviewed paste available for analysis', async () => {
 const h = fixture();
 const picker = h.find(node => node.type === 'input' && node.props.type === 'file');
 picker.onChange({ target: { files: [{ name: 'invalid.docx', size: 4 }] }, currentTarget: { value: 'picked' } });
 h.render();
 assert.match(h.text(), /Word-Dateien werden nicht unterstützt/);
 assert.equal(h.find(node => node.type === 'textarea' && node.props['aria-label'] === 'Dokumenttext').value, 'Synthetic fixture only');
 const analysis = h.button('Risiken jetzt finden').onClick();
 assert.equal(h.payloads[0].documentText, 'Synthetic fixture only');
 h.waits[0].resolve(report);
 await analysis;
 h.exit();
});

test('cancelling a slow replacement preserves the active document and permits a fresh replacement', async () => {
 const h = fixture();
 const previousReader = globalThis.FileReader;
 const readers = [];
 globalThis.FileReader = class {
  constructor() { readers.push(this); }
  readAsArrayBuffer() {}
  abort() { this.aborted = true; }
 };
 const pick = (name, text) => {
  const bytes = new TextEncoder().encode(text);
  h.find(node => node.type === 'input' && node.props.type === 'file').onChange({
   target: { files: [{ name, type: 'text/plain', size: bytes.length }] },
   currentTarget: { value: 'picked' }
  });
  const reader = readers.at(-1);
  reader.result = bytes.buffer;
  return reader;
 };
 try {
  const first = pick('first.txt', 'First reviewed document');
  first.onload();
  h.render();
  assert.match(h.text(), /first\.txt/);

  const abandoned = pick('abandoned.txt', 'Abandoned body');
  const lateLoad = abandoned.onload;
  h.render();
  assert.match(h.text(), /first\.txt/);
  assert.match(h.text(), /abandoned\.txt/);
  assert.equal(h.button('Risiken jetzt finden').disabled, true);
  h.button('Dateilesen abbrechen').onClick();
  lateLoad();
  h.render();
  assert.equal(abandoned.aborted, true);
  assert.match(h.text(), /first\.txt/);
  assert.doesNotMatch(h.text(), /abandoned\.txt/);

  const unreadable = pick('unreadable.txt', 'Unreadable body');
  unreadable.onerror();
  h.render();
  assert.match(h.text(), /Datei konnte nicht gelesen werden/);
  assert.match(h.text(), /first\.txt/);
  assert.equal(h.button('Risiken jetzt finden').disabled, false);

  const leftTab = pick('left-tab.txt', 'Discard on tab switch');
  const lateTabLoad = leftTab.onload;
  h.render();
  h.button('Verlauf').onClick();
  lateTabLoad();
  h.render();
  h.button('Prüfen').onClick();
  h.render();
  assert.equal(leftTab.aborted, true);
  assert.match(h.text(), /first\.txt/);

  const replacement = pick('replacement.txt', 'New reviewed document');
  replacement.onload();
  h.render();
  assert.match(h.text(), /replacement\.txt/);
  assert.doesNotMatch(h.text(), /first\.txt/);
  const analysis = h.button('Risiken jetzt finden').onClick();
  assert.equal(h.payloads[0].documentText, 'New reviewed document');
  assert.equal(h.payloads[0].documentName, 'replacement.txt');
  h.waits[0].resolve(report);
  await analysis;
 } finally {
  h.exit();
  if (previousReader === undefined) delete globalThis.FileReader;
  else globalThis.FileReader = previousReader;
 }
});

const optionalTools = [
 {tab:'AI Klausel-Optimierer', placeholder:/^z.B. 'Der Auftragnehmer/, start:'Klausel mit AI umformulieren',
  cancel:'Klauselanfrage abbrechen', submitted:body=>body.clauseText},
 {tab:'Wiener Richtpreise', placeholder:/^z.B. Erdaushub/, start:'Wiener Richtpreis berechnen',
  cancel:'Preisanfrage abbrechen', submitted:body=>body.positionName},
 {tab:'Sprachassistent', placeholder:/^Frage eintippen/, start:'Senden',
  cancel:'Chat-Anfrage abbrechen', submitted:body=>body.history[0].text},
];
function openOptionalTool(h, tool) {
 h.button(tool.tab).onClick();
 h.render();
 if (tool.tab === 'Sprachassistent') {
  h.button('Textassistent öffnen').onClick();
  h.render();
 }
 const input = () => h.find(node=>tool.placeholder.test(node.props?.placeholder || ''));
 input().onChange({target:{value:'First synthetic draft'}});
 h.render();
 return input;
}

test('optional-tool starts reject superseded input before dispatch, including before rerender', async () => {
 const transport = globalThis.fetch;
 try {
  for (const tool of optionalTools) {
   const requests = [];
   globalThis.fetch = async (_url, init) => {
    requests.push(tool.submitted(JSON.parse(init.body)));
    return Response.json({}, {status:503});
   };
   const h = fixture();
   try {
    const input = openOptionalTool(h, tool);
    const staleStart = h.button(tool.start).onClick;
    input().onChange({target:{value:'Reviewed replacement'}});
    await staleStart();
    h.render();
    await staleStart();
    assert.deepEqual(requests, [], tool.tab);
    await h.button(tool.start).onClick();
    h.render();
    assert.deepEqual(requests, ['Reviewed replacement'], tool.tab);
    assert.equal(input().value, 'Reviewed replacement');
    const startOnClosedTab = h.button(tool.start).onClick;
    h.button('Dokument prüfen').onClick();
    await startOnClosedTab();
    h.render();
    assert.equal(requests.length, 1, tool.tab);
   } finally {
    h.exit();
   }
  }
 } finally {
  globalThis.fetch = transport;
 }
});

test('optional-tool cancel actions are bound to the displayed attempt', async () => {
 const transport = globalThis.fetch;
 try {
  for (const tool of optionalTools) {
   const requests = [];
   globalThis.fetch = (_url, init) => new Promise(resolve=>requests.push({signal:init.signal, resolve}));
   const h = fixture();
   const pending = [];
   try {
    openOptionalTool(h, tool);
    pending.push(h.button(tool.start).onClick());
    h.render();
    const previousCancel = h.button(tool.cancel).onClick;
    previousCancel();
    await pending[0];
    assert.equal(requests[0].signal.aborted, true);
    h.render();
    pending.push(h.button(tool.start).onClick());
    h.render();
    previousCancel();
    assert.equal(requests[1].signal.aborted, false, tool.tab);
    h.button(tool.cancel).onClick();
    await pending[1];
    assert.equal(requests[1].signal.aborted, true, tool.tab);
    h.render();
    assert.match(h.text(), /Eingabe und bisheriges Ergebnis bleiben erhalten/);
   } finally {
    h.exit();
    for (const request of requests) request.resolve(Response.json({}, {status:503}));
    await Promise.all(pending);
   }
  }
 } finally {
  globalThis.fetch = transport;
 }
});

test('closing text assistant cancels its pending request and keeps the question for an explicit retry', async () => {
 const transport = globalThis.fetch;
 const requests = [];
 globalThis.fetch = (_url, init) => new Promise(resolve=>requests.push({signal:init.signal, resolve}));
 const h = fixture();
 const pending = [];
 try {
  const tool = optionalTools.find(item=>item.tab === 'Sprachassistent');
  const input = openOptionalTool(h, tool);
  const firstSend = h.button(tool.start).onClick;
  pending.push(firstSend());
  h.render();
  h.button('Textassistent schließen').onClick();
  await firstSend();
  assert.equal(requests.length, 1);
  assert.equal(requests[0].signal.aborted, true);
  await pending[0];
  h.render();
  h.button('Textassistent öffnen').onClick();
  h.render();
  assert.equal(input().value, 'First synthetic draft');
  pending.push(h.button(tool.start).onClick());
  requests[0].resolve(Response.json({replyText:'Retired answer'}));
  requests[1].resolve(Response.json({replyText:'Current answer'}));
  await pending[1];
  h.render();
  assert.match(h.text(), /Current answer/);
  assert.doesNotMatch(h.text(), /Retired answer/);
 } finally {
  h.exit();
  for (const request of requests) request.resolve(Response.json({}, {status:503}));
  await Promise.all(pending);
  globalThis.fetch = transport;
 }
});

function historyFocusFixture({rows,focusedId,deleteConfirmed=true}){
 const h=fixture();
 h.props.history=rows;
 const moves=[];
 const heading={focus:()=>moves.push('heading')};
 const body={};
 const control={closest:()=>({querySelector:()=>({dataset:{reportId:focusedId}})})};
 const document={activeElement:control,body};
 const root={
  ownerDocument:document,
  contains:node=>node===control,
  querySelectorAll:()=>h.props.history.map(({id})=>({
   dataset:{reportId:id},disabled:false,focus:()=>moves.push(id),
  })),
  querySelector:()=>heading,
 };
 h.props.onDeleteHistoryItem=id=>{
  if(!deleteConfirmed)return false;
  h.props.history=h.props.history.filter(item=>item.id!==id);
  if(focusedId===id)document.activeElement=body;
  return true;
 };
 h.button('Mein Verlauf').onClick();
 h.render();
 h.find(node=>node.type==='motion-div'&&node.props?.ref).ref.current=root;
 return {h,moves,remove(id){h.find(node=>node.type?.name==='ReportHistoryList').onDelete(id);h.render();}};
}

test('confirmed report removal focuses the next row, previous row or empty history heading',()=>{
 const two={...report,id:'two'};
 for(const [rows,id,expected] of [
  [[report,two],report.id,'two'],
  [[report,two],two.id,report.id],
  [[report],report.id,'heading'],
 ]){
  const f=historyFocusFixture({rows,focusedId:id});
  f.remove(id);
  assert.deepEqual(f.moves,[expected]);
  assert.equal(f.h.calls,0);
  f.h.exit();
 }
});

test('unconfirmed removal or focus on another row leaves focus untouched',()=>{
 const two={...report,id:'two'};
 for(const deleteConfirmed of [false,true]){
  const f=historyFocusFixture({rows:[report,two],focusedId:deleteConfirmed?'two':report.id,deleteConfirmed});
  f.remove(report.id);
  assert.deepEqual(f.moves,[]);
  assert.equal(f.h.props.history.length,deleteConfirmed?1:2);
  f.h.exit();
 }
});

test('analysis completion keeps a newly selected dashboard tab until the report is explicitly opened',async()=>{
 const h=fixture();
 try{
  const task=h.button('Risiken jetzt finden').onClick();
  h.render();
  h.button('AI Klausel-Optimierer').onClick();
  // Finish before the navigation render to exercise the immediate tab change.
  h.waits[0].resolve(report);
  await task;
  h.render();
  assert.deepEqual(h.selected,[]);
  assert.match(h.text(),/Analyse abgeschlossen/);
  assert.ok(h.button('Klausel mit AI umformulieren'));
  const open=h.button('Analysebericht öffnen').onClick;
  open();
  open();
  assert.deepEqual(h.selected,[report]);
  assert.equal(h.calls,1);
 }finally{h.exit();}
});

test('analysis can be stopped after switching tabs, and late completion cannot interrupt the current tab',async()=>{
 const h=fixture();
 try{
  const task=h.button('Risiken jetzt finden').onClick();
  h.render();
  h.button('Wiener Richtpreise').onClick();
  h.render();
  assert.match(h.text(),/Analyse läuft weiter/);
  h.button('Warten auf Analyse beenden').onClick();
  h.render();
  assert.equal(h.cancels,1);
  assert.match(h.text(),/Warten beendet/);
  h.waits[0].resolve(report);
  await task;
  h.render();
  assert.deepEqual(h.selected,[]);
  assert.ok(h.button('Wiener Richtpreis berechnen'));
  h.button('Dokument prüfen').onClick();
  h.render();
  assert.equal(h.find(n=>n.props?.['aria-label']==='Dokumenttext').value,'Synthetic fixture only');
  assert.equal(h.button('Risiken jetzt finden').disabled,false);
 }finally{h.exit();}
});

test('analysis failure is announced on the current tab and leaves the document available for retry',async()=>{
 const h=fixture();
 try{
  const task=h.button('Risiken jetzt finden').onClick();
  h.render();
  h.button('AI Klausel-Optimierer').onClick();
  h.waits[0].reject(Error('Analyse konnte nicht abgeschlossen werden.'));
  await task;
  h.render();
  assert.ok(h.button('Klausel mit AI umformulieren'));
  assert.match(h.text(),/Analyse konnte nicht abgeschlossen werden/);
  assert.ok(h.find(n=>n.props?.role==='alert'));
  assert.deepEqual(h.selected,[]);
  h.button('Dokument prüfen').onClick();
  h.render();
  assert.equal(h.find(n=>n.props?.['aria-label']==='Dokumenttext').value,'Synthetic fixture only');
  assert.equal(h.button('Risiken jetzt finden').disabled,false);
 }finally{h.exit();}
});


test('a remounted Dashboard restores the draft, and changing profile clears it', () => {
 const initialDocumentDraft={documentName:'',customText:'Synthetic in-memory draft',fileData:null,showPasteArea:true};
 const published=[];
 const h=fixture({initialDocumentDraft,onDocumentDraftChange:draft=>published.push(draft)});
 try {
  const field=()=>h.find(node=>node.type==='textarea'&&node.props['aria-label']==='Dokumenttext');
  assert.equal(field().value,initialDocumentDraft.customText);
  assert.deepEqual(published.at(-1),initialDocumentDraft);
  field().onChange({target:{value:'Edited fixture draft'}});
  h.render();
  assert.equal(published.at(-1).customText,'Edited fixture draft');

  h.props.user={...h.props.user,companyName:'Different fixture profile'};
  h.render();
  h.render();
  assert.equal(field(),undefined);
  assert.deepEqual(published.at(-1),{documentName:'',customText:'',fileData:null,showPasteArea:false});
  assert.equal(h.calls,0);
 } finally {
  h.exit();
 }
});

test('a remounted Dashboard can submit the same completed file without reading it again', async () => {
 const initialDocumentDraft={
  documentName:'Fixture.pdf',customText:'Datei geladen.',fileData:{base64:'JVBERi0xLjc=',mimeType:'application/pdf'},showPasteArea:false,
 };
 const h=fixture({initialDocumentDraft});
 try {
  assert.match(h.text(),/Fixture.pdf/);
  const pending=h.button('Risiken jetzt finden').onClick();
  assert.equal(h.calls,1);
  assert.equal(h.payloads[0].documentName,initialDocumentDraft.documentName);
  assert.deepEqual(h.payloads[0].fileData,initialDocumentDraft.fileData);
  h.waits[0].resolve(report);
  await pending;
 } finally {
  h.exit();
 }
});
