import {apiFetch} from '../lib/apiFetch';
import {createDocumentReader,documentText,MAX_TEXT_CHARS} from '../lib/documentIntake';
import {createReportToolAttempts} from '../lib/reportToolAttempt';
import {createReportCopies,createReportClipboardGate} from '../lib/reportActions';
import {ReportHistoryList,restoreReportFocus} from './ReportHistoryList';
import React, { useState, useRef, useEffect, useLayoutEffect } from "react";
import { Camera, Clock, FileSearch, MessageCircle, PenLine, Euro } from "lucide-react";
import Wordmark from "./Wordmark";
import {AnalysisCancelled} from "../lib/analysisLifecycle";
import { requestAi, clauseResult, priceResult, chatResult } from "../lib/aiRequest";
import {revealOutcome} from "../lib/revealOutcome";
import { AnalysisResult, User, DUMMY_TEMPLATES, ClauseOptimizerResult, PriceBenchmarkResult } from "../types";

type AnalysisFeedback =
  | {kind: 'ready'; report: AnalysisResult}
  | {kind: 'stopped' | 'failed'; message: string};

export type DocumentDraft = {
  customText: string;
  documentName: string;
  fileData: {base64: string; mimeType: string} | null;
  showPasteArea: boolean;
};

type Tab = "check" | "clause" | "pricing" | "voice" | "history";
const NAV_ITEMS: {tab: Tab; label: string; short: string; Icon: typeof Clock}[] = [
  {tab: "check", label: "Dokument prüfen", short: "Prüfen", Icon: FileSearch},
  {tab: "clause", label: "Klausel umformulieren", short: "Klausel", Icon: PenLine},
  {tab: "pricing", label: "Richtpreis schätzen", short: "Preise", Icon: Euro},
  {tab: "voice", label: "Fragen stellen", short: "Fragen", Icon: MessageCircle},
  {tab: "history", label: "Mein Verlauf", short: "Verlauf", Icon: Clock},
];

const SAMPLE_CLAUSES = [
  {name: "Vertragsstrafe auch bei Schlechtwetter", text: "Der Auftragnehmer haftet für jegliche Verzögerung der Bauarbeiten mit einer Konventionalstrafe von EUR 2.500,- pro Tag ohne Abzug witterungsbedingter Tage."},
  {name: "Entsorgung ohne Vergütung", text: "Sämtlicher Bauschutt und Kontaminationen auf der Baustelle sind ohne gesonderte Aufstellung vom Auftragnehmer auf eigene Kosten zu entsorgen."},
  {name: "Gehwegsicherung im Einheitspreis", text: "Baustelleneinrichtung und Sicherungen nach Magistrat MA 46 sind vollumfänglich in die Einheitspreise einzukalkulieren."},
];

interface DashboardProps {
  user: User;
  /** True for a verified account, false for the local demo. */
  signedIn?: boolean;
  clipboardGate?:ReturnType<typeof createReportClipboardGate>;
  analysisPending: boolean;
  onLogout: () => void;
  onSelectReport: (report: AnalysisResult, origin?:'history'|'analysis') => void;
  returnReportId?:string|null;
  initialDocumentDraft?: DocumentDraft | null;
  onDocumentDraftChange?: (draft: DocumentDraft | null) => void;
  onAnalyzeStart: (payload: any) => Promise<AnalysisResult>;
  onCancelAnalysis?: () => boolean | void;
  history: AnalysisResult[];
  historyReadable?: boolean;
  onClearHistory: () => void;
  onReloadHistory?: () => void;
  onDeleteHistoryItem: (id: string) => boolean | void;
}

