/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface CostBreakdownItem {
  position: string;
  category: string;
  amount: number;
  percentage: number;
  justification: string;
}

export interface ContractualRiskItem {
  riskType: string;
  severity: "Low" | "Medium" | "High";
  description: string;
  contractualImpact: string;
}

export interface MissingPositionItem {
  positionName: string;
  estimatedCostImpact: string;
  whyEssential: string;
  austrianNormReference: string;
}

export interface UnderpricedPositionItem {
  positionName: string;
  offeredPrice: string;
  marketStandardPrice: string;
  projectedLoss: string;
  explanation: string;
}

export interface HiddenCostItem {
  potentialCostName: string;
  estimatedImpact: string;
  triggerCondition: string;
}

export interface AlternativeOfferItem {
  position: string;
  quantity: string;
  unit: string;
  unitPrice: number;
  totalPrice: number;
  isCorrection: boolean;
  reason: string;
}

export interface AlternativeOffer {
  title: string;
  description: string;
  items: AlternativeOfferItem[];
  totalSum: number;
}

export interface ClarificationLetter {
  subject: string;
  salutation: string;
  body: string;
  bullets: string[];
  closing: string;
}

export interface AnalysisResult {
  id: string; // Unique analysis case ID
  createdAt: string;
  documentName: string;
  documentType: string;
  companyType: string;
  viennaDistrict: string;
  executiveSummary: string;
  overallRiskScore: "Low" | "Medium" | "High";
  overallRiskJustification: string;
  costBreakdown: CostBreakdownItem[];
  contractualRisks: ContractualRiskItem[];
  missingPositions: MissingPositionItem[];
  underpricedPositions: UnderpricedPositionItem[];
  hiddenCosts: HiddenCostItem[];
  questionsBeforeSigning: string[];
  recommendations: string[];
  alternativeOffer?: AlternativeOffer;
  clarificationLetter?: ClarificationLetter;
}

export interface DocumentTemplate {
  id: string;
  title: string;
  fileName: string;
  documentType: string;
  companyType: string;
  viennaDistrict: string;
  description: string;
  rawText: string;
}

export interface User {
  email: string;
  companyName: string;
  companyType: string;
  subscriptionPlan: "Free" | "Starter" | "Professional";
}

