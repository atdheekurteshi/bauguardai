import type {UsageReservation} from './server/providerUsage';
import {providerAccess,type IdentityVerifier} from './server/providerAccess';
import express from "express";
import path from "path";
import fs from "fs";
import { GoogleGenAI, Type } from "@google/genai";
import dotenv from "dotenv";
import { providerFailure } from "./server/providerFailure";
import { validateAnalysisRequest } from "./server/validateAnalysisRequest";
import { validateChat, validateClause, validateLetter, validatePricing } from "./server/validateToolRequest";
import { firebaseDependencies } from "./server/firebase";
import { missingForLaunch, publicConfig } from "./server/publicConfig";
import { requestBrake, requestErrors, securityHeaders } from "./server/security";

// Load environment variables
dotenv.config({quiet: true});

// Without an injected verifier and usage store, every AI route stays closed.
export function createApp(options:{verifyIdentity?:IdentityVerifier;reserveUsage?:UsageReservation}={}){
const app = express();
app.disable('x-powered-by');
// Cloud Run terminates TLS and adds exactly one proxy hop.
if (process.env.K_SERVICE || process.env.TRUST_PROXY === 'true') app.set('trust proxy', 1);
app.use(securityHeaders(process.env));
app.get('/health', (_req, res) => { res.json({status: 'ok'}); });
app.get('/config.json', (_req, res) => { res.setHeader('Cache-Control', 'no-store'); res.json(publicConfig(process.env)); });
app.use('/api', requestBrake());
app.use(['/api/analyze','/api/voice-chat','/api/ai'],providerAccess(()=>process.env,options.verifyIdentity,options.reserveUsage));

app.use(express.json({ limit: "20mb" }));
app.use(express.urlencoded({ extended: true, limit: "20mb" }));

// Construct only after a configured-provider check, allowing honest unavailable responses.
let ai: GoogleGenAI | undefined;
const getAi = () => ai ??= new GoogleGenAI({apiKey: process.env.GEMINI_API_KEY!,httpOptions:{timeout:85_000,retryOptions:{attempts:1}}});

// Prompt schema for construction document analysis
const documentAnalysisSchema = {
  type: Type.OBJECT,
  properties: {
    executiveSummary: {
      type: Type.STRING,
      description: "A summary explaining the document's key aspects, strengths, and primary warnings.",
    },
    overallRiskScore: {
      type: Type.STRING,
      description: "Overall risk of the offer: Low, Medium, or High.",
    },
    overallRiskJustification: {
      type: Type.STRING,
      description: "Explanation of why this risk score was selected.",
    },
    costBreakdown: {
      type: Type.ARRAY,
      description: "Primary cost items extracted from the document.",
      items: {
        type: Type.OBJECT,
        properties: {
          position: { type: Type.STRING, description: "Name of the position or work package." },
          category: { type: Type.STRING, description: "E.g., Material, Labor, Logistics, Equipment." },
          amount: { type: Type.NUMBER, description: "The numeric price or cost." },
          percentage: { type: Type.NUMBER, description: "Percentage of total project cost (0 to 100)." },
          justification: { type: Type.STRING, description: "Brief analysis of whether this item represents market standards in Vienna." },
        },
        required: ["position", "category", "amount", "percentage", "justification"],
      },
    },
    contractualRisks: {
      type: Type.ARRAY,
      description: "Potential contractual or procedural risks based on bidding details.",
      items: {
        type: Type.OBJECT,
        properties: {
          riskType: { type: Type.STRING, description: "Risk category (e.g. Delays, Payment terms, Indexation)." },
          severity: { type: Type.STRING, description: "Low, Medium, or High." },
          description: { type: Type.STRING, description: "Detailed description of the risk." },
          contractualImpact: { type: Type.STRING, description: "The financial or operational downside if this risk occurs." },
        },
        required: ["riskType", "severity", "description", "contractualImpact"],
      },
    },
    missingPositions: {
      type: Type.ARRAY,
      description: "Commonly missing essentials like Baustelleneinrichtung, Staubschutz, Gerüst, Entsorgung, cleaning, construction power, etc.",
      items: {
        type: Type.OBJECT,
        properties: {
          positionName: { type: Type.STRING, description: "The missing position." },
          estimatedCostImpact: { type: Type.STRING, description: "Estimated cost range for adding this later." },
          whyEssential: { type: Type.STRING, description: "Explanation of why it is dangerous or non-compliant to sign without this." },
          austrianNormReference: { type: Type.STRING, description: "ÖNORM reference (e.g., ÖNORM B 2061, ÖNORM B 2110) where applicable." },
        },
        required: ["positionName", "estimatedCostImpact", "whyEssential", "austrianNormReference"],
      },
    },
    underpricedPositions: {
      type: Type.ARRAY,
      description: "Positions that appear dangerously cheap and might cause the builder to operate at a loss.",
      items: {
        type: Type.OBJECT,
        properties: {
          positionName: { type: Type.STRING, description: "The position item." },
          offeredPrice: { type: Type.STRING, description: "The current offered price." },
          marketStandardPrice: { type: Type.STRING, description: "The typical market standard in Wien/Austria." },
          projectedLoss: { type: Type.STRING, description: "Estimated loss scope." },
          explanation: { type: Type.STRING, description: "Why this position is too cheap and where the risk lies." },
        },
        required: ["positionName", "offeredPrice", "marketStandardPrice", "projectedLoss", "explanation"],
      },
    },
    hiddenCosts: {
      type: Type.ARRAY,
      description: "Costs likely to crop up after execution begins due to standard exclusions or custom language.",
      items: {
        type: Type.OBJECT,
        properties: {
          potentialCostName: { type: Type.STRING, description: "Name of potential hidden cost." },
          estimatedImpact: { type: Type.STRING, description: "Impact description or cost scope." },
          triggerCondition: { type: Type.STRING, description: "What trigger brings about this cost (e.g. rain, sub-soil issues, trash disposal limit)." },
        },
        required: ["potentialCostName", "estimatedImpact", "triggerCondition"],
      },
    },
    questionsBeforeSigning: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: "Important, professional clarification questions to ask before signing the contract or bid.",
    },
    recommendations: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: "Concrete business recommendations to increase safety or profits.",
    },
    alternativeOffer: {
      type: Type.OBJECT,
      description: "A newly generated, sanitized alternative offer with typical missing positions and corrected realistic prices to safeguard the contractor's margin.",
      properties: {
        title: { type: Type.STRING, description: "E.g., 'Sanierungsvorschlag & ÖNORM-konformes Gegenangebot'" },
        description: { type: Type.STRING, description: "A detailed description explaining this restructured alternative budget configuration under standard guidelines." },
        items: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              position: { type: Type.STRING, description: "Viennese standard position item (e.g. Gerüstbau, Baustelleneinrichtung)." },
              quantity: { type: Type.STRING, description: "Quantity with units e.g. '120 m2', 'Pauschal'." },
              unit: { type: Type.STRING, description: "Unit, e.g., 'm2', 'm3', 'Stk', 'psch'." },
              unitPrice: { type: Type.NUMBER, description: "Corrected or recommended unit price in EUR." },
              totalPrice: { type: Type.NUMBER, description: "Total price for this line item in EUR." },
              isCorrection: { type: Type.BOOLEAN, description: "True if this was missing in the original doc or was dangerously underpriced." },
              reason: { type: Type.STRING, description: "The reason why this item is added or corrected (e.g. 'Site safety mandatory per MA 46 / ÖNORM B 2110')." }
            },
            required: ["position", "quantity", "unit", "unitPrice", "totalPrice", "isCorrection", "reason"]
          }
        },
        totalSum: { type: Type.NUMBER, description: "The calculated sum of all items in this alternative proposal." }
      },
      required: ["title", "description", "items", "totalSum"]
    },
    clarificationLetter: {
      type: Type.OBJECT,
      description: "An official ready-to-use clarification letter directed to the client or the architect to ask about dangerous grey zones and loopholes.",
      properties: {
        subject: { type: Type.STRING, description: "Subject of the letter." },
        salutation: { type: Type.STRING, description: "Formal salutation." },
        body: { type: Type.STRING, description: "Professional introductory paragraph." },
        bullets: {
          type: Type.ARRAY,
          description: "Bullet points detailing the high-risk missing items or pricing irregularities.",
          items: { type: Type.STRING }
        },
        closing: { type: Type.STRING, description: "Formal sign-off." }
      },
      required: ["subject", "salutation", "body", "bullets", "closing"]
    }
  },
  required: [
    "executiveSummary",
    "overallRiskScore",
    "overallRiskJustification",
    "costBreakdown",
    "contractualRisks",
    "missingPositions",
    "underpricedPositions",
    "hiddenCosts",
    "questionsBeforeSigning",
    "recommendations",
    "alternativeOffer",
    "clarificationLetter"
  ],
};

