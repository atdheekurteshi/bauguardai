import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createRequire} from 'node:module';
import {resolve} from 'node:path';
import {once} from 'node:events';
import {readFileSync} from 'node:fs';
import {validateAnalysisRequest} from '../.test-build/validateAnalysisRequest.mjs';
const require=createRequire(process.env.BAUGUARD_TEST_DEPS_ROOT
  ? resolve(process.env.BAUGUARD_TEST_DEPS_ROOT,'package.json') : new URL('../package.json',import.meta.url));
const express=require('express');

test('production route registers the validated HTTP boundary',()=>{
  const source=readFileSync(new URL('../server.ts',import.meta.url),'utf8');
  assert.match(source,/app\.post\("\/api\/analyze", validateAnalysisRequest, async/);
});

test('invalid HTTP payloads stop before downstream analysis; valid requests pass once',{timeout:8000},async()=>{
  const app=express();let downstream=0;
  app.use(express.json({limit:'20mb'}));
  app.post('/api/analyze',validateAnalysisRequest,(_req,res)=>{downstream++;res.json({accepted:true});});
  app.use((error,_req,res,_next)=>res.status(error.status || 500).json({error:'Request rejected'}));
  const server=app.listen(0,'127.0.0.1');await once(server,'listening');
  const url=`http://127.0.0.1:${server.address().port}/api/analyze`;
  const send=body=>fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(2000)});
  try{
    for(const body of [{},[],{documentText:' '},{documentText:'valid',fileData:{base64:'dGVzdA==',mimeType:'application/pdf'}},
      {fileData:{base64:'data:image/png;base64,JVBERi0xLjc=',mimeType:'application/pdf'}},{documentText:'x'.repeat(200001)}]){
      const response=await send(body);assert.equal(response.status,400);assert.equal(typeof(await response.json()).error,'string');assert.equal(downstream,0);
    }
    const badJson=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:'{bad',signal:AbortSignal.timeout(2000)});
    assert.equal(badJson.status,400);await badJson.text();assert.equal(downstream,0);
    for(const body of [{documentText:'Angebot'}, {fileData:{base64:Buffer.from('%PDF-1.7\nfixture').toString('base64'),mimeType:'application/pdf'}}]){
      const before=downstream;const response=await send(body);assert.equal(response.status,200);assert.deepEqual(await response.json(),{accepted:true});assert.equal(downstream,before+1);
    }
  }finally{server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}
});
