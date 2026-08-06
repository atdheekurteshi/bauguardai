import { normalizeJob } from "./normalizeJob";

export async function fetchGreenhouseJobs(boardToken: string, signal?: AbortSignal) {
  try {
    const response = await fetch(`https://boards-api.greenhouse.io/v1/boards/${boardToken}/jobs?content=true`, { signal });
    const data = await response.json();
    
    if (!data.jobs) return [];

    return data.jobs.map((job: any) => normalizeJob({
      id: job.id,
      company: boardToken, // Often companies use their name as token
      title: job.title,
      location: job.location?.name,
      description: job.content,
      applyUrl: job.absolute_url,
      datePosted: job.updated_at,
      applyLinkQuality: "direct_company_apply"
    }, boardToken, "greenhouse"));
  } catch (error) {
    console.error(`Error fetching Greenhouse jobs for ${boardToken}:`, error);
    return [];
  }
}