// One explicit application attempt; no automatic model cascade or retry loop.
async function callGeminiOnce(aiInstance: GoogleGenAI, contents: any[], schema: any, maxOutputTokens = 8192) {
  const response = await aiInstance.models.generateContent({
    model: process.env.GEMINI_MODEL?.trim() || "gemini-3.6-flash", contents,
    config: {maxOutputTokens,responseMimeType:"application/json",responseSchema:schema}
  });
  const reason=response.candidates?.[0]?.finishReason;if(reason&&reason!=='STOP')throw new Error('Incomplete provider output');
  if (!response?.text) throw new Error("Empty provider response");
  return response;
}

// Schema for the conversational voice chat
const voiceChatSchema = {
  type: Type.OBJECT,
  properties: {
    replyText: {
      type: Type.STRING,
      description: "Concisely worded response in professional German (Austrian style, cooperative). Friendly and helpful, speaking as RiskBau AI. Max 3 sentences.",
    },
    updatedCustomText: {
      type: Type.STRING,
      description: "Fully expanded professional ÖNORM description or contract clause to be added to the document. Keep empty if no change or addition was requested.",
    },
    checkOffItem: {
      type: Type.STRING,
      description: "If an ÖNORM checklist item was discussed or fulfilled, return one of: 'geruest', 'entsorgung', 'baustrom', 'ma46'. Otherwise keep empty.",
    },
    isEditorCleared: {
      type: Type.BOOLEAN,
      description: "True if the user asked to clear, delete, or reset the editor.",
    },
    suggestedDocumentName: {
      type: Type.STRING,
      description: "A short file name like 'OENORM_Trockenbau.txt' if we added/expanded a clause.",
    },
    generatedKV: {
      type: Type.OBJECT,
      description: "A beautifully structured Cost Estimate (Kostenvoranschlag/KV) if the user requested a calculation, cost estimate, quote, or list of prices based on the conversation history. Keep empty if not requested.",
      properties: {
        title: { type: Type.STRING, description: "Title of the Kostenvoranschlag e.g. 'Kostenvoranschlag für Sanierungsarbeiten'" },
        description: { type: Type.STRING, description: "Austrian ÖNORM-compliant explanation of the calculation basis." },
        items: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              position: { type: Type.STRING, description: "Name of the position, e.g. 'Fassadengerüst aufstellen & vorhalten'" },
              quantity: { type: Type.STRING, description: "Quantity with unit, e.g., '150 m2', 'Pauschal'" },
              unitPrice: { type: Type.NUMBER, description: "Unit price in EUR" },
              totalPrice: { type: Type.NUMBER, description: "Total price for this line item in EUR" },
              reason: { type: Type.STRING, description: "Brief justification referring to ÖNORM or Wiener regulations." }
            },
            required: ["position", "quantity", "unitPrice", "totalPrice"]
          }
        },
        totalSum: { type: Type.NUMBER, description: "Total sum of all calculated items in EUR" }
      },
      required: ["title", "description", "items", "totalSum"]
    }
  },
  required: ["replyText"]
};

