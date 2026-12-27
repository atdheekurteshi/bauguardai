import {apiFetch} from '../lib/apiFetch';
import {createReportToolAttempts} from '../lib/reportToolAttempt';
import {createReportClipboardGate,createReportCopies,downloadReport,TXT_HANDOFF,requestReportPrint} from '../lib/reportActions';
import React, { useState, useRef, useEffect, useLayoutEffect } from "react";
import { 
  ArrowLeft, 
  Download, 
  AlertTriangle, 
  CheckCircle, 
  Info,
  DollarSign,
  FileText,
  Mail,
  HelpCircle,
  Copy,
  Check,
  ChevronDown,
  ChevronUp,
  Sparkles,
  Send,
  Wand2
} from "lucide-react";
import { AnalysisResult, GeneratedLetterResult } from "../types";

import { requestAi, letterResult, chatResult } from "../lib/aiRequest";
import {revealOutcome} from "../lib/revealOutcome";
import { reportText } from "../lib/reportHistory";

interface AnalysisReportProps {
  report: AnalysisResult;
  onBack: () => void;
  clipboardGate?: ReturnType<typeof createReportClipboardGate>;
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
    {isAiLoading&&<div className="flex flex-wrap items-center justify-between gap-2"><p role="status">Antwort wird angefragt.</p><button type="button" className="min-h-[44px] px-4 border border-zinc-300 bg-white rounded-xl" onClick={()=>cancelTool('chat')}>Antwortanfrage abbrechen</button></div>}
    {chatError && <p role="alert" data-outcome className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-amber-950">{chatError}</p>}
  </div>;
  const overview = [
    {id: 'risks', label: 'Risiken', count: report.contractualRisks?.length ?? 0, tone: 'bg-red-50 text-red-800'},
    {id: 'underpriced', label: 'Zu niedrig kalkuliert', count: report.underpricedPositions?.length ?? 0, tone: 'bg-orange-50 text-orange-800'},
    {id: 'missing', label: 'Fehlende Positionen', count: report.missingPositions?.length ?? 0, tone: 'bg-amber-50 text-amber-800'},
    {id: 'hidden', label: 'Versteckte Kosten', count: report.hiddenCosts?.length ?? 0, tone: 'bg-purple-50 text-purple-800'},
  ].filter(item => item.count > 0);

  return (
    <div className="min-h-screen bg-zinc-50 text-zinc-900 font-sans pb-12">
      {/* HEADER */}
      <header className="bg-white border-b border-zinc-200 sticky top-0 z-40 print:hidden">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 py-2 sm:py-3 flex items-center justify-between gap-2">
          <button 
            onClick={()=>{if(ownsControls())onBack();}}
            className="min-h-[44px] flex items-center gap-2 text-zinc-600 hover:text-zinc-900 font-medium transition-colors"
          >
            <ArrowLeft className="w-5 h-5" />
            <span>Zurück</span>
          </button>
          <div className="flex items-center gap-2 sm:gap-3">
            <button onClick={handleExportText} className="min-h-[44px] border border-zinc-300 bg-white hover:bg-zinc-50 rounded-xl px-4 font-medium">TXT<span className="max-sm:sr-only"> herunterladen</span></button>
            <button
              onClick={handlePrint}
              className="flex items-center gap-2 min-h-[44px] px-4 sm:px-5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-medium transition-colors shadow-sm"
            >
              <Download className="w-4 h-4" />
              <span><span className="max-sm:sr-only">Drucken / </span>PDF</span>
            </button>
          </div>
        </div>
        {(copyPending||outputNotice||outputError)&&<div className="max-w-4xl mx-auto px-4 sm:px-6 pb-3 space-y-2 text-sm">
          {copyPending && <p role="status">Text wird kopiert…</p>}
          {outputNotice && <p role="status" className="rounded-xl bg-blue-50 p-3 text-blue-950">{outputNotice}</p>}
          {outputError && <p role="alert" className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-amber-950">{outputError}</p>}
        </div>}
      </header>

      {report.id.startsWith("demo-") && <p className="max-w-4xl mx-auto p-4 bg-amber-50 border border-amber-300">Beispielbericht — keine Analyse eines von dir eingereichten Dokuments.</p>}
      {/* REPORT CONTENT */}
      <main ref={content} className="max-w-4xl mx-auto px-4 sm:px-6 mt-4 sm:mt-8 space-y-4 sm:space-y-6 print:hidden">
        
        {/* Title & Overall Score */}
        <div className="bg-white rounded-3xl p-5 sm:p-8 border border-zinc-200 shadow-sm print:border-none print:shadow-none">
          <div className="flex flex-col md:flex-row md:items-start justify-between gap-4 md:gap-6">
            <div className="min-w-0">
              <div className="flex items-center gap-2 mb-2">
                <FileText className="w-5 h-5 text-blue-600" />
                <span className="text-sm font-medium text-zinc-500">{report.documentType}</span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-semibold text-zinc-900 mb-2 wrap-anywhere">{report.documentName}</h1>
              <p className="text-zinc-500">{new Date(report.createdAt).toLocaleDateString('de-AT')}</p>
            </div>
            
            <div className={`shrink-0 flex items-center gap-3 px-5 py-3 rounded-2xl border ${
              report.overallRiskScore === "High" ? "bg-red-50 border-red-100 text-red-700" :
              report.overallRiskScore === "Medium" ? "bg-amber-50 border-amber-100 text-amber-700" :
              "bg-emerald-50 border-emerald-100 text-emerald-700"
            }`}>
              {report.overallRiskScore === "High" ? <AlertTriangle className="w-8 h-8" /> : 
               report.overallRiskScore === "Medium" ? <Info className="w-8 h-8" /> : 
               <CheckCircle className="w-8 h-8" />}
              <div>
                <span className="block text-xs font-bold uppercase tracking-wider opacity-80">Risikobewertung</span>
                <span className="block text-xl font-bold">
                  {report.overallRiskScore === "High" ? "Hoch" : report.overallRiskScore === "Medium" ? "Mittel" : "Gering"}
                </span>
              </div>
            </div>
          </div>

          <div className="mt-5 pt-5 sm:mt-8 sm:pt-8 border-t border-zinc-100">
            <h3 className="font-semibold text-zinc-900 mb-3 text-lg">Zusammenfassung</h3>
            <p className="text-zinc-700 leading-relaxed sm:text-lg wrap-anywhere">{report.executiveSummary}</p>
            <div className="mt-4 p-4 bg-zinc-50 rounded-xl border border-zinc-100">
              <span className="text-sm font-semibold text-zinc-900 block mb-1">Begründung der Bewertung:</span>
              <p className="text-zinc-600 text-sm leading-relaxed">{report.overallRiskJustification}</p>
            </div>
            {overview.length > 0 && <nav aria-label="Zu den Ergebnissen" className="mt-4 grid grid-cols-2 lg:grid-cols-4 gap-2">
              {overview.map(item => <a key={item.id} href={`#bericht-${item.id}`} className={`rounded-xl p-3 text-sm font-medium ${item.tone}`}>
                <span className="block text-2xl font-bold">{item.count}</span>{item.label}
              </a>)}
            </nav>}
          </div>
        </div>

        {/* Contractual Risks */}
        {report.contractualRisks && report.contractualRisks.length > 0 && (
          <div id="bericht-risks" className="bg-white rounded-3xl overflow-hidden border border-zinc-200 shadow-sm print:break-inside-avoid scroll-mt-20">
            <button 
              onClick={() => toggleSection('risks')} aria-expanded={expandedSections.risks}
              className="w-full flex items-center justify-between gap-3 text-left p-4 sm:p-6 bg-zinc-50 hover:bg-zinc-100 transition-colors"
            >
              <div className="flex min-w-0 items-center gap-3">
                <div className="shrink-0 w-10 h-10 bg-red-100 text-red-600 rounded-xl flex items-center justify-center">
                  <AlertTriangle className="w-5 h-5" />
                </div>
                <h2 className="wrap-anywhere hyphens-auto text-lg sm:text-xl font-semibold text-zinc-900">Gefundene Risiken</h2>
              </div>
              {expandedSections.risks ? <ChevronUp className="w-5 h-5 shrink-0 text-zinc-400" /> : <ChevronDown className="w-5 h-5 shrink-0 text-zinc-400" />}
            </button>
            
            {expandedSections.risks && (
              <div className="p-4 sm:p-6 border-t border-zinc-100">
                <div className="grid grid-cols-1 gap-4">
                  {report.contractualRisks.map((risk, idx) => (
                    <div key={idx} className="p-4 sm:p-5 wrap-anywhere bg-white border border-red-100 rounded-2xl shadow-sm">
                      <div className="flex flex-col-reverse sm:flex-row sm:justify-between items-start gap-2 sm:gap-4 mb-2">
                        <h4 className="font-semibold text-zinc-900 text-lg">{risk.riskType}</h4>
                        <span className={`shrink-0 text-xs font-bold px-2 py-1 rounded-lg ${
                          risk.severity === "High" ? "bg-red-100 text-red-700" :
                          risk.severity === "Medium" ? "bg-amber-100 text-amber-700" :
                          "bg-zinc-100 text-zinc-700"
                        }`}>
                          {risk.severity === "High" ? "Hohes Risiko" : risk.severity === "Medium" ? "Mittleres Risiko" : "Geringes Risiko"}
                        </span>
                      </div>
                      <p className="text-zinc-600 mb-3">{risk.description}</p>
                      <div className="flex items-start gap-2 text-sm text-red-700 bg-red-50 p-3 rounded-xl">
                        <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                        <span><strong>Mögliche Folge:</strong> {risk.contractualImpact}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Underpriced Positions */}
        {report.underpricedPositions && report.underpricedPositions.length > 0 && (
          <div id="bericht-underpriced" className="bg-white rounded-3xl overflow-hidden border border-zinc-200 shadow-sm print:break-inside-avoid scroll-mt-20">
            <button 
              onClick={() => toggleSection('underpriced')} aria-expanded={expandedSections.underpriced}
              className="w-full flex items-center justify-between gap-3 text-left p-4 sm:p-6 bg-zinc-50 hover:bg-zinc-100 transition-colors"
            >
              <div className="flex min-w-0 items-center gap-3">
                <div className="shrink-0 w-10 h-10 bg-orange-100 text-orange-600 rounded-xl flex items-center justify-center">
                  <DollarSign className="w-5 h-5" />
                </div>
                <h2 className="wrap-anywhere hyphens-auto text-lg sm:text-xl font-semibold text-zinc-900">Unterkalkulierte Positionen (Verlustrisiko)</h2>
              </div>
              {expandedSections.underpriced ? <ChevronUp className="w-5 h-5 shrink-0 text-zinc-400" /> : <ChevronDown className="w-5 h-5 shrink-0 text-zinc-400" />}
            </button>
            
            {expandedSections.underpriced && (
              <div className="p-4 sm:p-6 border-t border-zinc-100">
                <div className="grid grid-cols-1 gap-4">
                  {report.underpricedPositions.map((pos, idx) => (
                    <div key={idx} className="p-4 sm:p-5 wrap-anywhere bg-white border border-orange-100 rounded-2xl shadow-sm">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3">
                        <h4 className="font-semibold text-zinc-900 text-lg">{pos.positionName}</h4>
                        <span className="text-sm font-bold text-red-700 bg-red-50 px-3 py-1 rounded-lg self-start sm:self-auto">
                          {pos.projectedLoss}
                        </span>
                      </div>
                      <div className="grid grid-cols-2 gap-4 mb-3 p-3 bg-zinc-50 rounded-xl text-sm">
                        <div>
                          <span className="text-zinc-500 block text-xs font-medium">Angebotener Preis:</span>
                          <span className="font-semibold text-zinc-800">{pos.offeredPrice}</span>
                        </div>
                        <div>
                          <span className="text-zinc-500 block text-xs font-medium">Marktüblicher Richtwert:</span>
                          <span className="font-semibold text-emerald-700">{pos.marketStandardPrice}</span>
                        </div>
                      </div>
                      <p className="text-zinc-600 text-sm leading-relaxed">{pos.explanation}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Missing Positions */}
        {report.missingPositions && report.missingPositions.length > 0 && (
          <div id="bericht-missing" className="bg-white rounded-3xl overflow-hidden border border-zinc-200 shadow-sm print:break-inside-avoid scroll-mt-20">
            <button 
              onClick={() => toggleSection('missing')} aria-expanded={expandedSections.missing}
              className="w-full flex items-center justify-between gap-3 text-left p-4 sm:p-6 bg-zinc-50 hover:bg-zinc-100 transition-colors"
            >
              <div className="flex min-w-0 items-center gap-3">
                <div className="shrink-0 w-10 h-10 bg-amber-100 text-amber-600 rounded-xl flex items-center justify-center">
                  <FileText className="w-5 h-5" />
                </div>
                <h2 className="wrap-anywhere hyphens-auto text-lg sm:text-xl font-semibold text-zinc-900">Fehlende Positionen</h2>
              </div>
              {expandedSections.missing ? <ChevronUp className="w-5 h-5 shrink-0 text-zinc-400" /> : <ChevronDown className="w-5 h-5 shrink-0 text-zinc-400" />}
            </button>
            
            {expandedSections.missing && (
              <div className="p-4 sm:p-6 border-t border-zinc-100">
                <div className="grid grid-cols-1 gap-4">
                  {report.missingPositions.map((pos, idx) => (
                    <div key={idx} className="p-4 sm:p-5 wrap-anywhere bg-white border border-amber-100 rounded-2xl shadow-sm">
                      <div className="flex flex-col-reverse sm:flex-row sm:justify-between items-start gap-2 sm:gap-4 mb-3">
                        <h4 className="font-semibold text-zinc-900 text-lg">{pos.positionName}</h4>
                        <span className="text-sm font-medium text-amber-700 bg-amber-50 px-3 py-1 rounded-lg">
                          ca. {pos.estimatedCostImpact}
                        </span>
                      </div>
                      <p className="text-zinc-600 text-sm mb-3"><strong>Warum dies wichtig ist:</strong> {pos.whyEssential}</p>
                      <div className="inline-flex text-xs font-semibold text-zinc-500 bg-zinc-100 px-2 py-1 rounded-md">
                        {pos.austrianNormReference}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Hidden Costs */}
        {report.hiddenCosts && report.hiddenCosts.length > 0 && (
          <div id="bericht-hidden" className="bg-white rounded-3xl overflow-hidden border border-zinc-200 shadow-sm print:break-inside-avoid scroll-mt-20">
            <button 
              onClick={() => toggleSection('hidden')} aria-expanded={expandedSections.hidden}
              className="w-full flex items-center justify-between gap-3 text-left p-4 sm:p-6 bg-zinc-50 hover:bg-zinc-100 transition-colors"
            >
              <div className="flex min-w-0 items-center gap-3">
                <div className="shrink-0 w-10 h-10 bg-purple-100 text-purple-600 rounded-xl flex items-center justify-center">
                  <AlertTriangle className="w-5 h-5" />
                </div>
                <h2 className="wrap-anywhere hyphens-auto text-lg sm:text-xl font-semibold text-zinc-900">Versteckte Kosten & Unvorhergesehenes</h2>
              </div>
              {expandedSections.hidden ? <ChevronUp className="w-5 h-5 shrink-0 text-zinc-400" /> : <ChevronDown className="w-5 h-5 shrink-0 text-zinc-400" />}
            </button>
            
            {expandedSections.hidden && (
              <div className="p-4 sm:p-6 border-t border-zinc-100">
                <div className="grid grid-cols-1 gap-4">
                  {report.hiddenCosts.map((cost, idx) => (
                    <div key={idx} className="p-4 sm:p-5 wrap-anywhere bg-white border border-purple-100 rounded-2xl shadow-sm">
                      <div className="flex flex-col-reverse sm:flex-row sm:justify-between items-start gap-2 sm:gap-4 mb-2">
                        <h4 className="font-semibold text-zinc-900 text-lg">{cost.potentialCostName}</h4>
                        <span className="text-sm font-medium text-purple-700 bg-purple-50 px-3 py-1 rounded-lg">
                          {cost.estimatedImpact}
                        </span>
                      </div>
                      <p className="text-zinc-600 text-sm"><strong>Auslöser:</strong> {cost.triggerCondition}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Recommendations */}
        {report.recommendations && report.recommendations.length > 0 && (
          <div className="bg-white rounded-3xl overflow-hidden border border-zinc-200 shadow-sm print:break-inside-avoid">
            <button 
              onClick={() => toggleSection('recommendations')} aria-expanded={expandedSections.recommendations}
              className="w-full flex items-center justify-between gap-3 text-left p-4 sm:p-6 bg-zinc-50 hover:bg-zinc-100 transition-colors"
            >
              <div className="flex min-w-0 items-center gap-3">
                <div className="shrink-0 w-10 h-10 bg-emerald-100 text-emerald-600 rounded-xl flex items-center justify-center">
                  <CheckCircle className="w-5 h-5" />
                </div>
                <h2 className="wrap-anywhere hyphens-auto text-lg sm:text-xl font-semibold text-zinc-900">Konkrete Handlungsempfehlungen</h2>
              </div>
              {expandedSections.recommendations ? <ChevronUp className="w-5 h-5 shrink-0 text-zinc-400" /> : <ChevronDown className="w-5 h-5 shrink-0 text-zinc-400" />}
            </button>
            
            {expandedSections.recommendations && (
              <div className="p-4 sm:p-6 border-t border-zinc-100">
                <ul className="space-y-3">
                  {report.recommendations.map((rec, idx) => (
                    <li key={idx} className="flex items-start gap-3 p-4 bg-emerald-50/50 rounded-2xl text-zinc-800">
                      <CheckCircle className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                      <span className="font-medium leading-relaxed">{rec}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}

        {/* Alternative Offer */}
        {report.alternativeOffer && (
          <div className="bg-white rounded-3xl overflow-hidden border border-zinc-200 shadow-sm print:break-inside-avoid">
            <button 
              onClick={() => toggleSection('alternative')} aria-expanded={expandedSections.alternative}
              className="w-full flex items-center justify-between gap-3 text-left p-4 sm:p-6 bg-blue-50 hover:bg-blue-100/80 transition-colors"
            >
              <div className="flex min-w-0 items-center gap-3">
                <div className="shrink-0 w-10 h-10 bg-blue-600 text-white rounded-xl flex items-center justify-center">
                  <DollarSign className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h2 className="wrap-anywhere hyphens-auto text-lg sm:text-xl font-semibold text-blue-950 text-left">{report.alternativeOffer.title}</h2>
                  <p className="text-xs text-blue-700 font-medium">ÖNORM-konformes Korrektur-Richtangebot</p>
                </div>
              </div>
              {expandedSections.alternative ? <ChevronUp className="w-5 h-5 shrink-0 text-blue-600" /> : <ChevronDown className="w-5 h-5 shrink-0 text-blue-600" />}
            </button>
            
            {expandedSections.alternative && (
              <div className="p-4 sm:p-6 border-t border-blue-100 space-y-6">
                <p className="text-zinc-600 text-sm leading-relaxed">{report.alternativeOffer.description}</p>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm border-collapse">
                    <thead>
                      <tr className="border-b border-zinc-200 text-zinc-500 font-semibold bg-zinc-50">
                        <th className="py-3 px-2 sm:px-4">Position</th>
                        <th className="hidden sm:table-cell py-3 px-4">Menge</th>
                        <th className="hidden sm:table-cell py-3 px-4 text-right">Einzelpreis</th>
                        <th className="py-3 px-2 sm:px-4 text-right">Gesamt</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-100">
                      {report.alternativeOffer.items.map((item, idx) => (
                        <tr key={idx} className={item.isCorrection ? "bg-amber-50/40" : ""}>
                          <td className="py-3.5 px-2 sm:px-4 wrap-anywhere">
                            <div className="font-semibold text-zinc-900 flex flex-wrap items-center gap-2">
                              <span>{item.position}</span>
                              {item.isCorrection && (
                                <span className="text-[10px] uppercase tracking-wider font-bold bg-amber-100 text-amber-800 px-2 py-0.5 rounded-full shrink-0">
                                  Kompensiert / Korrigiert
                                </span>
                              )}
                            </div>
                            <p className="sm:hidden mt-1 text-xs text-zinc-600">{item.quantity} × € {item.unitPrice.toLocaleString('de-AT', { minimumFractionDigits: 2 })}</p>
                            {item.reason && <p className="text-xs text-zinc-500 mt-1">{item.reason}</p>}
                          </td>
                          <td className="hidden sm:table-cell py-3.5 px-4 text-zinc-600 whitespace-nowrap">{item.quantity}</td>
                          <td className="hidden sm:table-cell py-3.5 px-4 text-right font-medium text-zinc-700 whitespace-nowrap">
                            € {item.unitPrice.toLocaleString('de-AT', { minimumFractionDigits: 2 })}
                          </td>
                          <td className="py-3.5 px-2 sm:px-4 text-right font-bold text-zinc-900 whitespace-nowrap">
                            € {item.totalPrice.toLocaleString('de-AT', { minimumFractionDigits: 2 })}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot>
                      <tr className="border-t-2 border-zinc-900 font-bold text-base">
                        <td className="py-4 px-2 sm:px-4 text-zinc-900">Gesamtsumme (korrigiert):</td>
                        <td className="hidden sm:table-cell" colSpan={2}/>
                        <td className="py-4 px-2 sm:px-4 text-right text-blue-700 whitespace-nowrap">
                          € {report.alternativeOffer.totalSum.toLocaleString('de-AT', { minimumFractionDigits: 2 })}
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Questions Before Signing */}
        {report.questionsBeforeSigning && report.questionsBeforeSigning.length > 0 && (
          <div className="bg-white rounded-3xl overflow-hidden border border-zinc-200 shadow-sm print:break-inside-avoid">
            <button 
              onClick={() => toggleSection('questions')} aria-expanded={expandedSections.questions}
              className="w-full flex items-center justify-between gap-3 text-left p-4 sm:p-6 bg-zinc-50 hover:bg-zinc-100 transition-colors"
            >
              <div className="flex min-w-0 items-center gap-3">
                <div className="shrink-0 w-10 h-10 bg-blue-100 text-blue-600 rounded-xl flex items-center justify-center">
                  <HelpCircle className="w-5 h-5" />
                </div>
                <h2 className="wrap-anywhere hyphens-auto text-lg sm:text-xl font-semibold text-zinc-900">Wichtige Fragen vor Unterschrift</h2>
              </div>
              {expandedSections.questions ? <ChevronUp className="w-5 h-5 shrink-0 text-zinc-400" /> : <ChevronDown className="w-5 h-5 shrink-0 text-zinc-400" />}
            </button>
            
            {expandedSections.questions && (
              <div className="p-4 sm:p-6 border-t border-zinc-100">
                <ul className="space-y-3">
                  {report.questionsBeforeSigning.map((q, idx) => (
                    <li key={idx} className="flex items-start gap-3 p-4 bg-blue-50/50 rounded-2xl text-zinc-800">
                      <HelpCircle className="w-5 h-5 text-blue-500 shrink-0 mt-0.5" />
                      <span className="font-medium leading-relaxed">{q}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}

        {/* Clarification Letter & AI Generator */}
        {report.clarificationLetter && (
          <div className="bg-white rounded-3xl overflow-hidden border border-zinc-200 shadow-sm print:break-inside-avoid">
            <button 
              onClick={() => toggleSection('letter')} aria-expanded={expandedSections.letter}
              className="w-full flex items-center justify-between gap-3 text-left p-4 sm:p-6 bg-zinc-900 hover:bg-black transition-colors"
            >
              <div className="flex min-w-0 items-center gap-3">
                <div className="shrink-0 w-10 h-10 bg-white/10 text-white rounded-xl flex items-center justify-center">
                  <Mail className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h2 className="wrap-anywhere hyphens-auto text-lg sm:text-xl font-semibold text-white text-left">ÖNORM-Schreiben & Ansprüche (AI Generator)</h2>
                  <p className="text-xs text-zinc-400">Entwurf für Mitteilungen an ÖBA / Bauleitung. Vor Verwendung fachlich prüfen.</p>
                </div>
              </div>
              {expandedSections.letter ? <ChevronUp className="w-5 h-5 shrink-0 text-zinc-400" /> : <ChevronDown className="w-5 h-5 shrink-0 text-zinc-400" />}
            </button>
            
            {/* Kept outside the collapsible part so a running request stays visible and can be stopped. */}
            {isGeneratingLetter&&<div className="p-4 sm:px-6 flex flex-wrap items-center justify-between gap-2"><p role="status">Brief wird angefragt; der vorige Brief bleibt sichtbar.</p><button type="button" className="min-h-[44px] px-4 border border-zinc-300 rounded-xl" onClick={()=>cancelTool('letter')}>Briefanfrage abbrechen</button></div>}
            {letterError && <p role="alert" data-outcome className="m-4 rounded-xl border border-amber-300 bg-amber-50 p-4 text-amber-950">{letterError}</p>}
            {expandedSections.letter && (
              <div className="p-4 sm:p-6 md:p-8 border-t border-zinc-100 bg-zinc-50 space-y-6">
                
                {/* AI Type Selector Toolbar */}
                <div className="space-y-2 print:hidden">
                  <span className="text-xs font-semibold uppercase tracking-wider text-zinc-500 block">
                    Typ des ÖNORM-Schreibens wählen:
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {[
                      { id: "Bieter-Rückschreiben", label: "Bieter-Rückschreiben" },
                      { id: "Mehrkostenanmeldung § 7.4", label: "Mehrkosten § 7.4" },
                      { id: "Behinderungsanzeige", label: "Behinderungsanzeige" },
                      { id: "Bedenkenanmeldung § 6.5", label: "Bedenkenanmeldung § 6.5" }
                    ].map((item) => (
                      <button
                        key={item.id}
                        onClick={() => handleGenerateAiLetter(item.id)}
                        disabled={isGeneratingLetter}
                        className={`min-h-[44px] px-3 rounded-xl text-sm font-semibold transition-all flex items-center justify-center gap-1.5 border ${
                          selectedLetterType === item.id
                            ? "bg-blue-600 text-white border-blue-600 shadow-sm"
                            : "bg-white text-zinc-700 border-zinc-200 hover:bg-blue-50 hover:text-blue-700"
                        }`}
                      >
                        {isGeneratingLetter && selectedLetterType === item.id ? (
                          <div className="w-3 h-3 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                        ) : (
                          <Wand2 className="w-3.5 h-3.5" />
                        )}
                        <span>{item.label}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Letter Body Display */}
                <div className="bg-white p-4 sm:p-6 md:p-8 wrap-anywhere rounded-2xl border border-zinc-200 shadow-sm font-serif text-zinc-800 leading-relaxed text-base space-y-4">
                  {customGeneratedLetter ? (
                    <>
                      <p className="font-bold text-lg text-zinc-900 border-b border-zinc-100 pb-3">Betreff: {customGeneratedLetter.subject}</p>
                      <p className="font-medium">{customGeneratedLetter.salutation}</p>
                      {customGeneratedLetter.bodyParagraphs.map((p, idx) => (
                        <p key={idx}>{p}</p>
                      ))}
                      <div className="my-4 p-4 bg-blue-50/60 rounded-xl border border-blue-100 font-sans text-xs space-y-1">
                        <span className="font-bold text-blue-800 block">Rechtliche ÖNORM-Verweise:</span>
                        <ul className="list-disc pl-4 space-y-0.5 text-blue-900">
                          {customGeneratedLetter.normParagraphs.map((n, idx) => (
                            <li key={idx}>{n}</li>
                          ))}
                        </ul>
                      </div>
                      <p className="pt-2 whitespace-pre-line">{customGeneratedLetter.closing}</p>
                    </>
                  ) : (
                    <>
                      <p className="font-bold mb-4 text-zinc-900">Betreff: {report.clarificationLetter.subject}</p>
                      <p className="mb-4">{report.clarificationLetter.salutation}</p>
                      <p className="mb-4">{report.clarificationLetter.body}</p>
                      <ul className="list-disc pl-6 mb-4 space-y-2">
                        {report.clarificationLetter.bullets.map((b, i) => (
                          <li key={i}>{b}</li>
                        ))}
                      </ul>
                      <p>{report.clarificationLetter.closing}</p>
                    </>
                  )}
                </div>

                <div className="flex justify-end print:hidden">
                  <button 
                    disabled={copyPending} aria-label="Text in Zwischenablage kopieren"
                    onClick={() => {
                      if(!ownsControls())return;
                      const text = customGeneratedLetter 
                        ? `${customGeneratedLetter.subject}\n\n${customGeneratedLetter.salutation}\n\n${customGeneratedLetter.bodyParagraphs.join("\n\n")}\n\nÖNORM-Verweise:\n${customGeneratedLetter.normParagraphs.join("\n")}\n\n${customGeneratedLetter.closing}`
                        : `${report.clarificationLetter?.subject}\n\n${report.clarificationLetter?.salutation}\n\n${report.clarificationLetter?.body}\n\n${report.clarificationLetter?.bullets.join("\n")}\n\n${report.clarificationLetter?.closing}`;
                      void copies.current.copy(text,'letter');
                    }}
                    className="flex items-center gap-2 px-6 py-3 bg-white border border-zinc-200 hover:bg-zinc-50 text-zinc-700 rounded-xl font-medium transition-colors shadow-sm"
                  >
                    {copiedLetter ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
                    <span>{copiedLetter ? "Kopiert!" : "Text in Zwischenablage kopieren"}</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* AI Suggested Features: Interactive AI Report Assistant */}
        <div className="bg-white rounded-3xl overflow-hidden border border-blue-200 shadow-md print:hidden">
          <button 
            onClick={() => toggleSection('aiAssistant')} aria-expanded={expandedSections.aiAssistant}
            className="w-full flex items-center justify-between gap-3 text-left p-4 sm:p-6 bg-gradient-to-r from-blue-900 to-indigo-950 text-white transition-colors"
          >
            <div className="flex min-w-0 items-center gap-3">
              <div className="shrink-0 w-10 h-10 bg-blue-500/20 text-blue-300 rounded-xl flex items-center justify-center border border-blue-400/30">
                <Sparkles className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h2 className="wrap-anywhere hyphens-auto text-lg sm:text-xl font-semibold text-white">RiskBau AI Assistent zum Prüfbericht</h2>
                <p className="text-xs text-blue-200">Stelle Detailfragen oder generiere KI-basierte ÖNORM-Klauseln</p>
              </div>
            </div>
            {expandedSections.aiAssistant ? <ChevronUp className="w-5 h-5 shrink-0 text-blue-200" /> : <ChevronDown className="w-5 h-5 shrink-0 text-blue-200" />}
          </button>
          
          {!expandedSections.aiAssistant && assistantStatus && <div className="p-4">{assistantStatus}</div>}
          {expandedSections.aiAssistant && (
            <div className="p-4 sm:p-6 md:p-8 space-y-6 bg-zinc-50/50">
              
              <div className="space-y-3">
                <span className="text-xs font-semibold uppercase tracking-wider text-zinc-500 block">
                  Empfohlene KI-Schnellfragen zum Bericht:
                </span>
                <div className="flex flex-wrap gap-2">
                  {[
                    "Wie wehre ich unberechtigte Pönalen ab?",
                    "Welche Nachtragsforderung ist angemessen?",
                    "Schreibe eine ÖNORM B 2110 Baustrom-Klausel"
                  ].map((sampleQ, idx) => (
                    <button
                      key={idx}
                      onClick={() => handleAskReportAi(sampleQ)}
                      className="min-h-[44px] text-left text-sm font-medium bg-white hover:bg-blue-50 hover:text-blue-700 text-zinc-700 px-3 py-2 rounded-xl border border-zinc-200/80 transition-all shadow-2xs"
                    >
                      "{sampleQ}"
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex gap-2">
                <input
                  type="text" aria-label="Frage zum Bericht" enterKeyHint="send"
                  value={reportAiQuery}
                  onChange={(e) => {if(ownsControls())setReportAiQuery(e.target.value);}}
                  onKeyDown={(e) => e.key === "Enter" && handleAskReportAi(reportAiQuery)}
                  placeholder="Frage an den RiskBau AI Assistenten stellen..."
                  className="flex-1 min-w-0 min-h-[48px] px-4 py-3 bg-white border border-zinc-200 rounded-xl text-zinc-900 placeholder:text-zinc-400 focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:outline-none text-sm shadow-2xs"
                />
                <button
                  onClick={() => handleAskReportAi(reportAiQuery)}
                  disabled={isAiLoading || !reportAiQuery.trim()}
                  className="min-h-[48px] px-4 sm:px-6 py-3 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white rounded-xl font-medium text-sm transition-colors flex items-center gap-2 shadow-sm shrink-0"
                >
                  <Send className="w-4 h-4" />
                  <span>{isAiLoading ? "Analysiere..." : "Senden"}</span>
                </button>
              </div>

              {assistantStatus}

              {/* Chat Answers */}
              <div className="space-y-4 pt-2">
                {reportAiHistory.map((item, idx) => (
                  <div key={idx} data-outcome className="scroll-mt-20 scroll-mb-4 bg-white p-4 sm:p-5 rounded-2xl border border-zinc-200 shadow-2xs space-y-2">
                    <p className="font-semibold text-zinc-900 text-sm flex items-center gap-2">
                      <Sparkles className="w-4 h-4 text-blue-600 shrink-0" />
                      <span>"{item.q}"</span>
                    </p>
                    <p className="text-zinc-700 text-sm leading-relaxed whitespace-pre-line wrap-anywhere">{item.a}</p>
                    <div>
                      <button
                        disabled={copyPending} aria-label={`Antwort ${idx+1} kopieren`}
                        onClick={() => copyClauseToClipboard(item.a, `ai-${idx}`)}
                        className="min-h-[44px] text-sm text-blue-700 hover:text-blue-800 font-medium inline-flex items-center gap-1"
                      >
                        {copiedIndex === `ai-${idx}` ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                        <span>{copiedIndex === `ai-${idx}` ? "Kopiert!" : "Antwort kopieren"}</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>

            </div>
          )}
        </div>
        
      </main>
      <section aria-label="Vollständiger Druckbericht" className="report-print-only" data-testid="complete-print-report"><pre>{reportText(report)}</pre></section>

      {/* PRINT SPECIFIC STYLES */}
      <style dangerouslySetInnerHTML={{__html: `
        .report-print-only { display: none; }
        @media print {
          .report-print-only { display: block; margin: 0; padding: 0; }
          .report-print-only pre { white-space: pre-wrap; overflow-wrap: anywhere; font: 10pt/1.5 sans-serif; }
          body { background: white !important; }
          .print\\:hidden { display: none !important; }
          .print\\:border-none { border: none !important; }
          .print\\:shadow-none { box-shadow: none !important; }
          .print\\:break-inside-avoid { break-inside: avoid !important; }
          .print\\:m-0 { margin: 0 !important; }
          .print\\:p-0 { padding: 0 !important; }
        }
      `}} />
    </div>
  );
}
