import {test} from 'node:test';
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {requestAi,clauseResult,priceResult,letterResult,chatResult} from '../.test-build/aiRequest.mjs';
import {report} from './fixtures/report.mjs';
process.env.NODE_ENV='test';process.env.GEMINI_API_KEY='';
process.env.BAUGUARD_AI_ENABLED='true';process.env.BAUGUARD_AI_USER_DAILY_LIMIT='20';process.env.BAUGUARD_AI_GLOBAL_DAILY_LIMIT='1000';
const {createApp}=await import('../.test-build/ai-server.mjs');
const app=createApp({reserveUsage:async()=>true,verifyIdentity:async token=>{if(token!=='fixture-valid')throw Error();return{uid:'fixture-owner'};}});
const clause={originalText:'Fixture input',optimizedClause:'Fixture optimized',austrianNormReference:'Unreviewed fixture',keyImprovements:['Fixture improvement'],financialProtectionScore:'Mittel'};
const price={positionName:'Fixture',recommendedUnitPrice:1,unit:'unit',priceRange:'Fixture range',costBreakdown:{laborPercent:25,materialPercent:25,machineryPercent:25,deponieMunicipalPercent:25},austrianNormNotes:'Fixture note',estimatorAdvice:'Fixture only'};
const letter={letterTitle:'Fixture',subject:'Fixture subject',salutation:'Hello',bodyParagraphs:['Fixture body'],normParagraphs:[],closing:'Regards'};
const chat={replyText:'Fixture answer'};
const routes=[['/api/analyze',{documentText:'Fixture text'},report],['/api/voice-chat',{history:[{role:'user',text:'Fixture question'}]},chat],['/api/ai/optimize-clause',{clauseText:'Fixture clause'},clause],['/api/ai/benchmark-pricing',{positionName:'Fixture'},price],['/api/ai/generate-letter',{letterType:'Fixture'},letter]];
async function withServer(fn){const server=app.listen(0,'127.0.0.1');await once(server,'listening');try{await fn(`http://127.0.0.1:${server.address().port}`);}finally{server.closeAllConnections();await new Promise(r=>server.close(r));}}
const send=(base,path,body)=>fetch(base+path,{method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer fixture-valid'},body:JSON.stringify(body)});
test('all five production routes: missing configuration returns503 before any provider call',async()=>{
 process.env.GEMINI_API_KEY='';globalThis.__bauProviderCalls=0;
 await withServer(async base=>{for(const [path,body] of routes){const response=await send(base,path,body);assert.equal(response.status,503,path);const data=await response.json();assert.equal(data.code,'AI_UNAVAILABLE');assert.equal(data.replyText,undefined);assert.equal(data.executiveSummary,undefined);}});assert.equal(globalThis.__bauProviderCalls,0);
});
test('all five routes: provider error returns503 without canned content, raw details or automatic cascade',async()=>{
 process.env.GEMINI_API_KEY='local-stub-only';globalThis.__bauProviderMode='error';globalThis.__bauProviderCalls=0;
 await withServer(async base=>{for(const [path,body] of routes){const response=await send(base,path,body);assert.equal(response.status,503);const text=await response.text();assert.ok(!text.includes('sensitive-provider-detail'));assert.ok(!text.includes('optimizedClause'));assert.ok(!text.includes('recommendedUnitPrice'));}});assert.equal(globalThis.__bauProviderCalls,5);
});
test('all five routes: malformed provider JSON fails with503',async()=>{
 globalThis.__bauProviderMode='malformed';await withServer(async base=>{for(const [path,body] of routes)assert.equal((await send(base,path,body)).status,503,path);});
});
test('all five routes: successful local fixture survives failure/retry without substitution',async()=>{
 globalThis.__bauProviderMode='success';await withServer(async base=>{for(const [path,body,result] of routes){globalThis.__bauProviderResult=result;const response=await send(base,path,body);assert.equal(response.status,200,path);assert.deepEqual(await response.json(),result);}});
});
test('client helper accepts validated clause/pricing/letter/chat results exactly once',async()=>{
 for(const [value,validate] of [[clause,clauseResult],[price,priceResult],[letter,letterResult],[chat,chatResult]]){let calls=0;const actual=await requestAi('/fixture',{text:'keep'},validate,async()=>{calls++;return Response.json(value);});assert.deepEqual(actual,value);assert.equal(calls,1);}
});
test('client rejects HTTP errors, nonJSON and network failures without retrying or producing content',async()=>{
 for(const transport of [async()=>new Response('',{status:429}),async()=>new Response('',{status:503}),async()=>new Response('<html>unavailable</html>'),async()=>{throw Error('network');}]){let calls=0;await assert.rejects(requestAi('/fixture',{text:'unchanged'},clauseResult,(...args)=>{calls++;return transport(...args);}));assert.equal(calls,1);}
});
test('client validates all optional tool schemas before accepting any result',()=>{
 for(const [value,validate] of [[{},clauseResult],[{...clause,keyImprovements:null},clauseResult],[{...clause,financialProtectionScore:'guaranteed'},clauseResult],[{...price,recommendedUnitPrice:NaN},priceResult],[{...price,costBreakdown:{laborPercent:200}},priceResult],[{...letter,bodyParagraphs:[]},letterResult],[{...letter,normParagraphs:[1]},letterResult],[{replyText:''},chatResult],[[],chatResult]])assert.throws(()=>validate(value));
});
test('explicit client retry recovers after failure; payload is not mutated',async()=>{
 const payload={clauseText:'Keep exact input'},initial=structuredClone(payload);await assert.rejects(requestAi('/fixture',payload,clauseResult,async()=>new Response('',{status:503})));assert.deepEqual(payload,initial);assert.deepEqual(await requestAi('/fixture',payload,clauseResult,async()=>Response.json(clause)),clause);
});
