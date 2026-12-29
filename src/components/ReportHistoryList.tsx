import React from 'react';
import {FileText,Trash2,ArrowRight} from 'lucide-react';
import FileName from './FileName';
import type {AnalysisResult} from '../types';
export function restoreReportFocus(root:HTMLElement|null,id:string|null){
 if(!root||!id)return false;
 const target=Array.from(root.querySelectorAll<HTMLButtonElement>('button[data-report-id]')).find(b=>b.dataset.reportId===id&&!b.disabled);
 const fallback=root.querySelector<HTMLElement>('[data-history-heading]');
 (target??fallback)?.focus();return !!(target??fallback);
}
export function ReportHistoryList({reports,pending,onOpen,onDelete}:{reports:AnalysisResult[];pending:boolean;onOpen:(r:AnalysisResult)=>void;onDelete:(id:string)=>void}){
 return <ul aria-label="Gespeicherte Berichte" className="grid grid-cols-1 gap-3">{reports.map(item=><li key={item.id} className="bg-white rounded-2xl border border-zinc-200 shadow-sm flex items-center gap-2 p-2">
 <button type="button" data-report-id={item.id} disabled={pending} onClick={()=>{if(!pending)onOpen(item);}} aria-label={`Bericht öffnen: ${item.documentName.slice(0,160)}`} className="flex-1 min-w-0 min-h-[48px] text-left p-3 sm:p-4 rounded-xl hover:bg-zinc-50 focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:outline-none disabled:opacity-50">
 <span className="flex gap-3 items-center"><FileText aria-hidden="true" className="w-6 h-6 text-blue-600 shrink-0"/><span className="min-w-0"><span className="block font-semibold wrap-anywhere">{item.id.startsWith('demo-')?'Beispiel: ':''}<FileName name={item.documentName}/></span><span className="mt-1 flex flex-wrap items-center gap-2 text-sm text-zinc-600"><span className={`rounded-lg px-2 py-0.5 font-medium ${item.overallRiskScore==='High'?'bg-red-50 text-red-700':item.overallRiskScore==='Medium'?'bg-amber-50 text-amber-800':'bg-emerald-50 text-emerald-800'}`}>{item.overallRiskScore==='High'?'Hohes Risiko':item.overallRiskScore==='Medium'?'Mittleres Risiko':'Geringes Risiko'}</span>{new Date(item.createdAt).toLocaleDateString('de-AT')}</span></span><ArrowRight aria-hidden="true" className="ml-auto w-4 h-4 shrink-0 text-zinc-500"/></span></button>
 <button type="button" disabled={pending} onClick={()=>{if(!pending)onDelete(item.id);}} aria-label={`Bericht löschen: ${item.documentName.slice(0,160)}`} className="min-h-[48px] min-w-[48px] p-3 rounded-xl text-red-700 hover:bg-red-50 focus-visible:ring-2 focus-visible:ring-red-700 focus-visible:outline-none disabled:opacity-50"><Trash2 aria-hidden="true" className="w-5 h-5"/></button>
 </li>)}</ul>;
}