export default function Dashboard({ 
  user, signedIn = false, analysisPending, clipboardGate,
  onLogout, 
  onSelectReport, 
  onAnalyzeStart, onCancelAnalysis=()=>false,
  history, historyReadable = true,
  onClearHistory, onReloadHistory,
  onDeleteHistoryItem, returnReportId=null, initialDocumentDraft, onDocumentDraftChange
}: DashboardProps) {
  
  const [activeTab, commitActiveTab] = useState<Tab>(returnReportId?'history':'check');
  const activeTabRef = useRef(activeTab);
  const historyRoot=useRef<HTMLDivElement|null>(null);
  useEffect(()=>{restoreReportFocus(historyRoot.current,returnReportId);},[]);
  const removalFocus=useRef<{targetId:string;formerControl:Element}|null>(null);
  useEffect(()=>{
    const intent=removalFocus.current;
    removalFocus.current=null;
    const root=historyRoot.current;
    if(!root||!intent||activeTab!=='history')return;
    const {activeElement,body}=root.ownerDocument;
    if(activeElement===body||activeElement===intent.formerControl)restoreReportFocus(root,intent.targetId);
  },[history,activeTab]);

  function deleteHistoryReport(id:string){
    const index=history.findIndex(report=>report.id===id);
    if(index<0)return;
    const root=historyRoot.current;
    const focused=root?.ownerDocument.activeElement;
    const focusedReport=focused?.closest('li')?.querySelector<HTMLButtonElement>('button[data-report-id]');
    const restoreFocus=focused&&root?.contains(focused)&&focusedReport?.dataset.reportId===id;
    if(!onDeleteHistoryItem(id)||!restoreFocus||!focused)return;
    const targetId=history[index+1]?.id??history[index-1]?.id??id;
    removalFocus.current={targetId,formerControl:focused};
  }
  const [customText, setCustomText] = useState(initialDocumentDraft?.customText ?? "");
  const [fileData, setFileData] = useState<DocumentDraft["fileData"]>(initialDocumentDraft?.fileData ?? null);
  const [pendingFileName, setPendingFileName] = useState<string | null>(null);
  const fileReading = pendingFileName !== null;
  const [documentName, setDocumentName] = useState(initialDocumentDraft?.documentName ?? "");
  const [loading, setLoading] = useState(false);
  const [analysisFeedback, commitAnalysisFeedback] = useState<AnalysisFeedback | null>(null);
  const liveAnalysisFeedback = useRef<AnalysisFeedback | null>(null);
  const setAnalysisFeedback = (feedback: AnalysisFeedback | null) => {
    liveAnalysisFeedback.current = feedback;
    commitAnalysisFeedback(feedback);
  };
  const openFinishedAnalysis = () => {
    if (!analysisView.current || analysisFeedback?.kind !== 'ready' ||
        liveAnalysisFeedback.current !== analysisFeedback || analysisAttempt.current !== null) return;
    setAnalysisFeedback(null);
    onSelectReport(analysisFeedback.report, 'analysis');
  };
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [showPasteArea, setShowPasteArea] = useState(initialDocumentDraft?.showPasteArea ?? false);
  const analysisView=useRef(true),analysisAttempt=useRef<symbol|null>(null);
  const toolView = useRef<object | null>(null);
  const renderedToolView = {};
  // Claim ownership on commit, not during render: React may run a render and discard it,
  // which would leave the visible controls without an owner and silently ignore every click.
  useLayoutEffect(()=>{toolView.current = renderedToolView;});
  const ownsToolView = () => analysisView.current && toolView.current === renderedToolView;
  const editToolInput = (setValue: (value: string) => void, current: string, next: string) => {
    if (next === current) return;
    toolView.current = null;
    setValue(next);
  };
  const analysisInFlight = loading || analysisPending;
  const documentView=useRef<object|null>(null),documentRevision=useRef(0);
  const renderedDocument={},reviewedRevision=documentRevision.current;
  const renderedAttempt=analysisAttempt.current;
  useLayoutEffect(()=>{documentView.current=renderedDocument;});
  const ownsDocumentView=()=>analysisView.current&&activeTab==='check'&&documentView.current===renderedDocument;
  const canEditDocument=()=>ownsDocumentView()&&analysisAttempt.current===null&&!analysisPending;
  const ownsReviewedInput=()=>canEditDocument()&&documentRevision.current===reviewedRevision;
  const setActiveTab=(next:typeof activeTab)=>{
    const previous = activeTabRef.current;
    if (next === previous) return;
    activeTabRef.current = next;
    documentRevision.current++;
    documentView.current=null;
    toolView.current = null;
    tools.current.cancelAll();
    if (previous === "check") cancelFileRead();
    commitActiveTab(next);
    globalThis.scrollTo?.(0, 0);
  };
  useEffect(()=>{analysisView.current=true;return()=>{analysisView.current=false;analysisAttempt.current=null;};},[]);
  
  const [voiceQuery, setVoiceQuery] = useState("");
  const [voiceAnswers, setVoiceAnswers] = useState<Array<{ q: string; a: string }>>([]);
  const [voiceLoading, setVoiceLoading] = useState(false);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [clauseError, setClauseError] = useState<string | null>(null);
  const [priceError, setPriceError] = useState<string | null>(null);


  const [clauseInputText, setClauseInputText] = useState("");
  const [targetNorm, setTargetNorm] = useState("ÖNORM B 2110");
  const [clauseOptimizedResult, setClauseOptimizedResult] = useState<ClauseOptimizerResult | null>(null);
  const [isClauseLoading, setIsClauseLoading] = useState(false);
  const [copiedClause, setCopiedClause] = useState(false);

  const [pricingPosInput, setPricingPosInput] = useState("");
  const [pricingDistrict, setPricingDistrict] = useState("1100 Favoriten");
  const [priceBenchmarkResult, setPriceBenchmarkResult] = useState<PriceBenchmarkResult | null>(null);
  const [isPricingLoading, setIsPricingLoading] = useState(false);

  const [dragging, setDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const intake=useRef(createDocumentReader(()=>new FileReader()));
  useEffect(()=>()=>intake.current.cancel(),[]);
  const cancelFileRead = () => {
    intake.current.cancel();
    setPendingFileName(null);
  };
  const clearDocument = () => {
    documentRevision.current++;
    cancelFileRead();
    setFileData(null);
    setDocumentName("");
    setCustomText("");
    setErrorMsg(null);
  };

  const documentOwner = useRef(user);
  useEffect(() => {
    if (documentOwner.current === user) {
      onDocumentDraftChange?.({customText, documentName, fileData, showPasteArea});
    }
  }, [user, customText, documentName, fileData, showPasteArea, onDocumentDraftChange]);
  useEffect(() => {
    if (documentOwner.current === user) return;
    documentOwner.current = user;
    onDocumentDraftChange?.(null);
    clearDocument();
    setShowPasteArea(false);
  }, [user, onDocumentDraftChange]);
  const tools=useRef(createReportToolAttempts());
  const clauseContext=JSON.stringify([user,clauseInputText,targetNorm]),priceContext=JSON.stringify([user,pricingPosInput,pricingDistrict]),chatContext=JSON.stringify([user,customText,pricingDistrict]);
  const clauseOutputScope=useRef<string|null>(null),priceOutputScope=useRef<string|null>(null),chatOutputScope=useRef<string|null>(null);
  const visibleVoiceAnswers=chatOutputScope.current===chatContext?voiceAnswers:[];
  const scopes={clause:JSON.stringify([user,clauseInputText,targetNorm,activeTab]),price:JSON.stringify([user,pricingPosInput,pricingDistrict,activeTab]),chat:JSON.stringify([user,customText,pricingDistrict,activeTab])};
  const scopesRef=useRef(scopes);scopesRef.current=scopes;
  const [copyError,setCopyError]=useState<string|null>(null),[copyPending,setCopyPending]=useState(false);
  const copies=useRef(createReportCopies(text=>navigator.clipboard.writeText(text),id=>setCopiedClause(id!==null),setCopyError,cb=>setTimeout(cb,2000),clipboardGate,setCopyPending));
  const clearCopy=()=>{copies.current.invalidate();setCopiedClause(false);setCopyPending(false);setCopyError(null);};
  useEffect(()=>()=>{tools.current.cancelAll();copies.current.invalidate();},[]);
  useEffect(()=>{tools.current.cancelAll();setIsClauseLoading(false);setIsPricingLoading(false);setVoiceLoading(false);clearCopy();},[activeTab]);
  useEffect(()=>{tools.current.cancel('clause');setIsClauseLoading(false);setClauseOptimizedResult(null);setClauseError(null);clearCopy();},[clauseInputText,targetNorm,user]);
  useEffect(()=>{tools.current.cancel('price');setIsPricingLoading(false);setPriceBenchmarkResult(null);setPriceError(null);},[pricingPosInput,pricingDistrict,user]);
  useEffect(()=>{tools.current.cancel('chat');setVoiceLoading(false);setVoiceAnswers([]);setVoiceError(null);},[customText,pricingDistrict,user]);
  const displayedToolSignals = {
    clause: tools.current.signal('clause'),
    price: tools.current.signal('price'),
    chat: tools.current.signal('chat')
  };
  const cancelTool=(key:'clause'|'price'|'chat')=>{
    const signal = displayedToolSignals[key];
    if (!ownsToolView() || !signal || !tools.current.cancel(key, signal)) return;
    toolView.current = null;
    const message='Anfrage beendet. Eingabe und bisheriges Ergebnis bleiben erhalten. Bereits gestartete Verarbeitung kann nicht zurückgerufen werden.';
    if(key==='clause'){setIsClauseLoading(false);setClauseError(message);}else if(key==='price'){setIsPricingLoading(false);setPriceError(message);}else{setVoiceLoading(false);setVoiceError(message);}
  };
  const beginDisplayedTool = (key: 'clause' | 'price' | 'chat') => {
    if (!ownsToolView()) return null;
    const attempt = tools.current.begin(key);
    if (attempt) toolView.current = null;
    return attempt;
  };
  const handleOptimizeClause = async () => {
    if(!clauseInputText.trim())return;const attempt=beginDisplayedTool('clause');if(!attempt)return;const source=scopes.clause;const current=()=>attempt.current()&&scopesRef.current.clause===source;
    setIsClauseLoading(true);setClauseError(null);
    try{const result=await requestAi('/api/ai/optimize-clause',{clauseText:clauseInputText,targetNorm,companyType:user.companyType},clauseResult,apiFetch,attempt.signal);if(current()){clearCopy();clauseOutputScope.current=clauseContext;setClauseOptimizedResult(result);}}
    catch(error){if(current())setClauseError((error as Error).message);}
    finally{if(attempt.finish()&&scopesRef.current.clause===source)setIsClauseLoading(false);}
  };
  const handleBenchmarkPricing = async () => {
    if(!pricingPosInput.trim())return;const attempt=beginDisplayedTool('price');if(!attempt)return;const source=scopes.price;const current=()=>attempt.current()&&scopesRef.current.price===source;
    setIsPricingLoading(true);setPriceError(null);
    try{const result=await requestAi('/api/ai/benchmark-pricing',{positionName:pricingPosInput,viennaDistrict:pricingDistrict,companyType:user.companyType},priceResult,apiFetch,attempt.signal);if(current()){priceOutputScope.current=priceContext;setPriceBenchmarkResult(result);}}
    catch(error){if(current())setPriceError((error as Error).message);}
    finally{if(attempt.finish()&&scopesRef.current.price===source)setIsPricingLoading(false);}
  };
  const content=useRef<HTMLElement|null>(null);
  useEffect(()=>{revealOutcome(content.current);},[clauseError,priceError,voiceError,clauseOptimizedResult,priceBenchmarkResult,voiceAnswers]);
  const copyClauseText=(text:string)=>{void copies.current.copy(text,'clause');};

  const handleSelectTemplate = (templateId: string) => {
    if (!ownsReviewedInput()) return;
    const tmpl = DUMMY_TEMPLATES.find(t => t.id === templateId);
    if (tmpl) {
      documentRevision.current++;
      cancelFileRead();
      setFileData(null);
      setDocumentName(tmpl.fileName);
      setCustomText(tmpl.rawText);
      setShowPasteArea(true);
      setErrorMsg(null);
    }
  };

  const handleAskVoice = async (queryText:string) => {
    if(!queryText.trim())return;const attempt=beginDisplayedTool('chat');if(!attempt)return;const source=scopes.chat;const current=()=>attempt.current()&&scopesRef.current.chat===source;
    const q=queryText.trim();setVoiceLoading(true);setVoiceError(null);
    try{const data=await requestAi('/api/voice-chat',{history:[{role:'user',text:q}],customText,companyType:user.companyType,viennaDistrict:pricingDistrict},chatResult,apiFetch,attempt.signal);if(current()){chatOutputScope.current=chatContext;setVoiceAnswers(prev=>[...prev,{q,a:data.replyText}]);setVoiceQuery(prev=>prev.trim()===q?'':prev);}}
    catch(error){if(current())setVoiceError((error as Error).message);}
    finally{if(attempt.finish()&&scopesRef.current.chat===source)setVoiceLoading(false);}
  };

  const openFilePicker = (camera = false) => {
    const input = fileInputRef.current;
    if (!input) return;
    // One input serves both buttons: "capture" makes phones open the camera straight away.
    const accepted = input.accept;
    if (camera) { input.accept = 'image/jpeg'; input.setAttribute('capture', 'environment'); }
    input.click();
    input.accept = accepted;
    input.removeAttribute('capture');
  };
  const handleFileUpload=(e:React.ChangeEvent<HTMLInputElement>)=>{
    const file=e.target.files?.[0];e.currentTarget.value='';
    readFile(file);
  };
  const readFile=(file:File|undefined)=>{
    if (!file || !ownsReviewedInput()) return;
    intake.current.read(file,state=>{
      documentRevision.current++;
      if (state.kind === "reading") {
        setPendingFileName(state.name);
        setErrorMsg(null);
        return;
      }
      setPendingFileName(null);
      if (state.kind === "ready") {
        setDocumentName(state.value.documentName);
        setCustomText(state.value.text);
        setFileData(state.value.fileData);
        setErrorMsg(null);
      } else {
        setErrorMsg(state.message);
      }
    });
  };

  const handleStartCheck = async () => {
    if(!ownsReviewedInput()||loading)return;
    setErrorMsg(null);
    if (fileReading) { setErrorMsg("Datei wird noch gelesen."); return; }
    if (!customText.trim() && !fileData) {
      setErrorMsg("Bitte füge einen Text ein oder lade ein Dokument hoch.");
      return;
    }

    if(!fileData){try{documentText(customText);}catch(error){setErrorMsg((error as Error).message);return;}}
    documentRevision.current++;
    const attempt=Symbol('analysis');analysisAttempt.current=attempt;
    setAnalysisFeedback(null);
    const current=()=>analysisView.current&&analysisAttempt.current===attempt;
    setLoading(true);
    try {
      const report = await onAnalyzeStart({
        documentText: fileData ? "" : customText,
        fileData,
        documentType: "Ausschreibung",
        documentName: documentName || "Eingefügter Text",
        companyType: user.companyType || "Baumeister",
        viennaDistrict: "Ganz Wien & Umgebung"
      });
      if(!current())return;
      analysisAttempt.current=null;setLoading(false);
      if (activeTabRef.current === 'check') onSelectReport(report, 'analysis');
      else setAnalysisFeedback({kind: 'ready', report});
    } catch (err: any) {
      if(!current())return;
      analysisAttempt.current=null;
      setLoading(false);
      if(err instanceof AnalysisCancelled)return;
      setAnalysisFeedback({
        kind: 'failed',
        message: err instanceof Error ? err.message : "Die Analyse ist derzeit nicht verfügbar. Deine Eingabe bleibt erhalten.",
      });
    }
  };

  const stopAnalysis=()=>{
    if (!analysisView.current || activeTabRef.current !== activeTab ||
        analysisAttempt.current !== renderedAttempt || (!renderedAttempt && !analysisPending) ||
        onCancelAnalysis() !== true) return;
    analysisAttempt.current=null;
    setLoading(false);
    setAnalysisFeedback({
      kind: 'stopped',
      message: 'Warten beendet. Dein Dokument bleibt erhalten. Bereits gestartete Verarbeitung kann weiterlaufen. Du kannst bewusst erneut versuchen.',
    });
  };

  const noticeError = 'notice notice-error scroll-mt-20 scroll-mb-28';
  // Shown right below the button that started the request, where it is still on screen on a phone.
  const requestStatus = (busy: boolean, key: 'clause'|'price'|'chat', cancelLabel: string) => busy && (
    <div className="notice flex flex-wrap items-center justify-between gap-2">
      <p role="status">Anfrage läuft. Bisherige Ergebnisse bleiben erhalten.</p>
      <button type="button" className="btn" onClick={()=>cancelTool(key)}>{cancelLabel}</button>
    </div>
  );

  return (
    <div className="flex min-h-screen flex-col md:flex-row">
      <nav aria-label="Bereiche" className="fixed inset-x-0 bottom-0 z-50 flex border-t border-edge bg-paper pb-[env(safe-area-inset-bottom)] md:hidden">
        {NAV_ITEMS.map(({tab, short, Icon}) => (
          <button
            key={tab}
            type="button"
            aria-current={activeTab === tab ? "page" : undefined}
            onClick={() => setActiveTab(tab)}
            className={`-mt-px flex min-h-[60px] min-w-0 flex-1 flex-col items-center justify-center gap-1 border-t-3 ${activeTab === tab ? "border-ink font-bold" : "border-transparent text-soft"}`}
          >
            <Icon aria-hidden="true" className="h-5 w-5" />
            <span className="text-[13px] leading-none">{short}</span>
          </button>
        ))}
      </nav>

      <aside className="sticky top-0 hidden h-[100dvh] w-60 shrink-0 flex-col overflow-y-auto border-r border-line bg-paper py-6 md:flex lg:w-64">
        <div>
          <div className="px-5">
            <Wordmark className="text-3xl" />
            <p className="mt-2 text-soft wrap-anywhere">{user.companyName}</p>
          </div>
          <nav aria-label="Bereiche" className="mt-6">
            {NAV_ITEMS.map(({tab, label}) => (
              <button
                key={tab}
                type="button"
                aria-current={activeTab === tab ? "page" : undefined}
                onClick={() => setActiveTab(tab)}
                className={`block min-h-[48px] w-full px-5 py-2 text-left ${activeTab === tab ? "bg-ink font-semibold text-paper" : "hover:bg-ground"}`}
              >{label}</button>
            ))}
          </nav>
        </div>
        <button type="button" onClick={onLogout} className="mt-4 min-h-[48px] border-t border-line px-5 pt-2 text-left text-soft hover:text-ink hover:underline">Abmelden</button>
      </aside>

      <main ref={content} className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-40 flex items-center justify-between border-b border-line bg-paper px-4 py-1.5 md:hidden">
          <Wordmark />
          <button type="button" onClick={onLogout} className="btn btn-text">Abmelden</button>
        </header>

        <div className="w-full max-w-3xl flex-1 px-4 py-6 sm:px-6 md:p-8 lg:px-14 lg:py-12">
          {activeTab !== 'check' && analysisInFlight && (
            <div className="notice mb-6 flex flex-wrap items-center justify-between gap-2">
              <p role="status">Die Analyse läuft weiter. Du kannst hier bleiben.</p>
              <button type="button" className="btn" onClick={stopAnalysis}>Warten auf Analyse beenden</button>
            </div>
          )}
          {analysisFeedback && (analysisFeedback.kind === 'ready' ? (
            <div className="notice mb-6 flex flex-wrap items-center justify-between gap-2">
              <p role="status">Analyse abgeschlossen. Du kannst den Bericht jetzt öffnen.</p>
              <button type="button" className="btn" onClick={openFinishedAnalysis}>Analysebericht öffnen</button>
            </div>
          ) : (
            <p role={analysisFeedback.kind === 'failed' ? 'alert' : 'status'} className={`mb-6 notice ${analysisFeedback.kind === 'failed' ? 'notice-error' : ''}`}>{analysisFeedback.message}</p>
          ))}

          {activeTab === "check" && (
            <div>
              <h1 className="text-3xl sm:text-4xl">Dokument prüfen</h1>
              <p className="mt-2 text-lg">Vertrag, Ausschreibung oder Angebot. Du bekommst einen Bericht mit den Stellen, die dich Geld kosten können.</p>

              <div className="mt-6 space-y-4">
                {!documentName && !showPasteArea && (
                  <div
                    role="button" tabIndex={analysisInFlight ? -1 : 0} aria-disabled={analysisInFlight} aria-label="Dokument auswählen"
                    onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();if(canEditDocument())openFilePicker();}}}
                    onClick={() => { if (ownsReviewedInput()) openFilePicker(); }}
                    onDragOver={e => { e.preventDefault(); if (!analysisInFlight) setDragging(true); }}
                    onDragLeave={() => setDragging(false)}
                    onDrop={e => { e.preventDefault(); setDragging(false); readFile(e.dataTransfer.files[0]); }}
                    className={`border-2 border-dashed bg-paper p-6 hover:border-ink sm:p-10 ${dragging ? "border-ink" : "border-edge"}`}
                  >
                    <p className="font-display text-2xl font-bold [font-stretch:86%]">Datei auswählen<span className="hidden pointer-fine:inline"> oder hierher ziehen</span></p>
                    <p className="mt-2">PDF, Foto (JPEG, PNG, WebP) oder Textdatei (UTF-8), höchstens 10 MB. Word-Dateien bitte vorher als PDF speichern.</p>
                  </div>
                )}

                {!documentName && !showPasteArea && (
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={analysisInFlight}
                      onClick={() => { if (ownsReviewedInput()) openFilePicker(true); }}
                      className="btn hidden flex-1 pointer-coarse:inline-flex"
                    >
                      <Camera aria-hidden="true" className="h-5 w-5" />
                      <span>Seite fotografieren</span>
                    </button>
                    <button
                      type="button"
                      disabled={analysisInFlight}
                      onClick={() => { if (ownsReviewedInput()) setShowPasteArea(true); }}
                      className="btn pointer-coarse:flex-1"
                    >Text einfügen</button>
                  </div>
                )}

                {documentName && (
                  <div className="sheet flex flex-col justify-between gap-2 p-4 sm:flex-row sm:items-center sm:p-6">
                    <h2 className="min-w-0 text-xl wrap-anywhere">{documentName}</h2>
                    <button type="button" disabled={analysisInFlight} onClick={() => { if (ownsReviewedInput()) clearDocument(); }} className="btn btn-text self-start sm:self-auto">Entfernen</button>
                  </div>
                )}

                {fileReading && (
                  <div className="notice flex flex-wrap items-center justify-between gap-3">
                    <p role="status" className="min-w-0 wrap-anywhere">Datei wird gelesen: {pendingFileName}</p>
                    <button
                      type="button"
                      className="btn"
                      onClick={() => {
                        if (!ownsReviewedInput()) return;
                        documentRevision.current++;
                        cancelFileRead();
                      }}
                    >Dateilesen abbrechen</button>
                  </div>
                )}

                <input
                  type="file"
                  ref={fileInputRef}
                  onChange={handleFileUpload}
                  disabled={analysisInFlight}
                  className="hidden"
                  accept=".txt,.pdf,.png,.jpg,.jpeg,.webp"
                />

                {showPasteArea && !documentName && (
                  <div>
                    <div className="flex items-center justify-between">
                      <label htmlFor="document-text" className="font-semibold">Text aus dem Dokument</label>
                      <button
                        type="button"
                        disabled={analysisInFlight}
                        onClick={() => {
                          if (!ownsReviewedInput()) return;
                          setShowPasteArea(false);
                          clearDocument();
                        }}
                        className="btn btn-text"
                      >Abbrechen</button>
                    </div>
                    <textarea
                      id="document-text"
                      value={customText} maxLength={MAX_TEXT_CHARS} aria-label="Dokumenttext"
                      onChange={(e) => {
                        if (!canEditDocument() || (documentRevision.current===reviewedRevision&&e.target.value===customText&&!fileReading&&!fileData)) return;
                        documentRevision.current++;
                        cancelFileRead();
                        setFileData(null);
                        setCustomText(e.target.value);
                      }}
                      placeholder="Vertragstext hier einfügen"
                      className="field min-h-[220px] resize-y"
                      disabled={analysisInFlight}
                    />
                  </div>
                )}
                {(documentName || showPasteArea) && (
                  <button type="button" disabled={analysisInFlight} className="btn btn-text" onClick={() => { if (ownsReviewedInput()) openFilePicker(); }}>Andere Datei auswählen</button>
                )}

                {errorMsg && <p role="alert" className={noticeError}>{errorMsg}</p>}

                <div>
                  <button
                    type="button"
                    onClick={handleStartCheck}
                    disabled={loading || analysisPending || fileReading || (!customText.trim() && !fileData)}
                    className="btn btn-main w-full text-lg sm:w-auto"
                  >{loading ? <span role="status">Analyse angefordert. Bitte warten…</span> : <span>Risiken jetzt finden</span>}</button>
                  {(loading||analysisPending)&&<button type="button" className="btn min-h-[44px] mt-2 w-full sm:mt-0 sm:ml-2 sm:w-auto" onClick={stopAnalysis}>Warten auf Analyse beenden</button>}
                  {!customText.trim() && !fileData && <p className="mt-2 text-soft">Bitte lade zuerst ein Dokument hoch.</p>}
                  <p className="mt-2 text-soft">{signedIn
                    ? "Erst beim Start der Analyse wird dein Dokument an den KI-Dienst Google Gemini übermittelt. Der Bericht wird in diesem Browser gespeichert."
                    : "Die Datei wird zuerst nur in diesem Browser gelesen. Berichte im Demo-Verlauf kann jeder an diesem Gerät sehen; sie werden nicht automatisch gelöscht."}</p>
                </div>
              </div>

              {!documentName && !showPasteArea && (
                <section className="mt-10">
                  <h2 className="text-xl">Kein Dokument zur Hand? Nimm ein Beispiel</h2>
                  <ul className="mt-3 border-b border-edge">
                    {DUMMY_TEMPLATES.map((tmpl) => (
                      <li key={tmpl.id} className="border-t border-edge">
                        <button type="button" disabled={analysisInFlight} onClick={() => handleSelectTemplate(tmpl.id)} className="w-full py-3 text-left hover:underline disabled:opacity-50">
                          <span className="block font-semibold wrap-anywhere">{tmpl.title}</span>
                          <span className="block text-soft">{tmpl.viennaDistrict}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </section>
              )}
            </div>
          )}

          {activeTab === "voice" && (
            <div>
              <h1 className="text-3xl sm:text-4xl">Fragen stellen</h1>
              <p className="mt-2 text-lg">Fragen zu Verträgen, ÖNORMen und Baukosten in Wien. {customText.trim() && !fileData ? "Der Text aus „Dokument prüfen“ wird mitgeschickt." : "Die KI antwortet allgemein; ein geladenes PDF oder Foto kennt sie hier nicht."}</p>

              <div className="mt-6 flex gap-2">
                <input
                  type="text" aria-label="Deine Frage" enterKeyHint="send"
                  value={voiceQuery}
                  onChange={e => editToolInput(setVoiceQuery, voiceQuery, e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && handleAskVoice(voiceQuery)}
                  placeholder="Deine Frage"
                  className="field min-w-0 flex-1"
                />
                <button type="button" disabled={voiceLoading || !voiceQuery.trim()} onClick={() => handleAskVoice(voiceQuery)} className="btn btn-main shrink-0">
                  {voiceLoading ? "Bitte warten…" : "Senden"}
                </button>
              </div>

              <div className="mt-4 space-y-4">
                {requestStatus(voiceLoading, 'chat', 'Chat-Anfrage abbrechen')}
                {voiceError && <p role="alert" data-outcome className={noticeError}>{voiceError}</p>}
              </div>

              {visibleVoiceAnswers.map((item, i) => (
                <div key={i} data-outcome className="mt-5 scroll-mt-20 scroll-mb-28 border-t border-edge pt-4 wrap-anywhere">
                  <h2 className="text-xl">{item.q}</h2>
                  <p className="mt-2 whitespace-pre-line">{item.a}</p>
                </div>
              ))}

              <h2 className="mt-8 text-xl">Zum Beispiel</h2>
              <ul className="mt-1">
                {[
                  "Was kostet Erdaushub in Wien?",
                  "Was tun bei Pönal-Klauseln?",
                  "Wer zahlt Gehwegsicherungen nach ÖNORM?"
                ].map((sampleQ) => (
                  <li key={sampleQ}><button type="button" onClick={() => handleAskVoice(sampleQ)} className="btn btn-text justify-start text-left font-normal">{sampleQ}</button></li>
                ))}
              </ul>
            </div>
          )}

          {activeTab === "clause" && (
            <div>
              <h1 className="text-3xl sm:text-4xl">Klausel umformulieren</h1>
              <p className="mt-2 text-lg">Füge eine Klausel ein, die dich benachteiligt. Die KI schlägt eine ausgewogenere Fassung vor. Lass sie vor der Verwendung fachlich prüfen.</p>

              <div className="mt-6 space-y-5">
                <div>
                  <label htmlFor="clause-text" className="font-semibold">Klausel aus dem Vertrag</label>
                  <textarea
                    id="clause-text"
                    value={clauseInputText}
                    onChange={e => editToolInput(setClauseInputText, clauseInputText, e.target.value)}
                    placeholder="z.B. 'Der Auftragnehmer haftet für jede Verzögerung mit EUR 2.500,- pro Tag.'"
                    className="field mt-1 min-h-[150px] resize-y"
                  />
                  <p className="mt-3">Oder ein Beispiel nehmen:</p>
                  <ul>
                    {SAMPLE_CLAUSES.map(({name, text}) => (
                      <li key={name}><button type="button" onClick={() => editToolInput(setClauseInputText, clauseInputText, text)} className="btn btn-text justify-start text-left font-normal">{name}</button></li>
                    ))}
                  </ul>
                </div>

                <div>
                  <label htmlFor="target-norm" className="font-semibold">Ausrichten an</label>
                  <select
                    id="target-norm"
                    value={targetNorm}
                    onChange={e => editToolInput(setTargetNorm, targetNorm, e.target.value)}
                    className="field mt-1 sm:max-w-sm"
                  >
                    <option value="ÖNORM B 2110">ÖNORM B 2110 (Werkverträge)</option>
                    <option value="ÖNORM B 2061">ÖNORM B 2061 (Preisermittlung)</option>
                    <option value="ÖNORM B 2211">ÖNORM B 2211 (Stahlbetonbau)</option>
                    <option value="MA 46 / MA 48">Wiener Magistrats-Vorgaben</option>
                  </select>
                </div>

                <button type="button" onClick={handleOptimizeClause} disabled={isClauseLoading || !clauseInputText.trim()} className="btn btn-main w-full sm:w-auto">
                  {isClauseLoading ? "Bitte warten…" : "Vorschlag erstellen"}
                </button>

                {requestStatus(isClauseLoading, 'clause', 'Klauselanfrage abbrechen')}
                {clauseError && <p role="alert" data-outcome className={noticeError}>{clauseError}</p>}

                {clauseOptimizedResult && clauseOutputScope.current===clauseContext && (
                  <section data-outcome className="sheet scroll-mt-20 scroll-mb-28 p-4 wrap-anywhere sm:p-6">
                    <h2 className="text-2xl">Vorschlag</h2>
                    <p className="mt-3 text-lg whitespace-pre-wrap">{clauseOptimizedResult.optimizedClause}</p>
                    {copyError && <p role="alert" className="notice notice-error mt-3">{copyError}</p>}
                    {copyPending && <p role="status" className="mt-3">Text wird kopiert…</p>}
                    <button
                      type="button"
                      disabled={copyPending} aria-label="Optimierte Klausel kopieren"
                      onClick={() => copyClauseText(clauseOptimizedResult.optimizedClause)}
                      className="btn mt-4"
                    >{copiedClause ? "Kopiert!" : "Kopieren"}</button>
                    <h3 className="mt-6 text-lg">Was sich ändert</h3>
                    <ul className="mt-1 list-disc pl-5 marker:text-edge">{clauseOptimizedResult.keyImprovements.map((imp, i) => <li key={i}>{imp}</li>)}</ul>
                    <p className="mt-3 text-soft">Genannte Norm: {clauseOptimizedResult.austrianNormReference}</p>
                  </section>
                )}
              </div>
            </div>
          )}

          {activeTab === "pricing" && (
            <div>
              <h1 className="text-3xl sm:text-4xl">Richtpreis schätzen</h1>
              <p className="mt-2 text-lg">Eine Hausnummer für Einheitspreise in Wien, geschätzt von der KI. Als Kalkulationsgrundlage allein reicht sie nicht.</p>

              <div className="mt-6 space-y-5">
                <div>
                  <label htmlFor="price-position" className="font-semibold">Leistung</label>
                  <input
                    id="price-position" type="text"
                    value={pricingPosInput}
                    onChange={e => editToolInput(setPricingPosInput, pricingPosInput, e.target.value)}
                    placeholder="z.B. Erdaushub Klasse 3"
                    className="field mt-1"
                  />
                  <p className="mt-3">Häufig gefragt:</p>
                  <ul className="flex flex-wrap gap-x-5">
                    {[
                      "Erdaushub Lockerboden",
                      "Fassadengerüst Lastklasse 3",
                      "Deponie-Mulde Bauschutt 7m3",
                      "Trennwand Rigips Q3",
                      "Streifenfundament Beton C25/30"
                    ].map((item) => (
                      <li key={item}><button type="button" onClick={() => editToolInput(setPricingPosInput, pricingPosInput, item)} className="btn btn-text text-left font-normal">{item}</button></li>
                    ))}
                  </ul>
                </div>

                <div>
                  <label htmlFor="price-district" className="font-semibold">Bezirk</label>
                  <select
                    id="price-district"
                    value={pricingDistrict}
                    onChange={e => editToolInput(setPricingDistrict, pricingDistrict, e.target.value)}
                    className="field mt-1 sm:max-w-sm"
                  >
                    <option value="1100 Favoriten">1100 Favoriten</option>
                    <option value="1220 Donaustadt">1220 Donaustadt</option>
                    <option value="1010 Innere Stadt">1010 Innere Stadt</option>
                    <option value="1190 Döbling">1190 Döbling</option>
                    <option value="Ganz Wien">Ganz Wien und Umgebung</option>
                  </select>
                </div>

                <button type="button" onClick={handleBenchmarkPricing} disabled={isPricingLoading || !pricingPosInput.trim()} className="btn btn-main w-full sm:w-auto">
                  {isPricingLoading ? "Bitte warten…" : "Preis schätzen"}
                </button>

                {requestStatus(isPricingLoading, 'price', 'Preisanfrage abbrechen')}
                {priceError && <p role="alert" data-outcome className={noticeError}>{priceError}</p>}

                {priceBenchmarkResult && priceOutputScope.current===priceContext && (
                  <section data-outcome className="sheet scroll-mt-20 scroll-mb-28 p-4 wrap-anywhere sm:p-6">
                    <h2 className="text-2xl">{priceBenchmarkResult.positionName}</h2>
                    <p className="mt-2"><span className="font-display text-4xl font-extrabold [font-stretch:80%]">€ {priceBenchmarkResult.recommendedUnitPrice.toLocaleString('de-AT', {minimumFractionDigits: 2, maximumFractionDigits: 2})}</span> je {priceBenchmarkResult.unit}</p>
                    <p>Spanne: {priceBenchmarkResult.priceRange}</p>

                    <h3 className="mt-6 text-lg">Woraus sich der Preis zusammensetzt</h3>
                    <dl className="mt-2 space-y-2">
                      {([
                        ["Arbeit", priceBenchmarkResult.costBreakdown.laborPercent],
                        ["Material", priceBenchmarkResult.costBreakdown.materialPercent],
                        ["Maschinen", priceBenchmarkResult.costBreakdown.machineryPercent],
                        ["Deponie, Magistrat", priceBenchmarkResult.costBreakdown.deponieMunicipalPercent],
                      ] as const).map(([name, percent]) => (
                        <div key={name} className="grid grid-cols-[8.5rem_minmax(0,1fr)_3rem] items-center gap-3">
                          <dt>{name}</dt>
                          <dd aria-hidden="true" className="h-3 bg-ground"><div className="h-full bg-ink" style={{width: `${percent}%`}} /></dd>
                          <dd className="text-right tabular-nums">{percent} %</dd>
                        </div>
                      ))}
                    </dl>

                    <h3 className="mt-6 text-lg">Hinweise zur Norm</h3>
                    <p className="mt-1">{priceBenchmarkResult.austrianNormNotes}</p>
                    <h3 className="mt-4 text-lg">Zum Kalkulieren</h3>
                    <p className="mt-1">{priceBenchmarkResult.estimatorAdvice}</p>
                  </section>
                )}
              </div>
            </div>
          )}

          {activeTab === "history" && (
            <div ref={historyRoot}>
              <h1 tabIndex={-1} data-history-heading className="text-3xl sm:text-4xl">Dein Verlauf</h1>
              <p className="mt-2 text-lg">Berichte, die in diesem Browser gespeichert sind.</p>
              <div className="mt-4 mb-6 flex flex-wrap gap-2">
                {onReloadHistory&&<button type="button" disabled={analysisPending} onClick={onReloadHistory} className="btn min-h-[44px]">Verlauf prüfen</button>}
                {historyReadable && history.length > 0 && <button type="button" disabled={analysisPending} onClick={onClearHistory} className="btn text-pencil">Alle Einträge löschen</button>}
              </div>

              {!historyReadable ? (
                <p className="notice notice-error">Verlauf gerade nicht verfügbar. Wähle „Verlauf prüfen“, um gespeicherte Berichte erneut zu laden.</p>
              ) : history.length === 0 ? (
                <div className="border-t border-edge pt-5">
                  <h2 className="text-2xl">Hier ist es noch leer</h2>
                  <p className="mt-1">Sobald du dein erstes Dokument geprüft hast, erscheint das Ergebnis hier.</p>
                  <button type="button" onClick={() => setActiveTab("check")} className="btn btn-main mt-4">Jetzt erstes Dokument prüfen</button>
                </div>
              ) : (
                <ReportHistoryList reports={history} pending={analysisPending} onOpen={item=>onSelectReport(item,'history')} onDelete={deleteHistoryReport}/>
              )}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
