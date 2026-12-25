import {test} from 'node:test';import assert from 'node:assert/strict';import {build} from 'esbuild';
import {report} from './fixtures/report.mjs';
import {recoverReport,createReportHistory,HISTORY_KEY} from '../.test-build/reportHistory.mjs';
import {reportText} from '../.test-build/reportHistory.mjs';
const profile={version:1,sessionKind:'local-demo',profile:{email:'demo@example.test',companyName:'Fixture',companyType:'Testbetrieb',subscriptionPlan:'Free'}};
const code=(await build({entryPoints:[process.env.BAUGUARD_APP_SOURCE||'src/App.tsx'],write:false,bundle:true,format:'cjs',platform:'node',packages:'external',plugins:[{name:'child-boundary',setup(b){b.onLoad({filter:/\/components\/.*\.tsx$/},args=>({contents:`export default function ${args.path.split('/').at(-1).replace('.tsx','')}(){return null}`,loader:'js'}));}}]})).outputFiles[0].text;
function fixture(transport,initialMode='ok'){const data=new Map([[HISTORY_KEY,JSON.stringify([report])],['bauguard.local-demo-session.v1',JSON.stringify(profile)]]);let mode=initialMode,calls=0,writes=0,confirmed=true,cursor=0,tree,closed=false,late=0;const slots=[],effects=[];
 const storage={getItem:k=>{if(mode==='read-denied'&&k===HISTORY_KEY)throw Error('denied');return data.get(k)??null;},setItem(k,v){writes++;if(k===HISTORY_KEY&&mode==='drop')return;data.set(k,v);if(k===HISTORY_KEY&&mode==='lost')throw Error('lost ack');}};
 globalThis.window={localStorage:storage,confirm:()=>typeof confirmed==='function'?confirmed():confirmed};globalThis.fetch=transport??(async()=>{calls++;return Response.json(report);});
 const React={createElement:(type,props,...children)=>({type,props:{...props,children:children.flat(Infinity)}}),Fragment:'Fragment',useState(init){const i=cursor++;if(!(i in slots))slots[i]=typeof init==='function'?init():init;return[slots[i],v=>{if(closed)late++;slots[i]=typeof v==='function'?v(slots[i]):v;}];},useRef(value){const i=cursor++;if(!(i in slots))slots[i]={current:value};return slots[i];},useLayoutEffect(fn){effects.push(fn);},useEffect(fn,deps){const i=cursor++;if(!(i in slots)||deps.some((v,n)=>v!==slots[i].deps[n])){const old=slots[i];slots[i]={deps,cleanup:old?.cleanup};effects.push(()=>{old?.cleanup?.();slots[i].cleanup=fn();});}}};
 const mod={exports:{}};new Function('require','module','exports',code)(name=>name==='react'?React:name==='react/jsx-runtime'?{jsx:(t,p)=>React.createElement(t,p,p.children),jsxs:(t,p)=>React.createElement(t,p,p.children)}:assert.fail(name),mod,mod.exports);
 const nodes=n=>!n||typeof n!=='object'?[]:[n,...(n.props?.children??[]).flatMap(nodes)];const text=n=>typeof n==='string'?n:(n?.props?.children??[]).map(text).join('');
 const h={data,storage,exit(){closed=true;for(const s of slots)s?.cleanup?.();},get late(){return late;},render(){cursor=0;tree=mod.exports.default();effects.splice(0).forEach(fn=>fn());},screen(name='Dashboard'){const n=nodes(tree).find(n=>n.type?.name===name);assert.ok(n,name);return n.props;},button(label){const n=nodes(tree).find(n=>n.type==='button'&&text(n)===label);assert.ok(n,label);return n.props;},text:()=>text(tree),mode:v=>mode=v,confirm:v=>confirmed=v,get calls(){return calls;},get writes(){return writes;},async analyze(){const r=await h.screen().onAnalyzeStart({documentName:'New fixture.txt',documentType:report.documentType,companyType:report.companyType,viennaDistrict:report.viennaDistrict,documentText:'Fixture only'});h.render();h.screen().onSelectReport(r,'analysis');h.render();return r;}};h.render();h.render();return h;
}
test('actual App retained profile close cannot close newer report or exited view; current close still works',()=>{for(const transition of ['report','exit']){const h=fixture(),close=h.screen().onLogout,bytes=h.data.get('bauguard.local-demo-session.v1'),writes=h.writes;if(transition==='report'){h.screen().onSelectReport(report,'history');h.render();}else h.exit();close();assert.equal(h.writes,writes,transition);assert.equal(h.data.get('bauguard.local-demo-session.v1'),bytes);assert.equal(h.late,0);if(transition==='report'){h.render();assert.deepEqual(h.screen('AnalysisReport').report,report);h.screen('AnalysisReport').onBack();h.render();h.screen().onLogout();h.render();assert.ok(h.screen('LandingPage'));assert.equal(JSON.parse(h.data.get('bauguard.local-demo-session.v1')),null);h.exit();}}});
test('actual App profile confirmation rechecks exit and save-only recovery; canceled/fresh close retains shared history',async()=>{for(const transition of ['exit','save']){const h=fixture();h.mode('drop');await h.analyze();h.screen('AnalysisReport').onBack();h.render();h.mode('ok');h.button('Verlauf prüfen').onClick();h.render();const close=h.screen().onLogout,profileBytes=h.data.get('bauguard.local-demo-session.v1');h.confirm(()=>{if(transition==='exit')h.exit();else{h.button('Offenen Bericht speichern').onClick();h.render();}return true;});close();assert.equal(h.data.get('bauguard.local-demo-session.v1'),profileBytes,transition);assert.equal(h.late,0);if(transition==='save'){h.render();assert.ok(h.screen());assert.equal(createReportHistory(h.storage).load().length,2);h.confirm(false);h.screen().onLogout();h.render();/* No unsaved report remains: current close is deliberate without a dialog. */assert.ok(h.screen('LandingPage'));assert.equal(createReportHistory(h.storage).load().length,2);h.exit();}}});
test('actual App retained profile reload after exited recovery starts no storage or UI work',()=>{const h=fixture();const set=h.storage.setItem;h.storage.setItem=(k,v)=>{if(k==='bauguard.local-demo-session.v1')throw Error('profile close denied');return set(k,v);};h.screen().onLogout();h.render();const reload=h.button('Gespeichertes Demoprofil prüfen').onClick;let reads=0;const get=h.storage.getItem;h.storage.getItem=k=>{reads++;return get(k);};const writes=h.writes;h.exit();reload();assert.equal(reads,0);assert.equal(h.writes,writes);assert.equal(h.late,0);});
test('recovery appends once, preserves existing rows and refuses same-ID changes/full100-row history',()=>{const p={...report,id:'new'};assert.deepEqual(recoverReport([report],p),[p,report]);const saved=[p,report];assert.equal(recoverReport(saved,p),saved);assert.throws(()=>recoverReport([{...p,executiveSummary:'Other'}],p),/überschreibt/);assert.throws(()=>recoverReport(Array.from({length:100},(_,i)=>({...report,id:String(i)})),p));});
test('actual App failed save retains report; blocks reanalysis/history/deletion, reload then save-only retry reopens once',async()=>{const h=fixture();h.mode('drop');const fresh=await h.analyze();assert.match(h.text(),/Speichern ist nicht bestätigt/);h.screen('AnalysisReport').onBack();h.render();const d=h.screen();await assert.rejects(d.onAnalyzeStart({}),/Offenen Bericht/);d.onSelectReport(report,'history');d.onDeleteHistoryItem(report.id);d.onClearHistory();h.render();assert.equal(h.calls,1);assert.equal(h.data.get(HISTORY_KEY),JSON.stringify([report]));h.mode('ok');h.button('Verlauf prüfen').onClick();h.render();h.button('Offenen Bericht speichern').onClick();h.render();assert.equal(h.calls,1);assert.equal(createReportHistory(h.storage).load().length,2);assert.match(h.text(),/Keine neue Analyse/);h.screen().onSelectReport(createReportHistory(h.storage).load()[0],'history');h.render();assert.equal(h.screen('AnalysisReport').report.id,fresh.id);});
test('actual App lost acknowledgement reload confirms full report without duplicate write or analysis',async()=>{const h=fixture();h.mode('lost');await h.analyze();const writes=h.writes;h.mode('ok');h.button('Verlauf prüfen').onClick();h.render();assert.equal(h.writes,writes);assert.equal(h.calls,1);assert.match(h.text(),/Neuladen bestätigt/);assert.equal(createReportHistory(h.storage).load().length,2);});
test('actual App conflicting ID/read denial preserves open report and stored version; explicit discard cancel/confirm writes nothing',async()=>{const h=fixture();h.mode('lost');const fresh=await h.analyze();h.mode('read-denied');h.button('Verlauf prüfen').onClick();h.render();assert.ok(h.button('Offenen Bericht speichern').disabled);h.mode('ok');h.data.set(HISTORY_KEY,JSON.stringify([{...fresh,executiveSummary:'External'},report]));h.button('Verlauf prüfen').onClick();h.render();h.button('Offenen Bericht speichern').onClick();h.render();assert.equal(h.screen('AnalysisReport').report.executiveSummary,fresh.executiveSummary);assert.equal(createReportHistory(h.storage).load()[0].executiveSummary,'External');assert.match(h.text(),/ohne Überschreiben/);const writes=h.writes;h.confirm(false);h.button('Ungespeicherte Ansicht verwerfen').onClick();h.render();assert.ok(h.screen('AnalysisReport'));h.confirm(true);h.button('Ungespeicherte Ansicht verwerfen').onClick();h.render();assert.ok(h.screen());assert.equal(h.writes,writes);});
test('actual App full history refuses eviction and profile close requires deliberate unsaved-report confirmation',async()=>{const h=fixture();h.data.set(HISTORY_KEY,JSON.stringify(Array.from({length:100},(_,i)=>({...report,id:String(i)}))));h.mode('drop');await h.analyze();h.mode('ok');h.button('Verlauf prüfen').onClick();h.render();h.button('Offenen Bericht speichern').onClick();h.render();assert.equal(createReportHistory(h.storage).load().length,100);h.screen('AnalysisReport').onBack();h.render();h.confirm(false);h.screen().onLogout();h.render();assert.ok(h.screen());h.confirm(true);h.screen().onLogout();h.render();assert.ok(h.screen('LandingPage'));assert.equal(JSON.parse(h.data.get('bauguard.local-demo-session.v1')),null);assert.equal(h.calls,1);});
test('actual App clear/drop/lost-ack retain active report until confirmed retry; deletion only closes matching saved source',()=>{const h=fixture();h.screen().onSelectReport(report,'history');h.render();h.screen('AnalysisReport').onBack();h.render();h.confirm(false);h.screen().onClearHistory();assert.equal(h.writes,0);h.confirm(true);h.mode('drop');h.screen().onClearHistory();h.render();assert.match(h.text(),/Speichern nicht bestätigt/);h.mode('ok');h.button('Verlauf neu laden').onClick();h.render();h.mode('lost');h.screen().onClearHistory();h.render();assert.equal(h.data.get(HISTORY_KEY),'[]');h.mode('ok');h.button('Verlauf neu laden').onClick();h.render();h.screen().onClearHistory();h.render();assert.equal(h.screen().returnReportId,null);
 const d=fixture();d.screen().onSelectReport(report,'history');d.render();d.screen('AnalysisReport').onBack();d.render();d.screen().onDeleteHistoryItem(report.id);d.render();assert.equal(d.screen().returnReportId,null);assert.deepEqual(createReportHistory(d.storage).load(),[]);});
