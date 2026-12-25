import type {AnalysisResult} from '../types';
export const HISTORY_KEY = 'bauAnalyseHistory';
/** Each account gets its own history. The demo's shared history is never shown to an account. */
export function accountHistoryKey(uid: string | null) {
  if (!uid) throw new Error('Kein angemeldetes Konto.');
  return `${HISTORY_KEY}.account.${uid}`;
}
const object = (v: unknown): Record<string, any> => {
  if (!v || typeof v !== 'object' || Array.isArray(v)) throw new Error('Ungültiger Bericht.');
  return v;
};
function fields(v: unknown, keys: string[]) {
  const value = object(v);
  for (const key of keys) if (typeof value[key] !== 'string' || value[key].length > 200_000) throw new Error('Ungültiges Berichtsfeld: '+key);
  return value;
}
function array(v: unknown): any[] {
  if (!Array.isArray(v) || v.length > 1000) throw new Error('Ungültige Berichtsliste.');
  return v;
}
function texts(v: unknown) { for (const text of array(v)) if (typeof text !== 'string' || text.length > 200_000) throw new Error('Ungültiger Berichtstext.'); }
function numbers(v: Record<string, any>, keys: string[]) {
  for (const key of keys) if (typeof v[key] !== 'number' || !Number.isFinite(v[key]) || v[key] < 0) throw new Error('Ungültiger Berichtsbetrag.');
}
const risk = (v: unknown) => { if (!['Low','Medium','High'].includes(v as string)) throw new Error('Ungültige Risikostufe.'); };
export function validateReport(input: unknown): AnalysisResult {
  const v = fields(input,['id','createdAt','documentName','documentType','companyType','viennaDistrict','executiveSummary','overallRiskJustification']);
  if (!v.id.trim() || !v.documentName.trim() || !v.executiveSummary.trim() || !Number.isFinite(Date.parse(v.createdAt))) throw new Error('Unvollständiger Bericht.');
  risk(v.overallRiskScore);
  for (const row of array(v.costBreakdown)) { const r = fields(row,['position','category','justification']); numbers(r,['amount','percentage']); if(r.percentage>100) throw new Error('Ungültiger Prozentwert.'); }
  for (const row of array(v.contractualRisks)) { const r=fields(row,['riskType','description','contractualImpact']);risk(r.severity); }
  for (const row of array(v.missingPositions)) fields(row,['positionName','estimatedCostImpact','whyEssential','austrianNormReference']);
  for (const row of array(v.underpricedPositions)) fields(row,['positionName','offeredPrice','marketStandardPrice','projectedLoss','explanation']);
  for (const row of array(v.hiddenCosts)) fields(row,['potentialCostName','estimatedImpact','triggerCondition']);
  texts(v.questionsBeforeSigning);texts(v.recommendations);
  if(v.alternativeOffer !== undefined) {
    const offer=fields(v.alternativeOffer,['title','description']);numbers(offer,['totalSum']);
    for(const row of array(offer.items)) { const r=fields(row,['position','quantity','unit','reason']);numbers(r,['unitPrice','totalPrice']);if(typeof r.isCorrection !== 'boolean')throw new Error('Ungültige Angebotsposition.'); }
  }
  if(v.clarificationLetter !== undefined) { const letter=fields(v.clarificationLetter,['subject','salutation','body','closing']);texts(letter.bullets); }
  return v as AnalysisResult;
}
export function validateHistory(value: unknown): AnalysisResult[] {
  if(!Array.isArray(value) || value.length>100)throw new Error('Ungültiger Verlauf.');
  const ids=new Set();for(const item of value){validateReport(item);if(ids.has(item.id))throw new Error('Doppelte Berichtsnummer.');ids.add(item.id);}
  return value;
}
type Storage = Pick<globalThis.Storage,'getItem'|'setItem'>;
/** Reconcile a possibly committed result without duplicate IDs, overwrite or eviction. */
export function recoverReport(items:AnalysisResult[],pending:AnalysisResult){
  validateHistory(items);validateReport(pending);
  const existing=items.find(item=>item.id===pending.id);
  if(existing){if(JSON.stringify(existing)!==JSON.stringify(pending))throw Error('Gespeicherter Bericht wurde geändert. Wiederherstellung überschreibt ihn nicht.');return items;}
  const next=[pending,...items];validateHistory(next);return next;
}
export function createReportHistory(storage: Storage, key = HISTORY_KEY) {
  let baseline: string | null = null,ready=false;
  return {
    load() { ready=false;baseline=storage.getItem(key);const items=validateHistory(JSON.parse(baseline ?? '[]'));ready=true;return items; },
    save(items: AnalysisResult[]) {
      if(!ready)throw new Error('Verlauf zuerst neu laden.');validateHistory(items);
      try {
        if(storage.getItem(key)!==baseline)throw new Error('Verlauf wurde in einem anderen Fenster geändert.');
        const next=JSON.stringify(items);storage.setItem(key,next);
        if(storage.getItem(key)!==next)throw new Error('Speichern des Verlaufs nicht bestätigt. Bitte neu laden.');baseline=next;
      } catch(error){ready=false;throw error;}
      return items;
    }
  };
}
export function reportText(input: AnalysisResult) {
  const r=validateReport(input);
  const lines=['BauGuardAI — Analysebericht',...(r.id.startsWith('demo-') ? ['Beispielbericht — kein eingereichtes Dokument.'] : []),r.documentName,r.createdAt,`${r.documentType} | ${r.companyType} | ${r.viennaDistrict}`,'Risikostufe: '+r.overallRiskScore,r.executiveSummary,r.overallRiskJustification];
  const rowText=(row:object,keys:readonly string[])=>keys.map(key=>`${key}: ${(row as Record<string,unknown>)[key]}`).join('\n');
  for(const [key,title,keys] of [
    ['costBreakdown','Kostenaufstellung',['position','category','amount','percentage','justification']],
    ['contractualRisks','Vertragsrisiken',['riskType','severity','description','contractualImpact']],
    ['missingPositions','Fehlende Positionen',['positionName','estimatedCostImpact','whyEssential','austrianNormReference']],
    ['underpricedPositions','Unterbewertete Positionen',['positionName','offeredPrice','marketStandardPrice','projectedLoss','explanation']],
    ['hiddenCosts','Versteckte Kosten',['potentialCostName','estimatedImpact','triggerCondition']]
  ] as const) {
    lines.push('\n'+title);for(const row of r[key])lines.push(rowText(row,keys));
  }
  lines.push('\nFragen vor Unterzeichnung',...r.questionsBeforeSigning,'\nEmpfehlungen',...r.recommendations);
  if(r.alternativeOffer) { lines.push('\nAlternativangebot',r.alternativeOffer.title,r.alternativeOffer.description);for(const row of r.alternativeOffer.items)lines.push(rowText(row,['position','quantity','unit','unitPrice','totalPrice','isCorrection','reason']));lines.push('Gesamtsumme: '+r.alternativeOffer.totalSum); }
  if(r.clarificationLetter) {const l=r.clarificationLetter;lines.push('\nKlärungsschreiben',l.subject,l.salutation,l.body,...l.bullets,l.closing);}
  lines.push('\nAutomatisierte Analyse; fachliche Prüfung ausstehend.');return lines.join('\n\n');
}
