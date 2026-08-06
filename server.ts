import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI } from "@google/genai";
import dotenv from "dotenv";
import * as admin from "firebase-admin";
// @ts-ignore
import { PDFParse } from "pdf-parse";
// @ts-ignore
import mammoth from "mammoth";
import firebaseConfig from "./firebase-applet-config.json";
import { fetchGreenhouseJobs } from "./server/jobSources/greenhouse";
import { fetchLeverJobs } from "./server/jobSources/lever";
import { fetchAshbyJobs } from "./server/jobSources/ashby";
import { fetchStructuredDataJobs } from "./server/jobSources/structuredData";
import { deduplicateJobs } from "./server/jobSources/deduplicateJobs";
import { normalizeJob } from "./server/jobSources/normalizeJob";
import { scoreJobMatch } from "./server/jobSources/matchingEngine";

import { getFirestore } from "firebase-admin/firestore";

dotenv.config();

// Initialize Firebase Admin safely
let adminApp: admin.app.App | undefined;
try {
  if (admin.apps.length === 0) {
    adminApp = admin.initializeApp({
      projectId: firebaseConfig.projectId,
    });
  } else {
    adminApp = admin.apps[0];
  }
} catch (err) {
  console.error("Firebase Admin initialization failed:", err);
}

// Get Firestore safely supporting custom databaseId
let fb: any;
try {
  if (adminApp) {
    if (firebaseConfig.firestoreDatabaseId) {
      fb = getFirestore(adminApp, firebaseConfig.firestoreDatabaseId);
    } else {
      fb = getFirestore(adminApp);
    }
  }
} catch (err) {
  console.error("Firestore client creation failed. Using fallback configuration:", err);
  // Fallback to standard namespace
  try {
    fb = admin.firestore();
  } catch (fallbackErr) {
    console.error("Firestore fallback initialization also failed:", fallbackErr);
  }
}

const SEED_SOURCES = [
  { name: "Bitpanda", country: "Austria", industry: "Fintech", careerPageUrl: "https://www.bitpanda.com/en/jobs", atsType: "greenhouse", atsToken: "bitpanda", enabled: true, notes: "Tech unicorn in Vienna" },
  { name: "Runtastic", country: "Austria", industry: "Health & Fitness", careerPageUrl: "https://www.runtastic.com/careers", atsType: "greenhouse", atsToken: "runtastic", enabled: true, notes: "Adidas subsidiary" },
  { name: "Personio", country: "Germany", industry: "HR Tech", careerPageUrl: "https://www.personio.com/careers", atsType: "ashby", atsToken: "personio", enabled: true, notes: "HR Management software" },
  { name: "Celonis", country: "Germany", industry: "SaaS / Big Data", careerPageUrl: "https://www.celonis.com/careers", atsType: "greenhouse", atsToken: "celonis", enabled: true, notes: "Process mining leader" },
  { name: "N26", country: "Germany", industry: "Banking", careerPageUrl: "https://n26.com/en-eu/careers", atsType: "lever", atsToken: "n26", enabled: true, notes: "Digital bank" },
  { name: "Check24", country: "Germany", industry: "Comparison Portal", careerPageUrl: "https://jobs.check24.de/", atsType: "greenhouse", atsToken: "check24gmbh", enabled: true, notes: "Largest comparison portal in Germany" },
  { name: "Raiffeisen Bank International", country: "Austria", industry: "Banking", careerPageUrl: "https://jobs.rbinternational.com/", atsType: "structured_data", atsToken: "", enabled: true, notes: "Major CEE bank" },
  { name: "Erste Group", country: "Austria", industry: "Banking", careerPageUrl: "https://www.erstegroup.com/en/careers", atsType: "structured_data", atsToken: "", enabled: true, notes: "Large Austrian banking group" },
  { name: "A1 Telekom Austria", country: "Austria", industry: "Telecom", careerPageUrl: "https://jobs.a1.net/", atsType: "structured_data", atsToken: "", enabled: true, notes: "Leading telecom provider" },
  { name: "OMV", country: "Austria", industry: "Energy", careerPageUrl: "https://www.omv.com/en/careers", atsType: "structured_data", atsToken: "", enabled: true, notes: "Integrated oil and gas company" },
  { name: "Wiener Stadtwerke", country: "Austria", industry: "Public Infrastructure", careerPageUrl: "https://karriere.wienerstadtwerke.at/", atsType: "structured_data", atsToken: "", enabled: true, notes: "Public services provider" },
  { name: "Dynatrace", country: "Austria", industry: "SaaS / Monitoring", careerPageUrl: "https://www.dynatrace.com/company/careers/", atsType: "greenhouse", atsToken: "dynatrace", enabled: true, notes: "Software intelligence company" }
];

