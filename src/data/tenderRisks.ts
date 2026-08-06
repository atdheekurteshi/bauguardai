export interface TenderRiskItem {
  id: string;
  title: string;
  category: string;
  oenormReference: string;
  authorityReference: string; // e.g., MA 46, MA 48, MA 22
  typicalClauseText: string;
  riskSeverity: "High" | "Medium" | "Low";
  riskImpactDescription: string;
  financialRiskImpact: string;
  mitigationRecommendation: string;
}

export const TENDER_RISKS_DATABASE: TenderRiskItem[] = [
  {
    id: "risk-ma46-gehwegsicherung",
    title: "Gehwegsperre & Absicherungen nach Wiener StVO (MA 46)",
    category: "Baustelleneinrichtung",
    oenormReference: "ÖNORM B 2061 Abs. 4.3",
    authorityReference: "Magistratsabteilung 46 (Verkehrsorganisation)",
    typicalClauseText: "Die Gebühren für behördliche Bewilligungen zur Benützung von Verkehrsflächen (Gehsteig- und Straßensperren nach MA 46 / StVO) sowie alle notwendigen Umleitungsmaßnahmen und Beschilderungen sind vom Auftragnehmer im Pauschalpreis einzukalkulieren. Es erfolgt keine gesonderte Vergütung.",
    riskSeverity: "High",
    riskImpactDescription: "Der Auftragnehmer trägt unvorhersehbare Gebühren für Verkehrslichtsignalanlagen, Umleitungsleitungsschilder und verkehrsrechtliche Bescheide, die im 1. oder 22. Bezirk schnell Tausende Euro betragen können.",
    financialRiskImpact: "€ 2.500,- bis € 7.000,- Zusatzkosten pro Monat",
    mitigationRecommendation: "Ausschreibungstext streichen oder abändern: 'Sämtliche Magistratsgebühren und behördliche Sonderbescheid-Vorgaben der MA 46 werden bauseits getragen'."
  },
  {
    id: "risk-ma48-deponieabgabe",
    title: "Bodenrestmassen-Verbringung & ALSAG-Beitrag (MA 48 / Deponie)",
    category: "Erdarbeiten",
    oenormReference: "ÖNORM B 2205 / Altlastensanierungsgesetz",
    authorityReference: "Magistratsabteilung 48 (Abfallwirtschaft)",
    typicalClauseText: "Der Abtransport und die Deponierung des gesamten Erdaushubs inklusive aller Deponieabgaben und anfallenden Altlastensanierungsbeiträge (ALSAG) sind in den Einheitspreisen einzukalkulieren. Eventuelle Schadstoffbelastungen (Klasse SN 31411 oder höher) gelten als eingepreist.",
    riskSeverity: "High",
    riskImpactDescription: "Wenn beim Baggern kontaminierter Boden (z.B. alter Ziegelbruch, Ölrückstände im Wiener Altbaubereich) auftritt, verfünffachen sich die Deponietarife der MA 48. Ohne Gefahrenübergangsklausel droht dem Baumeister der Ruin.",
    financialRiskImpact: "€ 15.000,- bis € 60.000,- (Existenzgefährdend)",
    mitigationRecommendation: "Koppeln an Bodenklasse nach ÖNORM B 2205. Ausdrücklich verlangen: 'Aushub gilt bis Qualitätsklasse A2 unbelastet. Kontaminationen werden nach Regiesätzen abgerechnet'."
  },
  {
    id: "risk-oenorm-b2110-geruestvorhalt",
    title: "Kostenlose Gerüstvorhaltung über die Bauzeit hinaus",
    category: "Gerüstbau",
    oenormReference: "ÖNORM B 2110 / B 2211",
    authorityReference: "Baupolizeiliche Vorschriften",
    typicalClauseText: "Die Standzeit und Vorhaltung des Fassadengerüsts ist ab Fertigstellung des Rohbaus für nachfolgende Gewerke (Fassadenputz, Spengler, Maler und Fensterbauer) für mindestens 8 Wochen unentgeltlich zur Verfügung zu stellen.",
    riskSeverity: "Medium",
    riskImpactDescription: "Sie zahlen wöchentlich Gerüstmiete an den Subunternehmer, dürfen diese aber nicht an den Bauherrn weiterverrechnen. Architekten verzögern gerne die Abnahme.",
    financialRiskImpact: "€ 800,- bis € 1.500,- pro unbepreister Zusatzwoche",
    mitigationRecommendation: "Begrenzen der Vorhaltung gemäß ÖNORM B 2211 auf max. 2 Wochen nach Aufbringung des Rohbaus, danach tageweiser Vorhaltesatz."
  },
  {
    id: "risk-ma22-schallschutz",
    title: "Sonderarbeitszeiten & Lärmschutz-Vorgaben (MA 22)",
    category: "Bauarbeiten allgemein",
    oenormReference: "ÖNORM B 2110 / Wiener Baulärmverordnung",
    authorityReference: "Magistratsabteilung 22 (Umweltschutz)",
    typicalClauseText: "Die Bauarbeiten sind mit lärmarmen Maschinen auszuführen. Arbeiten an Samstagen, Sonntagen oder Nachtstunden zwischen 20:00 und 06:00 Uhr zur Einhaltung des Fertigstellungstermins dürfen nicht gesondert in Rechnung gestellt werden, auch wenn behördliche Auflagen dies fordern.",
    riskSeverity: "Medium",
    riskImpactDescription: "In dicht besiedelten Wiener Innenbezirken (z.B. 1060 oder 1070 Wien) verhängt die MA 22 strenge Ruhezeiten. Erzwungene Nachtarbeit führt zu 100% Lohnzuschlägen ohne Kompensation.",
    financialRiskImpact: "Erhöhung der Lohnkosten um ca. 50% für betroffene Phasen",
    mitigationRecommendation: "Hinzufügen einer Klausel: 'Verzögerungen und behördlich verordnete Nacht-/Wochenendarbeiten wegen Lärmschutzauflagen der MA 22 gelten als Bauzeitverlängerungsgrund gemäß ÖNORM B 2110'."
  },
  {
    id: "risk-ma31-winterbau-versorgung",
    title: "Winterbau-Heizung, Baustrom & Bauwasser (MA 31)",
    category: "Winterbaumaßnahmen",
    oenormReference: "ÖNORM B 2118 / ÖNORM B 2110",
    authorityReference: "Magistratsabteilung 31 (Wiener Wasser)",
    typicalClauseText: "Sämtliche Kosten für Bauwasser (Bezug über MA 31 Standrohr), temporäre Stromanschlüsse sowie die Beheizung während der Wintermonate zur Frostsicherung des Mauerwerks und zur Austrocknung sind in die Einheitspreise einzurechnen.",
    riskSeverity: "High",
    riskImpactDescription: "Heizöl- oder Stromkosten im Winter in Wien Donaustadt oder Liesing können wegen der ungeschützten Windverhältnisse massiv ansteigen. Ohne Abrechnung nach Verbrauch droht extreme Zusatzbelastung.",
    financialRiskImpact: "€ 4.000,- bis € 12.000,- Energiekosten im harten Winter",
    mitigationRecommendation: "Ändern in: 'Der tatsächliche Verbrauch an Bauwasser und Baustrom sowie die Heizgeräte-Leihgebühr und Brennstoffversorgung werden separat nach Zählerständen/Pauschalen abgerechnet'."
  },
  {
    id: "risk-oenorm-poenal-unverschuldet",
    title: "Verschuldensunabhängige Pönalverpflichtung",
    category: "Vertragsklausel",
    oenormReference: "ÖNORM B 2110 Abs. 6.3 / ABGB € 1336",
    authorityReference: "Österreichisches Zivilrecht",
    typicalClauseText: "Bei Überschreitung des Fertigstellungstermins schuldet der Auftragnehmer eine Vertragsstrafe von 0,5% der Netto-Auftragssumme pro Kalendertag, unabhängig von den Ursachen der Verzögerung. Ein Nachweis des tatsächlichen Schadens ist nicht erforderlich.",
    riskSeverity: "High",
    riskImpactDescription: "Sogar wenn Lieferengpässe (z.B. Ziegel- oder Stahlkrise) oder Wiener Extremwetter (Hitzefrei nach Bauarbeiter-Schlechtwetterregelung) die Arbeit verhindern, greift die Pönalverpflichtung.",
    financialRiskImpact: "Bis zu 10% der gesamten Auftragssumme (Maximalgrenze fehlt meist)",
    mitigationRecommendation: "Pönal-Klausel einschränken: 'Die Vertragsstrafe entfällt bei Verzug durch höhere Gewalt, unverschuldeten Materialmangel oder witterungsbedingtem Stillstand gemäß ÖNORM B 2110. Maximale Deckelung mit 5% der Netto-Auftragssumme'."
  },
  {
    id: "risk-ma29-untergrund-wiener-loess",
    title: "Baugrundrisiko & Tragsicherheits-Nachweis (MA 29)",
    category: "Erdarbeiten & Gründung",
    oenormReference: "ÖNORM B 2205 / ÖNORM EN 1997-1 (Eurocode 7)",
    authorityReference: "Magistratsabteilung 29 (Grundbau)",
    typicalClauseText: "Das Baugrundrisiko sowie das Risiko erschwerter Bodenklassen (z.B. felsiger Untergrund oder Wiener Lößlehm) wird zur Gänze auf den Auftragnehmer übertragen. Statische Zusatzmaßnahmen wegen mangelnder Tragfähigkeit gelten als eingepreist.",
    riskSeverity: "High",
    riskImpactDescription: "Besonders in Transdanubien (21. & 22. Bezirk) oder im Wienerwald (13. & 14. Bezirk) variiert die Tragfähigkeit erheblich. Unvorhergesehene Brunnen- oder Rollierungspflichten vernichten jegliche Gewinnspanne.",
    financialRiskImpact: "€ 8.000,- bis € 30.000,- Pfahlgründungskosten",
    mitigationRecommendation: "Ausschreibung verknüpfen mit: 'Gründungskalkulation basiert auf dem beigefügten geotechnischen Gutachten der MA 29. Etwaige Mehraufwendungen für Brunnen- oder Pfahlgründungen werden gesondert beauftragt'."
  }
];