// API Endpoint for conversational Voice & Chat Assistant
app.post("/api/voice-chat", validateChat, async (req, res) => {
  const { history, customText, companyType, viennaDistrict } = req.body;

  if (!process.env.GEMINI_API_KEY?.trim()) return providerFailure(res);

  try {
    const formattedHistory = history.map((h: any) => `${h.role === "user" ? "User spoken" : "RiskBau AI"}: ${h.text}`).join("\n");
    const prompt = `You are RiskBau AI, an expert Austrian construction estimator, tender reviewer, and contract analyst specializing in ÖNORM standards (ÖNORM B 2110, B 2061, B 2211, B 2205, B 3410 etc.).
    
CONTEXT:
- Current trade specialization: ${companyType}
- Vienna District of current project: ${viennaDistrict}
- Document Editor content currently:
"""
${customText || "[Empty Editor]"}
"""

- Conversation History so far:
${formattedHistory}

INSTRUCTIONS:
The user is speaking or typing to you 'on the fly' in real-time.
Respond to their latest query. Your role is to help them manage their project, answer questions about ÖNORM, check off compliance tasks, and dynamically generate or expand professional construction clauses in German (Austrian style).

If they ask to insert, expand, add, or write a position (for example: "Baustelleneinrichtung", "Gerüst", "Schuttentsorgung", "MA 46", or "Trockenbauwand laut ÖNORM"), provide the fully written ÖNORM-compliant specification text under the "updatedCustomText" key in the JSON, and explain what you did in "replyText".
If they say "leeren", "löschen", "clear", set "isEditorCleared" to true.
If they talk about something that matches one of our four key checklist items, return the matching checklist ID in "checkOffItem" so we can check it off:
  - "geruest": Gerüststellung & Vorhaltedauer (ÖNORM B 2211)
  - "entsorgung": Schuttentsorgung & Muldengebühr (ÖNORM B 2205)
  - "baustrom": Baustrom & Winterbaurichtlinie (ÖNORM B 2110)
  - "ma46": MA 46 verkehrsrechtliche Bewilligung

Keep your "replyText" warm, professional, authentic to Austria (using words like 'Servus', 'Grüß Gott', 'Sehr gerne', 'Schau ma mal', etc.). Make sure it is short (max 2-3 sentences) so it is clean for voice output synthesis.
Return your answer in raw JSON matching the schema. Do not enclose in markdown blocks.`;

    const response = await callGeminiOnce(getAi(), [prompt], voiceChatSchema);
    const textResult = response.text;
    if (!textResult) throw new Error("Empty response from AI voice engine.");
    const parsed = JSON.parse(textResult.trim());
    return res.json(parsed);
  } catch (error) {
    return providerFailure(res, error);
  }
});

