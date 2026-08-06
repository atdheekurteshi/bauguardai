import { normalizeJob } from "./normalizeJob";

export async function fetchStructuredDataJobs(url: string, signal?: AbortSignal) {
  try {
    // In a real production environment, we would use a headless browser or a specialized parser
    // For this prototype, we'll simulate the extraction which identifies JobPosting schema
    const response = await fetch(url, { signal });
    const html = await response.text();
    
    // Simple regex to find JSON-LD scripts (simplified for the AI model's context)
    const jsonLdMatch = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g);
    const jobs: any[] = [];

    if (jsonLdMatch) {
      jsonLdMatch.forEach(match => {
        try {
          const content = match.replace(/<script type="application\/ld\+json">|<\/script>/g, '');
          const data = JSON.parse(content);
          
          const processItem = (item: any) => {
             if (item["@type"] === "JobPosting") {
                jobs.push(normalizeJob({
                  id: item.identifier?.value || item.url,
                  company: item.hiringOrganization?.name || "Target Company",
                  title: item.title,
                  location: item.jobLocation?.address?.addressLocality,
                  description: item.description,
                  applyUrl: item.url || url,
                  datePosted: item.datePosted,
                  applyLinkQuality: "structured_data_apply"
                }, "StructuredData", "structured_data"));
             }
          };

          if (Array.isArray(data)) {
            data.forEach(processItem);
          } else {
            processItem(data);
          }
        } catch (e) {
          // Skip invalid JSON
        }
      });
    }

    return jobs;
  } catch (error) {
    console.error(`Error fetching structured data from ${url}:`, error);
    return [];
  }
}
