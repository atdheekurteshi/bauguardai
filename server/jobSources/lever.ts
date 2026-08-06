import { normalizeJob } from "./normalizeJob";

export async function fetchLeverJobs(companyId: string, signal?: AbortSignal) {
  try {
    const response = await fetch(`https://api.lever.co/v0/postings/${companyId}?mode=json`, { signal });
    const data = await response.json();
    
    if (!Array.isArray(data)) return [];

    return data.map((job: any) => normalizeJob({
      id: job.id,
      company: companyId,
      title: job.text,
      location: job.categories?.location,
      description: job.description + " " + (job.lists?.map((l: any) => l.text + ": " + l.content).join(" ") || ""),
      applyUrl: job.applyUrl,
      datePosted: new Date(job.createdAt).toISOString(),
      applyLinkQuality: "direct_company_apply"
    }, companyId, "lever"));
  } catch (error) {
    console.error(`Error fetching Lever jobs for ${companyId}:`, error);
    return [];
  }
}
