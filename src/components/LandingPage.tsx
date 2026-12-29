import React from "react";
import { motion } from "motion/react";
import { 
  ArrowRight, 
  FileSearch, 
  ListX, 
  TrendingUp
} from "lucide-react";

interface LandingPageProps {
  onStartDemo: () => void;
  onGoToPricing: () => void;
}

export default function LandingPage({ onStartDemo, onGoToPricing }: LandingPageProps) {
  return (
    <div className="bg-zinc-50 text-zinc-900 min-h-screen font-sans selection:bg-blue-200">
      
      {/* Header */}
      <header className="sticky top-0 bg-zinc-50/90 backdrop-blur-md z-50 border-b border-zinc-200/50">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center text-white font-bold">R</div>
            <span className="font-semibold text-lg tracking-tight">RiskBau</span>
          </div>
          <div className="flex items-center gap-1 sm:gap-4">
            <button 
              onClick={onGoToPricing}
              className="text-sm font-medium text-zinc-600 hover:text-zinc-900 transition-colors min-h-[44px] px-2"
            >
              Preise
            </button>
            <button
              onClick={onStartDemo}
              className="min-h-[44px] px-4 sm:px-5 bg-zinc-900 hover:bg-black text-white text-sm font-medium rounded-xl transition-all shadow-sm"
            >
              Kostenlos testen
            </button>
          </div>
        </div>
      </header>

      <main>
        {/* Hero Section */}
        <section className="pt-10 pb-12 md:pt-24 md:pb-20 px-4 sm:px-6">
          <div className="max-w-4xl mx-auto text-center space-y-6 md:space-y-8">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5 }}
              className="space-y-4"
            >
              <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-blue-50 border border-blue-200 text-blue-700 text-sm font-semibold shadow-2xs">
                <span>Derzeit kostenlos, ohne Kreditkarte</span>
              </div>

              <h1 className="text-4xl sm:text-5xl md:text-7xl font-semibold tracking-tight text-zinc-900 leading-[1.1]">
                Bauvertrag prüfen,<br />
                <span className="text-blue-600">bevor du unterschreibst</span>
              </h1>
            </motion.div>
            
            <motion.p
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.1 }}
              className="text-lg md:text-xl text-zinc-600 max-w-2xl mx-auto leading-relaxed"
            >
              RiskBau liest Ausschreibungen und Angebote und zeigt dir, welche Stellen dich Geld kosten können. Gemacht für Baufirmen in Wien.
            </motion.p>

            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.2 }}
              className="flex flex-col sm:flex-row items-center justify-center gap-3 sm:gap-4 pt-2"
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
          </div>

          <figure className="mx-auto mt-10 max-w-2xl overflow-hidden rounded-3xl border border-zinc-200 bg-white text-left shadow-xl shadow-zinc-900/5 md:mt-16">
            <figcaption className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-100 bg-zinc-50 px-5 py-3 text-sm">
              <span className="font-semibold text-zinc-900">Aus einem Bericht</span>
              <span className="text-zinc-600">Erfundenes Beispiel</span>
            </figcaption>
            <ul className="divide-y divide-zinc-100">
              {[
                {title: "Vertragsstrafe ohne Obergrenze", text: "0,5 % der Auftragssumme je Kalendertag, auch bei Schlechtwetter. Vor der Unterschrift begrenzen.", label: "Hohes Risiko", tone: "bg-red-50 text-red-700"},
                {title: "Baustelleneinrichtung fehlt", text: "Im Leistungsverzeichnis steht dafür keine eigene Position.", label: "Fehlt", tone: "bg-amber-50 text-amber-800"},
                {title: "Wer trägt die Entsorgung?", text: "Der Abtransport steckt in den Einheitspreisen. Menge und Preis klären.", label: "Frage", tone: "bg-blue-50 text-blue-700"},
              ].map(row => (
                <li key={row.title} className="flex items-start justify-between gap-3 px-5 py-4">
                  <div className="min-w-0">
                    <p className="font-semibold text-zinc-900">{row.title}</p>
                    <p className="mt-0.5 text-sm text-zinc-600">{row.text}</p>
                  </div>
                  <span className={`shrink-0 rounded-lg px-2 py-1 text-xs font-semibold ${row.tone}`}>{row.label}</span>
                </li>
              ))}
            </ul>
          </figure>
        </section>

        {/* Value Proposition */}
        <section className="py-14 md:py-24 bg-white border-y border-zinc-200/50">
          <div className="max-w-6xl mx-auto px-4 sm:px-6">
            <div className="text-center mb-8 md:mb-16">
              <h2 className="text-3xl font-semibold text-zinc-900 ">Was im Bericht steht</h2>
            </div>

            <div className="grid md:grid-cols-3 gap-4 md:gap-8">
              {[
                {
                  icon: <FileSearch className="w-8 h-8 text-blue-600" />,
                  title: "Vertragsrisiken",
                  desc: "Vertragsstrafen ohne Obergrenze, lange Zahlungsziele, Haftung für fremde Leistungen. Jeweils mit der möglichen Folge für dich."
                },
                {
                  icon: <ListX className="w-8 h-8 text-emerald-600" />,
                  title: "Fehlende Positionen",
                  desc: "Leistungen, die du erbringen musst, für die im Leistungsverzeichnis aber keine Position steht, zum Beispiel Gerüst oder Entsorgung."
                },
                {
                  icon: <TrendingUp className="w-8 h-8 text-amber-600" />,
                  title: "Zu niedrige Preise",
                  desc: "Einheitspreise, die unter dem geschätzten Wiener Richtwert liegen, samt Schätzung des Verlusts."
                }
              ].map((feature, idx) => (
                <div key={idx} className="p-6 md:p-8 rounded-3xl bg-zinc-50 border border-zinc-100">
                  <div className="mb-4 md:mb-6 bg-white w-14 h-14 rounded-2xl flex items-center justify-center shadow-sm">
                    {feature.icon}
                  </div>
                  <h3 className="text-xl font-semibold text-zinc-900 mb-3">{feature.title}</h3>
                  <p className="text-zinc-600 leading-relaxed">{feature.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* How it works */}
        <section className="py-14 md:py-24 bg-zinc-50">
          <div className="max-w-4xl mx-auto px-4 sm:px-6">
            <h2 className="text-3xl font-semibold text-center text-zinc-900 mb-8 md:mb-16">So läuft die Prüfung</h2>
            
            <div className="space-y-2 md:space-y-8">
              {[
                {
                  step: "1",
                  title: "Dokument wählen",
                  desc: "PDF, Foto oder Textdatei bis 10 MB. Am Handy kannst du die Seite direkt abfotografieren. Word-Dateien speicherst du vorher als PDF."
                },
                {
                  step: "2",
                  title: "Prüfen lassen",
                  desc: "Die KI liest das ganze Dokument. Du kannst das Fenster offen lassen und inzwischen etwas anderes nachsehen."
                },
                {
                  step: "3",
                  title: "Bericht durchgehen",
                  desc: "Du bekommst die Stellen nach Thema sortiert und kannst nachfragen, den Bericht drucken oder als Text sichern."
                }
              ].map((item, idx) => (
                <div key={idx} className="flex gap-4 md:gap-8">
                  <div className="shrink-0 flex flex-col items-center">
                    <div className="w-12 h-12 shrink-0 rounded-full bg-blue-100 text-blue-600 flex items-center justify-center font-bold text-xl">
                      {item.step}
                    </div>
                    {idx !== 2 && <div className="w-0.5 h-full bg-blue-100 mt-4" />}
                  </div>
                  <div className="pt-2 pb-8">
                    <h3 className="text-xl md:text-2xl font-semibold text-zinc-900 mb-2">{item.title}</h3>
                    <p className="text-zinc-600 md:text-lg leading-relaxed">{item.desc}</p>
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-6 rounded-3xl border border-zinc-200 bg-white p-6 md:mt-10 md:p-8">
              <h2 className="text-xl font-semibold text-zinc-900 mb-3">Was RiskBau nicht kann</h2>
              <ul className="list-disc space-y-2 pl-5 leading-relaxed text-zinc-600">
                <li>Eine Rechtsberatung ersetzen. Die KI kann Stellen übersehen oder falsch einschätzen.</li>
                <li>Verbindliche Preise nennen. Richtwerte sind Schätzungen und müssen nachgerechnet werden.</li>
                <li>Berichte zwischen Geräten abgleichen. Der Verlauf bleibt in dem Browser, in dem du geprüft hast.</li>
              </ul>
            </div>
          </div>
        </section>
      </main>

      <div className="bg-white border-t border-zinc-200 pt-8 pb-4 text-center">
        <div className="flex items-center justify-center gap-2 mb-4">
          <div className="w-6 h-6 bg-zinc-900 rounded flex items-center justify-center text-white font-bold text-xs">R</div>
          <span className="font-semibold text-zinc-900">RiskBau</span>
        </div>
        <p className="text-zinc-500 text-sm">© 2026 RiskBau. Alle Rechte vorbehalten.</p>
      </div>
    </div>
  );
}
