import React from "react";
import { Check, ArrowLeft } from "lucide-react";

interface PricingPageProps {
  onBack: () => void;
  onSelectPlan: (plan: "Free" | "Starter" | "Professional") => void;
  currentPlan?: "Free" | "Starter" | "Professional";
}

export default function PricingPage({ onBack, onSelectPlan, currentPlan = "Free" }: PricingPageProps) {
  const plans = [
    {
      name: "Free Trial",
      price: "0",
      description: "1 Tag kostenloser Vollzugriff auf alle Funktionen.",
      features: [
        "24 Stunden unbegrenzt Verträge prüfen",
        "Vollständige Risikoanalyse & ÖNORM-Check",
        "KI-Sprachassistent & Bericht-Assistent inklusive",
        "Keine Kreditkarte erforderlich"
      ],
      cta: "1 Tag kostenlos testen",
      popular: false,
      trialBadge: "24h Gratis"
    },
    {
      name: "Starter",
      price: "149",
      description: "Für kleine Betriebe (Maler, Trockenbau, etc.).",
      features: [
        "Bis zu 8 Prüfungen pro Monat",
        "Komplette Risikoanalyse",
        "Erkennung unterkalkulierter Preise",
        "Fragenkatalog für Verhandlungen",
        "PDF Downloads"
      ],
      cta: "Starter wählen",
      popular: true
    },
    {
      name: "Professional",
      price: "299",
      description: "Für größere Betriebe und Baumeister.",
      features: [
        "Unbegrenzte Prüfungen",
        "Volle Detailprüfung auf Vertragsstrafen",
        "Wöchentlicher Report über Marktpreise",
        "Priorisierter Support",
        "Unbegrenzte Historie"
      ],
      cta: "Professional wählen",
    }
  ];

  return (
    <div className="bg-zinc-50 text-zinc-900 min-h-screen py-12 px-6 font-sans selection:bg-blue-200">
      <div className="max-w-6xl mx-auto">
        <button
          onClick={onBack}
          className="flex items-center gap-2 text-zinc-500 hover:text-zinc-900 font-medium transition-colors mb-12"
        >
          <ArrowLeft className="w-5 h-5" />
          <span>Zurück</span>
        </button>

        <div className="text-center max-w-2xl mx-auto mb-16">
          <h1 className="text-4xl md:text-5xl font-semibold tracking-tight text-zinc-900 mb-4">
            Einfache, klare Preise
          </h1>
          <p className="text-zinc-500 text-lg">
            Schütze deine Marge vor teuren Überraschungen. Amortisiert sich meist schon beim ersten gefundenen Fehler.
          </p>
        </div>

        <div className="grid md:grid-cols-3 gap-8 items-stretch">
          {plans.map((p) => {
            const isCurrent = currentPlan === p.name;
            return (
              <div
                key={p.name}
                className={`flex flex-col p-8 rounded-3xl transition-all ${
                  p.popular
                    ? "bg-zinc-900 text-white shadow-xl shadow-zinc-900/10 scale-105"
                    : "bg-white border border-zinc-200 shadow-sm"
                }`}
              >
                {p.popular && (
                  <div className="bg-blue-600 text-white text-xs font-bold uppercase tracking-wider py-1 px-3 rounded-full self-start mb-6">
                    Am beliebtesten
                  </div>
                )}
                {p.trialBadge && (
                  <div className="bg-emerald-600 text-white text-xs font-bold uppercase tracking-wider py-1 px-3 rounded-full self-start mb-6">
                    {p.trialBadge}
                  </div>
                )}
                
                <div className="mb-6">
                  <h3 className={`text-2xl font-semibold mb-2 ${p.popular ? "text-white" : "text-zinc-900"}`}>{p.name}</h3>
                  <div className="flex items-baseline gap-1 mb-3">
                    <span className={`text-4xl font-bold tracking-tight ${p.popular ? "text-white" : "text-zinc-900"}`}>€{p.price}</span>
                    <span className={p.popular ? "text-zinc-400" : "text-zinc-500"}>/Monat</span>
                  </div>
                  <p className={p.popular ? "text-zinc-400" : "text-zinc-500"}>{p.description}</p>
                </div>

                <div className="flex-1">
                  <ul className="space-y-4 mb-8">
                    {p.features.map((f, i) => (
                      <li key={i} className="flex items-start gap-3">
                        <Check className={`w-5 h-5 shrink-0 ${p.popular ? "text-blue-400" : "text-blue-600"}`} />
                        <span className={p.popular ? "text-zinc-300" : "text-zinc-700"}>{f}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <button
                  onClick={() => onSelectPlan(p.name as any)}
                  disabled={isCurrent}
                  className={`w-full py-4 rounded-xl font-medium transition-all ${
                    isCurrent
                      ? p.popular ? "bg-white/10 text-white/50 cursor-not-allowed" : "bg-zinc-100 text-zinc-400 cursor-not-allowed"
                      : p.popular
                      ? "bg-white text-zinc-900 hover:bg-zinc-100"
                      : "bg-blue-600 text-white hover:bg-blue-700 shadow-lg shadow-blue-600/20"
                  }`}
                >
                  {isCurrent ? "Aktueller Tarif" : p.cta}
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
