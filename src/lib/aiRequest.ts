import type {ClauseOptimizerResult,PriceBenchmarkResult,GeneratedLetterResult} from '../types';
import {serviceMessage} from './serviceMessage';
const invalid = () => new Error('Die KI-Antwort ist unvollständig. Es wurde kein Ergebnis übernommen. Bitte erneut versuchen.');
function fields(v: unknown, keys: string[]): Record<string,any> {
 if(!v || typeof v!=='object' || Array.isArray(v))throw invalid();
 for(const k of keys)if(typeof v[k]!=='string' || !v[k].trim() || v[k].length>200_000)throw invalid();
 return v;
}
function texts(v: unknown){if(!Array.isArray(v) || v.length>1000 || v.some(x=>typeof x!=='string' || x.length>200_000))throw invalid();}
export function clauseResult(v: unknown): ClauseOptimizerResult {
 const r=fields(v,['originalText','optimizedClause','austrianNormReference','financialProtectionScore']);texts(r.keyImprovements);
 if(!['Hoch','Mittel','Sehr Hoch'].includes(r.financialProtectionScore))throw invalid();return r as ClauseOptimizerResult;
}
export function priceResult(v: unknown): PriceBenchmarkResult {
 const r=fields(v,['positionName','unit','priceRange','austrianNormNotes','estimatorAdvice']);
 if(typeof r.recommendedUnitPrice!=='number' || !Number.isFinite(r.recommendedUnitPrice) || r.recommendedUnitPrice<0)throw invalid();
 if(!r.costBreakdown || typeof r.costBreakdown!=='object')throw invalid();
 for(const k of ['laborPercent','materialPercent','machineryPercent','deponieMunicipalPercent']) {
  const n=r.costBreakdown[k];if(typeof n!=='number' || !Number.isFinite(n) || n<0 || n>100)throw invalid();
 }
 return r as PriceBenchmarkResult;
}
export function letterResult(v: unknown): GeneratedLetterResult {
 const r=fields(v,['letterTitle','subject','salutation','closing']);texts(r.bodyParagraphs);texts(r.normParagraphs);
 if(!r.bodyParagraphs.length)throw invalid();return r as GeneratedLetterResult;
}
export function chatResult(v: unknown): {replyText:string} {return fields(v,['replyText']) as {replyText:string};}
export async function requestAi<T>(url:string,payload:unknown,validate:(v:unknown)=>T,transport:typeof fetch=fetch,signal?:AbortSignal):Promise<T> {
 const controller=new AbortController();
 const cancelled=()=>new Error('Anfrage wurde beendet. Deine Eingabe bleibt erhalten.');
 let timer:ReturnType<typeof setTimeout>|undefined;
 let stop:(error:Error)=>void=()=>{};
 const interrupted=new Promise<never>((_,reject)=>{stop=reject;});
 const abort=()=>{stop(cancelled());controller.abort();};
 if(signal?.aborted)abort();else signal?.addEventListener('abort',abort,{once:true});
 timer=setTimeout(()=>{
  stop(new Error('Die Anfrage dauert zu lange. Deine Eingabe und das vorige Ergebnis bleiben erhalten. Bitte bewusst erneut versuchen. Bereits gestartete Verarbeitung kann weiterlaufen.'));
  controller.abort();
 },60_000);
 const check=()=>{if(controller.signal.aborted)throw cancelled();};
 try {
  const read=async()=>{
   check();
   let response:Response;
   try{response=await transport(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload),signal:controller.signal});}
   catch{throw new Error('Keine Verbindung zum KI-Dienst. Deine Eingabe bleibt erhalten. Bitte später erneut versuchen.');}
   check();
   if(!response.ok)throw new Error(await serviceMessage(response)??'Der KI-Dienst konnte kein Ergebnis erstellen. Deine Eingabe bleibt erhalten. Bitte später erneut versuchen.');
   let data:unknown;try{data=await response.json();}catch{throw invalid();}
   check();return validate(data);
  };
  return await Promise.race([interrupted,read()]);
 }finally{clearTimeout(timer);signal?.removeEventListener('abort',abort);}
}
