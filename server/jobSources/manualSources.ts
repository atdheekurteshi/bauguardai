import { normalizeJob } from "./normalizeJob";
import { JobPosting } from "../../src/types";

export async function processManualJobUrl(url: string, company: string): Promise<JobPosting> {
  // Simplest case: just create a shell from URL
  return normalizeJob({
    externalId: Buffer.from(url).toString('base64').slice(0, 32),
    company: company,
    title: "Review URL for Title",
    location: "See URL",
    description: "Manual entry placeholder.",
    applyUrl: url,
    applyLinkQuality: "company_job_page",
    sourceTrustLevel: "medium"
  }, "Manual", "manual");
}
