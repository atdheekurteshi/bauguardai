import React, {type ReactNode} from 'react';
import type {PublicConfig} from '../../server/publicConfig';

export type LegalKind = 'impressum' | 'datenschutz';
export const legalKind = (path: string): LegalKind | null => {
  const name = path.replace(/^\/+|\/+$/g, '');
  return name === 'impressum' || name === 'datenschutz' ? name : null;
};

const Section = ({title, children}: {title: string; children: ReactNode}) =>
  <section className="space-y-2"><h2 className="text-xl font-semibold">{title}</h2>{children}</section>;

function Imprint({operator}: {operator: PublicConfig['operator']}) {
  const rows: [string, string | undefined][] = [
    ['Medieninhaber und Diensteanbieter', operator.name], ['Anschrift', operator.address], ['E-Mail', operator.email], ['Telefon', operator.phone],
    ['Unternehmensgegenstand', operator.business], ['Geschäftsführung', operator.managers], ['Firmenbuch', operator.register],
    ['UID-Nummer', operator.vatId], ['Aufsichtsbehörde und Kammer', operator.authority],
  ];
  return <>
    <p>Angaben gemäß § 5 ECG, § 14 UGB und § 25 MedienG.</p>
    <dl className="space-y-4">{rows.filter(([, value]) => value).map(([label, value]) =>
      <div key={label}><dt className="text-sm text-zinc-500">{label}</dt><dd className="whitespace-pre-line break-words">{value}</dd></div>)}</dl>
  </>;
}

function Privacy({operator}: {operator: PublicConfig['operator']}) {
  return <>
    <Section title="Verantwortlicher"><p className="whitespace-pre-line">{[operator.name, operator.address, operator.email].filter(Boolean).join('\n')}</p></Section>
    <Section title="Konto und Anmeldung">
      <p>Für dein Konto verarbeiten wir E-Mail-Adresse, Firmennamen, ein geschütztes Passwort sowie technische Anmeldedaten wie Zeitpunkt und IP-Adresse. Die Anmeldung läuft über Firebase Authentication von Google. Rechtsgrundlage ist die Erfüllung des Nutzungsvertrags (Art. 6 Abs. 1 lit. b DSGVO).</p>
    </Section>
    <Section title="Dokumente und KI-Analyse">
      <p>Wenn du eine Analyse oder ein KI-Werkzeug startest, werden dein Dokument und deine Eingaben über unseren Server an die Gemini-Schnittstelle von Google übermittelt, um das Ergebnis zu erstellen. Unser Server speichert Dokumente und Ergebnisse nicht. Rechtsgrundlage ist die Erfüllung des Nutzungsvertrags. Bitte entferne personenbezogene Daten, die für die Prüfung nicht nötig sind.</p>
    </Section>
    <Section title="Verlauf in deinem Browser">
      <p>Fertige Berichte werden unverschlüsselt im lokalen Speicher dieses Browsers abgelegt, getrennt nach Konto. Sie bleiben dort, bis du sie im Verlauf löschst, dein Konto löschst oder die Browserdaten entfernst. Auch die Anmeldung wird dort gespeichert. Beides ist für den Dienst technisch notwendig. Wir setzen keine Cookies für Werbung oder Statistik.</p>
    </Section>
    <Section title="Nutzungslimits und Protokolle">
      <p>Zum Schutz vor Missbrauch zählen wir KI-Anfragen pro Tag und Konto unter einer pseudonymen Kennung und löschen diese Zähler automatisch nach rund fünf Wochen. Der Server führt technische Protokolle, zum Beispiel mit IP-Adresse, Zeitpunkt und aufgerufener Adresse. Rechtsgrundlage ist unser berechtigtes Interesse an einem sicheren Betrieb (Art. 6 Abs. 1 lit. f DSGVO).</p>
    </Section>
    <Section title="Empfänger und Drittländer">
      <p>Hosting, Anmeldung, Zähler und KI-Verarbeitung erfolgen durch Google als Auftragsverarbeiter. Dabei können Daten in Drittländern wie den USA verarbeitet werden. Grundlage dafür sind das EU-US Data Privacy Framework und die Standardvertragsklauseln.</p>
    </Section>
    <Section title="Deine Rechte">
      <p>Du hast das Recht auf Auskunft, Berichtigung, Löschung, Einschränkung, Datenübertragbarkeit und Widerspruch. Dein Konto kannst du in der Anwendung selbst löschen. Für alles andere genügt eine E-Mail an uns. Beschwerden kannst du bei der österreichischen Datenschutzbehörde einbringen (dsb.gv.at).</p>
    </Section>
  </>;
}

export default function LegalPage({kind, operator}: {kind: LegalKind; operator: PublicConfig['operator']}) {
  const complete = Boolean(operator.name && operator.address && operator.email);
  return (
    <main className="min-h-screen bg-zinc-50 px-6 py-12 text-zinc-900">
      <article className="mx-auto max-w-2xl space-y-8 leading-relaxed">
        <a href="/" className="inline-flex min-h-[44px] items-center underline">Zur Startseite</a>
        <h1 className="text-3xl font-semibold">{kind === 'impressum' ? 'Impressum' : 'Datenschutzerklärung'}</h1>
        {!complete && <p role="alert" className="rounded-xl border border-amber-400 bg-amber-50 p-4">Die Angaben zum Betreiber sind noch nicht hinterlegt. Diese Vorschau ist nicht für den öffentlichen Betrieb bestimmt.</p>}
        {kind === 'impressum' ? <Imprint operator={operator}/> : <Privacy operator={operator}/>}
      </article>
    </main>
  );
}
