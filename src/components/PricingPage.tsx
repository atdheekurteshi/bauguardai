import React from "react";
import { Check, ArrowLeft } from "lucide-react";

interface PricingPageProps {
  onBack: () => void;
  onSelectPlan: (plan: "Free" | "Starter" | "Professional") => void;
  currentPlan?: "Free" | "Starter" | "Professional";
}

export default function PricingPage({ onBack, onSelectPlan, currentPlan }: PricingPageProps) {
  // Paid plans cannot be bought yet: there is no payment provider and no plan check on the server.
  const plans = [
    {
      id: "Free" as const,
      name: "Kostenlos",
      price: "0",
      description: "Alle Funktionen mit täglichem Limit.",
      features: [
        "Risikoanalyse mit ÖNORM-Hinweisen",
        "Klausel-Optimierer, Richtpreise und Textassistent",
        "Bericht als TXT oder über den Druckdialog als PDF",
        "Keine Kreditkarte erforderlich"
      ],
      cta: "Kostenlos starten",
      available: true,
      popular: true
    },
    {
      id: "Starter" as const,
      name: "Starter",
      price: "149",
      description: "Geplant für kleine Betriebe (Maler, Trockenbau, etc.).",
      features: [
        "Höheres Prüfkontingent",
        "Komplette Risikoanalyse",
        "Fragenkatalog für Verhandlungen"
      ],
      cta: "Noch nicht buchbar",
      available: false,
      popular: false
    },
    {
      id: "Professional" as const,
      name: "Professional",
      price: "299",
      description: "Geplant für größere Betriebe und Baumeister.",
      features: [
        "Größtes Prüfkontingent",
        "Volle Detailprüfung auf Vertragsstrafen",
        "Priorisierter Support"
      ],
      cta: "Noch nicht buchbar",
      available: false,
      popular: false
    }
  ];

  return (
    <div className="bg-zinc-50 text-zinc-900 min-h-screen py-6 md:py-12 px-4 sm:px-6 font-sans selection:bg-blue-200">
      <div className="max-w-6xl mx-auto">
        <button
          onClick={onBack}
          className="flex items-center gap-2 text-zinc-500 hover:text-zinc-900 min-h-[44px] font-medium transition-colors mb-6 md:mb-12"
        >
          <ArrowLeft className="w-5 h-5" />
          <span>Zurück</span>
        </button>

        <div className="text-center max-w-2xl mx-auto mb-8 md:mb-16">
          <h1 className="text-3xl md:text-5xl font-semibold tracking-tight text-zinc-900 mb-4">
            Einfache, klare Preise
          </h1>
          <p className="text-zinc-500 text-lg">
            Schütze deine Marge vor teuren Überraschungen. Derzeit ist RiskBau kostenlos nutzbar. Bezahlte Tarife folgen.
          </p>
        </div>

        <div className="grid md:grid-cols-3 gap-4 md:gap-8 items-stretch">
          {plans.map((p) => {
            const isCurrent = currentPlan === p.id;
            const disabled = isCurrent || !p.available;
            return (
              <div
                key={p.id}
                className={`flex flex-col p-6 md:p-8 rounded-3xl transition-all ${
                  p.popular
                    ? "bg-zinc-900 text-white shadow-xl shadow-zinc-900/10 md:scale-105"
                    : "bg-white border border-zinc-200 shadow-sm"
                }`}
              >
                
                <div className="mb-6">
                  <h2 className={`text-2xl font-semibold mb-2 ${p.popular ? "text-white" : "text-zinc-900"}`}>{p.name}</h2>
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
                  onClick={() => onSelectPlan(p.id)}
                  disabled={disabled}
                  className={`w-full py-4 rounded-xl font-medium transition-all ${
                    disabled
                      ? p.popular ? "bg-white/10 text-white/70 cursor-not-allowed" : "bg-zinc-100 text-zinc-500 cursor-not-allowed"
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
