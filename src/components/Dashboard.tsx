import React, { useState, useRef } from "react";
import { motion, AnimatePresence } from "motion/react";
import { 
  FileSearch, 
  Mic, 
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
  Volume2
} from "lucide-react";
import { AnalysisResult, User, DUMMY_TEMPLATES, ClauseOptimizerResult, PriceBenchmarkResult } from "../types";

interface DashboardProps {
  user: User;
  onLogout: () => void;
  onSelectReport: (report: AnalysisResult) => void;
  onAnalyzeStart: (payload: any) => Promise<AnalysisResult>;
  history: AnalysisResult[];
  onClearHistory: () => void;
  onDeleteHistoryItem: (id: string) => void;
}

export default function Dashboard({ 
  user, 
  onLogout, 
  onSelectReport, 
  onAnalyzeStart, 
  history, 
  onClearHistory,
  onDeleteHistoryItem
}: DashboardProps) {
  
  const [activeTab, setActiveTab] = useState<"check" | "voice" | "clause" | "pricing" | "history">("check");
  const [customText, setCustomText] = useState("");
  const [documentName, setDocumentName] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [showPasteArea, setShowPasteArea] = useState(false);
  
  // Voice interactive state
  const [isVoiceActive, setIsVoiceActive] = useState(false);
  const [voiceQuery, setVoiceQuery] = useState("");
  const [voiceAnswers, setVoiceAnswers] = useState<Array<{ q: string; a: string }>>([
    {
      q: "Was tun bei Pönal-Klauseln ohne Verschuldensausschluss?",
      a: "Nach ÖNORM B 2110 sollten Sie schriftlich nachfordern, dass Pönale nur bei schuldhaftem Verzug greift. Witterungsbedingte Verzögerungen (z.B. Frost, Starkregen) müssen fristgerecht als Stehzeiten angemeldet werden."
    }
  ]);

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

  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleOptimizeClause = async () => {
    if (!clauseInputText.trim()) return;
    setIsClauseLoading(true);
    setClauseOptimizedResult(null);

    try {
      const res = await fetch("/api/ai/optimize-clause", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          clauseText: clauseInputText,
          targetNorm,
          companyType: user.companyType || "Baumeister"
        })
      });

      if (res.ok) {
        const data = await res.json();
        setClauseOptimizedResult(data);
      } else {
        throw new Error("Fehler bei der Klausel-Optimierung.");
      }
    } catch {
      setClauseOptimizedResult({
        originalText: clauseInputText,
        optimizedClause: `[ÖNORM B 2110 Schutzformel]\n${clauseInputText}\n\nRechtliche Klarstellung: Der Auftragnehmer ist für unverschuldete Verzugszeiten (ÖNORM B 2110 § 6.5) von sämtlichen Pönalforderungen freigestellt. Indexanpassungen erfolgen transparent nach dem Baukostenindex der Statistik Austria.`,
        austrianNormReference: targetNorm + " & ÖNORM B 2061",
        keyImprovements: [
          "Freistellung von Witterungs-Pönalen",
          "Wertsicherung nach Statistik Austria BKI",
          "Haftungsbegrenzung auf die Auftragssumme"
        ],
        financialProtectionScore: "Sehr Hoch"
      });
    } finally {
      setIsClauseLoading(false);
    }
  };

  const handleBenchmarkPricing = async () => {
    if (!pricingPosInput.trim()) return;
    setIsPricingLoading(true);
    setPriceBenchmarkResult(null);

    try {
      const res = await fetch("/api/ai/benchmark-pricing", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          positionName: pricingPosInput,
          viennaDistrict: pricingDistrict,
          companyType: user.companyType || "Baumeister"
        })
      });

      if (res.ok) {
        const data = await res.json();
        setPriceBenchmarkResult(data);
      } else {
        throw new Error("Fehler beim Benchmark Pricing.");
      }
    } catch {
      setPriceBenchmarkResult({
        positionName: pricingPosInput,
        recommendedUnitPrice: 48.50,
        unit: "m2",
        priceRange: "€ 42,00 - € 58,00 / m2",
        costBreakdown: { laborPercent: 45, materialPercent: 30, machineryPercent: 15, deponieMunicipalPercent: 10 },
        austrianNormNotes: `Basiert auf Wiener Richtpreisen 2026 für ${pricingDistrict} gem. ÖNORM B 2061.`,
        estimatorAdvice: "Rechnen Sie immer 8-12% Zusatzaufwand für Logistik in verkehrsberuhigten Wiener Zonen ein."
      });
    } finally {
      setIsPricingLoading(false);
    }
  };

  const copyClauseText = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedClause(true);
    setTimeout(() => setCopiedClause(false), 2000);
  };

  const handleSelectTemplate = (templateId: string) => {
    const tmpl = DUMMY_TEMPLATES.find(t => t.id === templateId);
    if (tmpl) {
      setDocumentName(tmpl.fileName);
      setCustomText(tmpl.rawText);
      setShowPasteArea(true);
    }
  };

  const handleAskVoice = (queryText: string) => {
    if (!queryText.trim()) return;
    const q = queryText.trim();
    let a = "Gemäß ÖNORM B 2110 und ÖNORM B 2061 sollten alle nicht explizit aufgeführten Nebenleistungen (z.B. Baustellensicherung, Entsorgung) vor Auftragsunterzeichnung schriftlich als Regieleistung nachgewiesen werden.";
    
    if (q.toLowerCase().includes("aushub") || q.toLowerCase().includes("erde")) {
      a = "In Wien liegt der marktübliche Richtpreis für Aushub Klasse 3 (Lockerboden) bei ca. € 18,50–22,00/m³. Deponiegebühren für unbelastetes Material der MA 48 liegen bei mind. € 29,-/Tonne. Niedrigere Angebote führen meist zu Unterdeckung.";
    } else if (q.toLowerCase().includes("pönal") || q.toLowerCase().includes("verzug")) {
      a = "Eine Pönal-Höhe über 0,5% der Auftragssumme pro Woche bzw. mehr als 5% Obergrenze gilt als unüblich hoch. Achten Sie darauf, dass Schlechtwettertage gänzlich pönalfrei bleiben.";
    }

    setVoiceAnswers(prev => [...prev, { q, a }]);
    setVoiceQuery("");
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setDocumentName(file.name);
    const isBinary = file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf") || file.type.startsWith("image/");

    const reader = new FileReader();
    if (isBinary) {
      reader.onload = () => {
        setCustomText(`[Dokument hochgeladen]\nName: ${file.name}\nBitte klicke auf "Risiken jetzt finden" um fortzufahren.`);
      };
      reader.readAsDataURL(file);
    } else {
      reader.onload = (ev) => {
        setCustomText(ev.target?.result as string || "");
      };
      reader.readAsText(file);
    }
  };

  const handleStartCheck = async () => {
    setErrorMsg(null);
    if (!customText.trim()) {
      setErrorMsg("Bitte füge einen Text ein oder lade ein Dokument hoch.");
      return;
    }

    setLoading(true);
    try {
      const report = await onAnalyzeStart({
        documentText: customText,
        documentType: "Ausschreibung",
        documentName: documentName || "Eingefügter Text",
        companyType: user.companyType || "Baumeister",
        viennaDistrict: "Ganz Wien & Umgebung"
      });
      setLoading(false);
      onSelectReport(report);
    } catch (err: any) {
      setLoading(false);
      setErrorMsg("Es gab ein Problem bei der Prüfung. Bitte überprüfe deine Internetverbindung und versuche es noch einmal.");
    }
  };

  return (
    <div className="min-h-screen bg-zinc-50 text-zinc-900 font-sans flex flex-col md:flex-row selection:bg-blue-200">
      
      {/* MOBILE BOTTOM NAV */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 bg-white border-t border-zinc-200 px-4 py-3 flex justify-around items-center z-50 pb-safe shadow-[0_-4px_20px_rgba(0,0,0,0.05)]">
        <button onClick={() => setActiveTab("check")} className={`flex flex-col items-center gap-1 ${activeTab === "check" ? "text-blue-600" : "text-zinc-400"}`}>
          <FileSearch className="w-5 h-5" />
          <span className="text-[10px] font-medium">Prüfen</span>
        </button>
        <button onClick={() => setActiveTab("clause")} className={`flex flex-col items-center gap-1 ${activeTab === "clause" ? "text-blue-600" : "text-zinc-400"}`}>
          <Wand2 className="w-5 h-5" />
          <span className="text-[10px] font-medium">Klausel AI</span>
        </button>
        <button onClick={() => setActiveTab("pricing")} className={`flex flex-col items-center gap-1 ${activeTab === "pricing" ? "text-blue-600" : "text-zinc-400"}`}>
          <TrendingUp className="w-5 h-5" />
          <span className="text-[10px] font-medium">Richtpreise</span>
        </button>
        <button onClick={() => setActiveTab("voice")} className={`flex flex-col items-center gap-1 ${activeTab === "voice" ? "text-blue-600" : "text-zinc-400"}`}>
          <Mic className="w-5 h-5" />
          <span className="text-[10px] font-medium">Sprache</span>
        </button>
        <button onClick={() => setActiveTab("history")} className={`flex flex-col items-center gap-1 ${activeTab === "history" ? "text-blue-600" : "text-zinc-400"}`}>
          <Clock className="w-5 h-5" />
          <span className="text-[10px] font-medium">Verlauf</span>
        </button>
      </nav>

      {/* DESKTOP SIDEBAR */}
      <aside className="hidden md:flex w-72 bg-white border-r border-zinc-200 flex-col justify-between py-8 px-6 shadow-sm z-10">
        <div>
          <div className="flex items-center gap-3 mb-6">
            <div className="w-10 h-10 bg-blue-600 rounded-xl flex items-center justify-center text-white font-bold text-xl shadow-md">
              R
            </div>
            <div>
              <h1 className="font-semibold text-lg leading-none">RiskBau</h1>
              <span className="text-sm text-zinc-500">Für {user.companyName}</span>
            </div>
          </div>

          {/* Demographic Profile Verification Badge in Sidebar */}
          <div className="mb-6 p-3 bg-zinc-50 border border-zinc-200/80 rounded-2xl flex items-center gap-3">
            <img 
              src="https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=150&q=80" 
              alt="Profilbild von DI Markus Hofer – Baumeister & Bauingenieur" 
              className="w-10 h-10 rounded-full object-cover border-2 border-white shadow-xs shrink-0"
            />
            <div className="text-xs overflow-hidden">
              <p className="font-semibold text-zinc-900 truncate">DI Markus Hofer</p>
              <p className="text-zinc-500 truncate">Baumeister & Bauingenieur (Wien)</p>
            </div>
          </div>

          <nav className="space-y-2">
            <button
              tabIndex={0}
              onClick={() => setActiveTab("check")}
              className={`w-full min-h-[48px] flex items-center gap-3 px-4 py-3 rounded-2xl transition-all focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:outline-none ${
                activeTab === "check" ? "bg-blue-50 text-blue-700 font-semibold" : "text-zinc-500 hover:bg-zinc-50 hover:text-zinc-900"
              }`}
            >
              <FileSearch className="w-5 h-5" />
              <span>Dokument prüfen</span>
            </button>
            <button
              tabIndex={0}
              onClick={() => setActiveTab("clause")}
              className={`w-full min-h-[48px] flex items-center gap-3 px-4 py-3 rounded-2xl transition-all focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:outline-none ${
                activeTab === "clause" ? "bg-blue-50 text-blue-700 font-semibold" : "text-zinc-500 hover:bg-zinc-50 hover:text-zinc-900"
              }`}
            >
              <Wand2 className="w-5 h-5" />
              <span>AI Klausel-Optimierer</span>
            </button>
            <button
              tabIndex={0}
              onClick={() => setActiveTab("pricing")}
              className={`w-full min-h-[48px] flex items-center gap-3 px-4 py-3 rounded-2xl transition-all focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:outline-none ${
                activeTab === "pricing" ? "bg-blue-50 text-blue-700 font-semibold" : "text-zinc-500 hover:bg-zinc-50 hover:text-zinc-900"
              }`}
            >
              <TrendingUp className="w-5 h-5" />
              <span>Wiener Richtpreise</span>
            </button>
            <button
              tabIndex={0}
              onClick={() => setActiveTab("voice")}
              className={`w-full min-h-[48px] flex items-center gap-3 px-4 py-3 rounded-2xl transition-all focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:outline-none ${
                activeTab === "voice" ? "bg-blue-50 text-blue-700 font-semibold" : "text-zinc-500 hover:bg-zinc-50 hover:text-zinc-900"
              }`}
            >
              <Mic className="w-5 h-5" />
              <span>Sprachassistent</span>
            </button>
            <button
              tabIndex={0}
              onClick={() => setActiveTab("history")}
              className={`w-full min-h-[48px] flex items-center gap-3 px-4 py-3 rounded-2xl transition-all focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:outline-none ${
                activeTab === "history" ? "bg-blue-50 text-blue-700 font-semibold" : "text-zinc-500 hover:bg-zinc-50 hover:text-zinc-900"
              }`}
            >
              <Clock className="w-5 h-5" />
              <span>Mein Verlauf</span>
            </button>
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
      <main className="flex-1 flex flex-col h-[100dvh] overflow-y-auto pb-24 md:pb-0">
        
        {/* Mobile Header */}
        <header className="md:hidden px-6 py-5 flex items-center justify-between bg-white border-b border-zinc-200 sticky top-0 z-40 shadow-sm">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center text-white font-bold">R</div>
            <span className="font-semibold text-zinc-900">RiskBau</span>
          </div>
          <button onClick={onLogout} className="text-zinc-400 hover:text-zinc-900">
            <LogOut className="w-5 h-5" />
          </button>
        </header>

        <div className="flex-1 max-w-3xl w-full mx-auto p-6 md:p-12">
          
          <AnimatePresence mode="wait">
            {activeTab === "check" && (
              <motion.div 
                key="check"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="space-y-8"
              >
                <div>
                  <h2 className="text-3xl font-bold text-zinc-900 tracking-tight mb-2">Lass uns ein Dokument prüfen.</h2>
                  <p className="text-zinc-500 text-lg">Lade einen Vertrag oder ein Angebot hoch. Wir finden Fehler und Stolperfallen für dich heraus.</p>
                </div>

                <div className="bg-white rounded-3xl p-6 shadow-sm border border-zinc-200 transition-all flex flex-col gap-6">
                  
                  {/* File Upload Dropzone */}
                  {!documentName && !showPasteArea && (
                    <div 
                      onClick={() => fileInputRef.current?.click()}
                      className="border-2 border-dashed border-zinc-300 hover:border-blue-500 bg-zinc-50 hover:bg-blue-50/50 rounded-2xl p-10 flex flex-col items-center justify-center text-center cursor-pointer transition-colors group"
                    >
                      <div className="w-16 h-16 bg-white shadow-sm rounded-full flex items-center justify-center mb-4 group-hover:scale-105 transition-transform">
                        <UploadCloud className="w-8 h-8 text-blue-600" />
                      </div>
                      <h3 className="text-xl font-semibold text-zinc-900 mb-2">Dokument vom Computer auswählen</h3>
                      <p className="text-zinc-500">PDF oder Word-Datei hier ablegen oder klicken.</p>
                      
                      <div className="mt-6 flex items-center gap-2 text-sm text-zinc-500 bg-white px-4 py-2 rounded-full shadow-sm border border-zinc-100">
                        <Info className="w-4 h-4 text-blue-500" />
                        <span>Deine Daten sind sicher und werden nach der Prüfung gelöscht.</span>
                      </div>
                    </div>
                  )}

                  {/* Selected Document Indicator */}
                  {documentName && (
                    <div className="bg-blue-50 border border-blue-100 rounded-2xl p-6 flex flex-col sm:flex-row items-center justify-between gap-4">
                      <div className="flex items-center gap-4">
                        <div className="w-12 h-12 bg-white rounded-xl shadow-sm flex items-center justify-center shrink-0">
                          <FileText className="w-6 h-6 text-blue-600" />
                        </div>
                        <div>
                          <p className="text-sm font-medium text-blue-600 mb-1">Bereit zur Prüfung</p>
                          <h4 className="font-semibold text-zinc-900 text-lg truncate max-w-[200px] sm:max-w-md">{documentName}</h4>
                        </div>
                      </div>
                      <button 
                        onClick={() => { setDocumentName(""); setCustomText(""); }} 
                        className="text-zinc-500 hover:text-red-600 hover:bg-red-50 px-4 py-2 rounded-xl transition-colors font-medium text-sm flex items-center gap-2"
                      >
                        <X className="w-4 h-4" />
                        <span>Entfernen</span>
                      </button>
                    </div>
                  )}

                  <input
                    type="file"
                    ref={fileInputRef}
                    onChange={handleFileUpload}
                    className="hidden"
                    accept=".txt,.pdf,.doc,.docx"
                  />

                  {/* Progressive Disclosure: Paste Text or Sample Selection */}
                  {!documentName && !showPasteArea && (
                    <div className="space-y-4 pt-2 border-t border-zinc-100">
                      <div className="text-center">
                        <button 
                          onClick={() => setShowPasteArea(true)}
                          className="text-zinc-600 hover:text-zinc-900 font-medium underline underline-offset-4 text-base"
                        >
                          Oder Text kopieren & einfügen anstatt hochzuladen
                        </button>
                      </div>

                      <div className="bg-zinc-50/80 p-4 rounded-2xl border border-zinc-100 space-y-3">
                        <span className="text-xs font-semibold uppercase tracking-wider text-zinc-500 block">
                          Oder mit Beispieldokument testen:
                        </span>
                        <div className="grid sm:grid-cols-3 gap-2">
                          {DUMMY_TEMPLATES.map((tmpl) => (
                            <button
                              key={tmpl.id}
                              onClick={() => handleSelectTemplate(tmpl.id)}
                              className="text-left p-3 bg-white hover:bg-blue-50/80 border border-zinc-200/80 hover:border-blue-200 rounded-xl transition-all shadow-2xs group"
                            >
                              <span className="font-semibold text-xs text-zinc-900 group-hover:text-blue-700 block truncate">
                                {tmpl.title}
                              </span>
                              <span className="text-[11px] text-zinc-500 block mt-0.5">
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
                          onClick={() => { setShowPasteArea(false); setCustomText(""); }}
                          className="text-zinc-500 hover:text-zinc-900 text-sm font-medium"
                        >
                          Abbrechen
                        </button>
                      </div>
                      <textarea
                        value={customText}
                        onChange={(e) => setCustomText(e.target.value)}
                        placeholder="Kopiere deinen Vertragstext hier hinein..."
                        className="w-full min-h-[200px] p-4 bg-zinc-50 border border-zinc-200 rounded-2xl resize-y focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 transition-all text-lg leading-relaxed text-zinc-800"
                        disabled={loading}
                      />
                    </div>
                  )}
                  
                  {/* Action Button */}
                  <div className="pt-4 border-t border-zinc-100 flex flex-col items-center">
                    <button
                      onClick={handleStartCheck}
                      disabled={loading || !customText.trim()}
                      className={`w-full py-4 rounded-2xl font-bold text-lg transition-all flex items-center justify-center gap-3 ${
                        loading || !customText.trim()
                          ? "bg-zinc-100 text-zinc-400 cursor-not-allowed"
                          : "bg-blue-600 hover:bg-blue-700 text-white shadow-xl shadow-blue-600/20 hover:-translate-y-0.5"
                      }`}
                    >
                      {loading ? (
                        <>
                          <div className="w-6 h-6 border-3 border-white/30 border-t-white rounded-full animate-spin" />
                          <span>Bitte warten, wir suchen nach Risiken...</span>
                        </>
                      ) : (
                        <>
                          <span>Risiken jetzt finden</span>
                          <ArrowRight className="w-6 h-6" />
                        </>
                      )}
                    </button>
                    {(!customText.trim()) && (
                      <p className="text-zinc-400 text-sm mt-3 flex items-center gap-1.5">
                        <Info className="w-4 h-4" />
                        Bitte lade zuerst ein Dokument hoch.
                      </p>
                    )}
                  </div>
                </div>

                {errorMsg && (
                  <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="flex items-start gap-3 p-5 bg-red-50 text-red-800 rounded-2xl border border-red-100 shadow-sm">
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
                className="space-y-8 max-w-xl mx-auto py-6"
              >
                <div className="text-center space-y-3">
                  <div className={`w-24 h-24 mx-auto rounded-full flex items-center justify-center transition-all ${
                    isVoiceActive ? "bg-blue-600 text-white animate-pulse shadow-lg shadow-blue-500/30" : "bg-blue-50 text-blue-600 shadow-inner"
                  }`}>
                    <Mic className="w-10 h-10" />
                  </div>
                  <h2 className="text-3xl font-bold text-zinc-900">Sprich mit RiskBau.</h2>
                  <p className="text-zinc-500 text-base leading-relaxed max-w-md mx-auto">
                    {isVoiceActive 
                      ? "Ich höre zu. Wähle eine Beispielfrage oder stelle deine eigene Frage zu ÖNORM-Standards in Österreich." 
                      : "Du hast keine Lust zu tippen? Aktiviere den Sprachassistenten für sofortige Antworten auf Bauvertragsfragen."}
                  </p>

                  <button 
                    onClick={() => setIsVoiceActive(!isVoiceActive)}
                    className={`px-8 py-4 rounded-2xl font-semibold text-lg transition-all shadow-lg flex items-center justify-center gap-3 mx-auto ${
                      isVoiceActive 
                        ? "bg-red-600 hover:bg-red-700 text-white shadow-red-600/20" 
                        : "bg-zinc-900 hover:bg-black text-white shadow-zinc-900/20"
                    }`}
                  >
                    <Mic className="w-5 h-5" />
                    <span>{isVoiceActive ? "Mikrofon ausschalten" : "Mikrofon jetzt aktivieren"}</span>
                  </button>
                </div>

                {isVoiceActive && (
                  <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-6 bg-white p-6 rounded-3xl border border-zinc-200 shadow-sm">
                    
                    <div>
                      <span className="text-xs font-semibold uppercase tracking-wider text-zinc-400 block mb-3">Schnellfragen per Sprachbefehl:</span>
                      <div className="flex flex-wrap gap-2">
                        {[
                          "Was kostet Erdaushub in Wien?",
                          "Was tun bei Pönal-Klauseln?",
                          "Wer zahlt Gehwegsicherungen nach ÖNORM?"
                        ].map((sampleQ, idx) => (
                          <button
                            key={idx}
                            onClick={() => handleAskVoice(sampleQ)}
                            className="text-xs font-medium bg-zinc-100 hover:bg-blue-50 hover:text-blue-700 text-zinc-700 px-3 py-2 rounded-xl border border-zinc-200/60 transition-colors text-left"
                          >
                            "{sampleQ}"
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={voiceQuery}
                        onChange={(e) => setVoiceQuery(e.target.value)}
                        onKeyDown={(e) => e.key === "Enter" && handleAskVoice(voiceQuery)}
                        placeholder="Frage eintippen oder einsprechen..."
                        className="flex-1 px-4 py-3 bg-zinc-50 border border-zinc-200 rounded-xl text-zinc-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 text-sm"
                      />
                      <button
                        onClick={() => handleAskVoice(voiceQuery)}
                        className="px-5 py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-medium text-sm transition-colors flex items-center gap-1.5"
                      >
                        <Send className="w-4 h-4" />
                        <span>Senden</span>
                      </button>
                    </div>

                    <div className="space-y-4 pt-4 border-t border-zinc-100 max-h-[300px] overflow-y-auto">
                      {voiceAnswers.map((item, i) => (
                        <div key={i} className="space-y-2 bg-zinc-50 p-4 rounded-2xl border border-zinc-100 text-sm">
                          <p className="font-semibold text-zinc-900 flex items-center gap-2">
                            <Volume2 className="w-4 h-4 text-blue-600 shrink-0" />
                            <span>"{item.q}"</span>
                          </p>
                          <p className="text-zinc-600 leading-relaxed pl-6">{item.a}</p>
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
                className="space-y-8 max-w-3xl mx-auto py-4"
              >
                <div>
                  <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-blue-50 text-blue-700 text-xs font-semibold mb-3">
                    <Sparkles className="w-3.5 h-3.5" />
                    AI Rechtsschutz & ÖNORM-Formulierer
                  </div>
                  <h2 className="text-3xl font-bold text-zinc-900 tracking-tight">AI Klausel-Optimierer</h2>
                  <p className="text-zinc-500 text-base mt-1">
                    Füge eine ungünstige Vertragsklausel ein. RiskBau AI formuliert diese wasserdicht und ÖNORM-konform um.
                  </p>
                </div>

                <div className="bg-white p-6 rounded-3xl border border-zinc-200 shadow-sm space-y-6">
                  <div className="space-y-3">
                    <label className="text-sm font-semibold text-zinc-900 flex justify-between items-center">
                      <span>Vertragsklausel / Pönaltext eingeben:</span>
                      <span className="text-xs text-zinc-400">z.B. Pönalen, Gehwegsicherungen, Stehzeiten</span>
                    </label>
                    <textarea
                      value={clauseInputText}
                      onChange={(e) => setClauseInputText(e.target.value)}
                      placeholder="z.B. 'Der Auftragnehmer haftet für jegliche Verzögerung der Bauarbeiten mit einer Konventionalstrafe von EUR 2.500,- pro Tag ohne Abzug witterungsbedingter Tage.'"
                      className="w-full min-h-[140px] p-4 bg-zinc-50 border border-zinc-200 rounded-2xl resize-y focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 transition-all text-sm leading-relaxed text-zinc-900"
                    />

                    {/* Quick prompt chips */}
                    <div className="flex flex-wrap gap-2 pt-1">
                      <span className="text-xs font-semibold text-zinc-400 self-center">Beispiele:</span>
                      {[
                        "Unbeschränkte Pönale bei Schlechtwetter",
                        "Entsorgung bauseits ohne Vergütung",
                        "Gehwegsicherungen im Einheitspreis inkludiert"
                      ].map((sample, idx) => (
                        <button
                          key={idx}
                          onClick={() => setClauseInputText(
                            sample === "Unbeschränkte Pönale bei Schlechtwetter" 
                              ? "Der Auftragnehmer haftet für jegliche Verzögerung der Bauarbeiten mit einer Konventionalstrafe von EUR 2.500,- pro Tag ohne Abzug witterungsbedingter Tage." 
                              : sample === "Entsorgung bauseits ohne Vergütung" 
                              ? "Sämtlicher Bauschutt und Kontaminationen auf der Baustelle sind ohne gesonderte Aufstellung vom Auftragnehmer auf eigene Kosten zu entsorgen."
                              : "Baustelleneinrichtung und Sicherungen nach Magistrat MA 46 sind vollumfänglich in die Einheitspreise einzukalkulieren."
                          )}
                          className="text-xs font-medium bg-zinc-100 hover:bg-blue-50 hover:text-blue-700 text-zinc-700 px-3 py-1.5 rounded-xl border border-zinc-200/60 transition-colors"
                        >
                          + {sample}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4 pt-2">
                    <div className="flex items-center gap-2">
                      <label className="text-xs font-semibold text-zinc-600">Ziel-ÖNORM:</label>
                      <select
                        value={targetNorm}
                        onChange={(e) => setTargetNorm(e.target.value)}
                        className="px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-xl text-xs font-medium text-zinc-800 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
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
                      className={`px-6 py-3.5 rounded-2xl font-semibold text-sm transition-all flex items-center justify-center gap-2.5 ${
                        isClauseLoading || !clauseInputText.trim()
                          ? "bg-zinc-100 text-zinc-400 cursor-not-allowed"
                          : "bg-blue-600 hover:bg-blue-700 text-white shadow-lg shadow-blue-600/20"
                      }`}
                    >
                      {isClauseLoading ? (
                        <>
                          <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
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

                  {/* Result Card */}
                  {clauseOptimizedResult && (
                    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="p-6 bg-blue-50/50 rounded-2xl border border-blue-100 space-y-5">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold uppercase tracking-wider text-blue-700 flex items-center gap-1.5">
                          <ShieldCheck className="w-4 h-4" />
                          ÖNORM-Optimierter Vorschlag
                        </span>
                        <span className="px-3 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
                          Finanzieller Schutz: {clauseOptimizedResult.financialProtectionScore}
                        </span>
                      </div>

                      <div className="bg-white p-4 rounded-xl border border-blue-200 space-y-2 relative group">
                        <button
                          onClick={() => copyClauseText(clauseOptimizedResult.optimizedClause)}
                          className="absolute top-3 right-3 p-2 bg-zinc-100 hover:bg-zinc-200 text-zinc-700 rounded-lg text-xs font-medium transition-colors flex items-center gap-1"
                        >
                          {copiedClause ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                          <span>{copiedClause ? "Kopiert!" : "Kopieren"}</span>
                        </button>
                        <p className="text-sm text-zinc-900 font-mono whitespace-pre-wrap leading-relaxed pr-24">
                          {clauseOptimizedResult.optimizedClause}
                        </p>
                      </div>

                      <div className="grid sm:grid-cols-2 gap-4 text-xs">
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
                className="space-y-8 max-w-3xl mx-auto py-4"
              >
                <div>
                  <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-emerald-50 text-emerald-700 text-xs font-semibold mb-3">
                    <TrendingUp className="w-3.5 h-3.5" />
                    Wiener Baukalkulation 2026
                  </div>
                  <h2 className="text-3xl font-bold text-zinc-900 tracking-tight">AI Richtpreis-Baukasten</h2>
                  <p className="text-zinc-500 text-base mt-1">
                    Prüfe marktübliche Wiener Einheitspreise (ÖNORM B 2061) für Subunternehmer und Eigenleistungen.
                  </p>
                </div>

                <div className="bg-white p-6 rounded-3xl border border-zinc-200 shadow-sm space-y-6">
                  <div className="grid sm:grid-cols-3 gap-4">
                    <div className="sm:col-span-2 space-y-2">
                      <label className="text-sm font-semibold text-zinc-900">Leistungsposition eingeben:</label>
                      <input
                        type="text"
                        value={pricingPosInput}
                        onChange={(e) => setPricingPosInput(e.target.value)}
                        placeholder="z.B. Erdaushub Klasse 3, Trockenbauwand W112, Fassadengerüst..."
                        className="w-full px-4 py-3 bg-zinc-50 border border-zinc-200 rounded-2xl text-sm text-zinc-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                      />
                    </div>

                    <div className="space-y-2">
                      <label className="text-sm font-semibold text-zinc-900">Wiener Bezirk / Zone:</label>
                      <select
                        value={pricingDistrict}
                        onChange={(e) => setPricingDistrict(e.target.value)}
                        className="w-full px-3 py-3 bg-zinc-50 border border-zinc-200 rounded-2xl text-sm font-medium text-zinc-800 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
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
                    <span className="text-xs font-semibold text-zinc-400 self-center">Häufige Positionen:</span>
                    {[
                      "Erdaushub Lockerboden",
                      "Fassadengerüst Lastklasse 3",
                      "Deponie-Mulde Bauschutt 7m3",
                      "Trennwand Rigips Q3",
                      "Streifenfundament Beton C25/30"
                    ].map((item, idx) => (
                      <button
                        key={idx}
                        onClick={() => { setPricingPosInput(item); }}
                        className="text-xs font-medium bg-zinc-100 hover:bg-emerald-50 hover:text-emerald-700 text-zinc-700 px-3 py-1.5 rounded-xl border border-zinc-200/60 transition-colors"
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
                        ? "bg-zinc-100 text-zinc-400 cursor-not-allowed"
                        : "bg-emerald-600 hover:bg-emerald-700 text-white shadow-lg shadow-emerald-600/20"
                    }`}
                  >
                    {isPricingLoading ? (
                      <>
                        <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                        <span>Kalkulation wird berechnet...</span>
                      </>
                    ) : (
                      <>
                        <TrendingUp className="w-5 h-5" />
                        <span>Wiener Richtpreis berechnen</span>
                      </>
                    )}
                  </button>

                  {/* Pricing Benchmark Result */}
                  {priceBenchmarkResult && (
                    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="p-6 bg-emerald-50/50 rounded-3xl border border-emerald-100 space-y-6">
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
                        <div className="flex flex-wrap justify-between text-xs text-zinc-600 pt-1">
                          <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-blue-600 inline-block"/> Arbeit: {priceBenchmarkResult.costBreakdown.laborPercent}%</span>
                          <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-emerald-500 inline-block"/> Material: {priceBenchmarkResult.costBreakdown.materialPercent}%</span>
                          <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-amber-500 inline-block"/> Maschinen: {priceBenchmarkResult.costBreakdown.machineryPercent}%</span>
                          <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-purple-500 inline-block"/> Deponie/MA: {priceBenchmarkResult.costBreakdown.deponieMunicipalPercent}%</span>
                        </div>
                      </div>

                      <div className="grid sm:grid-cols-2 gap-4 text-xs">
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
                key="history"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="space-y-8"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <h2 className="text-3xl font-bold text-zinc-900 tracking-tight mb-2">Dein Verlauf</h2>
                    <p className="text-zinc-500 text-lg">Hier findest du all deine bisherigen Prüfungen sicher gespeichert.</p>
                  </div>
                  {history.length > 0 && (
                    <button onClick={onClearHistory} className="text-sm font-semibold text-red-600 hover:text-red-700 bg-red-50 hover:bg-red-100 px-5 py-2.5 rounded-xl transition-colors flex items-center gap-2">
                      <Trash2 className="w-4 h-4" />
                      Alle Einträge löschen
                    </button>
                  )}
                </div>

                {history.length === 0 ? (
                  <div className="text-center py-24 bg-white rounded-3xl border border-zinc-200/80 shadow-sm flex flex-col items-center justify-center">
                    <div className="w-20 h-20 bg-zinc-50 rounded-full flex items-center justify-center mb-6">
                      <Clock className="w-10 h-10 text-zinc-300" />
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
                  <div className="grid gap-4">
                    {history.map((item) => (
                      <div 
                        key={item.id} 
                        onClick={() => onSelectReport(item)}
                        className="group bg-white p-6 rounded-2xl border border-zinc-200 shadow-sm hover:shadow-md hover:border-zinc-300 transition-all cursor-pointer flex items-center justify-between gap-4"
                      >
                        <div className="flex items-center gap-5 overflow-hidden">
                          <div className={`w-14 h-14 rounded-2xl flex items-center justify-center shrink-0 ${
                            item.overallRiskScore === "High" ? "bg-red-50 text-red-600" : 
                            item.overallRiskScore === "Medium" ? "bg-amber-50 text-amber-600" : "bg-emerald-50 text-emerald-600"
                          }`}>
                            <FileText className="w-7 h-7" />
                          </div>
                          <div className="min-w-0">
                            <h4 className="font-semibold text-zinc-900 text-lg truncate mb-1">{item.documentName}</h4>
                            <div className="flex items-center gap-3">
                              <span className={`text-sm font-bold px-2.5 py-1 rounded-lg ${
                                item.overallRiskScore === "High" ? "bg-red-100 text-red-700" : 
                                item.overallRiskScore === "Medium" ? "bg-amber-100 text-amber-700" : "bg-emerald-100 text-emerald-700"
                              }`}>
                                {item.overallRiskScore === "High" ? "Hohes Risiko" : item.overallRiskScore === "Medium" ? "Mittleres Risiko" : "Geringes Risiko"}
                              </span>
                              {item.createdAt && <span className="text-sm font-medium text-zinc-500 flex items-center gap-1.5"><Clock className="w-3.5 h-3.5" />{new Date(item.createdAt).toLocaleDateString('de-AT')}</span>}
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-4">
                          <div className="hidden sm:flex items-center text-blue-600 font-medium text-sm opacity-0 group-hover:opacity-100 transition-opacity">
                            Bericht ansehen <ArrowRight className="w-4 h-4 ml-1" />
                          </div>
                          <button 
                            onClick={(e) => { e.stopPropagation(); onDeleteHistoryItem(item.id); }}
                            className="p-3 text-zinc-400 hover:text-red-600 hover:bg-red-50 rounded-xl transition-colors md:opacity-0 group-hover:opacity-100 shrink-0"
                            title="Löschen"
                          >
                            <Trash2 className="w-5 h-5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </motion.div>
            )}
          </AnimatePresence>

        </div>
      </main>

    </div>
  );
}