test('actual App explicit reload refreshes open saved report and complete export source without a write or analysis',()=>{
 const h=fixture();h.mode('drop');h.screen().onClearHistory();h.render();h.screen().onSelectReport(report,'history');h.render();
 const changed={...report,executiveSummary:'Externally confirmed saved report',documentName:'Updated saved report.pdf'};h.data.set(HISTORY_KEY,JSON.stringify([changed]));const writes=h.writes;h.mode('ok');h.button('Verlauf neu laden').onClick();h.render();
 assert.deepEqual(h.screen('AnalysisReport').report,changed);assert.match(reportText(h.screen('AnalysisReport').report),/Externally confirmed saved report/);assert.equal(h.writes,writes);assert.equal(h.calls,0);
});
test('actual App reload closes a removed saved report and clears history return identity; read failure preserves open export until retry',()=>{
 for(const removed of [true,false]){
  const h=fixture();h.mode('drop');h.screen().onClearHistory();h.render();h.screen().onSelectReport(report,'history');h.render();h.mode('read-denied');h.button('Verlauf neu laden').onClick();h.render();assert.deepEqual(h.screen('AnalysisReport').report,report);
  const changed={...report,executiveSummary:'Confirmed after read recovery'};h.data.set(HISTORY_KEY,JSON.stringify(removed?[]:[changed]));const writes=h.writes;h.mode('ok');h.button('Verlauf neu laden').onClick();h.render();
  if(removed){assert.equal(h.screen().returnReportId,null);assert.deepEqual(h.screen().history,[]);}else assert.deepEqual(h.screen('AnalysisReport').report,changed);
  assert.equal(h.writes,writes);assert.equal(h.calls,0);
 }
});
test('actual App cancel releases pending analysis without history mutation; retry remains independently owned',async()=>{
 const waits=[];let calls=0;const h=fixture((_url,init)=>{calls++;return new Promise(resolve=>waits.push({resolve,signal:init.signal}));});const before=h.data.get(HISTORY_KEY);const payload={documentName:'Retained.txt',documentText:'Retained input',documentType:report.documentType,companyType:report.companyType,viennaDistrict:report.viennaDistrict};
 const first=assert.rejects(h.screen().onAnalyzeStart(payload),/abgebrochen/);h.render();assert.equal(h.screen().analysisPending,true);h.screen().onCancelAnalysis();await first;h.render();assert.equal(waits[0].signal.aborted,true);assert.equal(h.screen().analysisPending,false);assert.equal(h.data.get(HISTORY_KEY),before);
 const next=h.screen().onAnalyzeStart(payload);waits[0].resolve(Response.json(report));await Promise.resolve();h.render();assert.equal(h.screen().analysisPending,true);waits[1].resolve(Response.json(report));await next;h.render();assert.equal(createReportHistory(h.storage).load().length,2);assert.equal(calls,2);
});
test('actual App stale open callback cannot reopen a report after confirmed deletion or clear',()=>{
 for(const action of ['delete','clear']){const h=fixture();const old=h.screen().onSelectReport;if(action==='delete')h.screen().onDeleteHistoryItem(report.id);else h.screen().onClearHistory();h.render();const writes=h.writes;old(report,'history');h.render();assert.throws(()=>h.screen('AnalysisReport'),/AnalysisReport/);assert.match(h.text(),/nicht im bestätigten Verlauf/);assert.equal(h.writes,writes);assert.equal(h.calls,0);assert.deepEqual(createReportHistory(h.storage).load(),[]);}
});
test('actual App current selection resolves latest confirmed same-ID payload after reload; retired selector ignored',()=>{
 const h=fixture();const old=h.screen().onSelectReport;h.mode('drop');h.screen().onClearHistory();h.render();const changed={...report,documentName:'Reloaded source.pdf',executiveSummary:'Latest confirmed source'};h.data.set(HISTORY_KEY,JSON.stringify([changed]));h.mode('ok');h.button('Verlauf neu laden').onClick();h.render();const writes=h.writes;old({...report,executiveSummary:'Stale or forged payload'},'history');h.render();assert.deepEqual(h.screen().history,[changed]);h.screen().onSelectReport({...report,executiveSummary:'Stale or forged payload'},'history');h.render();assert.deepEqual(h.screen('AnalysisReport').report,changed);assert.match(reportText(h.screen('AnalysisReport').report),/Latest confirmed source/);assert.equal(h.writes,writes);assert.equal(h.calls,0);
});
test('actual App older session callback cannot reopen shared history after logout and re-entry',()=>{
 const h=fixture();const old=h.screen().onSelectReport;h.screen().onLogout();h.render();old(report,'history');h.render();assert.throws(()=>h.screen('AnalysisReport'),/AnalysisReport/);h.screen('LandingPage').onStartDemo();h.render();h.screen('AuthScreen').onAuthSuccess(profile.profile);h.render();old(report,'history');h.render();assert.throws(()=>h.screen('AnalysisReport'),/AnalysisReport/);h.screen().onSelectReport(report,'history');h.render();assert.deepEqual(h.screen('AnalysisReport').report,report);
});
test('actual App normal history refresh blocks opening after failed read until explicit successful retry',()=>{
 const h=fixture();const open=h.screen().onSelectReport;h.mode('read-denied');h.screen().onReloadHistory();h.render();open(report,'history');h.render();assert.throws(()=>h.screen('AnalysisReport'),/AnalysisReport/);assert.match(h.text(),/Verlauf konnte nicht geladen/);h.mode('ok');h.screen().onReloadHistory();h.render();h.screen().onSelectReport(report,'history');h.render();assert.deepEqual(h.screen('AnalysisReport').report,report);assert.equal(h.writes,0);assert.equal(h.calls,0);
});
test('actual App stale delete/clear cannot erase refreshed reports or a later demo session',()=>{
 for(const action of ['onDeleteHistoryItem','onClearHistory'])for(const transition of ['reload','session']){
  const h=fixture();const old=h.screen()[action];const newer={...report,id:'newer-report',executiveSummary:'Newer saved work'};
  if(transition==='reload'){h.data.set(HISTORY_KEY,JSON.stringify([newer,report]));h.screen().onReloadHistory();h.render();}
  else{h.screen().onLogout();h.render();h.screen('LandingPage').onStartDemo();h.render();h.screen('AuthScreen').onAuthSuccess(profile.profile);h.render();}
  const before=h.data.get(HISTORY_KEY),writes=h.writes;old(report.id);h.render();assert.equal(h.data.get(HISTORY_KEY),before);assert.equal(h.writes,writes);
  h.screen().onDeleteHistoryItem(report.id);h.render();assert.deepEqual(createReportHistory(h.storage).load(),transition==='reload'?[newer]:[]);
 }
});
test('actual App old report Back cannot close another report or navigate after logout',()=>{
 const h=fixture();h.screen().onSelectReport(report,'history');h.render();const old=h.screen('AnalysisReport').onBack;old();h.render();const changed={...report,executiveSummary:'Changed saved report'};h.data.set(HISTORY_KEY,JSON.stringify([changed]));h.screen().onReloadHistory();h.render();h.screen().onSelectReport(changed,'history');h.render();old();h.render();assert.deepEqual(h.screen('AnalysisReport').report,changed);h.screen('AnalysisReport').onBack();h.render();h.screen().onLogout();h.render();old();h.render();assert.ok(h.screen('LandingPage'));
});
test('actual App captured Cancel cannot abort a later analysis or publish its old response',async()=>{
 const waits=[];const h=fixture((_url,init)=>new Promise(resolve=>waits.push({resolve,signal:init.signal})));const payload={documentName:'Retained.txt',documentType:report.documentType,companyType:report.companyType,viennaDistrict:report.viennaDistrict};
 const first=assert.rejects(h.screen().onAnalyzeStart(payload),/abgebrochen/);h.render();const old=h.screen().onCancelAnalysis;old();await first;h.render();const next=h.screen().onAnalyzeStart(payload);h.render();old();assert.equal(waits[1].signal.aborted,false);waits[0].resolve(Response.json(report));await Promise.resolve();assert.equal(h.screen().analysisPending,true);waits[1].resolve(Response.json(report));await next;h.render();assert.equal(createReportHistory(h.storage).load().length,2);
});
test('actual App queued analysis after history read failure makes no request until a fresh recovered control',async()=>{
 const h=fixture(),old=h.screen().onAnalyzeStart;h.mode('read-denied');h.screen().onReloadHistory();h.render();await assert.rejects(old({}),/Verlauf/);assert.equal(h.calls,0);h.mode('ok');h.screen().onReloadHistory();h.render();await assert.rejects(old({}),/Verlauf/);assert.equal(h.calls,0);await h.analyze();assert.equal(h.calls,1);
});

