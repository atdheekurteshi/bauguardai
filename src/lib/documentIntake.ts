export const MAX_DOCUMENT_BYTES=10*1024*1024,MAX_TEXT_CHARS=200000;
const documentTypes = new Map([
 ['txt', 'text/plain'],
 ['pdf', 'application/pdf'],
 ['png', 'image/png'],
 ['jpg', 'image/jpeg'],
 ['jpeg', 'image/jpeg'],
 ['webp', 'image/webp'],
]);
export function documentText(text:string){if(!text.trim()||text.length>MAX_TEXT_CHARS)throw Error('Bitte nichtleeren Text mit höchstens 200.000 Zeichen verwenden.');return text;}
export function documentFormat(file:{name:string;type:string;size:number}){
 const ext=file.name.toLowerCase().split('.').pop()||'';
 const mime = documentTypes.get(ext);
 const unspecifiedType = !file.type || file.type === 'application/octet-stream';
 if (!mime || !file.name.trim() || file.name.length > 500 || (!unspecifiedType && file.type !== mime)) {
  throw Error('Bitte TXT (UTF-8), PDF, PNG, JPEG oder WebP wählen. Word-Dateien werden nicht unterstützt.');
 }
 if(!Number.isSafeInteger(file.size)||file.size<=0||file.size>MAX_DOCUMENT_BYTES||(mime==='text/plain'&&file.size>MAX_TEXT_CHARS*4))throw Error('Datei ist leer oder zu groß: maximal 10 MiB; TXT höchstens 200.000 Zeichen.');return mime;
}
export function decodeDocument(file:{name:string;type:string;size:number},buffer:ArrayBuffer){
 const mime=documentFormat(file),bytes=new Uint8Array(buffer);if(bytes.length!==file.size)throw Error('Datei konnte nicht vollständig gelesen werden. Bitte erneut wählen.');
 if(mime==='text/plain'){let text:string;try{text=new TextDecoder('utf-8',{fatal:true}).decode(bytes);}catch{throw Error('TXT muss gültigen UTF-8-Text enthalten.');}return{documentName:file.name,text:documentText(text),fileData:null};}
 const tag=(start:number,end:number)=>String.fromCharCode(...bytes.subarray(start,end));
 const valid=mime==='application/pdf'?/^%PDF-(?:1\.[0-7]|2\.0)/.test(tag(0,8)):mime==='image/png'?[137,80,78,71,13,10,26,10].every((x,i)=>bytes[i]===x):mime==='image/jpeg'?bytes[0]===255&&bytes[1]===216&&bytes[2]===255:bytes.length>=16&&tag(0,4)==='RIFF'&&tag(8,12)==='WEBP'&&['VP8 ','VP8L','VP8X'].includes(tag(12,16));
 if(!valid)throw Error('Dateiformat und Dateiinhalt stimmen nicht überein.');
 let raw='';for(let i=0;i<bytes.length;i+=16384)raw+=String.fromCharCode(...bytes.subarray(i,i+16384));
 return{documentName:file.name,text:'Datei geladen. Die Analyse wurde noch nicht gestartet.',fileData:{base64:btoa(raw),mimeType:mime}};
}
type Loaded=ReturnType<typeof decodeDocument>;
export type DocumentReadState={kind:'reading';name:string}|{kind:'ready';value:Loaded}|{kind:'error';message:string};
const DOCUMENT_READ_DEADLINE_MS=15_000;
type DocumentReadAttempt={reader:FileReader;timer?:ReturnType<typeof setTimeout>};

export function createDocumentReader(makeReader:()=>FileReader){
 let active:DocumentReadAttempt|undefined;
 function release(attempt:DocumentReadAttempt){
  if(active!==attempt)return false;
  active=undefined;
  clearTimeout(attempt.timer);
  attempt.reader.onload=null;
  attempt.reader.onerror=null;
  attempt.reader.onabort=null;
  return true;
 }
 function stop(attempt:DocumentReadAttempt){
  if(!release(attempt))return false;
  try{attempt.reader.abort();}catch{/* The callbacks already lost ownership. */}
  return true;
 }
 const cancel=()=>{if(active)stop(active);};
 return {cancel,read(file:File,publish:(state:DocumentReadState)=>void){
  cancel();
  let reader:FileReader;
  try{
   documentFormat(file);
   reader=makeReader();
  }catch(error){
   publish({kind:'error',message:(error as Error).message});
   return;
  }

  const attempt:DocumentReadAttempt={reader};
  active=attempt;
  reader.onload=()=>{
   if(!release(attempt))return;
   try{
    if(!(reader.result instanceof ArrayBuffer))throw Error('Datei konnte nicht gelesen werden.');
    publish({kind:'ready',value:decodeDocument(file,reader.result)});
   }catch(error){publish({kind:'error',message:(error as Error).message});}
  };
  reader.onerror=reader.onabort=()=>{
   if(release(attempt))publish({kind:'error',message:'Datei konnte nicht gelesen werden. Bitte erneut wählen.'});
  };
  attempt.timer=setTimeout(()=>{
   if(stop(attempt))publish({kind:'error',message:'Das Lesen der Datei hat zu lange gedauert. Bitte wähle sie erneut.'});
  },DOCUMENT_READ_DEADLINE_MS);

  publish({kind:'reading',name:file.name});
  if(active!==attempt)return;
  try{reader.readAsArrayBuffer(file);}
  catch(error){if(stop(attempt))publish({kind:'error',message:(error as Error).message});}
 }};
}
