import { normalizeJob } from "./normalizeJob";

export async function fetchAshbyJobs(organizationId: string, signal?: AbortSignal) {
  try {
    const response = await fetch(`https://api.ashbyhq.com/posting-api/job-board/${organizationId}`, { signal });
    const data = await response.json();
    
    if (!data.jobs) return [];

    return data.jobs.map((job: any) => normalizeJob({
      id: job.id,
      company: organizationId,
      title: job.title,
      location: job.location,
      description: job.jobDescriptionHtml,
      applyUrl: job.jobBoardUrl,
      datePosted: job.publishedAt,
      applyLinkQuality: "direct_company_apply"
    }, organizationId, "ashby"));
  } catch (error) {
    console.error(`Error fetching Ashby jobs for ${organizationId}:`, error);
    return [];
  }
}
