import {usageLimits,type UsageReservation} from './providerUsage';
import type {RequestHandler} from 'express';
export type IdentityVerifier=(token:string)=>Promise<{uid:string}>;
export function providerAccess(env:()=>Record<string,string|undefined>,verify?:IdentityVerifier,reserve?:UsageReservation):RequestHandler{
 return async(req,res,next)=>{
  res.setHeader('Cache-Control','no-store');
  const current=env();if(current.BAUGUARD_AI_ENABLED!=='true'||!current.GEMINI_API_KEY?.trim())return res.status(503).json({code:'AI_UNAVAILABLE',error:'Der KI-Dienst ist nicht aktiviert.'});
  if(!verify)return res.status(503).json({code:'AUTH_UNAVAILABLE',error:'Der KI-Dienst wartet auf eine verifizierte Server-Anmeldung. Das lokale Demoprofil genügt nicht.'});
  const limits=usageLimits(current);if(!limits||!reserve)return res.status(503).json({code:'USAGE_UNAVAILABLE',error:'Die KI-Nutzung kann noch nicht sicher begrenzt werden. Deine Eingabe bleibt erhalten.'});
  const auth=req.get('Authorization');if(typeof auth!=='string'||auth.length>8192||!/^Bearer [^\s]+$/.test(auth))return res.status(401).json({code:'SIGN_IN_REQUIRED',error:'Eine verifizierte Anmeldung ist erforderlich.'});
  try{const identity=await verify(auth.slice(7));if(typeof identity?.uid!=='string'||!identity.uid.trim()||identity.uid.length>128||/[\s/\u0000-\u001f]/.test(identity.uid))throw Error();res.locals.identity={uid:identity.uid};}catch{return res.status(401).json({code:'SIGN_IN_REQUIRED',error:'Die Anmeldung konnte nicht bestätigt werden.'});}
  try{if(!await reserve(res.locals.identity.uid,limits))return res.status(429).json({code:'USAGE_LIMIT',error:'Das tägliche KI-Limit wurde erreicht. Deine Eingabe bleibt erhalten. Bitte nach Mitternacht UTC erneut versuchen.'});}catch{return res.status(503).json({code:'USAGE_UNAVAILABLE',error:'Die KI-Nutzung konnte nicht bestätigt werden. Deine Eingabe bleibt erhalten.'});}
  next();
 };
}