// Highly realistic Austrian templates to serve in Vienna
export const DUMMY_TEMPLATES: DocumentTemplate[] = [
  {
    id: "template-baumeister-favoriten",
    title: "Ausschreibung Baumeisterarbeit (Wohnbau Favoriten)",
    fileName: "Ausschreibung_Baumeister_Favoriten_Wien.pdf",
    documentType: "Ausschreibung",
    companyType: "Baumeister",
    viennaDistrict: "1100 Favoriten",
    description: "Komplette Ausschreibung für Baumeisterarbeiten inklusive Erdarbeiten, Betonarbeiten und Mauerwerk im zehnten Wiener Gemeindebezirk.",
    rawText: `PROJEKT: Wohnbau Favoritenstr. 142, 1100 Wien
AUSSCHREIBUNG: Baumeisterarbeiten (ÖNORM B 2110 / ÖNORM B 2061)

POSITIONSVERZEICHNIS DETAILS:
Pos 01.10 Erdarbeiten: Aushub Baugrube, Lockerboden. Menge: 1.200 m3. Einbehalten: EUR 18.000 (Einheitspreis EUR 15,- / m3).
Pos 01.20 Fundamentierung: Streifenfundamente Beton C25/30, Bewehrung BST 550. Menge: 240 m3. Einheitspreis EUR 195,- / m3. Gesamt: EUR 46.800.
Pos 02.10 Stahlbetondecken: Decke über EG, d=20cm, C25/30. Menge: 380 m2. Einheitspreis EUR 110,- / m2. Gesamt: EUR 41.800.
Pos 02.20 Mauerwerk: Hochlochziegel HLZ 25, Mögelgruppe IIa. Menge: 640 m2. Einheitspreis EUR 65,- / m2. Gesamt: EUR 41.600.
Pos 03.10 Fertigteilstiegen: Laufplatten gerade. Menge: 4 Stk. Gesamt: EUR 12.000.

HINWEISE ZUR AUSSCHREIBUNG:
* Alle Entsorgungen von Bauschutt und Erdaushub sind bauseits zu koordinieren (§9 Leistungserklärung des Auftraggebers). Der Generalunternehmer übernimmt keine Kosten für Kontaminationen.
* Staubschutzwände und Baustellensicherung müssen den Richtlinien des Magistrats entsprechen, sind jedoch nicht gesondert vergütet werden und sind in die Einheitspreise der Erdarbeiten einzukalkulieren.
* Eine Bauwasser- und Baustromstelle steht zur Verfügung. Verbrauch wird über Pauschale abgerechnet.
* Gewährleistungsfrist betrifft 5 Jahre ab Übernahme ohne Indexanpassungsprüfung (§ 14.2 ÖNORM).
* Pönalregelungen: Bei Verzug pro Kalendertag 0,1 % der Gesamtsumme, mindestens jedoch EUR 1.500,- pro Tag.`
  },
  {
    id: "template-trockenbau-doebling",
    title: "Leistungsverzeichnis Trockenbau (Dachgeschoss Döbling)",
    fileName: "LV_Trockenbau_DG_Doebling.xlsx",
    documentType: "Leistungsverzeichnis",
    companyType: "Trockenbau",
    viennaDistrict: "1190 Döbling",
    description: "Leistungsverzeichnis für hochwertigen Dachgeschoß-Ausbau in Döbling mit Brandschutzanforderungen (F90).",
    rawText: `PROJEKT: DG-Ausbau Villa Döbling, 1190 Wien
GEWERK: Trockenbau & Spachtelarbeiten (ÖNORM B 3415)

AUSZUG AUS DEM LEISTUNGSVERZEICHNIS:
Pos 04.10: Trennwand Rigips d=125mm, beidseitig 2-lagig beplankt. Profil CW100. Menge: 450 m2. Einheitspreis: EUR 42,- / m2. Gesamt: EUR 18.900,-
Pos 04.20: Vorsatzschale d=50mm mit Mineralwolle gedämmt. Menge: 220 m2. Einheitspreis: EUR 28,- / m2. Gesamt: EUR 6.160,-
Pos 05.10: Akustikdecke gelocht mit Vlies kaschiert. Menge: 180 m2. Einheitspreis: EUR 85,- / m2. Gesamt: EUR 15.300,-
Pos 06.10: Brandschutzbekleidung F90 für Dachstuhl-Holzbalken. Rigips Feuerschutzplatten. Menge: 90 lfm. Einheitspreis: EUR 55,- / lfm. Gesamt: EUR 4.950,-

RECHTLICHE UND SPEZIELLE VORGABEN:
- Abrechnung erfolgt nach ÖNORM B 3415. Aussparungen unter 3m2 werden nicht abgezogen.
- Gerüstarbeiten oberhalb von 2,5m Arbeitshöhe sind in die Quadratmeterpreise einzurechnen (inkl. Fahrgerüst).
- Entsorgung von Verschnittmaterial: Der Trockenbauer hat die Baustelle wöchentlich besenrein an die örtliche Bauaufsicht zu übergeben. Muldenstellung ist bauseits nicht garantiert.
- Spachtelung in Qualitätsstufe Q3 ist in stark beanspruchten Räumen erforderlich, ohne gesonderte Vergütung.`
  },
  {
    id: "template-installateur-floridsdorf",
    title: "Kostenvoranschlag HKL (Mehrfamilienhaus Floridsdorf)",
    fileName: "KV_Heizung_Lueftung_Floridsdorf.pdf",
    documentType: "Kostenvoranschlag",
    companyType: "Installateur",
    viennaDistrict: "1210 Floridsdorf",
    description: "Umfangreiches Angebot für Heizung, Sanitär und kontrollierte Wohnraumlüftung in Floridsdorfer Neubauprojekt.",
    rawText: `PROJEKT: Neubau MFH Leopoldauer Str., 1210 Wien
AUFTRAGNEHMER: Installateursbetrieb GmbH, Wien
AUFTRAGGEBER: Private Bauträger AG

ANGEBOTSUPERSICHT:
Pos 12.10: Luft-Wasser-Wärmepumpe Außenaufstellung, inkl. 2 x Pufferspeicher 500L. Gesamtpreis: EUR 38.500,-
Pos 12.20: Fußbodenheizung (Tackersystem), inkl. Estrichdämmfolie und Verteilerkästen. Menge: 850 m2. Einheitspreis: EUR 34,- / m2. Gesamt: EUR 28.900,-
Pos 13.15: Wohnraumlüftung (Zentralgerät), inkl. Flachkanalverlegung in Decke. Menge: 12 Wohneinheiten. Gesamt: EUR 54.000,-
Pos 14.10: Sanitär-Rohinstallation Küche/Bad/WC komplett. Menge: 12 Wohneinheiten. Gesamt: EUR 31.200,-

BEDINGUNGEN UND VEREINBARUNGEN:
* Die Erdsondenbohrung oder Fundamentarbeiten für die Außenanlage sind bauseits zu erbringen und im Angebot nicht enthalten.
* Baustrom, Bauwasser sowie Kran- bzw. Hubhilfen für das Absetzen der Wärmepumpe auf dem Dach sind exklusive und müssen vom Auftraggeber kostenfrei bereitgestellt werden (§ ÖNORM B 2110).
* Eventuell notwendige Kernbohrungen d>150mm für Lüftungsrohre durch Brandabschnitte sind vom Trockenbauer/Hauptauftragnehmer durchzuführen. Bei bauseitigem Verzug entstehen zusätzliche Wartezeitgebühren von EUR 95,- pro Monteurstunde.
* Die gesetzliche Gewährleistung greift mit Einbau, jedoch spätestens 24 Monate nach Werklieferung.`
  }
];

export interface ClauseOptimizerResult {
  originalText: string;
  optimizedClause: string;
  austrianNormReference: string;
  keyImprovements: string[];
  financialProtectionScore: "Hoch" | "Mittel" | "Sehr Hoch";
}

export interface PriceBenchmarkResult {
  positionName: string;
  recommendedUnitPrice: number;
  unit: string;
  priceRange: string;
  costBreakdown: {
    laborPercent: number;
    materialPercent: number;
    machineryPercent: number;
    deponieMunicipalPercent: number;
  };
  austrianNormNotes: string;
  estimatorAdvice: string;
}

export interface GeneratedLetterResult {
  letterTitle: string;
  subject: string;
  salutation: string;
  bodyParagraphs: string[];
  normParagraphs: string[];
  closing: string;
}