test('actual App retained recovery cannot save or discard a newer unconfirmed report; fresh save-only recovery remains usable',async()=>{for(const action of ['Offenen Bericht speichern','Ungespeicherte Ansicht verwerfen']){const h=fixture();h.mode('drop');await h.analyze();const old=h.button(action).onClick;h.button('Ungespeicherte Ansicht verwerfen').onClick();h.render();h.screen().onReloadHistory();h.render();await h.analyze();const newer=h.screen('AnalysisReport').report;h.mode('ok');h.button('Verlauf prüfen').onClick();h.render();const bytes=h.data.get(HISTORY_KEY),writes=h.writes;old();h.render();assert.equal(h.data.get(HISTORY_KEY),bytes);assert.equal(h.writes,writes);assert.deepEqual(h.screen('AnalysisReport').report,newer);assert.ok(h.button('Offenen Bericht speichern'));h.button('Offenen Bericht speichern').onClick();h.render();assert.equal(h.calls,2);assert.equal(createReportHistory(h.storage).load()[0].id,newer.id);h.exit();}});
test('actual App retained recovery rejects a departed view and unmount before storage or UI changes',async()=>{for(const transition of ['back','exit']){const h=fixture();h.mode('drop');await h.analyze();h.mode('ok');h.button('Verlauf prüfen').onClick();h.render();const save=h.button('Offenen Bericht speichern').onClick,discard=h.button('Ungespeicherte Ansicht verwerfen').onClick;if(transition==='back'){h.screen('AnalysisReport').onBack();h.render();}else h.exit();const bytes=h.data.get(HISTORY_KEY),writes=h.writes,late=h.late;save();discard();assert.equal(h.data.get(HISTORY_KEY),bytes,transition);assert.equal(h.writes,writes,transition);assert.equal(h.late,late,transition);if(transition==='back'){h.render();assert.ok(h.button('Ungespeicherte Ansicht verwerfen'));h.button('Ungespeicherte Ansicht verwerfen').onClick();h.render();h.exit();}}});


