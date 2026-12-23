import {test} from 'node:test';import assert from 'node:assert/strict';
import {createDemoSession,DEMO_SESSION_KEY} from '../.test-build/demoSession.mjs';
import {createReportHistory,HISTORY_KEY} from '../.test-build/reportHistory.mjs';
import {report} from './fixtures/report.mjs';
const profile={email:'local-demo@invalid.example',companyName:'Fixture',companyType:'Baumeister',subscriptionPlan:'Free'};
function fixture(){const data=new Map([['other.app','keep']]);return{data,getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)};}
test('marked legacy loads read-only; save uses dedicated namespace and close tombstone prevents resurrection',()=>{
 const s=fixture(),legacy=JSON.stringify({...profile,sessionKind:'local-demo',isAdmin:true});s.data.set('userSession',legacy);const a=createDemoSession(s);assert.deepEqual(a.load(),profile);assert.equal(s.getItem(DEMO_SESSION_KEY),null);assert.equal(a.save({...profile,subscriptionPlan:'Starter'}).subscriptionPlan,'Starter');assert.equal(s.getItem('userSession'),legacy);a.close();assert.equal(s.getItem(DEMO_SESSION_KEY),'null');assert.equal(s.getItem('userSession'),legacy);assert.equal(createDemoSession(s).load(),null);assert.equal(s.getItem('other.app'),'keep');
});
test('unmarked legacy is not authentication, malformed canonical never falls back, explicit close can recover known corrupt bytes',()=>{
 const s=fixture();s.data.set('userSession',JSON.stringify({...profile,isAdmin:true}));const a=createDemoSession(s);assert.equal(a.load(),null);s.data.set(DEMO_SESSION_KEY,'broken');assert.throws(()=>a.load());assert.throws(()=>a.save(profile));a.close();assert.equal(createDemoSession(s).load(),null);assert.ok(s.getItem('userSession').includes('isAdmin'));
});
test('silent profile creation/plan change/close cannot claim success; explicit check/retry recovers',()=>{
 for(const action of ['create','plan','close']){const s=fixture(),a=createDemoSession(s);a.load();if(action!=='create')a.save(profile);const b=createDemoSession({...s,setItem(){}});b.load();assert.throws(()=>action==='close'?b.close():b.save({...profile,subscriptionPlan:'Professional'}));assert.equal(createDemoSession(s).load()?.subscriptionPlan,action==='create'?undefined:'Free');const c=createDemoSession(s);c.load();if(action==='close')c.close();else c.save(profile);assert.deepEqual(createDemoSession(s).load(),action==='close'?null:profile);}
});
test('lost acknowledgement reconciles via explicit load; unknown close failure can leave persisted profile',()=>{
 const s=fixture(),a=createDemoSession(s);a.load();a.save(profile);const b=createDemoSession({...s,setItem(k,v){s.setItem(k,v);throw Error('lost');}});b.load();assert.throws(()=>b.close());assert.equal(b.load(),null);assert.equal(s.getItem(DEMO_SESSION_KEY),'null');const c=createDemoSession({...s,setItem(){throw Error('denied');}});c.load();assert.throws(()=>c.save(profile));assert.equal(createDemoSession(s).load(),null);
});
test('stale profile/legacy change cannot be overwritten by another demo plan or close',()=>{
 const s=fixture(),a=createDemoSession(s),b=createDemoSession(s);a.load();b.load();a.save(profile);assert.throws(()=>b.save({...profile,subscriptionPlan:'Starter'}));assert.throws(()=>b.close());assert.deepEqual(createDemoSession(s).load(),profile);const t=fixture();t.data.set('userSession',JSON.stringify({...profile,sessionKind:'local-demo'}));const c=createDemoSession(t);c.load();t.data.set('userSession','changed');assert.throws(()=>c.close());assert.equal(t.getItem(DEMO_SESSION_KEY),null);
});
test('bounded allowlisted profiles cannot fabricate account claims; read denial and changed readback block mutation',()=>{
 const s=fixture(),a=createDemoSession(s);a.load();assert.deepEqual(a.save({...profile,isAdmin:true,password:'not copied'}),profile);assert.ok(!s.getItem(DEMO_SESSION_KEY).includes('isAdmin'));for(const bad of [{...profile,companyName:' '},{...profile,companyName:'x'.repeat(81)},{...profile,subscriptionPlan:'Paid'},{...profile,email:'x'.repeat(255)}])assert.throws(()=>a.save(bad));const b=createDemoSession({getItem(){throw Error('denied');},setItem(){assert.fail();}});assert.throws(()=>b.load());assert.throws(()=>b.close());const c=createDemoSession({...s,setItem(k,v){s.setItem(k,JSON.stringify(null));}});c.load();assert.throws(()=>c.save(profile));assert.equal(c.load(),null);
});
test('silent report save/delete/clear requires exact readback and leaves earlier saved report available',()=>{
 const s=fixture(),a=createReportHistory(s);a.load();a.save([report]);const b=createReportHistory({...s,setItem(){}});b.load();assert.throws(()=>b.save([]),/bestätigt/);assert.throws(()=>b.save([]),/neu laden/);assert.deepEqual(b.load(),[report]);assert.throws(()=>b.save([{...report,executiveSummary:'Unconfirmed'}]));assert.equal(createReportHistory(s).load()[0].executiveSummary,report.executiveSummary);assert.equal(s.getItem('other.app'),'keep');
});
test('report readback denial/changed record/lost acknowledgement blocks success, reload reconciles bytes',()=>{
 for(const mode of ['denied','changed','lost']){const s=fixture();let denied=false;const a=createReportHistory({getItem(k){if(denied)throw Error('denied');return s.getItem(k);},setItem(k,v){s.setItem(k,mode==='changed'?'[]':v);if(mode==='denied')denied=true;if(mode==='lost')throw Error('lost');}});a.load();assert.throws(()=>a.save([report]));assert.throws(()=>a.save([]));denied=false;assert.deepEqual(a.load(),mode==='changed'?[]:[report]);}
});
