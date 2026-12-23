import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {once} from 'node:events';
import {createReportHistory,validateReport,reportText,HISTORY_KEY} from '../.test-build/reportHistory.mjs';
import {report} from './fixtures/report.mjs';
const copy=()=>structuredClone(report);
function storage(seed={}){const data=new Map(Object.entries(seed));return{data,getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)};}
test('local HTTP fixture → validated report → persist → reload → complete Unicode export',async()=>{
 const server=createServer((req,res)=>{res.setHeader('Content-Type','application/json');res.end(JSON.stringify(report));});server.listen(0,'127.0.0.1');await once(server,'listening');
 try{const data=validateReport(await fetch(`http://127.0.0.1:${server.address().port}`).then(r=>r.json()));const s=storage(),store=createReportHistory(s);assert.deepEqual(store.load(),[]);store.save([data]);const restored=createReportHistory(s).load()[0];assert.deepEqual(restored,report);const text=reportText(restored);for(const phrase of ['Prüfung.pdf','Position Ä','Fixture cost.','Fixture risk','Missing fixture','Underpriced fixture','Hidden fixture','Fixture question?','Fixture recommendation','Alternative fixture','Fixture reason','Gesamtsumme: 100','Fixture letter','Fixture bullet','Grüße'])assert.ok(text.includes(phrase),phrase);}
 finally{server.closeAllConnections();await new Promise(r=>server.close(r));}
});
test('empty history never invents demo data or writes on load',()=>{const s=storage(),store=createReportHistory(s);assert.deepEqual(store.load(),[]);assert.equal(s.getItem(HISTORY_KEY),null);});
test('corrupt or wrong-schema history preserves original bytes and blocks writes',()=>{
 for(const raw of ['{broken','{}','[null]',JSON.stringify([{id:'broken'}]),JSON.stringify([report,report])]){const s=storage({[HISTORY_KEY]:raw}),store=createReportHistory(s);assert.throws(()=>store.load());assert.throws(()=>store.save([]));assert.equal(s.getItem(HISTORY_KEY),raw);}
});
test('failed read can recover without erasing history',()=>{const s=storage({[HISTORY_KEY]:JSON.stringify([report])});let fail=true;const store=createReportHistory({...s,getItem:k=>{if(fail)throw Error('denied');return s.getItem(k);}});assert.throws(()=>store.load());assert.throws(()=>store.save([]));fail=false;assert.deepEqual(store.load(),[report]);});
test('failed save leaves previous record unchanged and requires reload',()=>{const s=storage({[HISTORY_KEY]:JSON.stringify([report])});let fail=true;const store=createReportHistory({...s,setItem:(k,v)=>{if(fail)throw Error('quota');s.setItem(k,v);}});store.load();assert.throws(()=>store.save([]));assert.deepEqual(createReportHistory(s).load(),[report]);fail=false;assert.throws(()=>store.save([]));store.load();store.save([]);assert.deepEqual(createReportHistory(s).load(),[]);});
test('lost write acknowledgment reconciles by load',()=>{const s=storage(),store=createReportHistory({...s,setItem:(k,v)=>{s.setItem(k,v);throw Error('ack lost');}});store.load();assert.throws(()=>store.save([report]));assert.throws(()=>store.save([]));assert.deepEqual(store.load(),[report]);});
test('stale tab cannot overwrite observed newer history',()=>{const s=storage(),a=createReportHistory(s),b=createReportHistory(s);a.load();b.load();a.save([report]);assert.throws(()=>b.save([]));assert.deepEqual(b.load(),[report]);});
test('deleting one record and clearing history preserve unrelated local data',()=>{const s=storage({unrelated:'keep'}),store=createReportHistory(s);store.load();const second={...report,id:'second'};store.save([report,second]);store.save(store.load().filter(r=>r.id!=='fixture-report'));assert.deepEqual(createReportHistory(s).load(),[second]);store.save([]);assert.deepEqual(store.load(),[]);assert.equal(s.getItem('unrelated'),'keep');});
test('invalid nested fields, nonfinite numbers, wrong risk and bad date reject before render/export',()=>{
 for(const mutate of [r=>r.costBreakdown=null,r=>r.costBreakdown[0].amount=NaN,r=>r.costBreakdown[0].percentage=101,r=>r.contractualRisks[0].severity='Critical',r=>r.missingPositions=[null],r=>r.recommendations=[3],r=>r.alternativeOffer.items[0].isCorrection='yes',r=>r.clarificationLetter.bullets=null,r=>r.createdAt='yesterday',r=>r.executiveSummary=' ']){const r=copy();mutate(r);assert.throws(()=>validateReport(r));assert.throws(()=>reportText(r));}
});
test('minimal valid report accepts empty sections and absent optional blocks',()=>{const r=copy();for(const k of ['costBreakdown','contractualRisks','missingPositions','underpricedPositions','hiddenCosts','questionsBeforeSigning','recommendations'])r[k]=[];delete r.alternativeOffer;delete r.clarificationLetter;assert.deepEqual(validateReport(r),r);assert.ok(reportText(r).includes('Fixture summary'));});