// API Endpoint for analysis
app.post("/api/analyze", validateAnalysisRequest, async (req, res) => {
  const { documentText, documentName, documentType, companyType, viennaDistrict, fileData } = req.body;

  if (!documentText && !fileData) {
    return res.status(400).json({ error: "Es wurde weder Text noch ein Dokument für die Analyse übergeben." });
  }

  // Fail explicitly when the provider is not configured; never substitute an analysis.
  if (!process.env.GEMINI_API_KEY?.trim()) return providerFailure(res);

  try {
    const prompt = `Analyze this construction document for a company operating in Vienna (Wien), Austria.
    
Company Specialization Type: ${companyType || "All-purpose builder"}
Vienna District (Bezirk): ${viennaDistrict || "All of Vienna"}
Document/File Name: ${documentName || "document.txt"}
Document Reference Category: ${documentType || "Ausschreibung / Kostenvoranschlag"}

--------------------------------------------------
DOCUMENT CONTENT DESCRIPTION / CONTEXT PREVIEW:
${documentText || "[PDF/Bild-Datei direkt übertragen]"}
--------------------------------------------------

INSTRUCTIONS:
You are an expert technical co-founder, construction PM, and senior bid estimator (Baukalkulant & Baumeister) specializing in Vienna, Austria.
Your target is to protect the SME construction builder with 1-100 employees from expensive negotiation missing positions, underpricing hazards, contractual traps, and compliance risks under Austrian norms (ÖNORM B 2110, ÖNORM B 2061 etc.).

Be thorough and extremely realistic. Challenge underpriced numbers based on Wien's typical labor overhead costs and building materials.
Make sure to audit commonly bypassed, avoided or 'forgotten' items:
- Baustelleneinrichtung (Site setup)
- Staubschutz (dust barriers)
- Gerüst (scaffoldings)
- Entsorgung (debris disposal)
- Reinigung (final cleaning)
- Baustrom & Bauwasser (site utilities)
- Schutzmaßnahmen (neighbor/street protection)

ADDITIONAL MANDATE:
Generate a beautiful, corrected alternative offer ("alternativeOffer") and an official clarification letter ("clarificationLetter"):
- If the uploaded document lacks details or is wrong ("falsch" / "fehlerhaft" / "unvollständig"), create a brand-new, compliant, healthy, optimized version of the Kostenvoranschlag under the "alternativeOffer" object. Build it with highly realistic positions, quantities (e.g. 'Pauschal', 'm2'), unit prices in EUR matching Wien market standard, and logical reasons why each correction/addition is critical for safety or legal protection.
- The "clarificationLetter" must contain professional, precise technical questions for the architect/client in Austria to clarify grey zones (e.g., who pays for MA 46 municipal permits of site closures or MA 48 waste tax).

Return your answer strictly matching the structured JSON format specified. Do not include markdown wraps, just raw JSON matching the schema. Write all reports in German (Deutsch).`;

    const contents: any[] = [];
    
    // If the client sent base64 fileData, send it directly to Gemini
    if (fileData && fileData.base64) {
      let cleanBase64 = fileData.base64;
      if (cleanBase64.includes(";base64,")) {
        cleanBase64 = cleanBase64.split(";base64,").pop() || "";
      }
      contents.push({
        inlineData: {
          data: cleanBase64,
          mimeType: fileData.mimeType || "application/pdf"
        }
      });
    }
    
    // Add prompt instructions
    contents.push(prompt);

    const response = await callGeminiOnce(getAi(), contents, documentAnalysisSchema, 32768);

    const textResult = response.text;
    if (!textResult) {
      throw new Error("Empty response from AI engine.");
    }

    // Attempt parsing to make sure we return clean JSON
    const parsedData = JSON.parse(textResult.trim());
    return res.json(parsedData);
  } catch (error) {
    return providerFailure(res, error);
  }
});

