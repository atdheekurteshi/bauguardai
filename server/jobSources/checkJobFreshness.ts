export async function checkJobFreshness(url: string, validThrough?: string): Promise<"active" | "expired" | "unknown"> {
  // 1. Check validThrough if provided
  if (validThrough) {
    const validDate = new Date(validThrough);
    if (!isNaN(validDate.getTime()) && validDate.getTime() < Date.now()) {
      return "expired";
    }
  }

  if (!url) return "unknown";

  // 2. Perform a safe HEAD request with low timeout
  try {
    const controller = new AbortController();
    const id = setTimeout(() => controller.abort(), 3000);

    const response = await fetch(url, {
      method: "HEAD",
      signal: controller.signal,
      headers: {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36"
      }
    });

    clearTimeout(id);

    if (response.status === 404 || response.status === 410) {
      return "expired";
    }
    return "active";
  } catch (error) {
    // If link check fails because of CORS, rate limits or external restrictions, mark status as unknown
    return "unknown";
  }
}
