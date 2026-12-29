import React from "react";
import Wordmark from "./Wordmark";

interface LandingPageProps {
  onStartDemo: () => void;
  onGoToPricing: () => void;
}

/** What a report contains. Each entry matches a section of the report. */
const CHECKS = [
  {name: "Vertragsrisiken", text: "Vertragsstrafen ohne Obergrenze, lange Zahlungsziele, Haftung für fremde Leistungen. Jeweils mit der möglichen Folge für dich."},
  {name: "Fehlende Positionen", text: "Leistungen, die du erbringen musst, für die im Leistungsverzeichnis aber keine Position steht, zum Beispiel Gerüst oder Entsorgung."},
  {name: "Zu niedrige Preise", text: "Einheitspreise, die unter dem geschätzten Wiener Richtwert liegen, samt Schätzung des Verlusts."},
  {name: "Versteckte Kosten", text: "Was teuer wird, wenn etwas eintritt: belasteter Boden, Stehzeiten, Sperren am Gehweg."},
  {name: "Fragen und Schreiben", text: "Offene Punkte, die du vor der Unterschrift klären solltest, und ein Entwurf für das Schreiben an den Auftraggeber."},
];

const STEPS = [
  {name: "Dokument wählen", text: "PDF, Foto oder Textdatei bis 10 MB. Am Handy kannst du die Seite direkt abfotografieren. Word-Dateien speicherst du vorher als PDF."},
  {name: "Prüfen lassen", text: "Die KI liest das ganze Dokument. Du kannst das Fenster offen lassen und inzwischen etwas anderes nachsehen."},
  {name: "Bericht durchgehen", text: "Du bekommst die Stellen nach Thema sortiert und kannst nachfragen, den Bericht drucken oder als Text sichern."},
];

/** Red pencil underline below a passage of the sample contract. */
function Marked({children}: {children: React.ReactNode}) {
  return (
    <span className="bg-[linear-gradient(var(--color-pencil),var(--color-pencil))] bg-[length:100%_2px] bg-[position:0_96%] bg-no-repeat pb-0.5 font-semibold">{children}</span>
  );
}

function SampleClause({number, title, note, children}: {number: string; title: string; note?: string; children: React.ReactNode}) {
  return (
    <div className="grid grid-cols-[2.5rem_minmax(0,1fr)] gap-x-2 border-t border-line py-4 sm:grid-cols-[2.5rem_minmax(0,1fr)_10.5rem] sm:gap-x-4">
      <span className="tabular-nums text-soft">{number}</span>
      <div>
        <p className="font-semibold">{title}</p>
        <p className="mt-1">{children}</p>
      </div>
      {note && <p className="col-start-2 mt-2 font-semibold leading-snug text-pencil sm:col-start-3 sm:mt-0">{note}</p>}
    </div>
  );
}

export default function LandingPage({ onStartDemo, onGoToPricing }: LandingPageProps) {
  return (
    <div>
      <header className="sticky top-0 z-50 border-b border-line bg-paper">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-2 sm:px-6">
          <Wordmark />
          <div className="flex items-center gap-2 sm:gap-4">
            <button type="button" onClick={onGoToPricing} className="btn btn-text">Preise</button>
            <button type="button" onClick={onStartDemo} className="btn max-[359px]:px-3">Kostenlos testen</button>
          </div>
        </div>
      </header>

      <main>
        <section className="bg-paper">
          <div className="mx-auto grid max-w-6xl gap-10 px-4 py-10 sm:px-6 md:py-16 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-14">
            <div className="lg:pt-6">
              <h1 className="text-4xl sm:text-5xl">Bauvertrag prüfen, bevor du unterschreibst</h1>
              <p className="mt-5 max-w-[34rem] text-lg">
                RiskBau liest Ausschreibungen und Angebote und zeigt dir, welche Stellen dich Geld kosten können. Gemacht für Baufirmen in Wien.
              </p>
              <div className="mt-7 flex flex-col gap-3 sm:flex-row">
                <button type="button" onClick={onStartDemo} className="btn btn-main">Jetzt Dokument prüfen</button>
                <button type="button" onClick={onGoToPricing} className="btn">Preise ansehen</button>
              </div>
              <p className="mt-4 text-soft">Derzeit kostenlos, ohne Kreditkarte.</p>
            </div>

            <figure className="min-w-0">
              <div className="border border-edge bg-paper px-4 pt-5 sm:px-6">
                <p className="pb-4 font-display text-lg font-bold [font-stretch:86%]">Leistungsverzeichnis Baumeisterarbeiten</p>
                <SampleClause number="1.4" title="Vertragsstrafe" note="Keine Obergrenze. Vor der Unterschrift begrenzen.">
                  Bei Verzug werden <Marked>0,5 % der Auftragssumme je Kalendertag</Marked> einbehalten, auch bei Schlechtwetter.
                </SampleClause>
                <SampleClause number="2.1" title="Aushub Baugrube, 1.200 m³">
                  Lockerboden lösen, laden und seitlich lagern.
                </SampleClause>
                <SampleClause number="2.2" title="Entsorgung" note="Keine eigene Position. Menge und Preis klären.">
                  Der Abtransport ist <Marked>in die Einheitspreise einzurechnen</Marked>.
                </SampleClause>
              </div>
              <figcaption className="mt-2 text-base text-soft">Erfundenes Beispiel mit den Hinweisen, die RiskBau an den Rand schreibt.</figcaption>
            </figure>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6 md:py-20">
          <h2 className="text-3xl">Was im Bericht steht</h2>
          <dl className="mt-6 border-b border-edge">
            {CHECKS.map(check => (
              <div key={check.name} className="grid gap-x-8 gap-y-1 border-t border-edge py-4 md:grid-cols-[16rem_minmax(0,40rem)]">
                <dt className="font-display text-xl font-bold [font-stretch:86%]">{check.name}</dt>
                <dd>{check.text}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section className="bg-paper">
          <div className="mx-auto grid max-w-6xl gap-10 px-4 py-12 sm:px-6 md:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] md:gap-16 md:py-20">
            <div>
              <h2 className="text-3xl">So läuft die Prüfung</h2>
              <ol className="mt-6 space-y-5">
                {STEPS.map(step => (
                  <li key={step.name} className="max-w-[38rem]">
                    <h3 className="text-xl">{step.name}</h3>
                    <p className="mt-1">{step.text}</p>
                  </li>
                ))}
              </ol>
            </div>
            <div>
              <h2 className="text-3xl">Was RiskBau nicht kann</h2>
              <ul className="mt-6 list-disc space-y-3 pl-5 marker:text-edge">
                <li>Eine Rechtsberatung ersetzen. Die KI kann Stellen übersehen oder falsch einschätzen.</li>
                <li>Verbindliche Preise nennen. Richtwerte sind Schätzungen und müssen nachgerechnet werden.</li>
                <li>Berichte zwischen Geräten abgleichen. Der Verlauf bleibt in dem Browser, in dem du geprüft hast.</li>
              </ul>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
