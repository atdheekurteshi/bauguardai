import {test} from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {documentFormat,documentText,decodeDocument,createDocumentReader,MAX_DOCUMENT_BYTES} from '../.test-build/documentIntake.mjs';import {validateAnalysisInput} from '../.test-build/validateAnalysisInput.mjs';
const textFile=(text='Saved text')=>{const bytes=new TextEncoder().encode(text);return{file:{name:'fixture.txt',type:'text/plain',size:bytes.length},buffer:bytes.buffer};};
test('supported metadata/bounds only; Word/unknown/mismatched/empty/oversize names rejected',()=>{for(const file of [{name:'x.docx',type:'',size:2},{name:'x.txt',type:'application/pdf',size:2},{name:'x.pdf',type:'',size:0},{name:'x.pdf',type:'',size:MAX_DOCUMENT_BYTES+1},{name:'x'.repeat(501)+'.txt',type:'',size:2}])assert.throws(()=>documentFormat(file));assert.equal(documentFormat({name:'X.PDF',type:'',size:8}),'application/pdf');});
test('UTF8 text is strict, nonempty and server-length bounded',()=>{const f=textFile('Është Grüße 😀');assert.equal(decodeDocument(f.file,f.buffer).text,'Është Grüße 😀');for(const value of ['', ' ', 'x'.repeat(200001)])assert.throws(()=>documentText(value));assert.throws(()=>decodeDocument({name:'bad.txt',type:'text/plain',size:2},new Uint8Array([255,255]).buffer),/UTF-8/);});
test('PDF/images preserve exact binary bytes under supported canonical MIME and server checks',()=>{const fixtures=[['pdf','application/pdf',Buffer.from('%PDF-1.7\nfixture')],['png','image/png',Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),Buffer.alloc(40000)])],['jpg','image/jpeg',Buffer.from([255,216,255,224])],['webp','image/webp',Buffer.from('RIFFxxxxWEBPVP8 fixture')]];for(const [ext,type,bytes] of fixtures){const buffer=Uint8Array.from(bytes).buffer,value=decodeDocument({name:'fixture.'+ext,type,size:bytes.length},buffer);assert.deepEqual(Buffer.from(value.fileData.base64,'base64'),bytes);assert.equal(value.fileData.mimeType,type);assert.equal(validateAnalysisInput({fileData:value.fileData,documentName:value.documentName}),null);}});
test('signature and declared-size mismatch reject without producing ready payload',()=>{assert.throws(()=>decodeDocument({name:'bad.pdf',type:'application/pdf',size:8},new Uint8Array(8).buffer),/Dateiinhalt/);const f=textFile();assert.throws(()=>decodeDocument({...f.file,size:f.file.size+1},f.buffer),/vollständig/);});
function readers(){const made=[];return{made,create:()=>{const r={result:null,abortCount:0,onload:null,onerror:null,onabort:null,abort(){this.abortCount++;this.onabort?.();},readAsArrayBuffer(){}};made.push(r);return r;}};}
test('replacement aborts old reader and ignores captured old completion; latest only becomes ready',()=>{const f=readers(),intake=createDocumentReader(f.create),events=[],a=textFile('old'),b=textFile('new');intake.read(a.file,s=>events.push(s));const old=f.made[0],late=old.onload;intake.read(b.file,s=>events.push(s));assert.equal(old.abortCount,1);old.result=a.buffer;late();assert.equal(events.filter(s=>s.kind==='ready').length,0);f.made[1].result=b.buffer;f.made[1].onload();assert.equal(events.at(-1).value.text,'new');});
test('clear/exit detaches and aborts, suppressing late load/error then allows fresh read',()=>{const f=readers(),intake=createDocumentReader(f.create),events=[],a=textFile();intake.read(a.file,s=>events.push(s));const r=f.made[0],load=r.onload,error=r.onerror;intake.cancel();r.result=a.buffer;load();error();assert.deepEqual(events.map(s=>s.kind),['reading']);assert.equal(r.onload,null);assert.equal(r.abortCount,1);intake.read(a.file,s=>events.push(s));f.made[1].result=a.buffer;f.made[1].onload();assert.equal(events.at(-1).kind,'ready');});
test('reader errors and synchronous startup failures leave error recovery instead of ready',()=>{for(const mode of ['event','construct','read']){const f=readers(),events=[],intake=createDocumentReader(()=>{if(mode==='construct')throw Error('fixture construction');const r=f.create();if(mode==='read')r.readAsArrayBuffer=()=>{throw Error('fixture read');};return r;});intake.read(textFile().file,s=>events.push(s));if(mode==='event')f.made[0].onerror();assert.equal(events.at(-1).kind,'error');assert.ok(!events.some(s=>s.kind==='ready'));}});
test('actual Dashboard binds bounded intake/clear/manual edit/profile/tab/exit and advertises supported formats only',()=>{const ui=readFileSync('src/components/Dashboard.tsx','utf8');assert.match(ui,/createDocumentReader\(\(\)=>new FileReader\(\)\)/);assert.match(ui,/useEffect\(\(\)=>\(\)=>intake.current.cancel\(\),\[\]\)/);assert.match(ui,/intake.current.read\(file,state=>/);assert.match(ui,/maxLength=\{MAX_TEXT_CHARS\}/);assert.match(ui,/documentText\(customText\)/);assert.match(ui,/accept=".txt,.pdf,.png,.jpg,.jpeg,.webp"/);assert.ok(!ui.includes('PDF oder Word-Datei'));assert.ok(!ui.includes('reader.readAsText'));assert.match(ui,/e.currentTarget.value=''/);});

test('actual intake labels distinguish pending/active and withdraw unverified deletion claim',()=>{
 const ui = readFileSync('src/components/Dashboard.tsx', 'utf8');
 assert.match(ui, /role="status"[^>]*>Datei wird gelesen: \{pendingFileName\}/);
 assert.match(ui, />Aktives Dokument</);
 assert.match(ui, /automatische Löschung ist nicht bestätigt/);
 assert.ok(!ui.includes('werden nach der Prüfung gelöscht'));
 assert.match(ui, /aria-label="Dokument auswählen"/);
 assert.match(ui, /e.key==='Enter'\|\|e.key===' '/);
});

test('generic picker metadata accepts supported TXT, PDF and image bytes under canonical MIME', () => {
 const generic = 'application/octet-stream';
 const f = textFile('Është ein Prüftext');
 assert.equal(decodeDocument({...f.file,type:generic}, f.buffer).text, 'Është ein Prüftext');

 const samples = [
  ['pdf', 'application/pdf', Buffer.from('%PDF-1.7\nfixture')],
  ['png', 'image/png', Buffer.from([137,80,78,71,13,10,26,10])],
  ['jpeg', 'image/jpeg', Buffer.from([255,216,255,224])],
  ['webp', 'image/webp', Buffer.from('RIFFxxxxWEBPVP8 fixture')],
 ];
 for (const [extension, mime, bytes] of samples) {
  const file = {name:'fixture.'+extension,type:generic,size:bytes.length};
  const decoded = decodeDocument(file, Uint8Array.from(bytes).buffer);
  assert.equal(decoded.fileData.mimeType, mime);
  assert.deepEqual(Buffer.from(decoded.fileData.base64,'base64'), bytes);
  assert.equal(validateAnalysisInput({fileData:decoded.fileData,documentName:decoded.documentName}), null);
 }
});

test('generic picker metadata still requires a supported extension and validated contents', () => {
 const generic = 'application/octet-stream';
 for (const name of ['fixture.docx','fixture','fixture.constructor','fixture.__proto__']) {
  for (const type of ['',generic]) assert.throws(() => documentFormat({name,type,size:8}));
 }
 assert.throws(() => decodeDocument({name:'invalid.pdf',type:generic,size:8},new Uint8Array(8).buffer), /Dateiinhalt/);
 assert.throws(() => decodeDocument({name:'invalid.txt',type:generic,size:1},new Uint8Array([255]).buffer), /UTF-8/);
 assert.throws(() => documentFormat({name:'fixture.pdf',type:'image/png',size:8}));
 assert.throws(() => documentFormat({name:'fixture.pdf',type:generic,size:MAX_DOCUMENT_BYTES+1}));
});


test('a stalled document reader times out once and late results cannot replace a fresh selection',t=>{
 t.mock.timers.enable({apis:['setTimeout']});
 const fixture=readers(),intake=createDocumentReader(fixture.create),events=[];
 const original=textFile('Previously accepted'),replacement=textFile('Stalled file'),fresh=textFile('Fresh explicit retry');
 const record=state=>events.push(state);
 intake.read(original.file,record);
 fixture.made[0].result=original.buffer;
 fixture.made[0].onload();
 const saved=events.at(-1);
 intake.read(replacement.file,record);
 const stalled=fixture.made[1],lateLoad=stalled.onload,lateError=stalled.onerror;
 t.mock.timers.tick(14_999);
 assert.equal(events.at(-1).kind,'reading');
 t.mock.timers.tick(1);
 assert.deepEqual(events.at(-1),{kind:'error',message:'Das Lesen der Datei hat zu lange gedauert. Bitte wähle sie erneut.'});
 assert.equal(stalled.abortCount,1);
 assert.equal(stalled.onload,null);
 assert.deepEqual(events.filter(event=>event.kind==='ready'),[saved]);
 intake.read(fresh.file,record);
 stalled.result=replacement.buffer;
 lateLoad();
 lateError();
 assert.equal(events.at(-1).kind,'reading');
 const current=fixture.made[2];
 current.result=fresh.buffer;
 current.onload();
 t.mock.timers.tick(15_000);
 assert.equal(events.at(-1).value.text,'Fresh explicit retry');
 assert.equal(events.filter(event=>event.kind==='error').length,1);
 assert.equal(current.abortCount,0);
});

test('cancelling and replacing a read clears the old deadline independently of the next attempt',t=>{
 t.mock.timers.enable({apis:['setTimeout']});
 const fixture=readers(),intake=createDocumentReader(fixture.create),events=[];
 const record=state=>events.push(state);
 intake.read(textFile().file,record);
 t.mock.timers.tick(10_000);
 intake.cancel();
 intake.read(textFile('Retry').file,record);
 t.mock.timers.tick(5_000);
 assert.equal(events.at(-1).kind,'reading');
 assert.deepEqual(fixture.made.map(reader=>reader.abortCount),[1,0]);
 t.mock.timers.tick(10_000);
 assert.equal(events.at(-1).kind,'error');
 assert.deepEqual(fixture.made.map(reader=>reader.abortCount),[1,1]);
});