// ==========================================
// NEW AI FEATURE ENDPOINTS
// ==========================================

// 1. AI Clause Rewriter & ÖNORM Compliance Optimizer
const clauseOptimizerSchema = {
  type: Type.OBJECT,
  properties: {
    originalText: { type: Type.STRING },
    optimizedClause: { type: Type.STRING, description: "ÖNORM-konforme, rechtssicher umformulierte Vertragsklausel." },
    austrianNormReference: { type: Type.STRING, description: "Zitierte ÖNORM (z.B. ÖNORM B 2110 § 6.5, ÖNORM B 2061)." },
    keyImprovements: { 
      type: Type.ARRAY, 
      items: { type: Type.STRING }, 
      description: "Vorteile und Schutzmechanismen dieser Formulierung." 
    },
    financialProtectionScore: { type: Type.STRING, description: "Hoch, Mittel, oder Sehr Hoch" }
  },
  required: ["originalText", "optimizedClause", "austrianNormReference", "keyImprovements", "financialProtectionScore"]
};

app.post("/api/ai/optimize-clause", validateClause, async (req, res) => {
  const { clauseText, targetNorm, companyType } = req.body;
  if (!clauseText) {
    return res.status(400).json({ error: "Bitte übergeben Sie einen Klausel-Text zur Optimierung." });
  }

  if (!process.env.GEMINI_API_KEY?.trim()) return providerFailure(res);

  try {
    const prompt = `Formulieren Sie die folgende Bauvertragsklausel um für ein österreichisches Bauunternehmen (${companyType || "Baumeister"}).
Ziel: Schützen Sie das Bauunternehmen vor rechtlichen und finanziellen Gefahren unter Einhaltung der ÖNORM (${targetNorm || "ÖNORM B 2110 / ÖNORM B 2061"}).

Original-Klausel:
"""
${clauseText}
"""

Erstellen Sie eine professionelle, wasserdichte Formulierung für das Vertragswerk.
Antworten Sie strictly im JSON-Format gemäß Schema.`;

    const response = await callGeminiOnce(getAi(), [prompt], clauseOptimizerSchema);
    const parsed = JSON.parse(response.text.trim());
    return res.json(parsed);
  } catch (error) {
    return providerFailure(res, error);
  }
});

// 2. AI Wiener Baukalkulation & Subcontractor Price Benchmark
const priceBenchmarkSchema = {
  type: Type.OBJECT,
  properties: {
    positionName: { type: Type.STRING },
    recommendedUnitPrice: { type: Type.NUMBER },
    unit: { type: Type.STRING },
    priceRange: { type: Type.STRING },
    costBreakdown: {
      type: Type.OBJECT,
      properties: {
        laborPercent: { type: Type.NUMBER },
        materialPercent: { type: Type.NUMBER },
        machineryPercent: { type: Type.NUMBER },
        deponieMunicipalPercent: { type: Type.NUMBER }
      },
      required: ["laborPercent", "materialPercent", "machineryPercent", "deponieMunicipalPercent"]
    },
    austrianNormNotes: { type: Type.STRING },
    estimatorAdvice: { type: Type.STRING }
  },
  required: ["positionName", "recommendedUnitPrice", "unit", "priceRange", "costBreakdown", "austrianNormNotes", "estimatorAdvice"]
};

