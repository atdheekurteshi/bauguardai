export interface UserProfile {
  userId: string;
  fullName: string;
  email: string;
  seniority: "junior" | "mid" | "senior" | "lead" | "executive";
  skills: string[];
  languages: string[];
  locationPreference?: string;
  salaryExpectation?: string;
  targetCountry?: string;
  targetCityOrRemote?: string;
  willingToRelocate?: boolean;
  preferredTitles?: string[];
  rolesToAvoid?: string[];
  minSalary?: number;
  employmentType?: "full-time" | "part-time" | "freelance" | "internship";
  workModePreference?: "remote" | "hybrid" | "on-site" | "any";
  industriesPreferred?: string[];
  companiesToExclude?: string[];
  visaStatus?: string;
  noticePeriod?: string;
  experience: {
    title: string;
    company: string;
    startDate: string;
    endDate: string;
    description: string;
  }[];
  privacySettings: {
    cvProcessingConsent: boolean;
    emailAlertsConsent: boolean;
    dataRetentionDays: number;
    gdprAcceptedAt: string;
    supportAccessGranted: boolean;
  };
  parsingConfidence?: number;
  hasFetchedJobs?: boolean;
  updatedAt: string;
}

export interface JobPosting {
  id: string;
  source: string;
  sourceType: "ats" | "direct_page" | "manual";
  externalId?: string;
  company: string;
  title: string;
  location: string;
  country?: string;
  remoteType?: "remote" | "hybrid" | "on-site" | "unknown";
  employmentType?: string;
  salaryText?: string;
  datePosted: string;
  validThrough?: string;
  description: string;
  requirements?: string[];
  applyUrl: string;
  canonicalUrl?: string;
  sourceUrl?: string;
  applyLinkQuality: "direct_company_apply" | "company_job_page" | "structured_data_apply" | "board_fallback" | "unknown";
  fetchedAt: string;
  status: "active" | "expired" | "unknown";
  curationStatus?: "pending" | "approved" | "rejected";
  isDuplicate?: boolean;
  brokenLinkReported?: boolean;
  sourceTrustLevel: "high" | "medium" | "low";
}

export interface MatchBreakdown {
  skills: number;
  seniority: number;
  domain: number;
  location: number;
  language: number;
  salary: number;
  recency: number;
  requirements: number;
}

export interface JobMatch {
  id: string;
  userId: string;
  jobId: string;
  score: number;
  manualScore?: number;
  explanation: string;
  breakdown: MatchBreakdown;
  reasons: string[];
  risks: string[];
  recommendedAction: "apply now" | "maybe apply" | "skip";
  status: "new" | "saved" | "applied" | "follow_up_needed" | "interview_scheduled" | "rejected" | "offer" | "archived" | "dismissed" | "skipped";
  appliedAt?: string;
  cvVersionUsed?: string;
  coverLetterUsed?: string;
  followUpDate?: string;
  interviewDate?: string;
  outcome?: string;
  notes?: string;
  adminNote?: string;
  curationStatus?: "pending" | "approved" | "rejected";
  createdAt: string;
}

export interface AppSettings {
  autoPublishMatches: boolean;
  betaMode: boolean;
  updatedAt: string;
}

export interface SystemFeedback {
  id: string;
  userId: string;
  jobId?: string;
  category: "broken_link" | "bad_match" | "duplicate" | "other";
  comment: string;
  createdAt: string;
}

export interface AnalyticsEvent {
  id: string;
  userId: string;
  type: "cv_upload" | "jobs_generated" | "job_saved" | "job_applied" | "apply_link_clicked" | "cv_tailoring_clicked" | "interview_prep_clicked" | "payment_attempt" | "payment_success" | "refund_requested" | "feedback_submitted";
  metadata?: any;
  createdAt: string;
}

export interface BetaFeedback {
  id: string;
  userId: string;
  relevantRatio: string; // e.g. "most", "some", "none"
  linksReal: boolean;
  applyCount: number;
  wouldPay: boolean;
  targetPrice: string;
  missingFeatures: string;
  createdAt: string;
}

export interface Artifact {
  id: string;
  userId: string;
  jobId: string;
  type: "cv_tailored" | "interview_prep";
  content: string;
}

export interface CompanySource {
  id: string;
  name: string;
  country: string;
  industry: string;
  careerPageUrl: string;
  atsType: "greenhouse" | "lever" | "ashby" | "structured_data" | "manual";
  atsToken?: string;
  enabled: boolean;
  lastFetchedAt?: string;
  notes?: string;
}