async function getCompanySources() {
  if (!fb) {
    console.warn("Firestore (fb) is not initialized. Using pre-seeded memory sources fallback.");
    return SEED_SOURCES;
  }
  try {
    const snapshot = await fb.collection("sources").get();
    if (snapshot.empty) {
      console.log("Seeding sources...");
      const batch = fb.batch();
      for (const source of SEED_SOURCES) {
        const ref = fb.collection("sources").doc();
        batch.set(ref, { ...source, lastFetchedAt: null });
      }
      await batch.commit();
      return SEED_SOURCES;
    }
    return snapshot.docs.map((doc: any) => doc.data());
  } catch (err) {
    console.warn("Firestore sources fetch failed, falling back to SEED_SOURCES:", err);
    return SEED_SOURCES;
  }
}

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY || "",
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    }
  }
});

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // Pre-seed sources
  getCompanySources().catch(console.error);

  // API Routes
  app.post("/api/parse-cv", async (req, res) => {
    try {
      const { cvText } = req.body;
      if (!cvText) return res.status(400).json({ error: "CV text is required" });

      const prompt = `
        You are an expert CV parser for the DACH (Germany, Austria, Switzerland) region.
        Extract the following information from the provided CV text into a JSON format:
        - fullName (string)
        - email (string)
        - seniority (one of: junior, mid, senior, lead, executive)
        - skills (array of strings)
        - languages (array of strings)
        - locationPreference (string)
        - experience (array of objects with title, company, startDate, endDate, description)
        - parsingConfidence (number, 0 to 1, representing how structured and clear the data extraction was)

        Normalize seniority based on years of experience and titles.
        CV Text:
        ${cvText}
      `;

      const response = await ai.models.generateContent({
        model: "gemini-3.5-flash",
        contents: prompt
      });
      const output = response.text;
      // Simple JSON extraction from markdown
      const jsonMatch = output.match(/\{[\s\S]*\}/);
      if (!jsonMatch) throw new Error("Could not parse JSON from AI response");
      
      const parsedData = JSON.parse(jsonMatch[0]);
      res.json(parsedData);
    } catch (error: any) {
      console.error("AI Parse Error:", error);
      res.status(500).json({ error: error.message });
    }
  });

  // API Route for uploading and extracting text from PDF/DOCX/TXT resumes
  app.post("/api/parse-cv-file", express.raw({ type: "*/*", limit: "15mb" }), async (req: any, res: any) => {
    try {
      const contentType = req.headers["content-type"] || "";
      const fileName = decodeURIComponent((req.headers["x-file-name"] as string) || "");
      const buffer = req.body;

      if (!buffer || buffer.length === 0) {
        return res.status(400).json({ error: "Empty file received" });
      }

      let text = "";

      if (contentType === "application/pdf" || fileName.toLowerCase().endsWith(".pdf")) {
        console.log(`Parsing PDF file: ${fileName} (${buffer.length} bytes)`);
        const parser = new PDFParse({ data: buffer });
        const data = await parser.getText();
        text = data.text || "";
      } else if (
        contentType === "application/vnd.openxmlformats-officedocument.wordprocessingml.document" || 
        fileName.toLowerCase().endsWith(".docx")
      ) {
        console.log(`Parsing DOCX file: ${fileName} (${buffer.length} bytes)`);
        const result = await mammoth.extractRawText({ buffer: buffer });
        text = result.value || "";
      } else if (
        contentType.startsWith("text/") || 
        fileName.toLowerCase().endsWith(".txt") || 
        fileName.toLowerCase().endsWith(".rtf") || 
        fileName.toLowerCase().endsWith(".md")
      ) {
        console.log(`Parsing text-based file: ${fileName}`);
        text = buffer.toString("utf-8");
      } else {
        // Fallback check
        console.log(`Unknown content-type/ext: ${contentType} / ${fileName}. Trying to read as UTF-8.`);
        text = buffer.toString("utf-8");
      }

      const trimmedText = text.trim();
      if (!trimmedText) {
        return res.status(400).json({ error: "No text content could be extracted from this file. Please check if the document is empty or an unreadable scanned image." });
      }

      res.json({ text: trimmedText });
    } catch (err: any) {
      console.error("File Parse Error:", err);
      res.status(500).json({ error: err.message || "Failed to extract text from the selected document." });
    }
  });

  app.post("/api/match-jobs", async (req, res) => {
    try {
      const { profile, jobs } = req.body;
      
      const prompt = `
        Act as a professional recruiter. Match the candidate to the following jobs using these strict rules:

        HARD REJECTION (Score 0):
        1. Location/Country mismatched with candidate preference (unless remote allowed).
        2. Work authorization mentioned but candidate unlikely to have it.
        3. Required language (e.g. German C1) missing in profile.
        4. Seniority mismatch (e.g. Lead role for Junior).
        5. Salary below candidate's minimum.
        6. Job is explicitly expired.
        7. Employment type mismatch (e.g. Candidate wants full-time, job is internship).
        8. Role or Company is explicitly in the candidates "Avoid" or "Exclude" lists.
        9. Work mode mismatch (e.g. Candidate wants remote, job is on-site).

        SCORING WEIGHTS (0-100 total):
        - Skills match: 30%
        - Title/Seniority fit: 20%
        - Industry/Domain: 10%
        - Location/Remote fit: 10%
        - Language fit: 10%
        - Salary fit: 5%
        - Employment Type fit: 5%
        - Experience recency: 5%
        - Must-have requirements: 5%

        For each job, return a JSON object in a list:
        {
          "jobId": "string",
          "score": number,
          "explanation": "German summary",
          "breakdown": { "skills": n, "seniority": n, "domain": n, "location": n, "language": n, "salary": n, "recency": n, "requirements": n },
          "reasons": ["Reason 1", "Reason 2", "Reason 3"],
          "risks": ["Risk/Gap 1", "Risk/Gap 2", "Risk/Gap 3"],
          "recommendedAction": "apply now" | "maybe apply" | "skip"
        }

        Candidate: ${JSON.stringify(profile)}
        Jobs: ${JSON.stringify(jobs)}
      `;

      const response = await ai.models.generateContent({
        model: "gemini-3.5-flash",
        contents: prompt
      });
      const output = response.text;
      const jsonMatch = output.match(/\[[\s\S]*\]/);
      if (!jsonMatch) throw new Error("Could not parse JSON from AI response");
      
      const matches = JSON.parse(jsonMatch[0]);
      res.json(matches);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.post("/api/generate-artifact", async (req, res) => {
    try {
      const { type, profile, job } = req.body;
      let prompt = "";
      
      if (type === "cv_tailored") {
        prompt = `
          You are an expert career coach and CV writer for the DACH region.
          Tailor the candidate's CV for the following job posting.
          
          CANDIDATE PROFILE:
          ${JSON.stringify(profile)}
          
          JOB POSTING:
          ${JSON.stringify(job)}
          
          RULES:
          1. DO NOT invent experience. Only use facts from the candidate's profile.
          2. Language: Use the language of the job posting (usually German or English).
          3. Reorder skills to match job priorities.
          
          Return a JSON object exactly in this format:
          {
            "summary": "Tailored professional summary",
            "reorderedSkills": ["Skill A", "Skill B"],
            "tailoredBullets": ["Bullet 1", "Bullet 2", "Bullet 3", "Bullet 4", "Bullet 5"],
            "missingKeywords": ["Keyword 1", "Keyword 2"],
            "exaggerationWarnings": ["Warning 1"],
            "atsExportText": "Complete plain text CV optimized for ATS"
          }
        `;
      } else if (type === "interview_prep") {
        prompt = `
          You are an expert interview coach for high-stakes roles in the DACH region.
          Generate a comprehensive interview preparation pack for the candidate.
          
          CANDIDATE: ${JSON.stringify(profile)}
          JOB: ${JSON.stringify(job)}
          
          REQUIRED STRUCTURE (JSON):
          {
            "hrQuestions": [{"q": "Question", "advice": "Brief advice"}],
            "technicalQuestions": [{"q": "Question", "topic": "Topic"}],
            "roleSpecificQuestions": [{"q": "Question", "context": "Why they ask"}],
            "gapsAndChallenges": [{"gap": "Mismatch", "challenge": "Likely question", "suggestedDefense": "How to handle"}],
            "answerStructure": "Recommended structure (e.g. STAR+Plus)",
            "starExamples": [{"situation": "...", "task": "...", "action": "...", "result": "..."}],
            "salaryAdvice": "Context-aware DACH market advice",
            "followUpEmail": "Professional follow-up email template (German or English)"
          }
          
          STRICT RULES:
          1. STAR examples must ONLY use achievements found in the candidate's CV. Do NOT invent stories.
          2. Explicitly identify gaps where CV doesn't match Job Requirements.
          3. Match job language (German/English).
        `;
      } else if (type === "cover_letter") {
        prompt = `
          You are an expert DACH HR Specialist. Generate a formal German (Anschreiben - DIN 5008) or English Cover Letter and Recruiter Pitch for this job.
          
          CANDIDATE: ${JSON.stringify(profile)}
          JOB: ${JSON.stringify(job)}
          
          RETURN JSON FORMAT:
          {
            "subjectLine": "Bewerbung als [Title] - [Candidate Name]",
            "salutation": "Sehr geehrte Damen und Herren / Dear Hiring Team,",
            "openingHook": "High impact opening linking candidate experience to company goals",
            "coreValueParagraph": "Detailed paragraph bridging 2-3 key achievements from candidate profile to job requirements",
            "dachCultureFit": "Specific mention of DACH market alignment (e.g., German language level, local mobility, willingness to relocate)",
            "closingAndCallToAction": "Professional closing stating availability and salary expectation range",
            "fullLetterFormatted": "Complete copy-paste ready Anschreiben",
            "pitch60s": "A 60-second verbal pitch candidate can use in networking calls"
          }
        `;
      } else if (type === "salary_benchmark") {
        prompt = `
          You are a DACH Compensation & Benefits Specialist. Analyze salary benchmarks and tax breakdown for this role.
          
          CANDIDATE: ${JSON.stringify(profile)}
          JOB: ${JSON.stringify(job)}
          
          RETURN JSON FORMAT:
          {
            "country": "Austria / Germany / Switzerland",
            "estimatedGrossRangeYearly": "€60,000 - €75,000",
            "monthlyStructure": "14 salaries per year (AT) or 12-13 (DE/CH) with bonus info",
            "estimatedNetMonthly": "€2,800 - €3,400 after taxes/social security",
            "keyNegotiationPoints": ["Point 1: High demand skill X", "Point 2: Seniority alignment", "Point 3: Relocation/Remote allowance"],
            "negotiationScriptGerman": "Script in professional German for salary negotiation in interview",
            "negotiationScriptEnglish": "Script in English for salary negotiation"
          }
        `;
      } else if (type === "skill_gap") {
        prompt = `
          You are a DACH Tech Career Advisor. Identify skill gaps between candidate profile and job posting, and generate a 14-day micro-learning roadmap.
          
          CANDIDATE: ${JSON.stringify(profile)}
          JOB: ${JSON.stringify(job)}
          
          RETURN JSON FORMAT:
          {
            "overallMatchScore": 85,
            "missingRequiredSkills": ["Skill A", "Skill B"],
            "niceToHaveGaps": ["Gap 1"],
            "roadmapDays": [
              {"day": "Days 1-3", "focus": "Core concept focus", "action": "Watch X, build quick micro-project", "freeResource": "Official docs / Free learning link"},
              {"day": "Days 4-7", "focus": "Hands-on application", "action": "Implement feature Y", "freeResource": "GitHub repo template"},
              {"day": "Days 8-14", "focus": "Portfolio integration", "action": "Add key bullet point to CV with new project", "freeResource": "DACH cert recommendation"}
            ],
            "cvEnhancementTips": ["How to frame existing adjacent experience positively"]
          }
        `;
      } else if (type === "cold_outreach") {
        prompt = `
          You are a DACH Executive Headhunter. Write 2 personalized outreach messages for XING and LinkedIn recruiters for this role.
          
          CANDIDATE: ${JSON.stringify(profile)}
          JOB: ${JSON.stringify(job)}
          
          RETURN JSON FORMAT:
          {
            "xingMessageGerman": "Formal German message using 'Sie' addressing HR or Hiring Manager",
            "linkedInMessageEnglish": "Direct, engaging LinkedIn InMail or connection request note",
            "followUpMessage": "Polite follow-up message if no response after 5 days",
            "keyHooksUsed": ["Hook 1", "Hook 2"]
          }
        `;
      } else if (type === "visa_guide") {
        prompt = `
          You are a DACH Immigration and Relocation Consultant. Provide visa and relocation analysis for candidate's target country.
          
          CANDIDATE: ${JSON.stringify(profile)}
          JOB: ${JSON.stringify(job)}
          
          RETURN JSON FORMAT:
          {
            "targetCountry": "Austria / Germany / Switzerland",
            "visaCategory": "Rot-Weiß-Rot Karte (AT) / EU Blue Card (DE) / Chancenkarte (DE) / Work Permit (CH)",
            "eligibilityStatus": "High / Medium / Requires Degree Verification",
            "estimatedPointsScore": "e.g., 75/100 points based on qualification, age, language, experience",
            "requiredDocuments": ["University Degree / Anabin", "German/English Certificate", "Proof of Salary Threshold"],
            "nextSteps": ["Step 1: Check Anabin database", "Step 2: Obtain job offer with minimum salary", "Step 3: Submit at embassy"],
            "localRegistrationAdvice": "Meldezettel, E-Card, Social Security & Tax ID setup guidance"
          }
        `;
      } else {
        prompt = `Generate general career advice for: ${JSON.stringify(job)}`;
      }

      const response = await ai.models.generateContent({
        model: "gemini-3.5-flash",
        contents: prompt
      });
      const text = response.text;
      
      const jsonMatch = text.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        return res.json(JSON.parse(jsonMatch[0]));
      }
      
      res.json({ content: text });
    } catch (error: any) {
      console.error("Artifact generation error:", error);
      res.status(500).json({ error: error.message });
    }
  });

  app.post("/api/fetch-live-jobs", async (req, res) => {
    const fetchId = Math.random().toString(36).substring(7);
    try {
      const { profile, userId, force } = req.body;
      if (!profile) return res.status(400).json({ error: "Profile required" });

      // 1. Get enabled sources from Firestore
      const allSources: any[] = await getCompanySources();
      const enabledSources = allSources.filter(s => s.enabled);

      console.log(`[Fetch ${fetchId}] Starting search for user ${userId || 'guest'}. Force: ${force || false}`);

      // 1.5 Cache Check: If user has recent matches (last 15 mins), return them immediately
      // Don't skip if force is true
      if (userId && userId !== "guest" && !force && fb) {
        try {
          const fifteenMinsAgo = new Date(Date.now() - 15 * 60 * 1000).toISOString();
          const recentMatches = await fb.collection("matches")
            .where("userId", "==", userId)
            .where("createdAt", ">", fifteenMinsAgo)
            .limit(1)
            .get();
          
          if (!recentMatches.empty) {
            console.log(`[Fetch ${fetchId}] Recent matches found for ${userId}. Skipping live scan.`);
            // Fetch existing matches and enrich with jobs
            const mSnap = await fb.collection("matches").where("userId", "==", userId).get();
            const userMatches = mSnap.docs.map((d: any) => d.data());
            const jobIds = userMatches.map((m: any) => m.jobId);
            
            if (jobIds.length > 0) {
               const jobsSnap = await fb.collection("jobs").where(admin.firestore.FieldPath.documentId(), "in", jobIds.slice(0, 30)).get();
               const jobs = jobsSnap.docs.map((d: any) => d.data());
               const enriched = jobs.map((j: any) => ({
                 ...j,
                 matchData: userMatches.find((m: any) => m.jobId === j.id)
               })).sort((a: any, b: any) => b.matchData.score - a.matchData.score);
               
               return res.json(enriched);
            }
          }
        } catch (cacheErr) {
          console.warn(`[Fetch ${fetchId}] Cache lookup skipped due to Firestore error:`, cacheErr);
        }
      }

      // 2. Fetch from enabled sources (parallel) - With individual timeouts
      const fetchWithTimeout = async (source: any) => {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 4000); // 4s speed timeout per source to keep response fast
        try {
          let jobs = [];
          if (source.atsType === "greenhouse") jobs = await fetchGreenhouseJobs(source.atsToken || source.name, controller.signal);
          else if (source.atsType === "lever") jobs = await fetchLeverJobs(source.atsToken || source.name, controller.signal);
          else if (source.atsType === "ashby") jobs = await fetchAshbyJobs(source.atsToken || source.name, controller.signal);
          else if (source.atsType === "structured_data") jobs = await fetchStructuredDataJobs(source.careerPageUrl, controller.signal);
          return jobs;
        } catch (e) {
          console.error(`[Fetch ${fetchId}] Error ${source.name}:`, e);
          return [];
        } finally {
          clearTimeout(timeout);
        }
      };

      const allAtsResults = await Promise.all(enabledSources.map(fetchWithTimeout));
      let combinedJobs = allAtsResults.flat();
      console.log(`[Fetch ${fetchId}] Finished ATS fetch. Found ${combinedJobs.length} jobs.`);

      // 3. AI Discovery (Only if needed and with strict limit/speed)
      if (combinedJobs.length < 5) {
        console.log(`[Fetch ${fetchId}] Triggering AI Discovery...`);
        const searchPrompt = `
          Find 5 open roles for ${profile.seniority} ${profile.preferredTitles?.[0] || 'Software Engineer'}. 
          Tech: ${profile.skills.slice(0,3).join(", ")}. 
          Location: ${profile.targetCityOrRemote || 'Vienna'}, ${profile.targetCountry || 'Austria'}.
          JSON ONLY: [{"externalId":"#","title":"","company":"","location":"","description":"","applyUrl":"","datePosted":"","applyLinkQuality":"direct_company_apply","remoteType":"hybrid"}]
        `;

        try {
          const response = await ai.models.generateContent({
            model: "gemini-3.5-flash",
            contents: [{ parts: [{ text: searchPrompt }] }],
            config: { 
              tools: [{ googleSearch: {} } as any],
              thinkingConfig: { thinkingLevel: "MINIMAL" } as any 
            }
          });

          const output = response.text;
          const jsonMatch = output.match(/\[[\s\S]*\]/);
          if (jsonMatch) {
            const discovered = JSON.parse(jsonMatch[0]).map((j: any) => normalizeJob(j, "Discovery", "direct_page"));
            combinedJobs = [...combinedJobs, ...discovered];
            console.log(`[Fetch ${fetchId}] AI Discovery added ${discovered.length} jobs.`);
          }
        } catch (e) {
          console.error(`[Fetch ${fetchId}] Discovery search failed:`, e);
        }
      }

      // 4. Heuristic Deduplication
      const uniqueJobs = deduplicateJobs(combinedJobs);

      // 5. Final Filtering & Persistence
      let settings = { autoPublishMatches: false };
      if (fb) {
        try {
          const sRef = fb.collection("settings").doc("global");
          const sSnap = await sRef.get();
          if (sSnap.exists) {
            settings = sSnap.data() as any;
          }
        } catch (sErr) {
          console.warn(`[Fetch ${fetchId}] Settings read failed:`, sErr);
        }
      }

      const matches = uniqueJobs.slice(0, 40).map(job => {
        const matchResult = scoreJobMatch(profile, job);
        return {
          ...job,
          matchData: {
            ...matchResult,
            userId: userId || "guest",
            status: "new",
            curationStatus: (settings.autoPublishMatches || matchResult.score > 90) ? "approved" : "pending",
            createdAt: new Date().toISOString()
          }
        };
      }).sort((a, b) => b.matchData.score - a.matchData.score);

      // Persistence - Batch in chunks of 50
      if (userId && userId !== "guest" && fb) {
        try {
          console.log(`[Fetch ${fetchId}] Saving matches for ${userId}...`);
          const batch = fb.batch();
          for (const m of matches.slice(0, 20)) { // Limit initial persistence to keep response fast
            const jobRef = fb.collection("jobs").doc(m.id);
            batch.set(jobRef, { ...m, matchData: null }, { merge: true });
            const matchRef = fb.collection("matches").doc(`${userId}_${m.id}`);
            batch.set(matchRef, { ...m.matchData, jobId: m.id, userId }, { merge: true });
          }
          await batch.commit();
        } catch (saveErr) {
          console.warn(`[Fetch ${fetchId}] Saving matches failed:`, saveErr);
        }
      }

      res.json(matches);
    } catch (error: any) {
      console.error(`[Fetch ${fetchId}] Fatal error:`, error);
      res.status(500).json({ error: error.message });
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
