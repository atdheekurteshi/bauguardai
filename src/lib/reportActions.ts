import type {AnalysisResult} from '../types';
import {reportText} from './reportHistory';
export function createReportClipboardGate(){let busy=false;return{acquire(){if(busy)return false;busy=true;return true;},release(){busy=false;}};}
const COPY_UNCONFIRMED = 'Kopieren wurde nicht bestätigt. Bitte erneut versuchen oder den Bericht als TXT sichern.';

export function createReportCopies(
 write: (text: string) => Promise<void>,
 copied: (id: string | null) => void,
 error: (message: string | null) => void,
 later: (callback: () => void) => unknown,
 gate = createReportClipboardGate(),
 pending: (value: boolean) => void = () => {},
 acknowledgementMs = 10_000,
) {
 let generation = 0;
 return {
  async copy(text: string, id: string) {
   if (typeof text !== 'string' || !text.trim()) {
    error('Kein Text zum Kopieren vorhanden.');
    return false;
   }
   if (!gate.acquire()) {
    error('Ein früherer Kopiervorgang läuft noch. Bitte warten und dann erneut versuchen oder den Bericht als TXT sichern.');
    return false;
   }
   const ticket = ++generation;
   copied(null);
   error(null);
   pending(true);

   // A clipboard write cannot be withdrawn. Hold the shared reservation until it settles.
   const writing = (async () => {
    try {
     await write(text);
    } finally {
     gate.release();
    }
   })();
   let timer: ReturnType<typeof setTimeout> | undefined;
   const deadline = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(Error(COPY_UNCONFIRMED)), acknowledgementMs);
   });
   try {
    await Promise.race([writing, deadline]);
    if (ticket !== generation) return false;
    copied(id);
    try { later(() => { if (ticket === generation) copied(null); }); } catch {}
    return true;
   } catch {
    if (ticket === generation) error(COPY_UNCONFIRMED);
    return false;
   } finally {
    clearTimeout(timer);
    if (ticket === generation) pending(false);
   }
  },
  invalidate() { generation++; },
 };
}
export function reportFilename(name:string){return (name.replace(/[^a-z0-9_-]/gi,'_').slice(0,100)||'bericht')+'_bericht.txt';}
export function downloadReport(report:AnalysisResult,env:{document:Document;url:Pick<typeof URL,'createObjectURL'|'revokeObjectURL'>;later:(cb:()=>void)=>unknown}){
 const blob=new Blob([reportText(report)],{type:'text/plain;charset=utf-8'});const url=env.url.createObjectURL(blob);let link:HTMLAnchorElement|undefined;
 try{link=env.document.createElement('a');link.href=url;link.download=reportFilename(report.documentName);env.document.body.appendChild(link);link.click();}
 finally{
  // Cleanup failures must not mask the original handoff error or strand later cleanup.
  try{link?.remove();}catch{try{if(link)env.document.body.removeChild(link);}catch{}}
  const revoke=()=>{try{env.url.revokeObjectURL(url);}catch{}};
  try{env.later(revoke);}catch{revoke();}
 }
}
export const TXT_HANDOFF='TXT-Download an den Browser übergeben. Bitte die gespeicherte Datei prüfen; Speichern ist hier nicht bestätigt.';
export const PRINT_HANDOFF='Druckdialog angefordert. Bitte prüfen, ob der vollständige Bericht gedruckt oder als PDF gespeichert wurde.';
export function requestReportPrint(print:()=>void){print();return PRINT_HANDOFF;}
