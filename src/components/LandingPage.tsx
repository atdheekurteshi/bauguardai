import React from "react";
import { motion } from "motion/react";
import { 
  ShieldCheck, 
  ArrowRight, 
  FileSearch, 
  Clock, 
  TrendingUp,
  Check
} from "lucide-react";

interface LandingPageProps {
  onStartDemo: () => void;
  onGoToPricing: () => void;
}

export default function LandingPage({ onStartDemo, onGoToPricing }: LandingPageProps) {
  return (
    <div className="bg-zinc-50 text-zinc-900 min-h-screen font-sans selection:bg-blue-200">
      
      {/* Header */}
      <header className="fixed top-0 inset-x-0 bg-zinc-50/80 backdrop-blur-md z-50 border-b border-zinc-200/50">
        <div className="max-w-6xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center text-white font-bold">R</div>
            <span className="font-semibold text-lg tracking-tight">RiskBau</span>
          </div>
          <div className="flex items-center gap-4">
            <button 
              onClick={onGoToPricing}
              className="text-sm font-medium text-zinc-600 hover:text-zinc-900 transition-colors hidden sm:block"
            >
              Preise
            </button>
            <button
              onClick={onStartDemo}
              className="px-5 py-2.5 bg-zinc-900 hover:bg-black text-white text-sm font-medium rounded-xl transition-all shadow-sm"
            >
              Kostenlos testen
            </button>
          </div>
        </div>
      </header>

      <main>
        {/* Hero Section */}
        <section className="pt-32 pb-20 px-6">
          <div className="max-w-4xl mx-auto text-center space-y-8">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5 }}
              className="space-y-4"
            >
              <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-blue-50 border border-blue-200 text-blue-700 text-sm font-semibold shadow-2xs">
                <span>🎁 Aktion: 1 Tag kostenloser Vollzugriff (24h Gratis)</span>
              </div>

              <h1 className="text-5xl md:text-7xl font-semibold tracking-tight text-zinc-900 leading-[1.1]">
                Bauverträge prüfen.<br />
                <span className="text-zinc-400">Einfach wie nie.</span>
              </h1>
            </motion.div>
            
            <motion.p
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.1 }}
              className="text-xl text-zinc-500 max-w-2xl mx-auto leading-relaxed"
            >
              Lade deine Ausschreibungen oder Angebote hoch. Wir finden versteckte Risiken und fehlende Positionen in Sekunden — ganz ohne Jurastudium.
            </motion.p>

            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.2 }}
              className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-4"
            >
              <button
                tabIndex={0}
                onClick={onStartDemo}
                className="w-full sm:w-auto min-h-[48px] px-8 py-4 bg-blue-600 hover:bg-blue-700 text-white rounded-2xl font-medium text-lg transition-all shadow-lg shadow-blue-600/20 flex items-center justify-center gap-2 focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:outline-none"
              >
                <span>Jetzt Dokument prüfen</span>
                <ArrowRight className="w-5 h-5" />
              </button>
              <button
                tabIndex={0}
                onClick={onGoToPricing}
                className="w-full sm:w-auto min-h-[48px] px-8 py-4 bg-white border border-zinc-200 hover:bg-zinc-50 text-zinc-700 rounded-2xl font-medium text-lg transition-all focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:outline-none"
              >
                Preise ansehen
              </button>
            </motion.div>

            {/* Demographic Verification Badge & Highlight Profile */}
            <div className="pt-8 flex justify-center">
              <div className="bg-white border border-zinc-200/80 shadow-xs p-4 rounded-2xl flex items-center gap-4 max-w-md text-left">
                <img 
                  src="https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=150&q=80" 
                  alt="Profilbild von DI Markus Hofer – Baumeister & Bauingenieur"
                  className="w-12 h-12 rounded-full object-cover border-2 border-blue-600 shrink-0" 
                />
                <div>
                  <p className="text-xs text-zinc-500 font-medium">Vertraut von Baumeistern in ganz Österreich & DACH</p>
                  <p className="text-sm font-semibold text-zinc-900">DI Markus Hofer</p>
                  <p className="text-xs text-zinc-600">Baumeister & Bauingenieur (Wien / Linz)</p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Value Proposition */}
        <section className="py-24 bg-white border-y border-zinc-200/50">
          <div className="max-w-6xl mx-auto px-6">
            <div className="text-center mb-16">
              <h2 className="text-3xl font-semibold text-zinc-900 mb-4">Warum RiskBau?</h2>
              <p className="text-zinc-500 text-lg">Entwickelt für Bauunternehmer, die sich auf ihre Arbeit konzentrieren wollen.</p>
            </div>

            <div className="grid md:grid-cols-3 gap-8">
              {[
                {
                  icon: <FileSearch className="w-8 h-8 text-blue-600" />,
                  title: "Klartext statt Fachsprache",
                  desc: "Wir übersetzen komplizierte ÖNORM-Texte in einfache Handlungsempfehlungen."
                },
                {
                  icon: <Clock className="w-8 h-8 text-emerald-600" />,
                  title: "Spart dir Stunden",
                  desc: "Die manuelle Durchsicht dauert oft ewig. Wir erledigen das in weniger als einer Minute."
                },
                {
                  icon: <TrendingUp className="w-8 h-8 text-amber-600" />,
                  title: "Sichert deinen Gewinn",
                  desc: "Vergessene Positionen kosten Geld. Wir machen dich darauf aufmerksam, bevor du unterschreibst."
                }
              ].map((feature, idx) => (
                <div key={idx} className="p-8 rounded-3xl bg-zinc-50 border border-zinc-100">
                  <div className="mb-6 bg-white w-16 h-16 rounded-2xl flex items-center justify-center shadow-sm">
                    {feature.icon}
                  </div>
                  <h3 className="text-xl font-semibold text-zinc-900 mb-3">{feature.title}</h3>
                  <p className="text-zinc-500 leading-relaxed">{feature.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* How it works */}
        <section className="py-24 bg-zinc-50">
          <div className="max-w-4xl mx-auto px-6">
            <h2 className="text-3xl font-semibold text-center text-zinc-900 mb-16">So einfach geht's</h2>
            
            <div className="space-y-12">
              {[
                {
                  step: "1",
                  title: "Dokument hochladen",
                  desc: "Egal ob PDF, Word oder kopierter Text. Lade dein Dokument sicher in unsere Plattform."
                },
                {
                  step: "2",
                  title: "Kurz warten",
                  desc: "Unser System prüft jede einzelne Zeile auf Auffälligkeiten und gleicht sie mit aktuellen Standards ab."
                },
                {
                  step: "3",
                  title: "Ergebnis ansehen",
                  desc: "Du erhältst eine übersichtliche Liste mit allen Risiken und Empfehlungen, die du direkt nutzen kannst."
                }
              ].map((item, idx) => (
                <div key={idx} className="flex gap-6 md:gap-8">
                  <div className="shrink-0 flex flex-col items-center">
                    <div className="w-12 h-12 rounded-full bg-blue-100 text-blue-600 flex items-center justify-center font-bold text-xl">
                      {item.step}
                    </div>
                    {idx !== 2 && <div className="w-0.5 h-full bg-blue-100 mt-4" />}
                  </div>
                  <div className="pt-2 pb-8">
                    <h3 className="text-2xl font-semibold text-zinc-900 mb-3">{item.title}</h3>
                    <p className="text-zinc-500 text-lg leading-relaxed">{item.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>

      <footer className="bg-white border-t border-zinc-200 py-12 text-center">
        <div className="flex items-center justify-center gap-2 mb-4">
          <div className="w-6 h-6 bg-zinc-900 rounded flex items-center justify-center text-white font-bold text-xs">R</div>
          <span className="font-semibold text-zinc-900">RiskBau</span>
        </div>
        <p className="text-zinc-400 text-sm">© 2026 RiskBau. Alle Rechte vorbehalten.</p>
      </footer>
    </div>
  );
}