test('actual App retained history delete/clear cannot erase after report round-trip; current controls still confirm/cancel',()=>{
 for(const action of ['onDeleteHistoryItem','onClearHistory']){
  const h=fixture(),old=h.screen()[action];h.screen().onSelectReport(report,'history');h.render();h.screen('AnalysisReport').onBack();h.render();const bytes=h.data.get(HISTORY_KEY),writes=h.writes;old(report.id);h.render();assert.equal(h.data.get(HISTORY_KEY),bytes,action);assert.equal(h.writes,writes,action);
  h.confirm(false);h.screen()[action](report.id);h.render();assert.equal(h.writes,writes);h.confirm(true);h.screen()[action](report.id);h.render();assert.deepEqual(createReportHistory(h.storage).load(),[]);h.exit();
 }
});
test('actual App history delete/clear rechecks ownership after confirmation before any write',()=>{
 for(const action of ['onDeleteHistoryItem','onClearHistory'])for(const transition of ['reload','report','exit']){
  const h=fixture(),control=h.screen()[action],newer={...report,id:'confirmation-newer',executiveSummary:'New saved report'};
  h.confirm(()=>{if(transition==='reload'){h.data.set(HISTORY_KEY,JSON.stringify([newer,report]));h.screen().onReloadHistory();h.render();}else if(transition==='report'){h.screen().onSelectReport(report,'history');h.render();}else h.exit();return true;});
  const writes=h.writes;control(report.id);assert.equal(h.writes,writes,action+transition);assert.equal(h.late,0,action+transition);assert.deepEqual(createReportHistory(h.storage).load(),transition==='reload'?[newer,report]:[report]);if(transition==='report'){h.render();assert.deepEqual(h.screen('AnalysisReport').report,report);}h.exit();
 }
});


