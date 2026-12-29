import React from "react";
import { ArrowLeft } from "lucide-react";

type Plan = "Free" | "Starter" | "Professional";
interface PricingPageProps {
  onBack: () => void;
  onSelectPlan: (plan: Plan) => void;
  currentPlan?: Plan;
}

// Paid plans cannot be bought yet: there is no payment provider and no plan check on the server.
const PLANNED: {id: Plan; name: string; price: string; description: string; features: string[]}[] = [
  {id: "Starter", name: "Starter", price: "149", description: "Für kleine Betriebe, etwa Maler oder Trockenbau.", features: ["Mehr Prüfungen pro Tag", "Fragenkatalog für Verhandlungen"]},
  {id: "Professional", name: "Professional", price: "299", description: "Für größere Betriebe und Baumeister.", features: ["Die meisten Prüfungen pro Tag", "Vertragsstrafen im Detail", "Antworten vom Support zuerst"]},
];

export default function PricingPage({ onBack, onSelectPlan, currentPlan }: PricingPageProps) {
  const isCurrent = currentPlan === "Free";
  return (
    <main className="mx-auto max-w-5xl px-4 py-4 sm:px-6 md:py-10">
      <button type="button" onClick={onBack} className="btn btn-text"><ArrowLeft aria-hidden="true" className="h-5 w-5" />Zurück</button>

      <h1 className="mt-6 text-4xl md:text-5xl">Preise</h1>
      <p className="mt-3 max-w-[38rem] text-lg">RiskBau ist derzeit kostenlos. Zwei bezahlte Tarife sind geplant und noch nicht buchbar.</p>

      <section className="mt-8 border border-ink bg-paper p-5 sm:p-8 md:grid md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] md:gap-10">
        <div>
          <h2 className="text-2xl">Kostenlos</h2>
          <p className="mt-2"><span className="font-display text-5xl font-extrabold [font-stretch:80%]">€ 0</span> im Monat</p>
          <button type="button" onClick={() => onSelectPlan("Free")} disabled={isCurrent} className="btn btn-main mt-6 w-full sm:w-auto">
            {isCurrent ? "Aktueller Tarif" : "Kostenlos starten"}
          </button>
        </div>
        <ul className="mt-6 list-disc space-y-2 pl-5 marker:text-edge md:mt-0">
          <li>Alle Funktionen, mit einem Limit pro Tag</li>
          <li>Prüfbericht mit Hinweisen zu ÖNORMen</li>
          <li>Klauseln umformulieren, Richtpreise schätzen, Fragen stellen</li>
          <li>Bericht drucken, als PDF oder als Text sichern</li>
          <li>Keine Kreditkarte nötig</li>
        </ul>
      </section>

      <h2 className="mt-12 text-2xl">Geplant</h2>
      <div className="mt-4 grid border-b border-edge md:grid-cols-2 md:gap-x-10">
        {PLANNED.map(plan => (
          <section key={plan.id} className="border-t border-edge py-5">
            <div className="flex flex-wrap items-baseline justify-between gap-x-4">
              <h3 className="text-xl">{plan.name}</h3>
              <p><strong>€ {plan.price}</strong> im Monat</p>
            </div>
            <p className="mt-1 text-soft">{plan.description}</p>
            <ul className="mt-3 list-disc space-y-1 pl-5 marker:text-edge">{plan.features.map(feature => <li key={feature}>{feature}</li>)}</ul>
            <p className="mt-3 font-semibold">{currentPlan === plan.id ? "Aktueller Tarif" : "Noch nicht buchbar"}</p>
          </section>
        ))}
      </div>
    </main>
  );
}
