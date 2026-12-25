import {validateReport} from './reportHistory';
import type {AnalysisResult} from '../types';
import {serviceMessage} from './serviceMessage';
/** The service gave a specific reason that the person can act on. */
export class AnalysisRefused extends Error{constructor(message:string){super(message);this.name='AnalysisRefused';}}
export class AnalysisCancelled extends Error{constructor(){super('Analyse wurde abgebrochen.');this.name='AnalysisCancelled';}}
export const ANALYSIS_DEADLINE_MS=90_000;
export class AnalysisTimeout extends Error{constructor(){super('Die Analyse dauert zu lange. Deine Eingabe bleibt erhalten. Bitte bewusst erneut versuchen. Bereits gestartete Verarbeitung kann weiterlaufen.');this.name='AnalysisTimeout';}}
export function createAnalysisRunner(transport:typeof fetch,onBusy:(busy:boolean)=>void=()=>{},metadata={id:()=>crypto.randomUUID(),now:()=>new Date().toISOString()}){
 let active:AbortController|null=null;
 const invalidate=()=>{const old=active;active=null;old?.abort();onBusy(false);};
 return {invalidate,isBusy:()=>active!==null,
  captureCancel(){const owner=active;return()=>{if(!owner||active!==owner)return false;invalidate();return true;};},
  async run(payload:{documentName?:string;documentType:string;companyType:string;viennaDistrict:string;[key:string]:unknown},commit:(report:AnalysisResult)=>void){
   if(active)throw Error('Eine Analyse läuft bereits. Bitte kurz warten.');
   const controller=new AbortController();active=controller;onBusy(true);
   const check=()=>{if(active!==controller||controller.signal.aborted)throw new AnalysisCancelled();};
   let timer:ReturnType<typeof setTimeout>|undefined,timedOut=false;let onAbort=()=>{};
   const aborted=new Promise<never>((_,reject)=>{onAbort=()=>reject(new AnalysisCancelled());controller.signal.addEventListener('abort',onAbort,{once:true});});
   const deadline=new Promise<never>((_,reject)=>{timer=setTimeout(()=>{timedOut=true;reject(new AnalysisTimeout());},ANALYSIS_DEADLINE_MS);});
   try{
    const read=async()=>{const response=await transport('/api/analyze',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload),signal:controller.signal});check();
    if(!response.ok){const reason=await serviceMessage(response);check();if(reason)throw new AnalysisRefused(reason);throw Error('Die Analyse ist derzeit nicht verfügbar. Deine Eingabe bleibt erhalten. Bitte später erneut versuchen.');}
    const data=await response.json();check();return data;};
    const data=await Promise.race([read(),deadline,aborted]);check();
    const report=validateReport({...data,id:metadata.id(),createdAt:metadata.now(),documentName:payload.documentName||'Analyseprotokoll.txt',documentType:payload.documentType,companyType:payload.companyType,viennaDistrict:payload.viennaDistrict});
    check();commit(report);return report;
   }catch(error){check();if(error instanceof AnalysisTimeout||error instanceof AnalysisRefused||error instanceof Error&&error.message.startsWith('Die Analyse ist'))throw error;throw Error('Die Analyse konnte nicht übernommen werden. Deine Eingabe bleibt erhalten. Bitte erneut versuchen.');}
   finally{clearTimeout(timer);controller.signal.removeEventListener('abort',onAbort);if(active===controller){active=null;onBusy(false);}if(timedOut)controller.abort();}
  }
 };
}