test('actual App pending Discard rechecks unmount and report view after confirmation before UI changes',async()=>{
 for(const transition of ['exit','back']){
  const h=fixture();h.mode('drop');const fresh=await h.analyze();const discard=h.button('Ungespeicherte Ansicht verwerfen').onClick;
  h.confirm(()=>{if(transition==='exit')h.exit();else{h.screen('AnalysisReport').onBack();h.render();}return true;});
  const writes=h.writes,bytes=h.data.get(HISTORY_KEY);discard();assert.equal(h.late,0,transition);assert.equal(h.writes,writes);assert.equal(h.data.get(HISTORY_KEY),bytes);
  if(transition==='back'){h.render();assert.ok(h.button('Offenen Bericht speichern'));h.button('Offenen Bericht anzeigen').onClick();h.render();assert.equal(h.screen('AnalysisReport').report.id,fresh.id);h.confirm(false);h.button('Ungespeicherte Ansicht verwerfen').onClick();h.render();assert.equal(h.screen('AnalysisReport').report.id,fresh.id);h.confirm(true);h.button('Ungespeicherte Ansicht verwerfen').onClick();h.render();assert.ok(h.screen());assert.equal(h.writes,writes);h.exit();}
 }
});
test('actual App confirmation-time save-only recovery invalidates old Discard and keeps confirmed report open',async()=>{
 const h=fixture();h.mode('drop');const fresh=await h.analyze();h.mode('ok');h.button('Verlauf prüfen').onClick();h.render();
 const discard=h.button('Ungespeicherte Ansicht verwerfen').onClick;h.confirm(()=>{h.button('Offenen Bericht speichern').onClick();h.render();return true;});
 const writes=h.writes;discard();h.render();assert.equal(h.screen('AnalysisReport').report.id,fresh.id);assert.equal(h.writes,writes+1);assert.equal(h.calls,1);assert.deepEqual(createReportHistory(h.storage).load().map(x=>x.id),[fresh.id,report.id]);assert.throws(()=>h.button('Ungespeicherte Ansicht verwerfen'));assert.match(h.text(),/Bericht lokal gespeichert/);h.exit();
});

