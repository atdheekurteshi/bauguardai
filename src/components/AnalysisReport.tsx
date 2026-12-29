import {apiFetch} from '../lib/apiFetch';
import {createReportToolAttempts} from '../lib/reportToolAttempt';
import {createReportClipboardGate,createReportCopies,downloadReport,TXT_HANDOFF,requestReportPrint} from '../lib/reportActions';
import React, { useState, useRef, useEffect, useLayoutEffect } from "react";
import { ArrowLeft } from "lucide-react";
import FileName from "./FileName";
import RiskMark from "./RiskMark";
import { AnalysisResult, GeneratedLetterResult } from "../types";

import { requestAi, letterResult, chatResult } from "../lib/aiRequest";
import {revealOutcome} from "../lib/revealOutcome";
import { reportText } from "../lib/reportHistory";

interface AnalysisReportProps {
  report: AnalysisResult;
  onBack: () => void;
  clipboardGate?: ReturnType<typeof createReportClipboardGate>;
}

const ENTRY = "max-w-[42rem] border-t border-line py-5 wrap-anywhere first:border-t-0 first:pt-0";
const LIST = "max-w-[42rem] list-disc space-y-2 pb-8 pl-5 wrap-anywhere marker:text-edge";
const euro = (amount: number) => `€ ${amount.toLocaleString('de-AT', { minimumFractionDigits: 2 })}`;

function Section({id, title, open, onToggle, children}: {id: string; title: string; open: boolean; onToggle: () => void; children: React.ReactNode}) {
  return (
    <section id={`bericht-${id}`} className="scroll-mt-16 border-t border-ink">
      <h2 className="text-2xl">
        <button type="button" onClick={onToggle} aria-expanded={open} className="flex w-full items-center justify-between gap-4 py-5 text-left wrap-anywhere">
          {title}
          <span aria-hidden="true" className="shrink-0 font-sans text-base font-normal text-soft [font-stretch:100%]">{open ? 'Zuklappen' : 'Aufklappen'}</span>
        </button>
      </h2>
      {children}
    </section>
  );
}

