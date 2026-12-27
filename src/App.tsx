import {createReportClipboardGate} from './lib/reportActions';
import React from "react";
/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect, useLayoutEffect, useRef } from "react";
import LandingPage from "./components/LandingPage";
import Dashboard, {type DocumentDraft} from "./components/Dashboard";
import AnalysisReport from "./components/AnalysisReport";
import PricingPage from "./components/PricingPage";
import AuthScreen from "./components/AuthScreen";
import { User, AnalysisResult } from "./types";

import {createAnalysisRunner, AnalysisCancelled} from "./lib/analysisLifecycle";
import {createDemoSession} from "./lib/demoSession";
import {createAccountSession, type Account} from "./lib/account";
import {apiFetch} from "./lib/apiFetch";
import AccountScreen from "./components/AccountScreen";
import SiteFooter from "./components/SiteFooter";
import { accountHistoryKey, createReportHistory, recoverReport } from "./lib/reportHistory";

/** Without an account provider the app stays the local demo, which has no AI access. */
export default function App({account = null}: {account?: Account | null} = {}) {
  const viewRevision=useRef(0),renderedView=viewRevision.current;
  const [activeScreen, commitScreen] = useState<"landing" | "login" | "dashboard" | "report" | "pricing">("landing");
  const screenRef=useRef(activeScreen);
  const setActiveScreen=(value:React.SetStateAction<typeof activeScreen>)=>{
    const next=typeof value==='function'?value(screenRef.current):value;
    if(next!==screenRef.current)viewRevision.current++;
    screenRef.current=next;commitScreen(next);
  };
  const [user, setUser] = useState<User | null>(null);
  // The current document can survive a report round trip. It stays in memory for this local profile.
  const documentDraft = useRef<DocumentDraft | null>(null);
  const [activeReport, commitActiveReport] = useState<AnalysisResult | null>(null);
  const activeReportRef=useRef(activeReport);
  const setActiveReport=(value:AnalysisResult|null)=>{if(value!==activeReportRef.current)viewRevision.current++;activeReportRef.current=value;commitActiveReport(value);};
  const [returnReportId,setReturnReportId]=useState<string|null>(null);
  const [history, commitHistory] = useState<AnalysisResult[]>([]);
  const confirmedHistory=useRef<AnalysisResult[]|null>(null);
  const setHistory=(items:AnalysisResult[])=>{confirmedHistory.current=items;commitHistory(items);};
  const sessionGeneration=useRef(0),selectionGeneration=sessionGeneration.current;
  const mounted=useRef(true);
  const currentSession=()=>mounted.current&&selectionGeneration===sessionGeneration.current;
  const updateDocumentDraft = (draft: DocumentDraft | null) => {
    if (currentSession() && renderedView === viewRevision.current && screenRef.current === 'dashboard') {
      documentDraft.current = draft;
    }
  };

  const reportClipboardGate=useRef(createReportClipboardGate());
  const demoStore=useRef<Pick<ReturnType<typeof createDemoSession>,'load'|'save'|'close'>|null>(null);
  const openSession=()=>account?createAccountSession(account,()=>{if(mounted.current)setSessionError("Abmelden wurde nicht bestätigt. Bitte Seite neu laden und erneut abmelden.");}):createDemoSession(window.localStorage);
  const openAccountId=useRef<string|null>(null);
  const verifiedAccountId=()=>{const current=account?.current();return current?.verified?current.uid:null;};
  const [,showAccountChange]=useState(0);
  const [sessionError,setSessionError]=useState<string|null>(null);
  const historyStore = useRef<ReturnType<typeof createReportHistory> | null>(null);
  const [historyError, setHistoryError] = useState<string | null>(null);
  const [historyReady, setHistoryReady] = useState(false);
  const [pendingReport,setPendingReport]=useState<AnalysisResult|null>(null);
  const pendingRef=useRef<AnalysisResult|null>(null);
  const retainReport=(report:AnalysisResult|null)=>{pendingRef.current=report;setPendingReport(report);};
  const [recoveryNotice,setRecoveryNotice]=useState<string|null>(null);
  const confirmClose=()=>!pendingRef.current||window.confirm('Ungespeicherter Bericht: Vor dem Schließen als TXT sichern. Ansicht trotzdem schließen? Downloads und gespeicherter Verlauf bleiben unverändert.');
  const [analysisPending,setAnalysisPending]=useState(false);
  const analysisRunner=useRef<ReturnType<typeof createAnalysisRunner>|null>(null);
  analysisRunner.current ??= createAnalysisRunner(apiFetch,busy=>{if(mounted.current)setAnalysisPending(busy);});
  const cancelDisplayedAnalysis=analysisRunner.current.captureCancel();
  useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;sessionGeneration.current++;analysisRunner.current?.invalidate();};},[]);
  const reloadHistory = () => {
    if(analysisRunner.current?.isBusy())return;
    try {
      historyStore.current ??= createReportHistory(window.localStorage,account?accountHistoryKey(verifiedAccountId()):undefined);
      const loaded=historyStore.current.load();setHistory(loaded);
      const pending=pendingRef.current;
      if(!pending && activeReportRef.current){
        const saved=loaded.find(item=>item.id===activeReportRef.current!.id)??null;
        setActiveReport(saved);
        if(!saved){setReturnReportId(null);setActiveScreen(screen=>screen==='report'?'dashboard':screen);}
      }
      if(pending&&loaded.some(item=>item.id===pending.id&&JSON.stringify(item)===JSON.stringify(pending))){retainReport(null);setRecoveryNotice('Neuladen bestätigt den gespeicherten Bericht. Keine neue Analyse angefordert.');}
      setHistoryReady(true);
      setHistoryError(null);
    } catch {
      confirmedHistory.current=null;
      setHistoryReady(false);
      setHistoryError("Verlauf konnte nicht geladen werden. Gespeicherte Daten bleiben erhalten. Bitte Verlauf neu laden.");
    }
  };
  const reloadVisibleHistory=()=>{if(currentSession()&&renderedView===viewRevision.current)reloadHistory();};
  const ownsProfileTransition=()=>currentSession()&&renderedView===viewRevision.current;
  const loadDemoProfile=()=>{
    if(!ownsProfileTransition())return;
    const pending=pendingRef.current;
    if(!confirmClose()||!ownsProfileTransition()||pendingRef.current!==pending)return;
    sessionGeneration.current++;documentDraft.current=null;retainReport(null);setRecoveryNotice(null);
    analysisRunner.current?.invalidate();setActiveReport(null);setReturnReportId(null);
    setUser(null);setActiveScreen("landing");setHistory([]);setHistoryReady(false);setHistoryError(null);historyStore.current=null;
    try{demoStore.current ??= openSession();const profile=demoStore.current.load();openAccountId.current=verifiedAccountId();setSessionError(null);
      if(profile){setUser(profile);setActiveScreen("dashboard");reloadHistory();}
    }catch{setSessionError("Gespeichertes Demoprofil konnte nicht geprüft werden. Daten bleiben erhalten. Bitte erneut prüfen oder das lokale Profil schließen.");}
  };
  useEffect(()=>{loadDemoProfile();},[]);
  // Sign-in, sign-out and account changes arrive here, including from another tab.
  useEffect(()=>account?.subscribe(()=>{
    if(!mounted.current)return;
    const next=verifiedAccountId();
    if(next===openAccountId.current){showAccountChange(count=>count+1);return;}
    openAccountId.current=next;
    // Another person must never see the previous account's document or reports.
    sessionGeneration.current++;viewRevision.current++;documentDraft.current=null;retainReport(null);setRecoveryNotice(null);
    analysisRunner.current?.invalidate();setActiveReport(null);setReturnReportId(null);
    setUser(null);setActiveScreen("landing");setHistory([]);setHistoryReady(false);setHistoryError(null);historyStore.current=null;
    demoStore.current ??= openSession();const profile=demoStore.current.load();setSessionError(null);
    if(profile){setUser(profile);setActiveScreen("dashboard");reloadHistory();}
  }),[account]);
  const saveHistory = (updated: AnalysisResult[]) => {
    try {
      if (!historyReady || !historyStore.current) throw new Error('Verlauf nicht bereit');
      historyStore.current.save(updated);
      setHistory(updated);
      setHistoryError(null);
      return true;
    } catch {
      setHistoryReady(false);
      setHistoryError("Speichern nicht bestätigt. Offenen Bericht als TXT sichern und Verlauf neu laden. Das gespeicherte Ergebnis wird beim Neuladen geprüft.");
      return false;
    }
  };

  // Sync state helpers
  const handleAuthSuccess = (authenticatedUser: User) => {
    if(!ownsProfileTransition()||user!==null||screenRef.current!==activeScreen||!['login','dashboard','report'].includes(activeScreen))return;
    if(pendingRef.current)throw Error('Offenen Bericht zuerst sichern oder ausdrücklich verwerfen.');
    sessionGeneration.current++;
    documentDraft.current = null;
    analysisRunner.current?.invalidate();setActiveReport(null);setReturnReportId(null);
    try{if(!demoStore.current)throw Error();const saved=demoStore.current.save(authenticatedUser);setUser(saved);setSessionError(null);setActiveScreen("dashboard");reloadHistory();}
    catch(error){setSessionError("Speichern des Demoprofils nicht bestätigt. Bitte gespeichertes Profil prüfen und erneut versuchen.");throw error;}
  };

  const handleLogout = () => {
    if(!ownsProfileTransition())return;
    const pending=pendingRef.current;
    if(!confirmClose()||!ownsProfileTransition()||pendingRef.current!==pending)return;
    sessionGeneration.current++;documentDraft.current=null;retainReport(null);setRecoveryNotice(null);
    analysisRunner.current?.invalidate();setActiveReport(null);setReturnReportId(null);
    setUser(null);setActiveScreen("landing");setHistory([]);setHistoryReady(false);setHistoryError(null);historyStore.current=null;
    openAccountId.current=null;
    try{if(!demoStore.current)throw Error();demoStore.current.close();setSessionError(null);}
    catch{setSessionError("Ansicht geschlossen, dauerhaftes Schließen aber nicht bestätigt. Beim Neuladen kann das alte Demoprofil wieder erscheinen. Bitte lokales Profil erneut schließen oder gespeichertes Profil prüfen.");}
  };

  const handleSelectReport = (storedReport: AnalysisResult, origin:'history'|'analysis'='analysis') => {
    if(!currentSession())return;
    if(origin==='history'&&(renderedView!==viewRevision.current||screenRef.current!=='dashboard'))return;
    if(analysisRunner.current?.isBusy())return;
    if(pendingRef.current&&pendingRef.current!==storedReport){setRecoveryNotice('Offenen Bericht zuerst speichern, als TXT sichern oder ausdrücklich verwerfen.');return;}
    const source=origin==='analysis'&&pendingRef.current===storedReport?storedReport:confirmedHistory.current?.find(item=>item.id===storedReport.id);
    if(!source){setRecoveryNotice('Bericht nicht im bestätigten Verlauf. Bitte Verlauf prüfen und einen gespeicherten Bericht erneut öffnen.');return;}
    if(origin==='history'&&confirmedHistory.current!==history)return;
    setReturnReportId(origin==='history'?source.id:null);
    setActiveReport(source);
    setActiveScreen("report");
  };

  const ownsHistoryMutation=()=>currentSession()&&renderedView===viewRevision.current&&screenRef.current==='dashboard'&&confirmedHistory.current===history&&historyReady&&!analysisRunner.current?.isBusy()&&!pendingRef.current;
  const handleClearHistory = () => {
    if(!currentSession()||renderedView!==viewRevision.current||screenRef.current!=='dashboard')return;
    if(confirmedHistory.current!==history){setRecoveryNotice('Verlauf wurde geändert oder neu geladen. Bitte aktuelle Berichte prüfen und erneut bestätigen.');return;}
    if(analysisRunner.current?.isBusy()||pendingRef.current)return;
    if(!window.confirm('Alle Berichte aus diesem gemeinsamen Browser-Verlauf entfernen und offenen Bericht schließen? Downloads und bereits gesendete Daten bleiben unverändert.'))return;
    if(!ownsHistoryMutation())return;
    if(saveHistory([])){setActiveReport(null);setReturnReportId(null);setActiveScreen('dashboard');setRecoveryNotice('Lokaler Verlauf geleert. Downloads und bereits gesendete Daten bleiben unverändert.');}
  };

  const handleDeleteHistoryItem = (id: string) => {
    if(!currentSession()||renderedView!==viewRevision.current||screenRef.current!=='dashboard')return;
    if(confirmedHistory.current!==history){setRecoveryNotice('Verlauf wurde geändert oder neu geladen. Bitte aktuelle Berichte prüfen und erneut bestätigen.');return;}
    if(analysisRunner.current?.isBusy()||pendingRef.current)return;
    const updated = history.filter(item => item.id !== id);
    if(!history.some(item=>item.id===id)||!window.confirm('Diesen Bericht aus dem gemeinsamen Browser-Verlauf entfernen? Downloads bleiben unverändert.'))return;
    if(!ownsHistoryMutation())return;
    if(!saveHistory(updated))return false;
    if(activeReport?.id===id){setActiveReport(null);setReturnReportId(null);setActiveScreen('dashboard');}
    return true;
  };

  const ownsPendingReport=()=>currentSession()&&renderedView===viewRevision.current&&pendingReport!==null&&pendingRef.current===pendingReport;
  const retryReportSave=()=>{
    const report=pendingRef.current;if(!ownsPendingReport()||!report||!historyReady||confirmedHistory.current!==history||analysisRunner.current?.isBusy())return;
    try{if(saveHistory(recoverReport(history,report))){retainReport(null);setRecoveryNotice('Bericht lokal gespeichert. Keine neue Analyse angefordert.');}}
    catch{setRecoveryNotice('Speichern ohne Überschreiben nicht möglich. Offenen Bericht als TXT sichern oder Verlauf prüfen. Kein gespeicherter Bericht wurde entfernt.');}
  };
  const discardReport=()=>{
    if(!ownsPendingReport()||analysisRunner.current?.isBusy()||!confirmClose())return;
    if(!ownsPendingReport()||analysisRunner.current?.isBusy())return;
    retainReport(null);setActiveReport(null);setReturnReportId(null);setActiveScreen('dashboard');setRecoveryNotice('Ungespeicherte Ansicht geschlossen. Gespeicherter Verlauf und Downloads bleiben unverändert.');
  };

  const handleSelectPlan = (planName: "Free" | "Starter" | "Professional") => {
    if(!ownsProfileTransition()||screenRef.current!=='pricing'||pendingRef.current||analysisRunner.current?.isBusy())return;
    if (user) {
      const updatedUser: User = { ...user, subscriptionPlan: planName };
      try{if(!demoStore.current)throw Error();const saved=demoStore.current.save(updatedUser);setUser(saved);setSessionError(null);}
      catch{setSessionError("Demoplan nicht bestätigt gespeichert. Der bisherige Plan bleibt angezeigt. Bitte gespeichertes Profil prüfen.");}
    } else {
      // Direct signup redirect with preset plan
      setActiveScreen("login");
    }
  };

  // Actual Express API request caller
  const handleAnalyzeStart = async (payload: {
    documentText: string;
    documentType: string;
    documentName: string;
    companyType: string;
    viennaDistrict: string;
    fileData?: { base64: string; mimeType: string } | null;
  }): Promise<AnalysisResult> => {
    if(!currentSession()||screenRef.current!=='dashboard')throw new AnalysisCancelled();
    if(pendingRef.current)throw Error('Offenen Bericht zuerst speichern, als TXT sichern oder ausdrücklich verwerfen.');
    if (!historyReady||confirmedHistory.current!==history) throw new Error("Verlauf bitte zuerst neu laden, bevor eine neue Analyse gestartet wird.");
    if(!user)throw Error(account?'Bitte zuerst anmelden.':'Lokales Demoprofil bitte zuerst öffnen.');
    return analysisRunner.current!.run(payload,report=>{
      retainReport(report);setActiveReport(report);
      if(saveHistory([report,...history]))retainReport(null);
    });
  };

  // Open every screen at the top. Returning to the history keeps the focused report in view instead.
  useLayoutEffect(()=>{globalThis.scrollTo?.(0,0);},[activeScreen]);

  // Screen Router rendering switchboard with Zero-Trust Route Guarding
  return (
    <div className="bg-gray-50 min-h-screen text-gray-900 font-sans antialiased overflow-x-clip" id="app-window">
      {!account&&<div role="note" className="bg-amber-50 border-b border-amber-300 px-4 text-sm text-amber-950 print:hidden"><details>
        <summary className="py-3"><strong>Lokaler Demo-Arbeitsbereich.</strong> Bitte nur Beispieldokumente verwenden.</summary>
        <p className="max-w-3xl pb-4">Kein verifiziertes Konto, keine bezahlten Berechtigungen. Demopläne lösen keinen Kauf aus. Der Verlauf ist unverschlüsselt und für diesen Browser gemeinsam; ein Profilwechsel trennt ihn nicht. KI-Zugriff wartet auf eine echte Server-Anmeldung.</p>
      </details></div>}
      {sessionError&&account&&<p role="alert" className="bg-amber-50 border border-amber-400 p-4 print:hidden">{sessionError}</p>}
      {sessionError&&!account&&<div role="alert" className="bg-amber-50 border border-amber-400 p-4 print:hidden"><p>{sessionError}</p><button type="button" onClick={loadDemoProfile} className="underline min-h-[48px] mr-5">Gespeichertes Demoprofil prüfen</button><button type="button" onClick={handleLogout} className="underline min-h-[48px]">Lokales Profil erneut schließen</button></div>}
      {historyError && <div role="alert" className="bg-amber-50 border border-amber-400 p-4 print:hidden">
        <p>{historyError}</p><button type="button" disabled={analysisPending} onClick={reloadVisibleHistory} className="underline">Verlauf neu laden</button>
      </div>}
      {recoveryNotice&&<p role="status" className="p-4 print:hidden">{recoveryNotice}</p>}
      {pendingReport&&<section aria-label="Ungespeicherter Bericht" className="flex flex-wrap gap-2 p-4 border border-amber-400 bg-amber-50 print:hidden">
        <p className="basis-full">Speichern ist nicht bestätigt. Seite offen halten oder Bericht als TXT sichern. Verlauf neu laden, dann ohne neue Analyse speichern.</p>
        <button type="button" className="min-h-[44px] border border-amber-500 bg-white rounded-xl px-4 disabled:opacity-50" onClick={()=>handleSelectReport(pendingReport)}>Offenen Bericht anzeigen</button>
        <button type="button" className="min-h-[44px] border border-amber-500 bg-white rounded-xl px-4 disabled:opacity-50" onClick={reloadVisibleHistory} disabled={analysisPending}>Verlauf prüfen</button>
        <button type="button" className="min-h-[44px] border border-amber-500 bg-white rounded-xl px-4 disabled:opacity-50" onClick={retryReportSave} disabled={!historyReady||analysisPending}>Offenen Bericht speichern</button>
        <button type="button" className="min-h-[44px] border border-amber-500 bg-white rounded-xl px-4 disabled:opacity-50" onClick={discardReport} disabled={analysisPending}>Ungespeicherte Ansicht verwerfen</button>
      </section>}
      {activeScreen === "landing" && (
        <LandingPage 
          onStartDemo={() => {
            if(!ownsProfileTransition()||screenRef.current!=='landing')return;
            if (user) {
              setActiveScreen("dashboard");
            } else {
              setActiveScreen("login");
            }
          }} 
          onGoToPricing={() => {if(ownsProfileTransition()&&screenRef.current==='landing')setActiveScreen("pricing");}} 
        />
      )}

      {activeScreen === "login" && (
        account
          ? <AccountScreen account={account} onBack={() => {if(ownsProfileTransition()&&screenRef.current===activeScreen&&user===null)setActiveScreen("landing");}}/>
          : <AuthScreen 
          onAuthSuccess={handleAuthSuccess} 
          onBack={() => {if(ownsProfileTransition()&&screenRef.current===activeScreen&&user===null)setActiveScreen("landing");}} 
        />
      )}

      {/* Zero-Trust Protected Route Fallback */}
      {(activeScreen === "dashboard" || activeScreen === "report") && !user && (
        account
          ? <AccountScreen account={account} onBack={() => {if(ownsProfileTransition()&&screenRef.current===activeScreen&&user===null)setActiveScreen("landing");}}/>
          : <AuthScreen 
          onAuthSuccess={handleAuthSuccess} 
          onBack={() => {if(ownsProfileTransition()&&screenRef.current===activeScreen&&user===null)setActiveScreen("landing");}} 
        />
      )}

      {activeScreen === "dashboard" && user && (
        <Dashboard clipboardGate={reportClipboardGate.current} signedIn={account !== null}
          user={user}
          returnReportId={returnReportId}
          initialDocumentDraft={documentDraft.current}
          onDocumentDraftChange={updateDocumentDraft}
          analysisPending={analysisPending}
          onLogout={handleLogout}
          onSelectReport={handleSelectReport}
          onAnalyzeStart={handleAnalyzeStart}
          onCancelAnalysis={()=>currentSession()&&screenRef.current==='dashboard'&&cancelDisplayedAnalysis()}
          history={history}
          historyReadable={confirmedHistory.current !== null}
          onReloadHistory={reloadVisibleHistory}
          onClearHistory={handleClearHistory}
          onDeleteHistoryItem={handleDeleteHistoryItem}
        />
      )}

      {activeScreen === "report" && activeReport && user && (
        <React.Fragment key={activeReport.id}><AnalysisReport 
          report={activeReport} clipboardGate={reportClipboardGate.current} 
          onBack={() => {if(currentSession()&&renderedView===viewRevision.current&&screenRef.current==='report'&&activeReportRef.current===activeReport)setActiveScreen("dashboard");}}
        /></React.Fragment>
      )}

      {activeScreen === "pricing" && (
        <PricingPage 
          onBack={() => {
            if(!ownsProfileTransition()||screenRef.current!=='pricing')return;
            if (user) {
              setActiveScreen("dashboard");
            } else {
              setActiveScreen("landing");
            }
          }}
          onSelectPlan={handleSelectPlan}
          currentPlan={user?.subscriptionPlan}
        />
      )}
      <SiteFooter bottomNav={activeScreen==="dashboard"&&user!==null} account={account} onDeleted={uid=>{try{window.localStorage.removeItem(accountHistoryKey(uid));}catch{/* Storage is unavailable, so nothing is kept there. */}}}/>
    </div>
  );
}