test('actual App retained history selection cannot replace open report; Back and fresh explicit selection work',()=>{
 const h=fixture(),second={...report,id:'second',documentName:'Second saved report'};h.data.set(HISTORY_KEY,JSON.stringify([report,second]));h.screen().onReloadHistory();h.render();const select=h.screen().onSelectReport,writes=h.writes;select(report,'history');h.render();select(second,'history');h.render();assert.equal(h.screen('AnalysisReport').report.id,report.id);h.screen('AnalysisReport').onBack();h.render();h.screen().onSelectReport(h.screen().history[1],'history');h.render();assert.equal(h.screen('AnalysisReport').report.id,'second');assert.equal(h.writes,writes);assert.equal(h.calls,0);assert.deepEqual(createReportHistory(h.storage).load(),[report,second]);h.exit();
});
test('actual App retained selection after history reload cannot open changed same-ID report until current explicit review',()=>{
 const h=fixture(),old=h.screen().onSelectReport,changed={...report,documentName:'New observed report',executiveSummary:'New observed summary'};h.data.set(HISTORY_KEY,JSON.stringify([changed]));const writes=h.writes;h.screen().onReloadHistory();h.render();old(report,'history');h.render();assert.deepEqual(h.screen().history,[changed]);h.screen().onSelectReport(h.screen().history[0],'history');h.render();assert.equal(h.screen('AnalysisReport').report.documentName,'New observed report');assert.equal(h.screen('AnalysisReport').report.executiveSummary,'New observed summary');h.screen('AnalysisReport').onBack();h.render();assert.equal(h.writes,writes);assert.equal(h.calls,0);assert.deepEqual(createReportHistory(h.storage).load(),[changed]);h.exit();
});