export default function AnalysisReport({ report, onBack, clipboardGate }: AnalysisReportProps) {
  const [expandedSections, setExpandedSections] = useState<Record<string, boolean>>({
    summary: true,
    risks: true,
    underpriced: true,
    missing: true,
    hidden: true,
    costBreakdown: false,
    questions: true,
    recommendations: true,
    alternative: true,
    letter: true,
    aiAssistant: true
  });
  const [copyPending,setCopyPending]=useState(false);
  const [copiedLetter, setCopiedLetter] = useState(false);
  const [copiedIndex, setCopiedIndex] = useState<string | null>(null);
  const [outputNotice,setOutputNotice]=useState<string|null>(null);
  const [outputError,setOutputError]=useState<string|null>(null);
  const copies=useRef(createReportCopies(text=>navigator.clipboard.writeText(text),id=>{setCopiedLetter(id==='letter');setCopiedIndex(id==='letter'?null:id);},setOutputError,callback=>setTimeout(callback,2000),clipboardGate,setCopyPending));
  useEffect(()=>()=>copies.current.invalidate(),[]);

  const resetCopyFeedback=()=>{copies.current.invalidate();setCopiedLetter(false);setCopiedIndex(null);setCopyPending(false);};

  // AI Letter Generator State
  const [selectedLetterType, setSelectedLetterType] = useState<string>("Bieter-Rückschreiben");
  const [isGeneratingLetter, setIsGeneratingLetter] = useState(false);
  const [customGeneratedLetter, setCustomGeneratedLetter] = useState<GeneratedLetterResult | null>(null);

  // Report AI Q&A Assistant state
  const [reportAiQuery, setReportAiQuery] = useState("");
  const [isAiLoading, setIsAiLoading] = useState(false);
  const [reportAiHistory, setReportAiHistory] = useState<Array<{q:string;a:string}>>([]);
  const [letterError,setLetterError]=useState<string|null>(null);
  const [chatError,setChatError]=useState<string|null>(null);
  const tools=useRef(createReportToolAttempts());
  const sourceRef=useRef(report);sourceRef.current=report;
  const mounted=useRef(true);
  useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;};},[]);
  const controls=useRef<object|null>(null),renderedControls={};
  // Claim ownership on commit: a render that React discards must not disown the visible controls.
  useLayoutEffect(()=>{controls.current=renderedControls;});
  const ownsControls=()=>mounted.current&&sourceRef.current===report&&controls.current===renderedControls;
  const renderedLetter=tools.current.signal('letter'),renderedChat=tools.current.signal('chat');

  useEffect(()=>{setIsGeneratingLetter(false);setIsAiLoading(false);setCustomGeneratedLetter(null);setReportAiHistory([]);setReportAiQuery('');setLetterError(null);setChatError(null);setOutputNotice(null);setOutputError(null);resetCopyFeedback();return()=>tools.current.cancelAll();},[report]);
  const content=useRef<HTMLElement|null>(null);
  useEffect(()=>{revealOutcome(content.current);},[letterError,chatError,reportAiHistory]);
  const cancelTool=(key:'letter'|'chat')=>{const expected=key==='letter'?renderedLetter:renderedChat;if(!ownsControls()||!expected||!tools.current.cancel(key,expected))return;if(key==='letter'){setIsGeneratingLetter(false);setLetterError('Anfrage beendet. Vorheriger Brief bleibt erhalten. Bereits gestartete Verarbeitung kann nicht zurückgerufen werden.');}else{setIsAiLoading(false);setChatError('Anfrage beendet. Deine Frage bleibt erhalten. Bereits gestartete Verarbeitung kann nicht zurückgerufen werden.');}};
  const handleGenerateAiLetter = async (type:string) => {
    if(!ownsControls())return;const attempt=tools.current.begin('letter');if(!attempt)return;const source=report;
    const current=()=>attempt.current()&&sourceRef.current===source;
    setSelectedLetterType(type);setIsGeneratingLetter(true);setLetterError(null);
    try {
      const generated=await requestAi('/api/ai/generate-letter',{
        letterType:type,context:`Dokument: ${report.documentName}\n${report.executiveSummary}\n${report.contractualRisks.map(r=>r.description).join('; ')}`,
        documentName:report.documentName,companyName:report.companyType,viennaDistrict:report.viennaDistrict
      },letterResult,apiFetch,attempt.signal);
      if(current()){resetCopyFeedback();setCustomGeneratedLetter(generated);}
    }catch(error){if(current())setLetterError((error as Error).message);}
    finally{if(attempt.finish()&&sourceRef.current===source)setIsGeneratingLetter(false);}
  };
  const handleAskReportAi = async(queryText:string) => {
    if(!ownsControls()||!queryText.trim())return;const attempt=tools.current.begin('chat');if(!attempt)return;const source=report;
    const current=()=>attempt.current()&&sourceRef.current===source;
    const q=queryText.trim();setIsAiLoading(true);setChatError(null);
    try {
      const data=await requestAi('/api/voice-chat',{history:[{role:'user',text:q}],customText:report.executiveSummary,companyType:report.companyType,viennaDistrict:report.viennaDistrict},chatResult,apiFetch,attempt.signal);
      if(current()){setReportAiHistory(prev=>[...prev,{q,a:data.replyText}]);setReportAiQuery(prev=>prev.trim()===q?'':prev);}
    }catch(error){if(current())setChatError((error as Error).message);}
    finally{if(attempt.finish()&&sourceRef.current===source)setIsAiLoading(false);}
  };

  const copyClauseToClipboard=(text:string,id:string)=>{if(ownsControls())void copies.current.copy(text,id);};

  const toggleSection = (section: string) => {
    if(!ownsControls())return;
    setExpandedSections(prev => ({ ...prev, [section]: !prev[section] }));
  };

  const handleExportText=()=>{if(!ownsControls())return;
    setOutputError(null);setOutputNotice(null);
    try{downloadReport(report,{document,url:URL,later:callback=>setTimeout(callback,1000)});setOutputNotice(TXT_HANDOFF);}
    catch{setOutputError('TXT-Download konnte nicht gestartet werden. Der Bericht bleibt erhalten. Bitte erneut versuchen.');}
  };
  const handlePrint=()=>{if(!ownsControls())return;setOutputError(null);setOutputNotice(null);try{setOutputNotice(requestReportPrint(()=>window.print()));}catch{setOutputError('Druckdialog konnte nicht geöffnet werden. Bitte erneut versuchen oder den vollständigen Bericht als TXT sichern.');}};

  const copyLetter = () => {
    if (!ownsControls()||!report.clarificationLetter) return;
    const { subject, salutation, body, bullets, closing } = report.clarificationLetter;
    const text = `${subject}\n\n${salutation}\n\n${body}\n\n${bullets.map(b => "- " + b).join("\n")}\n\n${closing}`;
    void copies.current.copy(text,'letter');
  };

  const assistantStatus = (isAiLoading || chatError) && <div className="space-y-2">
    {isAiLoading&&<div className="notice flex flex-wrap items-center justify-between gap-2"><p role="status">Antwort wird angefragt.</p><button type="button" className="btn" onClick={()=>cancelTool('chat')}>Antwortanfrage abbrechen</button></div>}
    {chatError && <p role="alert" data-outcome className="notice notice-error scroll-mt-20 scroll-mb-4">{chatError}</p>}
  </div>;
  const overview = [
    {id: 'risks', label: 'Risiken', count: report.contractualRisks?.length ?? 0},
    {id: 'underpriced', label: 'Zu niedrig kalkuliert', count: report.underpricedPositions?.length ?? 0},
    {id: 'missing', label: 'Fehlende Positionen', count: report.missingPositions?.length ?? 0},
    {id: 'hidden', label: 'Versteckte Kosten', count: report.hiddenCosts?.length ?? 0},
  ].filter(item => item.count > 0);

  return (
    <div className="pb-12">
      <header className="sticky top-0 z-40 border-b border-line bg-paper print:hidden">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-2 px-4 py-2 sm:px-6">
          <button type="button" onClick={()=>{if(ownsControls())onBack();}} className="btn btn-text">
            <ArrowLeft aria-hidden="true" className="h-5 w-5" />
            <span>Zurück</span>
          </button>
          <div className="flex items-center gap-2 sm:gap-3">
            <button type="button" onClick={handleExportText} aria-label="TXT herunterladen" className="btn"><span>TXT<span className="hidden sm:inline"> herunterladen</span></span></button>
            <button type="button" onClick={handlePrint} aria-label="Drucken / PDF" className="btn btn-main"><span><span className="hidden sm:inline">Drucken / </span>PDF</span></button>
          </div>
        </div>
        {(copyPending||outputNotice||outputError)&&<div className="mx-auto max-w-4xl space-y-2 px-4 pb-3 sm:px-6">
          {copyPending && <p role="status">Text wird kopiert…</p>}
          {outputNotice && <p role="status" className="notice">{outputNotice}</p>}
          {outputError && <p role="alert" className="notice notice-error">{outputError}</p>}
        </div>}
      </header>

      {report.id.startsWith("demo-") && <p className="notice mx-auto mt-4 max-w-4xl">Beispielbericht, keine Analyse eines von dir eingereichten Dokuments.</p>}
      <main ref={content} className="mx-auto max-w-4xl bg-paper px-4 sm:mt-8 sm:border sm:border-line sm:px-10 print:hidden">

        <div className="pt-6 pb-8 sm:pt-10">
          <p className="text-soft">{report.documentType}, geprüft am {new Date(report.createdAt).toLocaleDateString('de-AT')}</p>
          <h1 className="mt-1 text-3xl wrap-anywhere sm:text-4xl"><FileName name={report.documentName}/></h1>
          <p className="mt-4"><RiskMark level={report.overallRiskScore}/></p>

          <h2 className="mt-8 text-2xl">Zusammenfassung</h2>
          <p className="mt-2 max-w-[42rem] text-lg wrap-anywhere">{report.executiveSummary}</p>
          <p className="mt-3 max-w-[42rem] wrap-anywhere"><strong>Warum diese Einstufung:</strong> {report.overallRiskJustification}</p>
          {overview.length > 0 && <nav aria-label="Zu den Ergebnissen" className="mt-6 flex flex-wrap gap-x-6">
            {overview.map(item => <a key={item.id} href={`#bericht-${item.id}`} className="inline-flex min-h-[44px] items-center underline">{item.label} ({item.count})</a>)}
          </nav>}
        </div>

        {report.contractualRisks?.length > 0 && (
          <Section id="risks" title="Gefundene Risiken" open={expandedSections.risks} onToggle={() => toggleSection('risks')}>
            {expandedSections.risks && <ul>
              {report.contractualRisks.map((risk, idx) => (
                <li key={idx} className={ENTRY}>
                  <RiskMark level={risk.severity}/>
                  <h3 className="mt-2 text-xl">{risk.riskType}</h3>
                  <p className="mt-1">{risk.description}</p>
                  <p className="mt-2"><strong>Mögliche Folge:</strong> {risk.contractualImpact}</p>
                </li>
              ))}
            </ul>}
          </Section>
        )}

        {report.underpricedPositions?.length > 0 && (
          <Section id="underpriced" title="Zu niedrig kalkuliert" open={expandedSections.underpriced} onToggle={() => toggleSection('underpriced')}>
            {expandedSections.underpriced && <ul>
              {report.underpricedPositions.map((pos, idx) => (
                <li key={idx} className={ENTRY}>
                  <h3 className="text-xl">{pos.positionName}</h3>
                  <dl className="mt-2 grid grid-cols-2 gap-x-6 gap-y-2 sm:grid-cols-3">
                    <div><dt className="text-soft">Dein Preis</dt><dd className="font-semibold">{pos.offeredPrice}</dd></div>
                    <div><dt className="text-soft">Geschätzter Richtwert</dt><dd className="font-semibold">{pos.marketStandardPrice}</dd></div>
                    <div><dt className="text-soft">Möglicher Verlust</dt><dd className="font-semibold text-pencil">{pos.projectedLoss}</dd></div>
                  </dl>
                  <p className="mt-2">{pos.explanation}</p>
                </li>
              ))}
            </ul>}
          </Section>
        )}

        {report.missingPositions?.length > 0 && (
          <Section id="missing" title="Fehlende Positionen" open={expandedSections.missing} onToggle={() => toggleSection('missing')}>
            {expandedSections.missing && <ul>
              {report.missingPositions.map((pos, idx) => (
                <li key={idx} className={ENTRY}>
                  <h3 className="text-xl">{pos.positionName}</h3>
                  <p className="mt-1">{pos.whyEssential}</p>
                  <p className="mt-2"><strong>Geschätzte Kosten:</strong> {pos.estimatedCostImpact}</p>
                  <p className="text-soft">{pos.austrianNormReference}</p>
                </li>
              ))}
            </ul>}
          </Section>
        )}

        {report.hiddenCosts?.length > 0 && (
          <Section id="hidden" title="Versteckte Kosten" open={expandedSections.hidden} onToggle={() => toggleSection('hidden')}>
            {expandedSections.hidden && <ul>
              {report.hiddenCosts.map((cost, idx) => (
                <li key={idx} className={ENTRY}>
                  <h3 className="text-xl">{cost.potentialCostName}</h3>
                  <p className="mt-1"><strong>Tritt ein bei:</strong> {cost.triggerCondition}</p>
                  <p><strong>Geschätzte Kosten:</strong> {cost.estimatedImpact}</p>
                </li>
              ))}
            </ul>}
          </Section>
        )}

        {report.recommendations?.length > 0 && (
          <Section id="recommendations" title="Empfehlungen" open={expandedSections.recommendations} onToggle={() => toggleSection('recommendations')}>
            {expandedSections.recommendations && <ul className={LIST}>{report.recommendations.map((rec, idx) => <li key={idx}>{rec}</li>)}</ul>}
          </Section>
        )}

        {report.alternativeOffer && (
          <Section id="alternative" title="Angebot mit korrigierten Preisen" open={expandedSections.alternative} onToggle={() => toggleSection('alternative')}>
            {expandedSections.alternative && <div className="pb-8">
              <h3 className="text-xl wrap-anywhere">{report.alternativeOffer.title}</h3>
              <p className="mt-1 max-w-[42rem] wrap-anywhere">{report.alternativeOffer.description}</p>
              <p className="mt-1">Die Preise sind Schätzungen. Vor der Abgabe nachrechnen.</p>
              <table className="mt-4 w-full border-collapse text-left tabular-nums">
                <thead>
                  <tr className="border-b border-ink">
                    <th className="py-2 pr-3">Position</th>
                    <th className="hidden px-3 py-2 sm:table-cell">Menge</th>
                    <th className="hidden px-3 py-2 text-right sm:table-cell">Einzelpreis</th>
                    <th className="py-2 pl-3 text-right">Gesamt</th>
                  </tr>
                </thead>
                <tbody>
                  {report.alternativeOffer.items.map((item, idx) => (
                    <tr key={idx} className="border-b border-line align-top">
                      <td className="py-3 pr-3 wrap-anywhere">
                        <span className="font-semibold">{item.position}</span>
                        <span className="block text-soft sm:hidden">{item.quantity} × {euro(item.unitPrice)}</span>
                        {item.reason && <span className="block text-soft">{item.isCorrection ? 'Korrigiert: ' : ''}{item.reason}</span>}
                      </td>
                      <td className="hidden px-3 py-3 whitespace-nowrap sm:table-cell">{item.quantity}</td>
                      <td className="hidden px-3 py-3 text-right whitespace-nowrap sm:table-cell">{euro(item.unitPrice)}</td>
                      <td className="py-3 pl-3 text-right font-semibold whitespace-nowrap">{euro(item.totalPrice)}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="border-t border-ink text-lg font-bold">
                    <td className="py-3 pr-3">Summe</td>
                    <td className="hidden sm:table-cell" colSpan={2}/>
                    <td className="py-3 pl-3 text-right whitespace-nowrap">{euro(report.alternativeOffer.totalSum)}</td>
                  </tr>
                </tfoot>
              </table>
            </div>}
          </Section>
        )}

        {report.questionsBeforeSigning?.length > 0 && (
          <Section id="questions" title="Fragen vor der Unterschrift" open={expandedSections.questions} onToggle={() => toggleSection('questions')}>
            {expandedSections.questions && <ul className={LIST}>{report.questionsBeforeSigning.map((q, idx) => <li key={idx}>{q}</li>)}</ul>}
          </Section>
        )}

        {report.clarificationLetter && (
          <Section id="letter" title="Schreiben an den Auftraggeber" open={expandedSections.letter} onToggle={() => toggleSection('letter')}>
            {/* Kept outside the collapsible part so a running request stays visible and can be stopped. */}
            {isGeneratingLetter&&<div className="notice mb-4 flex flex-wrap items-center justify-between gap-2"><p role="status">Brief wird angefragt; der vorige Brief bleibt sichtbar.</p><button type="button" className="btn" onClick={()=>cancelTool('letter')}>Briefanfrage abbrechen</button></div>}
            {letterError && <p role="alert" data-outcome className="notice notice-error mb-4 scroll-mt-20 scroll-mb-4">{letterError}</p>}
            {expandedSections.letter && <div className="pb-8">
              <p className="max-w-[42rem]">Ein Entwurf zum Anpassen. Wähle eine Art, um ihn neu schreiben zu lassen, und lass ihn vor dem Absenden fachlich prüfen.</p>
              <div className="mt-3 flex flex-wrap gap-2">
                {[
                  { id: "Bieter-Rückschreiben", label: "Bieter-Rückschreiben" },
                  { id: "Mehrkostenanmeldung § 7.4", label: "Mehrkosten § 7.4" },
                  { id: "Behinderungsanzeige", label: "Behinderungsanzeige" },
                  { id: "Bedenkenanmeldung § 6.5", label: "Bedenkenanmeldung § 6.5" }
                ].map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    aria-pressed={selectedLetterType === item.id}
                    onClick={() => handleGenerateAiLetter(item.id)}
                    disabled={isGeneratingLetter}
                    className={`btn ${selectedLetterType === item.id ? "btn-main" : ""}`}
                  >{item.label}</button>
                ))}
              </div>

              <div className="mt-5 space-y-4 border border-edge p-4 wrap-anywhere sm:p-8">
                {customGeneratedLetter ? (
                  <>
                    <p className="font-bold">Betreff: {customGeneratedLetter.subject}</p>
                    <p>{customGeneratedLetter.salutation}</p>
                    {customGeneratedLetter.bodyParagraphs.map((p, idx) => <p key={idx}>{p}</p>)}
                    <div>
                      <p className="font-semibold">Verweise auf ÖNORMen (bitte nachprüfen)</p>
                      <ul className="list-disc pl-5">{customGeneratedLetter.normParagraphs.map((n, idx) => <li key={idx}>{n}</li>)}</ul>
                    </div>
                    <p className="whitespace-pre-line">{customGeneratedLetter.closing}</p>
                  </>
                ) : (
                  <>
                    <p className="font-bold">Betreff: {report.clarificationLetter.subject}</p>
                    <p>{report.clarificationLetter.salutation}</p>
                    <p>{report.clarificationLetter.body}</p>
                    <ul className="list-disc space-y-2 pl-5">{report.clarificationLetter.bullets.map((b, i) => <li key={i}>{b}</li>)}</ul>
                    <p>{report.clarificationLetter.closing}</p>
                  </>
                )}
              </div>

              <button
                type="button"
                disabled={copyPending} aria-label="Text in Zwischenablage kopieren"
                onClick={() => {
                  if(!ownsControls())return;
                  const text = customGeneratedLetter 
                    ? `${customGeneratedLetter.subject}\n\n${customGeneratedLetter.salutation}\n\n${customGeneratedLetter.bodyParagraphs.join("\n\n")}\n\nÖNORM-Verweise:\n${customGeneratedLetter.normParagraphs.join("\n")}\n\n${customGeneratedLetter.closing}`
                    : `${report.clarificationLetter?.subject}\n\n${report.clarificationLetter?.salutation}\n\n${report.clarificationLetter?.body}\n\n${report.clarificationLetter?.bullets.join("\n")}\n\n${report.clarificationLetter?.closing}`;
                  void copies.current.copy(text,'letter');
                }}
                className="btn mt-3"
              >{copiedLetter ? "Kopiert!" : "Text kopieren"}</button>
            </div>}
          </Section>
        )}

        <Section id="aiAssistant" title="Fragen zum Bericht" open={expandedSections.aiAssistant} onToggle={() => toggleSection('aiAssistant')}>
          {!expandedSections.aiAssistant && assistantStatus}
          {expandedSections.aiAssistant && <div className="pb-8">
            <p className="max-w-[42rem]">Die KI antwortet auf Grundlage der Zusammenfassung. Zum Beispiel:</p>
            <ul className="mt-1">
              {[
                "Wie wehre ich unberechtigte Pönalen ab?",
                "Welche Nachtragsforderung ist angemessen?",
                "Schreibe eine ÖNORM B 2110 Baustrom-Klausel"
              ].map((sampleQ) => (
                <li key={sampleQ}><button type="button" onClick={() => handleAskReportAi(sampleQ)} className="btn btn-text justify-start text-left font-normal">{sampleQ}</button></li>
              ))}
            </ul>

            <div className="mt-3 flex gap-2">
              <input
                type="text" aria-label="Frage zum Bericht" enterKeyHint="send"
                value={reportAiQuery}
                onChange={(e) => {if(ownsControls())setReportAiQuery(e.target.value);}}
                onKeyDown={(e) => e.key === "Enter" && handleAskReportAi(reportAiQuery)}
                placeholder="Deine Frage"
                className="field min-w-0 flex-1"
              />
              <button type="button" onClick={() => handleAskReportAi(reportAiQuery)} disabled={isAiLoading || !reportAiQuery.trim()} className="btn btn-main shrink-0">
                {isAiLoading ? "Bitte warten…" : "Senden"}
              </button>
            </div>

            <div className="mt-4">{assistantStatus}</div>

            {reportAiHistory.map((item, idx) => (
              <div key={idx} data-outcome className="mt-4 scroll-mt-20 scroll-mb-4 border-t border-line pt-4 wrap-anywhere">
                <p className="font-semibold">{item.q}</p>
                <p className="mt-1 max-w-[42rem] whitespace-pre-line">{item.a}</p>
                <button
                  type="button"
                  disabled={copyPending} aria-label={`Antwort ${idx+1} kopieren`}
                  onClick={() => copyClauseToClipboard(item.a, `ai-${idx}`)}
                  className="btn btn-text"
                >{copiedIndex === `ai-${idx}` ? "Kopiert!" : "Antwort kopieren"}</button>
              </div>
            ))}
          </div>}
        </Section>
      </main>
      <section aria-label="Vollständiger Druckbericht" className="report-print-only" data-testid="complete-print-report"><pre>{reportText(report)}</pre></section>

      {/* PRINT SPECIFIC STYLES */}
      <style dangerouslySetInnerHTML={{__html: `
        .report-print-only { display: none; }
        @media print {
          .report-print-only { display: block; margin: 0; padding: 0; }
          .report-print-only pre { white-space: pre-wrap; overflow-wrap: anywhere; font: 10pt/1.5 sans-serif; }
          body { background: white !important; }
        }
      `}} />
    </div>
  );
}
