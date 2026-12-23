import type {User} from '../types';
export const DEMO_SESSION_KEY='bauguard.local-demo-session.v1';
const LEGACY='userSession';
type Storage=Pick<globalThis.Storage,'getItem'|'setItem'>;
function profile(value:unknown):User{
 const v=value as User;
 if(!v||typeof v!=='object'||Array.isArray(v)||!['email','companyName','companyType'].every(k=>typeof v[k as keyof User]==='string')||!v.email.trim()||v.email.length>254||!v.companyName.trim()||v.companyName.length>80||!v.companyType.trim()||v.companyType.length>100||!['Free','Starter','Professional'].includes(v.subscriptionPlan))throw Error('Ungültiges lokales Demoprofil.');
 return{email:v.email,companyName:v.companyName,companyType:v.companyType,subscriptionPlan:v.subscriptionPlan};
}
export function createDemoSession(storage:Storage){
 let baseline:string|null|undefined,legacy:string|null=null,seen=false,ready=false;
 function write(value:User|null){
  if(!seen||(!ready&&value!==null))throw Error('Lokales Profil zuerst prüfen.');
  try{
   if(storage.getItem(DEMO_SESSION_KEY)!==baseline||(baseline===null&&storage.getItem(LEGACY)!==legacy))throw Error('Lokales Profil wurde geändert.');
   const next=JSON.stringify(value===null?null:{version:1,sessionKind:'local-demo',profile:value});storage.setItem(DEMO_SESSION_KEY,next);
   if(storage.getItem(DEMO_SESSION_KEY)!==next)throw Error('Speichern nicht bestätigt.');baseline=next;legacy=null;ready=true;return value;
  }catch(error){ready=false;throw error;}
 }
 return{
  load():User|null{
   seen=false;ready=false;baseline=storage.getItem(DEMO_SESSION_KEY);legacy=baseline===null?storage.getItem(LEGACY):null;seen=true;
   let result:User|null=null;
   if(baseline===null){if(legacy!==null){const v=JSON.parse(legacy);if(v?.sessionKind==='local-demo')result=profile(v);}}
   else{const v=JSON.parse(baseline);if(v!==null){if(v?.version!==1||v.sessionKind!=='local-demo')throw Error('Ungültiges lokales Demoprofil.');result=profile(v.profile);}}
   ready=true;return result;
  },
  save(value:User){return write(profile(value)) as User;},
  // A confirmed null tombstone prevents legacy fallback; no legacy bytes removed.
  close(){write(null);}
 };
}
