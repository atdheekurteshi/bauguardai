import React from 'react';
import FileName from "./FileName";
import RiskMark from './RiskMark';
import type {AnalysisResult} from '../types';
export function restoreReportFocus(root:HTMLElement|null,id:string|null){
 if(!root||!id)return false;
 const target=Array.from(root.querySelectorAll<HTMLButtonElement>('button[data-report-id]')).find(b=>b.dataset.reportId===id&&!b.disabled);
 const fallback=root.querySelector<HTMLElement>('[data-history-heading]');
 (target??fallback)?.focus();return !!(target??fallback);
}
export function ReportHistoryList({reports,pending,onOpen,onDelete}:{reports:AnalysisResult[];pending:boolean;onOpen:(r:AnalysisResult)=>void;onDelete:(id:string)=>void}){
 return <ul aria-label="Gespeicherte Berichte" className="border-b border-edge">{reports.map(item=><li key={item.id} className="flex items-center gap-2 border-t border-edge">
 <button type="button" data-report-id={item.id} disabled={pending} onClick={()=>{if(!pending)onOpen(item);}} aria-label={`Bericht öffnen: ${item.documentName.slice(0,160)}`} className="min-h-[48px] min-w-0 flex-1 py-4 text-left hover:underline disabled:opacity-50">
 <span className="block text-lg font-semibold wrap-anywhere">{item.id.startsWith('demo-')?'Beispiel: ':''}<FileName name={item.documentName}/></span><span className="mt-1 flex flex-wrap items-center gap-3 text-soft"><RiskMark level={item.overallRiskScore}/>{new Date(item.createdAt).toLocaleDateString('de-AT')}</span></button>
 <button type="button" disabled={pending} onClick={()=>{if(!pending)onDelete(item.id);}} aria-label={`Bericht löschen: ${item.documentName.slice(0,160)}`} className="btn btn-text shrink-0">Löschen</button>
 </li>)}</ul>;
}