test('retired demo entry cannot reopen after Back, replace a later profile or write after exit',()=>{
 for(const transition of ['back','new-profile','exit']){const h=fixture();h.screen().onLogout();h.render();h.screen('LandingPage').onStartDemo();h.render();const old=h.screen('AuthScreen').onAuthSuccess;h.screen('AuthScreen').onBack();h.render();
  if(transition==='new-profile'){h.screen('LandingPage').onStartDemo();h.render();h.screen('AuthScreen').onAuthSuccess({...profile.profile,companyName:'Current reviewed profile'});h.render();}else if(transition==='exit')h.exit();
  const before=[...h.data],writes=h.writes,late=h.late;old({...profile.profile,companyName:'Retired profile'});assert.deepEqual([...h.data],before,transition);assert.equal(h.writes,writes);assert.equal(h.late,late);if(transition!=='exit'){h.render();assert.ok(h.screen(transition==='back'?'LandingPage':'Dashboard'));h.exit();}
 }
});
test('retired pricing/entry Back callbacks cannot redirect later view or change saved demo plan; current flows remain usable',()=>{
 const h=fixture();h.screen().onLogout();h.render();const landing=h.screen('LandingPage');landing.onGoToPricing();h.render();const pricing=h.screen('PricingPage'),oldPlan=pricing.onSelectPlan,oldBack=pricing.onBack;pricing.onSelectPlan('Starter');h.render();const auth=h.screen('AuthScreen'),oldAuthBack=auth.onBack;auth.onAuthSuccess({...profile.profile,companyName:'Current profile'});h.render();const bytes=[...h.data],writes=h.writes;oldPlan('Professional');oldBack();oldAuthBack();landing.onGoToPricing();h.render();assert.deepEqual([...h.data],bytes);assert.equal(h.writes,writes);assert.ok(h.screen());assert.equal(h.screen().user.companyName,'Current profile');assert.equal(h.data.get(HISTORY_KEY),JSON.stringify([report]));h.exit();
 const fresh=fixture();fresh.screen().onLogout();fresh.render();fresh.screen('LandingPage').onGoToPricing();fresh.render();fresh.screen('PricingPage').onBack();fresh.render();fresh.screen('LandingPage').onStartDemo();fresh.render();fresh.screen('AuthScreen').onAuthSuccess(profile.profile);fresh.render();assert.ok(fresh.screen());fresh.exit();
});

