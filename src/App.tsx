/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect } from "react";
import LandingPage from "./components/LandingPage";
import Dashboard from "./components/Dashboard";
import AnalysisReport from "./components/AnalysisReport";
import PricingPage from "./components/PricingPage";
import AuthScreen from "./components/AuthScreen";
import { User, AnalysisResult } from "./types";

export default function App() {
  const [activeScreen, setActiveScreen] = useState<"landing" | "login" | "dashboard" | "report" | "pricing">("landing");
  const [user, setUser] = useState<User | null>(null);
  const [activeReport, setActiveReport] = useState<AnalysisResult | null>(null);
  const [history, setHistory] = useState<AnalysisResult[]>([]);

  // Load state on mount - strictly run once
  useEffect(() => {
    // 1. Load user session
    const storedSession = localStorage.getItem("userSession");
    if (storedSession) {
      try {
        const parsedUser = JSON.parse(storedSession);
        setUser(parsedUser);
        setActiveScreen("dashboard");
      } catch (e) {
        localStorage.removeItem("userSession");
      }
    }

    // 2. Load history or seed with highly realistic initial Wien sample
    const storedHistory = localStorage.getItem("bauAnalyseHistory");
    if (storedHistory) {
      try {
        const parsedHistory = JSON.parse(storedHistory);
        setHistory(parsedHistory);
      } catch (e) {
        // Fallback seed
        seedInitialHistory();
      }
    } else {
      seedInitialHistory();
    }
  }, []);

  const seedInitialHistory = () => {
    const demoOldReport: AnalysisResult = {
      id: "demo-case-1210-wien",
      createdAt: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString(), // 3 days ago
      documentName: "Ausschreibung_Donaustadt_Baumeister_DUMP_CHECK.pdf",
      documentType: "Ausschreibung",
      companyType: "Baumeister",
      viennaDistrict: "1220 Wien (Donaustadt)",
      executiveSummary: "Dieses Ausschreibungsverfahren für ein Kleingartenvorhaben im 22. Wiener Gemeindebezirk weist signifikante kalkulatorische Risiken auf. Drei essenzielle Baustellensicherungs-Positionen wurden vertraglich dem Auftragnehmer unentgeltlich aufgebürdet, obwohl diese nach ÖNORM B 2061 gesondert kalkuliert gehören. Zudem liegt das Angebot für Erdaushubarbeiten 35% unter marktüblichen Wiener Durchschnittstarifen.",
      overallRiskScore: "High",
      overallRiskJustification: "Die vertragliche Verpflichtung zur kostenfreien Gehwegreinigung nach MA 48 Regelungen und ungedeckte Entsorgungen von belastetem Boden hebeln die Deckung aus. Die kalkulierten Aushubpreise von EUR 11,-/m3 führen unweigerlich zu Verlusten.",
      costBreakdown: [
        {
          position: "Aushub & Verfüllung Feld 4",
          category: "Erdarbeiten",
          amount: 11000,
          percentage: 22,
          justification: "Massiv unterbepreist. Wiener Standard liegt bei min. EUR 18,50/m3."
        },
        {
          position: "Fundamentplatte C25/30",
          category: "Betonarbeiten",
          amount: 28500,
          percentage: 57,
          justification: "Marktüblicher Preisdeckungs-Beitrag, stabil kalkuliert."
        },
        {
          position: "Transportzuschlag Donaustadt",
          category: "Logistik",
          amount: 10500,
          percentage: 21,
          justification: "Akzeptabel, sofern Zufahrtsgenehmigungen bauseits vorliegen."
        }
      ],
      contractualRisks: [
        {
          riskType: "Pönal-Klausel bei Verzögerung",
          severity: "High",
          description: "Vertragspflicht für EUR 1.800 Pönal je Kalendertag Verzug ohne verschuldensunabhängigen Ausschluss.",
          contractualImpact: "Im Falle von witterungsbedingtem Stillstand droht herber Gewinnentzug."
        },
        {
          riskType: "Besenreine Übergabe Klausel",
          severity: "Medium",
          description: "Auftragnehmer haftet für die Reinhaltung aller benachbarten Gemeindestraßen des Magistrats während der gesamten Rohbauzeit.",
          contractualImpact: "Erfordert wöchentliche Kehrmaschinenmiete, ca. EUR 400,- Zusatzaufwand je Woche."
        }
      ],
      missingPositions: [
        {
          positionName: "Baustelleneinrichtung & Schutzwände",
          estimatedCostImpact: "EUR 3.500 - EUR 5.200",
          whyEssential: "Das LV enthält keine separate Vergütung für Bauzäune oder Gehwegsicherungen.",
          austrianNormReference: "ÖNORM B 2061 Abs. 4.3"
        },
        {
          positionName: "Baustrom- & Wasseranschluss",
          estimatedCostImpact: "EUR 1.200 - EUR 2.000",
          whyEssential: "Die Kosten für temporäre Magistrats-Ansuchen und Installationen sind im LV auf den Maurer ausgelagert.",
          austrianNormReference: "ÖNORM B 2110 weiche Klauseln"
        }
      ],
      underpricedPositions: [
        {
          positionName: "Bodenabtransport unbelastet MA 48",
          offeredPrice: "EUR 15,- / Tonne",
          marketStandardPrice: "EUR 29,- / Tonne",
          projectedLoss: "EUR 3.400,- Gesamtverlust",
          explanation: "In Wien sind Abgabengebühren für Deponien strikt reguliert. Bei EUR 15,- zahlen Sie für jede Tonne Deponiegebühr drauf."
        }
      ],
      hiddenCosts: [
        {
          potentialCostName: "Untergrundhindernisse & alte Fundamente",
          estimatedImpact: "Kosten nach tatsächlichem Zeitaufwand (Regiestunden)",
          triggerCondition: "Beim Baggern im Altbaugebiet treten alte Ziegelreste im Erdreich auf."
        }
      ],
      questionsBeforeSigning: [
        "Wer übernimmt die Gebühr für die Straßensperre nach MA 46 (Verkehrsorganisation)?",
        "Sind eventuelle Bodensanierungs-Zertifikate im Pauschalpreis enthalten?",
        "Kann die Pönal-Regelung an verschuldeten Verzug gekoppelt werden?"
      ],
      recommendations: [
        "Ergänzen Sie ein Begleitschreiben, das Baustelleneinrichtung und Gehwegsperrung explizit als separate Mehrkosten ausweist.",
        "Koppeln Sie Erdarbeiten an die Beschaffenheitsklasse ÖNORM B 2205 (Lockerboden), um Felsmehrkosten abzufedern."
      ],
      alternativeOffer: {
        title: "Kalkulierter Sanierungs-Kostenvoranschlag (ÖNORM-Alternative)",
        description: "Automatisch korrigiertes Richtangebot für Baumeisterleistungen im 22. Wiener Gemeindebezirk unter Berücksichtigung fehlender Sicherheits- und Reinigungsleistungen.",
        items: [
          {
            position: "Aushub & Verfüllung Feld 4 (ÖNORM B 2205)",
            quantity: "1.000 m3",
            unit: "m3",
            unitPrice: 19.50,
            totalPrice: 19500,
            isCorrection: true,
            reason: "Preiskorrektur auf Wiener Ortsübliche Standards (EUR 18,50 - 22,00/m3) zur Vermeidung von Unterdeckung."
          },
          {
            position: "Baustelleneinrichtung & Schutzwände (ÖNORM B 2061)",
            quantity: "1 Pauschale",
            unit: "psch",
            unitPrice: 4800.00,
            totalPrice: 4800,
            isCorrection: true,
            reason: "Nachträglich eingefügt. Bauzaun und Gehwegsicherung sind gesetzlich vorgeschrieben."
          },
          {
            position: "Fundamentplatte C25/30",
            quantity: "150 m3",
            unit: "m3",
            unitPrice: 190.00,
            totalPrice: 28500,
            isCorrection: false,
            reason: "Übernahme der bestehenden korrekten Mischgutpreise."
          },
          {
            position: "Besenreine Übergabe & Staubbeseitigung (MA 48 konform)",
            quantity: "1 Pauschale",
            unit: "psch",
            unitPrice: 2400.00,
            totalPrice: 2400,
            isCorrection: true,
            reason: "Notwendige Ergänzung für wöchentliche Kehrmaschinennutzung während der Rohbauphase."
          }
        ],
        totalSum: 55200
      },
      clarificationLetter: {
        subject: "Dringende Rückfragen und Ergänzungsvorschlag bzgl. Ausschreibung Donaustadt (Kleingartenvorhaben)",
        salutation: "An die zuständige Bauleitung / Vergabestelle,",
        body: "wir beziehen uns auf die oben genannte Ausschreibung für Baumeisterarbeiten im 22. Wiener Gemeindebezirk. Nach eingehender technischer und kalkulatorischer Prüfung gemäß ÖNORM B 2110 weisen wir höflich auf ungedeckte Leistungspositionen hin, welche zur Gewährleistung der Baustellensicherheit und Qualität präzisiert werden müssen:",
        bullets: [
          "In den vorliegenden Ausschreibungsunterlagen fehlt eine gesonderte Position für die Baustelleneinrichtung und Gehwegsicherung (ÖNORM B 2061 Abs. 4.3). Bitte um Definition, ob dies bauseits gestellt wird.",
          "Die Kostenbelastung bezüglich Reinigung und Staubschutz während der Rohbauzeit berührt Wiener Magistratsregelungen (MA 48). Wir bitten um Bestätigung der Kostentragung durch den Auftraggeber.",
          "Bezüglich der Erdarbeiten liegt der angegebene Richtpreis von EUR 11,-/m3 eklatant unter den deponie- und maschinentechnischen Mindesttarifen für unbelasteten Wiener Aushub. Wir beantragen eine Klassifizierung nach ÖNORM B 2205."
        ],
        closing: "Mit freundlichen Grüßen,\n[Ihr Unternehmen / Baumeister GmbH]"
      }
    };
    const initialList = [demoOldReport];
    setHistory(initialList);
    localStorage.setItem("bauAnalyseHistory", JSON.stringify(initialList));
  };

  // Sync state helpers
  const handleAuthSuccess = (authenticatedUser: User) => {
    setUser(authenticatedUser);
    localStorage.setItem("userSession", JSON.stringify(authenticatedUser));
    setActiveScreen("dashboard");
  };

  const handleLogout = () => {
    setUser(null);
    localStorage.removeItem("userSession");
    setActiveScreen("landing");
  };

  const handleSelectReport = (storedReport: AnalysisResult) => {
    setActiveReport(storedReport);
    setActiveScreen("report");
  };

  const handleClearHistory = () => {
    setHistory([]);
    localStorage.setItem("bauAnalyseHistory", JSON.stringify([]));
  };

  const handleDeleteHistoryItem = (id: string) => {
    const updated = history.filter(item => item.id !== id);
    setHistory(updated);
    localStorage.setItem("bauAnalyseHistory", JSON.stringify(updated));
  };

  const handleSelectPlan = (planName: "Free" | "Starter" | "Professional") => {
    if (user) {
      const updatedUser: User = { ...user, subscriptionPlan: planName };
      setUser(updatedUser);
      localStorage.setItem("userSession", JSON.stringify(updatedUser));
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
    const response = await fetch("/api/analyze", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.error || "Unerwarteter Fehler beim Server-Audit.");
    }

    const data = await response.json();
    
    // Add Client tracking metadata to parsed JSON
    const reportWithMetadata: AnalysisResult = {
      ...data,
      id: "report-" + Date.now(),
      createdAt: new Date().toISOString(),
      documentName: payload.documentName || "Analyseprotokoll.txt",
      documentType: payload.documentType,
      companyType: payload.companyType,
      viennaDistrict: payload.viennaDistrict
    };

    // Save newly analyzed item to history
    const updatedHistory = [reportWithMetadata, ...history];
    setHistory(updatedHistory);
    localStorage.setItem("bauAnalyseHistory", JSON.stringify(updatedHistory));

    return reportWithMetadata;
  };

  // Screen Router rendering switchboard with Zero-Trust Route Guarding
  return (
    <div className="bg-gray-50 min-h-screen text-gray-900 font-sans antialiased overflow-x-hidden" id="app-window">
      {activeScreen === "landing" && (
        <LandingPage 
          onStartDemo={() => {
            if (user) {
              setActiveScreen("dashboard");
            } else {
              setActiveScreen("login");
            }
          }} 
          onGoToPricing={() => setActiveScreen("pricing")} 
        />
      )}

      {activeScreen === "login" && (
        <AuthScreen 
          onAuthSuccess={handleAuthSuccess} 
          onBack={() => setActiveScreen("landing")} 
        />
      )}

      {/* Zero-Trust Protected Route Fallback */}
      {(activeScreen === "dashboard" || activeScreen === "report") && !user && (
        <AuthScreen 
          onAuthSuccess={handleAuthSuccess} 
          onBack={() => setActiveScreen("landing")} 
        />
      )}

      {activeScreen === "dashboard" && user && (
        <Dashboard 
          user={user}
          onLogout={handleLogout}
          onSelectReport={handleSelectReport}
          onAnalyzeStart={handleAnalyzeStart}
          history={history}
          onClearHistory={handleClearHistory}
          onDeleteHistoryItem={handleDeleteHistoryItem}
        />
      )}

      {activeScreen === "report" && activeReport && user && (
        <AnalysisReport 
          report={activeReport} 
          onBack={() => setActiveScreen("dashboard")} 
        />
      )}

      {activeScreen === "pricing" && (
        <PricingPage 
          onBack={() => {
            if (user) {
              setActiveScreen("dashboard");
            } else {
              setActiveScreen("landing");
            }
          }}
          onSelectPlan={handleSelectPlan}
          currentPlan={user?.subscriptionPlan || "Free"}
        />
      )}
    </div>
  );
}
