import { JobPosting } from "../../src/types";
import crypto from "crypto";

export function normalizeJob(raw: any, source: string, sourceType: string): JobPosting {
  // Use a stable hash of the applyUrl if no externalId is provided to avoid duplicate entries with different IDs
  const idHash = raw.id 
    ? `${source}_${raw.id}` 
    : crypto.createHash('md5').update(raw.applyUrl || raw.title + raw.company).digest('hex');

  return {
    id: idHash,
    source: source,
    sourceType: sourceType as any,
    externalId: raw.id?.toString() || "",
    company: raw.company || "Unknown Company",
    title: raw.title || "Untitled Position",
    location: raw.location || "Remote",
    country: raw.country || "DACH",
    remoteType: raw.remoteType || "hybrid",
    employmentType: raw.employmentType || "full-time",
    salaryText: raw.salaryText || "",
    datePosted: raw.datePosted || new Date().toISOString(),
    validThrough: raw.validThrough || "",
    description: raw.description || "",
    requirements: raw.requirements || [],
    applyUrl: raw.applyUrl || "",
    canonicalUrl: raw.canonicalUrl || raw.applyUrl || "",
    sourceUrl: raw.sourceUrl || "",
    applyLinkQuality: raw.applyLinkQuality || "direct_company_apply",
    fetchedAt: new Date().toISOString(),
    status: "active",
    curationStatus: "pending",
    sourceTrustLevel: raw.sourceTrustLevel || "medium"
  };
}