test('report Back restores the current document draft without storing it in report history', () => {
 const h=fixture();
 try {
  const draft={documentName:'',customText:'Synthetic customer draft',fileData:null,showPasteArea:true};
  h.screen().onDocumentDraftChange(draft);
  const stored=h.data.get(HISTORY_KEY), writes=h.writes;
  h.screen().onSelectReport(report,'history');
  h.render();
  assert.deepEqual(h.screen('AnalysisReport').report,report);
  h.screen('AnalysisReport').onBack();
  h.render();
  assert.deepEqual(h.screen().initialDocumentDraft,draft);
  assert.equal(h.data.get(HISTORY_KEY),stored);
  assert.equal(h.writes,writes);
  assert.equal(h.calls,0);
 } finally {
  h.exit();
 }
});

test('closing a local profile discards its draft and invalidates the old draft callback', () => {
 const h=fixture();
 try {
  const old=h.screen().onDocumentDraftChange;
  const draft={documentName:'Fixture.pdf',customText:'',fileData:{base64:'ABC',mimeType:'application/pdf'},showPasteArea:false};
  old(draft);
  h.screen().onLogout();
  h.render();
  h.screen('LandingPage').onStartDemo();
  h.render();
  h.screen('AuthScreen').onAuthSuccess(profile.profile);
  h.render();
  old(draft);
  h.render();
  assert.equal(h.screen().initialDocumentDraft,null);
  assert.equal(createReportHistory(h.storage).load().length,1);
 } finally {
  h.exit();
 }
});

test('actual App distinguishes an unavailable history on startup and refresh from a confirmed empty history', () => {
 const h = fixture(undefined, 'read-denied');
 try {
  const initial = h.data.get(HISTORY_KEY);
  assert.equal(h.screen().historyReadable, false);
  assert.match(h.text(), /Verlauf konnte nicht geladen/);
  assert.equal(h.writes, 0);
  h.mode('ok');
  h.screen().onReloadHistory();
  h.render();
  assert.equal(h.screen().historyReadable, true);
  assert.deepEqual(h.screen().history, [report]);

  const prior = h.screen();
  h.mode('read-denied');
  prior.onReloadHistory();
  h.render();
  assert.equal(h.screen().historyReadable, false);
  h.confirm(() => assert.fail('Unreadable history must not show a deletion confirmation'));
  prior.onDeleteHistoryItem(report.id);
  prior.onClearHistory();
  prior.onSelectReport(report, 'history');
  h.render();
  assert.throws(() => h.screen('AnalysisReport'), /AnalysisReport/);
  assert.equal(h.data.get(HISTORY_KEY), initial);

  h.mode('ok');
  h.data.set(HISTORY_KEY, '[]');
  h.screen().onReloadHistory();
  h.render();
  assert.equal(h.screen().historyReadable, true);
  assert.deepEqual(h.screen().history, []);
  assert.equal(h.writes, 0);
  assert.equal(h.calls, 0);
 } finally { h.exit(); }
});
