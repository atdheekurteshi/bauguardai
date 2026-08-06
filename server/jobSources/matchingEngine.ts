import { UserProfile, JobPosting, JobMatch } from "../../src/types";

function extractMaxSalary(salaryStr: string): number | null {
  if (!salaryStr) return null;
  // Strip out dots, commas, spaces and non-digits except numbers
  const clean = salaryStr.replace(/[\.,\s]/g, "");
  const matches = clean.match(/\d+/g);
  if (!matches) return null;
  const nums = matches.map(Number);
  return Math.max(...nums);
}

export function scoreJobMatch(profile: UserProfile, job: JobPosting): JobMatch {
  const reasons: string[] = [];
  const risks: string[] = [];
  
  // 1. Hard Rejection Rules

  // Rule 1: Wrong Country
  if (profile.targetCountry && job.country && job.country.toLowerCase() !== "dach" && job.country.toLowerCase() !== profile.targetCountry.toLowerCase()) {
    return {
      userId: profile.userId,
      jobId: job.id,
      score: 0,
      explanation: `Hard Reject: Country mismatch. Targeted ${profile.targetCountry} but job is in ${job.country}.`,
      breakdown: { skills: 0, title: 0, seniority: 0, location: 0, language: 0, salary: 0, freshness: 0 },
      reasons: [],
      risks: ["Target country mismatch"],
      recommendedAction: "skip",
      status: "new",
      curationStatus: "rejected",
      createdAt: new Date().toISOString()
    } as any;
  }

  // Rule 2: Excluded Company
  if (profile.companiesToExclude?.some(c => job.company.toLowerCase().includes(c.toLowerCase().trim()))) {
    return {
      userId: profile.userId,
      jobId: job.id,
      score: 0,
      explanation: `Hard Reject: Excluded company (${job.company}).`,
      breakdown: { skills: 0, title: 0, seniority: 0, location: 0, language: 0, salary: 0, freshness: 0 },
      reasons: [],
      risks: ["Excluded/blacklisted company"],
      recommendedAction: "skip",
      status: "new",
      curationStatus: "rejected",
      createdAt: new Date().toISOString()
    } as any;
  }

  // Rule 3: Expired Job
  if (job.status === "expired") {
    return {
      userId: profile.userId,
      jobId: job.id,
      score: 0,
      explanation: "Hard Reject: Job post has expired.",
      breakdown: { skills: 0, title: 0, seniority: 0, location: 0, language: 0, salary: 0, freshness: 0 },
      reasons: [],
      risks: ["Expired job listing"],
      recommendedAction: "skip",
      status: "new",
      curationStatus: "rejected",
      createdAt: new Date().toISOString()
    } as any;
  }

  // Rule 4: Employment Type Mismatch (e.g., candidate wants full-time but job is and says only part-time or freelance/intern)
  const isPartTimeJob = /part-time|teilzeit|working student|werkstudent|praktik/i.test(job.employmentType || "" + job.title + " " + job.description);
  const isFreelanceJob = /freelance|contract|contractor|freiberufl/i.test(job.employmentType || "" + job.title + " " + job.description);
  if (profile.employmentType === "full-time" && (isPartTimeJob || isFreelanceJob) && !job.title.toLowerCase().includes("full-time") && !job.title.toLowerCase().includes("vollzeit")) {
    return {
      userId: profile.userId,
      jobId: job.id,
      score: 0,
      explanation: "Hard Reject: Employment type mismatch (Job appears to be part-time, internship or contracting).",
      breakdown: { skills: 0, title: 0, seniority: 0, location: 0, language: 0, salary: 0, freshness: 0 },
      reasons: [],
      risks: ["Employment type mismatch"],
      recommendedAction: "skip",
      status: "new",
      curationStatus: "rejected",
      createdAt: new Date().toISOString()
    } as any;
  }

  const jobText = (job.title + " " + job.description).toLowerCase();

  // Rule 5: Required Language Missing
  const requiresGerman = /deutsch|german/i.test(job.title + " " + job.description) ||
                         /der|die|das|und|ist|ich|wir|mit|für|von/i.test(job.description || "");
  const candidateSpeaksGerman = (profile.languages || []).some(l => /german|deutsch/i.test(l));
  if (requiresGerman && !candidateSpeaksGerman) {
    return {
      userId: profile.userId,
      jobId: job.id,
      score: 0,
      explanation: "Hard Reject: German skills required for this job but not found in profile.",
      breakdown: { skills: 0, title: 0, seniority: 0, location: 0, language: 0, salary: 0, freshness: 0 },
      reasons: [],
      risks: ["Required language (German) missing in candidate profile"],
      recommendedAction: "skip",
      status: "new",
      curationStatus: "rejected",
      createdAt: new Date().toISOString()
    } as any;
  }

  // Rule 6: Salary below user minimum
  const maxJobSalary = extractMaxSalary(job.salaryText || "");
  if (profile.minSalary && maxJobSalary && maxJobSalary < profile.minSalary && maxJobSalary > 1000) { // Keep > 1000 to avoid false positive hourly rates
    return {
      userId: profile.userId,
      jobId: job.id,
      score: 0,
      explanation: `Hard Reject: Extracted salary (€${maxJobSalary}) is below minimum requirement (€${profile.minSalary}).`,
      breakdown: { skills: 0, title: 0, seniority: 0, location: 0, language: 0, salary: 0, freshness: 0 },
      reasons: [],
      risks: ["Salary falls below user-configured limit"],
      recommendedAction: "skip",
      status: "new",
      curationStatus: "rejected",
      createdAt: new Date().toISOString()
    } as any;
  }

  // Rule 7: Seniority clearly too high
  const seniorityLevels = ["junior", "mid", "senior", "lead", "executive"];
  const candidateSeniorityIndex = seniorityLevels.indexOf((profile.seniority || "mid").toLowerCase());
  
  const isLeadRole = /lead|principal|director|head|vp|chief/i.test(job.title);
  const isSeniorRole = /senior/i.test(job.title) && !isLeadRole;
  const isJuniorRole = /junior|entry/i.test(job.title);
  
  let jobSeniorityIndex = 1; // mid default
  if (isJuniorRole) jobSeniorityIndex = 0;
  else if (isLeadRole) jobSeniorityIndex = 3;
  else if (isSeniorRole) jobSeniorityIndex = 2;
  
  if (candidateSeniorityIndex !== -1 && jobSeniorityIndex > candidateSeniorityIndex + 1) {
    return {
      userId: profile.userId,
      jobId: job.id,
      score: 0,
      explanation: `Hard Reject: Seniority required (${seniorityLevels[jobSeniorityIndex]}) is higher than candidate seniority (${profile.seniority}).`,
      breakdown: { skills: 0, title: 0, seniority: 0, location: 0, language: 0, salary: 0, freshness: 0 },
      reasons: [],
      risks: ["Seniority required is too high"],
      recommendedAction: "skip",
      status: "new",
      curationStatus: "rejected",
      createdAt: new Date().toISOString()
    } as any;
  }

  // Rule 8: Must-have skill missing from job title
  const titleSkills = ["react", "vue", "angular", "node", "python", "java", "rust", "go", "golang", "c#", "c++", "ruby", "rails", "php", "typescript", "javascript", "swift", "kotlin", "ios", "android", "aws", "kubernetes", "docker"];
  const missingMustHaveSkill = titleSkills.find(s => 
    new RegExp(`\\b${s}\\b`, 'i').test(job.title) && 
    !(profile.skills || []).some(ps => ps.toLowerCase().includes(s))
  );
  if (missingMustHaveSkill) {
    return {
      userId: profile.userId,
      jobId: job.id,
      score: 0,
      explanation: `Hard Reject: Missing must-have skill "${missingMustHaveSkill}" keyword found in job title.`,
      breakdown: { skills: 0, title: 0, seniority: 0, location: 0, language: 0, salary: 0, freshness: 0 },
      reasons: [],
      risks: ["Core required title skill missing"],
      recommendedAction: "skip",
      status: "new",
      curationStatus: "rejected",
      createdAt: new Date().toISOString()
    } as any;
  }

  // 2. SCORING WEIGHTS CALCULATION
  const profileSkills = profile.skills || [];
  const matchedSkills = profileSkills.filter(s => jobText.includes(s.toLowerCase()));
  const skillsWeight = profileSkills.length > 0 ? (matchedSkills.length / profileSkills.length) * 35 : 0;
  if (matchedSkills.length > 0) {
    reasons.push(`Core skills matched: ${matchedSkills.slice(0, 3).join(", ")}`);
  } else {
    risks.push(`No exact skill matches found from your parsed list`);
  }

  // Title Weight (20%)
  let titleWeight = 0;
  if ((profile.preferredTitles || []).some(t => job.title.toLowerCase().includes(t.toLowerCase()))) {
    titleWeight = 20;
    reasons.push("Perfect match for one of your targeted role titles");
  } else if ((profile.preferredTitles || []).some(t => jobText.includes(t.toLowerCase()))) {
    titleWeight = 10;
    reasons.push("Role description aligns closely with interests");
  } else {
    risks.push("Job title is outside of your preferred titles list");
  }

  // Seniority Match Weight (15%)
  let seniorityWeight = 0;
  if (candidateSeniorityIndex !== -1) {
    const diff = Math.abs(jobSeniorityIndex - candidateSeniorityIndex);
    if (diff === 0) {
      seniorityWeight = 15;
      reasons.push(`Good match for your ${profile.seniority} level experience`);
    } else {
      seniorityWeight = 5;
      risks.push(`Seniority mismatch: Job asks for different experience depth`);
    }
  }

  // Location / Remote Work Mode match (10%)
  let locationWeight = 0;
  const isRemotePreferred = profile.workModePreference === "remote";
  const isJobRemote = job.remoteType === "remote";
  
  if (isRemotePreferred && isJobRemote) {
    locationWeight = 10;
    reasons.push("Offers full remote flexibility as preferred");
  } else if (!isRemotePreferred && profile.targetCityOrRemote && job.location.toLowerCase().includes(profile.targetCityOrRemote.toLowerCase())) {
    locationWeight = 10;
    reasons.push(`Located directly in your target city: ${profile.targetCityOrRemote}`);
  } else if (profile.workModePreference === "any" || !profile.workModePreference) {
    locationWeight = 10;
    reasons.push("Matches work mode availability setup");
  } else {
    locationWeight = 3;
    risks.push(`Workplace setup (${job.remoteType}) might require on-site presence`);
  }

  // Language Weight (10%)
  let languageWeight = 10;
  if (requiresGerman && candidateSpeaksGerman) {
    reasons.push("Meets required German language fluency criteria");
  } else if (!requiresGerman) {
    reasons.push("No explicit non-fluent language barriers found");
  }

  // Salary Weight (5%)
  let salaryWeight = 5;
  if (profile.minSalary && maxJobSalary && maxJobSalary < profile.minSalary * 1.1) {
    salaryWeight = 2;
    risks.push("Salary is close to your absolute minimum expectation limit");
  }

  // Freshness (5%)
  let freshnessWeight = 5;
  const daysOld = (Date.now() - new Date(job.datePosted).getTime()) / (1000 * 60 * 60 * 24);
  if (daysOld > 14) {
    freshnessWeight = 2;
    risks.push("Listing was posted over 14 days ago");
  } else {
    reasons.push("Fresh posting, loaded in the last two weeks");
  }

  const finalScore = Math.min(Math.round(skillsWeight + titleWeight + seniorityWeight + locationWeight + languageWeight + salaryWeight + freshnessWeight), 100);

  const breakdown = {
    skills: Math.round(skillsWeight),
    title: Math.round(titleWeight),
    seniority: Math.round(seniorityWeight),
    location: Math.round(locationWeight),
    language: Math.round(languageWeight),
    salary: Math.round(salaryWeight),
    freshness: Math.round(freshnessWeight)
  };

  return {
    userId: profile.userId,
    jobId: job.id,
    score: finalScore,
    explanation: reasons.slice(0, 3).join(". "),
    breakdown,
    reasons: reasons.slice(0, 3),
    risks: risks.slice(0, 3),
    recommendedAction: finalScore >= 80 ? "apply now" : finalScore >= 60 ? "maybe apply" : "skip",
    status: "new",
    curationStatus: "pending",
    createdAt: new Date().toISOString()
  } as any;
}
