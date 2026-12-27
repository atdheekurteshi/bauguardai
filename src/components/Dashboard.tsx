import {apiFetch} from '../lib/apiFetch';
import {createDocumentReader,documentText,MAX_TEXT_CHARS} from '../lib/documentIntake';
import {createReportToolAttempts} from '../lib/reportToolAttempt';
import {createReportCopies,createReportClipboardGate} from '../lib/reportActions';
import {ReportHistoryList,restoreReportFocus} from './ReportHistoryList';
import React, { useState, useRef, useEffect, useLayoutEffect } from "react";
import { motion, AnimatePresence } from "motion/react";
import { 
  FileSearch, 
  Clock, 
  LogOut,
  UploadCloud,
  ArrowRight,
  AlertCircle,
  FileText,
  Trash2,
  X,
  Info,
  Wand2,
  TrendingUp,
  ShieldCheck,
  DollarSign,
  Copy,
  Check,
  Search,
  Sparkles,
  Send,
  MessageCircle,
  Camera
} from "lucide-react";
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
  {tab: "clause", label: "AI Klausel-Optimierer", short: "Klausel AI", Icon: Wand2},
  {tab: "pricing", label: "Wiener Richtpreise", short: "Richtpreise", Icon: TrendingUp},
  {tab: "voice", label: "Textassistent", short: "Assistent", Icon: MessageCircle},
  {tab: "history", label: "Mein Verlauf", short: "Verlauf", Icon: Clock},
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
  
  // Voice interactive state
  const [isVoiceActive, setIsVoiceActive] = useState(false);
  const [voiceQuery, setVoiceQuery] = useState("");
  const [voiceAnswers, setVoiceAnswers] = useState<Array<{ q: string; a: string }>>([]);
  const [voiceLoading, setVoiceLoading] = useState(false);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [clauseError, setClauseError] = useState<string | null>(null);
  const [priceError, setPriceError] = useState<string | null>(null);


  // AI Clause Optimizer state
  const [clauseInputText, setClauseInputText] = useState("");
  const [targetNorm, setTargetNorm] = useState("ÖNORM B 2110");
  const [clauseOptimizedResult, setClauseOptimizedResult] = useState<ClauseOptimizerResult | null>(null);
  const [isClauseLoading, setIsClauseLoading] = useState(false);
  const [copiedClause, setCopiedClause] = useState(false);

  // AI Pricing Benchmark state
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

  const notice = 'scroll-mt-20 scroll-mb-28 rounded-xl border border-amber-300 bg-amber-50 p-4 text-amber-950';
  // Shown right below the button that started the request, where it is still on screen on a phone.
  const requestStatus = (busy: boolean, key: 'clause'|'price'|'chat', cancelLabel: string) => busy && (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-zinc-200 bg-zinc-50 p-4">
      <p role="status">Anfrage läuft. Bisherige Ergebnisse bleiben erhalten.</p>
      <button type="button" className="min-h-[44px] px-3 underline" onClick={()=>cancelTool(key)}>{cancelLabel}</button>
    </div>
  );

  return (
    <div className="min-h-screen bg-zinc-50 text-zinc-900 font-sans flex flex-col md:flex-row selection:bg-blue-200">
      
      {/* MOBILE BOTTOM NAV */}
      <nav aria-label="Bereiche" className="md:hidden fixed bottom-0 inset-x-0 bg-white border-t border-zinc-200 px-1 flex z-50 pb-[env(safe-area-inset-bottom)] shadow-[0_-4px_20px_rgba(0,0,0,0.05)]">
        {NAV_ITEMS.map(({tab, short, Icon}) => (
          <button
            key={tab}
            type="button"
            aria-current={activeTab === tab ? "page" : undefined}
            onClick={() => setActiveTab(tab)}
            className={`flex-1 min-w-0 min-h-[60px] flex flex-col items-center justify-center gap-1 ${activeTab === tab ? "text-blue-700 font-semibold" : "text-zinc-600 font-medium"}`}
          >
            <span className={`rounded-full px-3 py-0.5 ${activeTab === tab ? "bg-blue-100" : ""}`}><Icon aria-hidden="true" className="w-5 h-5" /></span>
            <span className="text-[11px] leading-none">{short}</span>
          </button>
        ))}
      </nav>

      {/* DESKTOP SIDEBAR */}
      <aside className="hidden md:flex w-64 lg:w-72 shrink-0 sticky top-0 h-[100dvh] overflow-y-auto bg-white border-r border-zinc-200 flex-col justify-between py-8 px-4 lg:px-6 shadow-sm z-10">
        <div>
          <div className="flex items-center gap-3 mb-6">
            <div className="w-10 h-10 bg-blue-600 rounded-xl flex items-center justify-center text-white font-bold text-xl shadow-md">
              R
            </div>
            <div className="min-w-0">
              <h1 className="font-semibold text-lg leading-none">RiskBau</h1>
              <span className="text-sm text-zinc-500 wrap-anywhere">Für {user.companyName}</span>
            </div>
          </div>

          <nav aria-label="Bereiche" className="space-y-2">
            {NAV_ITEMS.map(({tab, label, Icon}) => (
              <button
                key={tab}
                type="button"
                aria-current={activeTab === tab ? "page" : undefined}
                onClick={() => setActiveTab(tab)}
                className={`w-full min-h-[48px] flex items-center gap-3 px-4 py-3 rounded-2xl text-left transition-all ${
                  activeTab === tab ? "bg-blue-50 text-blue-700 font-semibold" : "text-zinc-600 hover:bg-zinc-50 hover:text-zinc-900"
                }`}
              >
                <Icon aria-hidden="true" className="w-5 h-5 shrink-0" />
                <span>{label}</span>
              </button>
            ))}
          </nav>
        </div>


        <button
          tabIndex={0}
          onClick={onLogout}
          className="min-h-[48px] flex items-center gap-3 px-4 py-3 text-zinc-500 hover:text-zinc-900 hover:bg-zinc-50 rounded-2xl transition-all focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:outline-none"
        >
          <LogOut className="w-5 h-5" />
          <span>Abmelden</span>
        </button>
      </aside>

      {/* MAIN CONTENT AREA */}
      <main ref={content} className="flex-1 min-w-0 flex flex-col">
        
        {/* Mobile Header */}
        <header className="md:hidden pl-4 pr-2 py-2 flex items-center justify-between bg-white border-b border-zinc-200 sticky top-0 z-40 shadow-sm">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center text-white font-bold">R</div>
            <span className="font-semibold text-zinc-900">RiskBau</span>
          </div>
          <button aria-label="Abmelden" onClick={onLogout} className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-zinc-600 hover:text-zinc-900">
            <LogOut className="w-5 h-5" />
          </button>
        </header>

        <div className="flex-1 max-w-3xl w-full mx-auto px-4 py-6 sm:px-6 md:p-8 lg:p-12">
          {activeTab !== 'check' && analysisInFlight && (
            <div className="mb-6 flex flex-wrap items-center justify-between gap-2 rounded-xl border p-4">
              <p role="status">Die Analyse läuft weiter. Du kannst hier bleiben.</p>
              <button type="button" className="min-h-[44px] px-3 underline" onClick={stopAnalysis}>
                Warten auf Analyse beenden
              </button>
            </div>
          )}
          {analysisFeedback && (
            <div className="mb-6 rounded-xl border p-4">
              {analysisFeedback.kind === 'ready' ? (
                <>
                  <p role="status">Analyse abgeschlossen. Du kannst den Bericht jetzt öffnen.</p>
                  <button type="button" className="min-h-[44px] px-3 underline" onClick={openFinishedAnalysis}>
                    Analysebericht öffnen
                  </button>
                </>
              ) : (
                <p role={analysisFeedback.kind === 'failed' ? 'alert' : 'status'}>{analysisFeedback.message}</p>
              )}
            </div>
          )}
          <AnimatePresence mode="wait">
            {activeTab === "check" && (
              <motion.div 
                key="check"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="space-y-6 md:space-y-8"
              >
                <div>
                  <h2 className="text-2xl sm:text-3xl font-bold text-zinc-900 tracking-tight mb-2">Lass uns ein Dokument prüfen.</h2>
                  <p className="text-zinc-600 sm:text-lg">Lade einen Vertrag oder ein Angebot hoch. Wir finden Fehler und Stolperfallen für dich heraus.</p>
                </div>

                <div className="bg-white rounded-3xl p-4 sm:p-6 shadow-sm border border-zinc-200 transition-all flex flex-col gap-6">
                  
                  {/* File Upload Dropzone */}
                  {!documentName && !showPasteArea && (
                    <div 
                      role="button" tabIndex={analysisInFlight ? -1 : 0} aria-disabled={analysisInFlight} aria-label="Dokument auswählen"
                      onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();if(canEditDocument())openFilePicker();}}}
                      onClick={() => { if (ownsReviewedInput()) openFilePicker(); }}
                      onDragOver={e => { e.preventDefault(); if (!analysisInFlight) setDragging(true); }}
                      onDragLeave={() => setDragging(false)}
                      onDrop={e => { e.preventDefault(); setDragging(false); readFile(e.dataTransfer.files[0]); }}
                      className={`border-2 border-dashed hover:border-blue-500 hover:bg-blue-50/50 ${dragging ? "border-blue-500 bg-blue-50" : "border-zinc-300 bg-zinc-50"} rounded-2xl p-5 sm:p-10 flex flex-col items-center justify-center text-center cursor-pointer transition-colors group`}
                    >
                      <div className="w-16 h-16 bg-white shadow-sm rounded-full flex items-center justify-center mb-4 group-hover:scale-105 transition-transform">
                        <UploadCloud className="w-8 h-8 text-blue-600" />
                      </div>
                      <h3 className="text-xl font-semibold text-zinc-900 mb-2">Dokument auswählen</h3>
                      <p className="text-zinc-500">TXT (UTF-8), PDF, PNG, JPEG oder WebP wählen. Word-Dateien werden nicht unterstützt.</p>
                      
                      <div className="mt-5 flex items-start gap-2 text-left text-sm text-zinc-600 bg-white px-4 py-3 rounded-xl shadow-sm border border-zinc-100">
                        <Info className="w-4 h-4 mt-0.5 shrink-0 text-blue-500" />
                        <span>{signedIn
                          ? "Erst beim Start der Analyse wird dein Dokument an den KI-Dienst Google Gemini übermittelt. Der Bericht wird in diesem Browser gespeichert."
                          : "Datei wird zuerst lokal gelesen. Analyse ist separat. Der Demo-Verlauf ist geteilt; automatische Löschung ist nicht bestätigt."}</span>
                      </div>
                    </div>
                  )}

                  {!documentName && !showPasteArea && (
                    <button
                      type="button"
                      disabled={analysisInFlight}
                      onClick={() => { if (ownsReviewedInput()) openFilePicker(true); }}
                      className="hidden pointer-coarse:flex min-h-[48px] items-center justify-center gap-2 rounded-2xl border border-zinc-300 bg-white px-4 font-medium text-zinc-800 disabled:opacity-50"
                    >
                      <Camera aria-hidden="true" className="w-5 h-5 text-blue-600" />
                      <span>Seite fotografieren</span>
                    </button>
                  )}

                  {/* Selected Document Indicator */}
                  {documentName && (
                    <div className="bg-blue-50 border border-blue-100 rounded-2xl p-4 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-4">
                        <div className="w-12 h-12 bg-white rounded-xl shadow-sm flex items-center justify-center shrink-0">
                          <FileText className="w-6 h-6 text-blue-600" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-blue-700 mb-1">Aktives Dokument</p>
                          <h4 className="font-semibold text-zinc-900 sm:text-lg wrap-anywhere">{documentName}</h4>
                        </div>
                      </div>
                      <button 
                        disabled={analysisInFlight}
                        onClick={() => { if (ownsReviewedInput()) clearDocument(); }}
                        className="min-h-[44px] self-start sm:self-auto text-zinc-600 hover:text-red-600 hover:bg-red-50 px-4 py-2 rounded-xl transition-colors font-medium text-sm flex items-center gap-2"
                      >
                        <X className="w-4 h-4" />
                        <span>Entfernen</span>
                      </button>
                    </div>
                  )}

                  {fileReading && (
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <p role="status" className="min-w-0 break-words text-sm">Datei wird gelesen: {pendingFileName}</p>
                      <button
                        type="button"
                        className="min-h-[44px] px-3 underline"
                        onClick={() => {
                          if (!ownsReviewedInput()) return;
                          documentRevision.current++;
                          cancelFileRead();
                        }}
                      >
                        Dateilesen abbrechen
                      </button>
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
                  {(documentName || showPasteArea) && (
                    <button
                      type="button"
                      disabled={analysisInFlight}
                      className="min-h-[44px] self-start px-3 font-medium underline"
                      onClick={() => { if (ownsReviewedInput()) openFilePicker(); }}
                    >
                      Andere Datei auswählen
                    </button>
                  )}

                  {/* Progressive Disclosure: Paste Text or Sample Selection */}
                  {!documentName && !showPasteArea && (
                    <div className="space-y-4 pt-2 border-t border-zinc-100">
                      <div className="text-center">
                        <button 
                          disabled={analysisInFlight}
                          onClick={() => { if (ownsReviewedInput()) setShowPasteArea(true); }}
                          className="min-h-[44px] px-2 text-zinc-700 hover:text-zinc-900 font-medium underline underline-offset-4 text-base"
                        >
                          Oder Text kopieren & einfügen anstatt hochzuladen
                        </button>
                      </div>

                      <div className="bg-zinc-50/80 p-4 rounded-2xl border border-zinc-100 space-y-3">
                        <span className="text-xs font-semibold uppercase tracking-wider text-zinc-500 block">
                          Oder mit Beispieldokument testen:
                        </span>
                        <div className="grid grid-cols-1 lg:grid-cols-3 gap-2">
                          {DUMMY_TEMPLATES.map((tmpl) => (
                            <button
                              key={tmpl.id}
                              disabled={analysisInFlight}
                              onClick={() => handleSelectTemplate(tmpl.id)}
                              className="text-left p-3 bg-white hover:bg-blue-50/80 border border-zinc-200/80 hover:border-blue-200 rounded-xl transition-all shadow-2xs group"
                            >
                              <span className="font-semibold text-sm text-zinc-900 group-hover:text-blue-700 block wrap-anywhere">
                                {tmpl.title}
                              </span>
                              <span className="text-xs text-zinc-600 block mt-0.5">
                                {tmpl.viennaDistrict}
                              </span>
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}

                  {showPasteArea && !documentName && (
                    <div className="space-y-3">
                      <div className="flex justify-between items-center">
                        <label className="font-semibold text-zinc-900">Text hier einfügen:</label>
                        <button 
                          disabled={analysisInFlight}
                          onClick={() => {
                            if (!ownsReviewedInput()) return;
                            setShowPasteArea(false);
                            clearDocument();
                          }}
                          className="min-h-[44px] px-2 text-zinc-600 hover:text-zinc-900 text-sm font-medium"
                        >
                          Abbrechen
                        </button>
                      </div>
                      <textarea
                        value={customText} maxLength={MAX_TEXT_CHARS} aria-label="Dokumenttext"
                        onChange={(e) => {
                          if (!canEditDocument() || (documentRevision.current===reviewedRevision&&e.target.value===customText&&!fileReading&&!fileData)) return;
                          documentRevision.current++;
                          cancelFileRead();
                          setFileData(null);
                          setCustomText(e.target.value);
                        }}
                        placeholder="Kopiere deinen Vertragstext hier hinein..."
                        className="w-full min-h-[200px] p-4 bg-zinc-50 border border-zinc-200 rounded-2xl resize-y focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 transition-all text-lg leading-relaxed text-zinc-800"
                        disabled={analysisInFlight}
                      />
                    </div>
                  )}
                  
                  {/* Action Button */}
                  <div className="pt-4 border-t border-zinc-100 flex flex-col items-center">
                    {(loading||analysisPending)&&<button type="button" className="min-h-[44px] px-4 py-2 border rounded-xl mb-3" onClick={stopAnalysis}>Warten auf Analyse beenden</button>}
                    <button
                      onClick={handleStartCheck}
                      disabled={loading || analysisPending || fileReading || (!customText.trim() && !fileData)}
                      className={`w-full py-4 rounded-2xl font-bold text-lg transition-all flex items-center justify-center gap-3 ${
                        loading || analysisPending || fileReading || (!customText.trim() && !fileData)
                          ? "bg-zinc-200 text-zinc-600 cursor-not-allowed"
                          : "bg-blue-600 hover:bg-blue-700 text-white shadow-xl shadow-blue-600/20 hover:-translate-y-0.5"
                      }`}
                    >
                      {loading ? (
                        <>
                          <div className="w-6 h-6 border-3 border-zinc-400/40 border-t-zinc-700 rounded-full animate-spin" />
                          <span role="status">Analyse angefordert. Bitte warten…</span>
                        </>
                      ) : (
                        <>
                          <span>Risiken jetzt finden</span>
                          <ArrowRight className="w-6 h-6" />
                        </>
                      )}
                    </button>
                    {!customText.trim() && !fileData && (
                      <p className="text-zinc-600 text-sm mt-3 flex items-center gap-1.5">
                        <Info className="w-4 h-4" />
                        Bitte lade zuerst ein Dokument hoch.
                      </p>
                    )}
                  </div>
                </div>

                {errorMsg && (
                  <motion.div role="alert" initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="flex items-start gap-3 p-5 bg-red-50 text-red-800 rounded-2xl border border-red-100 shadow-sm">
                    <AlertCircle className="w-6 h-6 shrink-0 mt-0.5" />
                    <p className="text-base font-medium leading-relaxed">{errorMsg}</p>
                  </motion.div>
                )}

              </motion.div>
            )}

            {activeTab === "voice" && (
              <motion.div 
                key="voice"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="space-y-8 max-w-xl mx-auto"
              >
                <div className="text-center space-y-3">
                  <div className={`w-16 h-16 mx-auto rounded-full flex items-center justify-center transition-all ${
                    isVoiceActive ? "bg-blue-600 text-white" : "bg-blue-50 text-blue-600 shadow-inner"
                  }`}>
                    <MessageCircle aria-hidden="true" className="w-8 h-8" />
                  </div>
                  <h2 className="text-2xl sm:text-3xl font-bold text-zinc-900">Frag RiskBau.</h2>
                  <p className="text-zinc-600 text-base leading-relaxed max-w-md mx-auto">
                    {isVoiceActive 
                      ? "Stelle deine Frage als Text. Antworten erscheinen nur nach erfolgreichem Abruf."
                      : "Öffne den Textassistenten für Fragen zum Dokument. Mikrofoneingabe ist noch nicht verfügbar."}
                  </p>

                  <button 
                    onClick={() => {
                      if (!ownsToolView()) return;
                      if (isVoiceActive) cancelTool('chat');
                      toolView.current = null;
                      setIsVoiceActive(!isVoiceActive);
                    }}
                    className={`px-6 py-3 rounded-2xl font-semibold transition-all shadow-lg flex items-center justify-center gap-3 mx-auto ${
                      isVoiceActive 
                        ? "bg-white border border-zinc-300 text-zinc-800 hover:bg-zinc-50 shadow-none" 
                        : "bg-zinc-900 hover:bg-black text-white shadow-zinc-900/20"
                    }`}
                  >
                    <MessageCircle aria-hidden="true" className="w-5 h-5" />
                    <span>{isVoiceActive ? "Textassistent schließen" : "Textassistent öffnen"}</span>
                  </button>
                </div>

                {isVoiceActive && (
                  <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-6 bg-white p-4 sm:p-6 rounded-3xl border border-zinc-200 shadow-sm">
                    
                    <div>
                      <span className="text-xs font-semibold uppercase tracking-wider text-zinc-500 block mb-3">Beispielfragen als Text:</span>
                      <div className="flex flex-wrap gap-2">
                        {[
                          "Was kostet Erdaushub in Wien?",
                          "Was tun bei Pönal-Klauseln?",
                          "Wer zahlt Gehwegsicherungen nach ÖNORM?"
                        ].map((sampleQ, idx) => (
                          <button
                            key={idx}
                            onClick={() => handleAskVoice(sampleQ)}
                            className="text-sm text-left font-medium bg-zinc-100 hover:bg-blue-50 hover:text-blue-700 text-zinc-700 px-3 py-2 rounded-xl border border-zinc-200/60 transition-colors text-left"
                          >
                            "{sampleQ}"
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="flex gap-2">
                      <input
                        type="text" aria-label="Deine Frage" enterKeyHint="send"
                        value={voiceQuery}
                        onChange={e => editToolInput(setVoiceQuery, voiceQuery, e.target.value)}
                        onKeyDown={(e) => e.key === "Enter" && handleAskVoice(voiceQuery)}
                        placeholder="Frage eintippen..."
                        className="flex-1 min-w-0 min-h-[48px] px-4 py-3 bg-zinc-50 border border-zinc-200 rounded-xl text-zinc-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 text-sm"
                      />
                      <button
                        disabled={voiceLoading || !voiceQuery.trim()}
                        onClick={() => handleAskVoice(voiceQuery)}
                        className="min-h-[48px] shrink-0 px-4 sm:px-5 py-3 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white rounded-xl font-medium text-sm transition-colors flex items-center gap-1.5"
                      >
                        <Send className="w-4 h-4" />
                        <span>{voiceLoading ? "Bitte warten..." : "Senden"}</span>
                      </button>
                    </div>

                    {requestStatus(voiceLoading, 'chat', 'Chat-Anfrage abbrechen')}
                    {voiceError && <p role="alert" data-outcome className={notice}>{voiceError}</p>}
                    <div className="space-y-4 pt-4 border-t border-zinc-100">
                      {visibleVoiceAnswers.map((item, i) => (
                        <div key={i} data-outcome className="scroll-mt-20 scroll-mb-28 space-y-2 bg-zinc-50 p-4 rounded-2xl border border-zinc-100 text-sm">
                          <p className="font-semibold text-zinc-900 flex items-center gap-2">
                            <MessageCircle className="w-4 h-4 text-blue-600 shrink-0" />
                            <span>"{item.q}"</span>
                          </p>
                          <p className="text-zinc-700 leading-relaxed whitespace-pre-line wrap-anywhere">{item.a}</p>
                        </div>
                      ))}
                    </div>

                  </motion.div>
                )}
              </motion.div>
            )}

            {activeTab === "clause" && (
              <motion.div
                key="clause"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="space-y-6 md:space-y-8"
              >
                <div>
                  <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-blue-50 text-blue-700 text-xs font-semibold mb-3">
                    <Sparkles className="w-3.5 h-3.5" />
                    Formulierungshilfe mit ÖNORM-Bezug
                  </div>
                  <h2 className="text-2xl sm:text-3xl font-bold text-zinc-900 tracking-tight">AI Klausel-Optimierer</h2>
                  <p className="text-zinc-600 text-base mt-1">
                    Füge eine ungünstige Vertragsklausel ein. RiskBau AI schlägt eine ausgewogenere Formulierung mit ÖNORM-Bezug vor. Vor Verwendung fachlich prüfen.
                  </p>
                </div>

                <div className="bg-white p-4 sm:p-6 rounded-3xl border border-zinc-200 shadow-sm space-y-6">
                  <div className="space-y-3">
                    <label htmlFor="clause-text" className="text-sm font-semibold text-zinc-900 flex flex-wrap justify-between gap-x-4 gap-y-1">
                      <span>Vertragsklausel / Pönaltext eingeben:</span>
                      <span className="text-xs font-normal text-zinc-500">z.B. Pönalen, Gehwegsicherungen, Stehzeiten</span>
                    </label>
                    <textarea id="clause-text"
                      value={clauseInputText}
                      onChange={e => editToolInput(setClauseInputText, clauseInputText, e.target.value)}
                      placeholder="z.B. 'Der Auftragnehmer haftet für jegliche Verzögerung der Bauarbeiten mit einer Konventionalstrafe von EUR 2.500,- pro Tag ohne Abzug witterungsbedingter Tage.'"
                      className="w-full min-h-[140px] p-4 bg-zinc-50 border border-zinc-200 rounded-2xl resize-y focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 transition-all text-sm leading-relaxed text-zinc-900"
                    />

                    {/* Quick prompt chips */}
                    <div className="flex flex-wrap gap-2 pt-1">
                      <span className="text-xs font-semibold text-zinc-500 self-center">Beispiele:</span>
                      {[
                        "Unbeschränkte Pönale bei Schlechtwetter",
                        "Entsorgung bauseits ohne Vergütung",
                        "Gehwegsicherungen im Einheitspreis inkludiert"
                      ].map((sample, idx) => (
                        <button
                          key={idx}
                          onClick={() => editToolInput(setClauseInputText, clauseInputText,
                            sample === "Unbeschränkte Pönale bei Schlechtwetter" 
                              ? "Der Auftragnehmer haftet für jegliche Verzögerung der Bauarbeiten mit einer Konventionalstrafe von EUR 2.500,- pro Tag ohne Abzug witterungsbedingter Tage." 
                              : sample === "Entsorgung bauseits ohne Vergütung" 
                              ? "Sämtlicher Bauschutt und Kontaminationen auf der Baustelle sind ohne gesonderte Aufstellung vom Auftragnehmer auf eigene Kosten zu entsorgen."
                              : "Baustelleneinrichtung und Sicherungen nach Magistrat MA 46 sind vollumfänglich in die Einheitspreise einzukalkulieren."
                          )}
                          className="text-sm text-left font-medium bg-zinc-100 hover:bg-blue-50 hover:text-blue-700 text-zinc-700 px-3 py-2 rounded-xl border border-zinc-200/60 transition-colors"
                        >
                          + {sample}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-4 pt-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <label htmlFor="target-norm" className="text-sm font-semibold text-zinc-600">Ziel-ÖNORM:</label>
                      <select id="target-norm"
                        value={targetNorm}
                        onChange={e => editToolInput(setTargetNorm, targetNorm, e.target.value)}
                        className="min-h-[44px] w-full sm:w-auto min-w-0 px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-xl text-sm font-medium text-zinc-800 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                      >
                        <option value="ÖNORM B 2110">ÖNORM B 2110 (Werkverträge)</option>
                        <option value="ÖNORM B 2061">ÖNORM B 2061 (Preisermittlung)</option>
                        <option value="ÖNORM B 2211">ÖNORM B 2211 (Stahlbetonbau)</option>
                        <option value="MA 46 / MA 48">Wiener Magistrats-Vorgaben</option>
                      </select>
                    </div>

                    <button
                      onClick={handleOptimizeClause}
                      disabled={isClauseLoading || !clauseInputText.trim()}
                      className={`min-h-[48px] px-6 py-3 rounded-2xl font-semibold text-sm transition-all flex items-center justify-center gap-2.5 ${
                        isClauseLoading || !clauseInputText.trim()
                          ? "bg-zinc-200 text-zinc-600 cursor-not-allowed"
                          : "bg-blue-600 hover:bg-blue-700 text-white shadow-lg shadow-blue-600/20"
                      }`}
                    >
                      {isClauseLoading ? (
                        <>
                          <div className="w-4 h-4 border-2 border-zinc-400/40 border-t-zinc-700 rounded-full animate-spin" />
                          <span>Optimierung läuft...</span>
                        </>
                      ) : (
                        <>
                          <Wand2 className="w-4 h-4" />
                          <span>Klausel mit AI umformulieren</span>
                        </>
                      )}
                    </button>
                  </div>

                  {requestStatus(isClauseLoading, 'clause', 'Klauselanfrage abbrechen')}
                  {clauseError && <p role="alert" data-outcome className={notice}>{clauseError}</p>}

                  {/* Result Card */}
                  {clauseOptimizedResult && clauseOutputScope.current===clauseContext && (
                    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} data-outcome className="scroll-mt-20 scroll-mb-28 p-4 sm:p-6 bg-blue-50/50 rounded-2xl border border-blue-100 space-y-5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-bold uppercase tracking-wider text-blue-700 flex items-center gap-1.5">
                          <ShieldCheck className="w-4 h-4" />
                          ÖNORM-Optimierter Vorschlag
                        </span>
                        <span className="px-3 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
                          Finanzieller Schutz: {clauseOptimizedResult.financialProtectionScore}
                        </span>
                      </div>

                      {copyError && <p role="alert" className={notice}>{copyError}</p>}
                      {copyPending && <p role="status">Text wird kopiert…</p>}
                      <div className="bg-white p-4 rounded-xl border border-blue-200 space-y-3">
                        <button
                          disabled={copyPending} aria-label="Optimierte Klausel kopieren"
                          onClick={() => copyClauseText(clauseOptimizedResult.optimizedClause)}
                          className="min-h-[44px] px-3 bg-zinc-100 hover:bg-zinc-200 text-zinc-700 rounded-lg text-xs font-medium transition-colors flex items-center gap-1"
                        >
                          {copiedClause ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                          <span>{copiedClause ? "Kopiert!" : "Kopieren"}</span>
                        </button>
                        <p className="text-sm text-zinc-900 font-mono whitespace-pre-wrap leading-relaxed wrap-anywhere">
                          {clauseOptimizedResult.optimizedClause}
                        </p>
                      </div>

                      <div className="grid sm:grid-cols-2 gap-4 text-sm">
                        <div className="bg-white p-3.5 rounded-xl border border-zinc-200/80 space-y-1">
                          <span className="font-semibold text-zinc-500 block">Angewandte ÖNORM:</span>
                          <p className="font-bold text-zinc-900">{clauseOptimizedResult.austrianNormReference}</p>
                        </div>
                        <div className="bg-white p-3.5 rounded-xl border border-zinc-200/80 space-y-1">
                          <span className="font-semibold text-zinc-500 block">Vorteile & Schutz:</span>
                          <ul className="space-y-1">
                            {clauseOptimizedResult.keyImprovements.map((imp, i) => (
                              <li key={i} className="flex items-center gap-1.5 text-zinc-800">
                                <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                                <span>{imp}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      </div>
                    </motion.div>
                  )}
                </div>
              </motion.div>
            )}

            {activeTab === "pricing" && (
              <motion.div
                key="pricing"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="space-y-6 md:space-y-8"
              >
                <div>
                  <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-emerald-50 text-emerald-700 text-xs font-semibold mb-3">
                    <TrendingUp className="w-3.5 h-3.5" />
                    Wiener Baukalkulation 2026
                  </div>
                  <h2 className="text-2xl sm:text-3xl font-bold text-zinc-900 tracking-tight">AI Richtpreis-Baukasten</h2>
                  <p className="text-zinc-600 text-base mt-1">
                    Prüfe marktübliche Wiener Einheitspreise (ÖNORM B 2061) für Subunternehmer und Eigenleistungen.
                  </p>
                </div>

                <div className="bg-white p-4 sm:p-6 rounded-3xl border border-zinc-200 shadow-sm space-y-6">
                  <div className="grid sm:grid-cols-3 gap-4">
                    <div className="sm:col-span-2 space-y-2">
                      <label htmlFor="price-position" className="text-sm font-semibold text-zinc-900">Leistungsposition eingeben:</label>
                      <input
                        id="price-position" type="text"
                        value={pricingPosInput}
                        onChange={e => editToolInput(setPricingPosInput, pricingPosInput, e.target.value)}
                        placeholder="z.B. Erdaushub Klasse 3, Trockenbauwand W112, Fassadengerüst..."
                        className="mt-2 w-full min-h-[48px] px-4 py-3 bg-zinc-50 border border-zinc-200 rounded-2xl text-sm text-zinc-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                      />
                    </div>

                    <div className="space-y-2">
                      <label htmlFor="price-district" className="text-sm font-semibold text-zinc-900">Wiener Bezirk / Zone:</label>
                      <select id="price-district"
                        value={pricingDistrict}
                        onChange={e => editToolInput(setPricingDistrict, pricingDistrict, e.target.value)}
                        className="mt-2 w-full min-h-[48px] px-3 py-3 bg-zinc-50 border border-zinc-200 rounded-2xl text-sm font-medium text-zinc-800 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                      >
                        <option value="1100 Favoriten">1100 Favoriten</option>
                        <option value="1220 Donaustadt">1220 Donaustadt</option>
                        <option value="1010 Innere Stadt">1010 Innere Stadt (Engpass)</option>
                        <option value="1190 Döbling">1190 Döbling</option>
                        <option value="Ganz Wien">Ganz Wien & Umgebung</option>
                      </select>
                    </div>
                  </div>

                  {/* Preset Pills */}
                  <div className="flex flex-wrap gap-2">
                    <span className="text-xs font-semibold text-zinc-500 self-center">Häufige Positionen:</span>
                    {[
                      "Erdaushub Lockerboden",
                      "Fassadengerüst Lastklasse 3",
                      "Deponie-Mulde Bauschutt 7m3",
                      "Trennwand Rigips Q3",
                      "Streifenfundament Beton C25/30"
                    ].map((item, idx) => (
                      <button
                        key={idx}
                        onClick={() => editToolInput(setPricingPosInput, pricingPosInput, item)}
                        className="text-sm text-left font-medium bg-zinc-100 hover:bg-emerald-50 hover:text-emerald-700 text-zinc-700 px-3 py-2 rounded-xl border border-zinc-200/60 transition-colors"
                      >
                        {item}
                      </button>
                    ))}
                  </div>

                  <button
                    onClick={handleBenchmarkPricing}
                    disabled={isPricingLoading || !pricingPosInput.trim()}
                    className={`w-full py-4 rounded-2xl font-semibold text-base transition-all flex items-center justify-center gap-2.5 ${
                      isPricingLoading || !pricingPosInput.trim()
                        ? "bg-zinc-200 text-zinc-600 cursor-not-allowed"
                        : "bg-blue-600 hover:bg-blue-700 text-white shadow-lg shadow-blue-600/20"
                    }`}
                  >
                    {isPricingLoading ? (
                      <>
                        <div className="w-5 h-5 border-2 border-zinc-400/40 border-t-zinc-700 rounded-full animate-spin" />
                        <span>Kalkulation wird berechnet...</span>
                      </>
                    ) : (
                      <>
                        <TrendingUp className="w-5 h-5" />
                        <span>Wiener Richtpreis berechnen</span>
                      </>
                    )}
                  </button>

                  {requestStatus(isPricingLoading, 'price', 'Preisanfrage abbrechen')}
                  {priceError && <p role="alert" data-outcome className={notice}>{priceError}</p>}

                  {/* Pricing Benchmark Result */}
                  {priceBenchmarkResult && priceOutputScope.current===priceContext && (
                    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} data-outcome className="scroll-mt-20 scroll-mb-28 p-4 sm:p-6 bg-emerald-50/50 rounded-3xl border border-emerald-100 space-y-6">
                      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-4 border-b border-emerald-200/60">
                        <div>
                          <span className="text-xs font-bold uppercase tracking-wider text-emerald-700 block mb-1">Position Benchmark</span>
                          <h3 className="text-xl font-bold text-zinc-900">{priceBenchmarkResult.positionName}</h3>
                        </div>
                        <div className="text-left sm:text-right">
                          <div className="text-3xl font-extrabold text-emerald-700">
                            € {priceBenchmarkResult.recommendedUnitPrice.toFixed(2)} <span className="text-sm font-medium text-zinc-600">/ {priceBenchmarkResult.unit}</span>
                          </div>
                          <span className="text-xs font-medium text-zinc-500">Marktspanne: {priceBenchmarkResult.priceRange}</span>
                        </div>
                      </div>

                      {/* Cost Breakdown Visual */}
                      <div className="space-y-2">
                        <span className="text-xs font-semibold text-zinc-700 block">Kostenstruktur (gem. ÖNORM B 2061):</span>
                        <div className="h-4 w-full bg-zinc-200 rounded-full overflow-hidden flex">
                          <div style={{ width: `${priceBenchmarkResult.costBreakdown.laborPercent}%` }} className="bg-blue-600 h-full" title="Arbeitskosten" />
                          <div style={{ width: `${priceBenchmarkResult.costBreakdown.materialPercent}%` }} className="bg-emerald-500 h-full" title="Material" />
                          <div style={{ width: `${priceBenchmarkResult.costBreakdown.machineryPercent}%` }} className="bg-amber-500 h-full" title="Maschinen" />
                          <div style={{ width: `${priceBenchmarkResult.costBreakdown.deponieMunicipalPercent}%` }} className="bg-purple-500 h-full" title="Deponie/Magistrat" />
                        </div>
                        <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-zinc-600 pt-1">
                          <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-blue-600 inline-block"/> Arbeit: {priceBenchmarkResult.costBreakdown.laborPercent}%</span>
                          <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-emerald-500 inline-block"/> Material: {priceBenchmarkResult.costBreakdown.materialPercent}%</span>
                          <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-amber-500 inline-block"/> Maschinen: {priceBenchmarkResult.costBreakdown.machineryPercent}%</span>
                          <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-purple-500 inline-block"/> Deponie/MA: {priceBenchmarkResult.costBreakdown.deponieMunicipalPercent}%</span>
                        </div>
                      </div>

                      <div className="grid sm:grid-cols-2 gap-4 text-sm">
                        <div className="bg-white p-4 rounded-xl border border-zinc-200 space-y-1">
                          <span className="font-semibold text-zinc-500 block">Regulatorische Hinweise:</span>
                          <p className="text-zinc-800 leading-relaxed">{priceBenchmarkResult.austrianNormNotes}</p>
                        </div>
                        <div className="bg-white p-4 rounded-xl border border-zinc-200 space-y-1">
                          <span className="font-semibold text-zinc-500 block">Tipp für Kalkulanten:</span>
                          <p className="text-zinc-800 leading-relaxed">{priceBenchmarkResult.estimatorAdvice}</p>
                        </div>
                      </div>
                    </motion.div>
                  )}
                </div>
              </motion.div>
            )}

            {activeTab === "history" && (
              <motion.div 
                key="history" ref={historyRoot}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="space-y-6 md:space-y-8"
              >
                <div className="space-y-4">
                  <div>
                    <h2 tabIndex={-1} data-history-heading className="text-2xl sm:text-3xl font-bold text-zinc-900 tracking-tight mb-2">Dein Verlauf</h2>
                    <p className="text-zinc-600 sm:text-lg">Lokal in diesem Browser gespeicherte Prüfungen. Fachliche Prüfung bleibt erforderlich.</p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                  {onReloadHistory&&<button type="button" disabled={analysisPending} onClick={onReloadHistory} className={`min-h-[44px] px-4 border border-zinc-300 bg-white hover:bg-zinc-50 rounded-xl text-sm font-semibold ${analysisPending ? "opacity-50" : ""}`}>Verlauf prüfen</button>}
                  {historyReadable && history.length > 0 && (
                    <button disabled={analysisPending} onClick={onClearHistory} className="text-sm font-semibold text-red-600 hover:text-red-700 bg-red-50 hover:bg-red-100 min-h-[44px] px-4 rounded-xl transition-colors flex items-center gap-2 disabled:opacity-50">
                      <Trash2 className="w-4 h-4" />
                      Alle Einträge löschen
                    </button>
                  )}
                  </div>
                </div>

                {!historyReadable ? (
                  <p className="bg-amber-50 border border-amber-300 p-4 rounded-2xl">
                    Verlauf gerade nicht verfügbar. Wähle „Verlauf prüfen“, um gespeicherte Berichte erneut zu laden.
                  </p>
                ) : history.length === 0 ? (
                  <div className="text-center px-4 py-12 md:py-20 bg-white rounded-3xl border border-zinc-200/80 shadow-sm flex flex-col items-center justify-center">
                    <div className="w-20 h-20 bg-zinc-50 rounded-full flex items-center justify-center mb-6">
                      <Clock className="w-10 h-10 text-zinc-400" />
                    </div>
                    <h3 className="text-2xl font-semibold text-zinc-900 mb-2">Hier ist es noch leer</h3>
                    <p className="text-zinc-500 text-lg max-w-sm mx-auto mb-8">
                      Sobald du dein erstes Dokument geprüft hast, erscheint das Ergebnis hier.
                    </p>
                    <button 
                      onClick={() => setActiveTab("check")}
                      className="px-6 py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-medium transition-colors shadow-md"
                    >
                      Jetzt erstes Dokument prüfen
                    </button>
                  </div>
                ) : (
                  <ReportHistoryList reports={history} pending={analysisPending} onOpen={item=>onSelectReport(item,'history')} onDelete={deleteHistoryReport}/>
                )}
              </motion.div>
            )}
          </AnimatePresence>

        </div>
      </main>

    </div>
  );
}
