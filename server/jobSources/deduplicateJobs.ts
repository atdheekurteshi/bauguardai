import { JobPosting } from "../../src/types";

export function deduplicateJobs(jobs: JobPosting[]): JobPosting[] {
  const uniqueJobs = new Map<string, JobPosting>();

  // Sort by source quality to prefer higher quality apply links
  const qualityMap = {
    "direct_company_apply": 5,
    "structured_data_apply": 4,
    "company_job_page": 3,
    "board_fallback": 2,
    "unknown": 0
  };

  const sortedJobs = [...jobs].sort((a, b) => 
    (qualityMap[b.applyLinkQuality] || 0) - (qualityMap[a.applyLinkQuality] || 0)
  );

  for (const job of sortedJobs) {
    // Generate a deduplication key using company, title, and location city
    const company = job.company.toLowerCase().trim();
    const title = job.title.toLowerCase().replace(/[\(\)\[\]]/g, '').trim();
    const city = job.location.split(',')[0].toLowerCase().trim();
    
    const key = `${company}|${title}|${city}`;

    if (!uniqueJobs.has(key)) {
      uniqueJobs.set(key, job);
    } else {
       // We already have a version of this job.
       // Because we sorted by quality, the existing one is better or equal.
       // We can just skip this one.
    }
  }

  return Array.from(uniqueJobs.values());
}