app.post("/api/ai/benchmark-pricing", validatePricing, async (req, res) => {
  const { positionName, viennaDistrict, companyType } = req.body;
  if (!positionName) {
    return res.status(400).json({ error: "Bitte geben Sie eine Position für das Pricing-Benchmarking an." });
  }

  if (!process.env.GEMINI_API_KEY?.trim()) return providerFailure(res);

  try {
    const prompt = `Analysieren Sie als Baukalkulant für Wien (Österreich) den marktüblichen Richtpreis 2026 für folgende Bauposition:
Position: "${positionName}"
Gewerk: ${companyType || "Baumeister"}
Wiener Bezirk: ${viennaDistrict || "Ganz Wien"}

Geben Sie eine präzise Preisempfehlung in EUR (exkl. USt.), die Kostenaufschlüsselung (Arbeit, Material, Maschinen, Deponie/Magistrat), relevante ÖNORM B 2061 Hinweise und Kalkulationstipps.
Antworten Sie strictly im JSON-Format gemäß Schema.`;

    const response = await callGeminiOnce(getAi(), [prompt], priceBenchmarkSchema);
    const parsed = JSON.parse(response.text.trim());
    return res.json(parsed);
  } catch (error) {
    return providerFailure(res, error);
  }
});

// 3. AI Letter & Claim Generator
const generateLetterSchema = {
  type: Type.OBJECT,
  properties: {
    letterTitle: { type: Type.STRING },
    subject: { type: Type.STRING },
    salutation: { type: Type.STRING },
    bodyParagraphs: { type: Type.ARRAY, items: { type: Type.STRING } },
    normParagraphs: { type: Type.ARRAY, items: { type: Type.STRING } },
    closing: { type: Type.STRING }
  },
  required: ["letterTitle", "subject", "salutation", "bodyParagraphs", "normParagraphs", "closing"]
};

app.post("/api/ai/generate-letter", validateLetter, async (req, res) => {
  const { letterType, context, documentName, companyName, viennaDistrict } = req.body;
  if (!context && !letterType) {
    return res.status(400).json({ error: "Bitte geben Sie einen Grund oder Typ für das Schreiben an." });
  }

  if (!process.env.GEMINI_API_KEY?.trim()) return providerFailure(res);

  try {
    const prompt = `Erstellen Sie ein formelles, rechtssicheres Bau-Schreiben (in Österreichischem Hochdeutsch) für ein Bauunternehmen (${companyName || "Bauunternehmung GmbH"}).
Schreibenstyp: ${letterType || "Bieteranfrage / Mehrkostenmeldung"}
Projekt / Dokument: ${documentName || "Wiener Bauvorhaben"}
Bezirk: ${viennaDistrict || "Wien"}
Kontext / Anlass:
"""
${context}
"""

Formulieren Sie ein höfliches, aber bestimmtes offizielles Schreiben mit Verweisen auf relevante ÖNORM-Bestimmungen (ÖNORM B 2110, B 2061 etc.).
Antworten Sie strictly im JSON-Format gemäß Schema.`;

    const response = await callGeminiOnce(getAi(), [prompt], generateLetterSchema);
    const parsed = JSON.parse(response.text.trim());
    return res.json(parsed);
  } catch (error) {
    return providerFailure(res, error);
  }
});

app.use('/api', (_req, res) => { res.status(404).json({code: 'NOT_FOUND', error: 'Unbekannter Dienst.'}); });
app.use(requestErrors);

return app;
}
const app = createApp(firebaseDependencies(process.env));
const PORT = Number(process.env.PORT) || 3000;

// Development uses Vite's middleware. Production only ever serves the finished build.
async function start() {
  if (process.env.NODE_ENV === "production") {
    const publicPath = path.join(process.cwd(), "dist", "public");
    if (!fs.existsSync(path.join(publicPath, "index.html"))) throw new Error("dist/public is missing. Run npm run build first.");
    const missing = missingForLaunch(process.env);
    if (missing.length) console.warn(JSON.stringify({severity: "WARNING", message: "not_ready_for_launch", missing}));
    app.use("/assets", express.static(path.join(publicPath, "assets"), {immutable: true, maxAge: "1y", fallthrough: false}));
    app.use(express.static(publicPath, {setHeaders: res => res.setHeader("Cache-Control", "no-cache")}));
    app.get("*", (_req, res) => {
      res.setHeader("Cache-Control", "no-cache");
      res.sendFile(path.join(publicPath, "index.html"));
    });
  } else {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({ server: { middlewareMode: true }, appType: "spa" });
    app.use(vite.middlewares);
  }

  const server = app.listen(PORT, "0.0.0.0", () => console.log(`Server running on http://localhost:${PORT}`));
  // Let running analyses finish when the platform replaces this instance.
  process.once("SIGTERM", () => { server.close(() => process.exit(0)); });
}

export { app };
if (process.env.NODE_ENV !== "test") start().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
