import type {Response} from 'express';
/** The caller sees one neutral answer. Operators get the provider status, never document content. */
export function providerFailure(res: Response, error?: unknown) {
  const detail = error as {name?: string; status?: number} | undefined;
  if (error && process.env.NODE_ENV !== 'test') {
    console.error(JSON.stringify({severity: 'ERROR', message: 'ai_provider_failed', route: res.req?.originalUrl, error: detail?.name, status: detail?.status}));
  }
  return res.status(503).json({code:'AI_UNAVAILABLE',error:'Der KI-Dienst ist derzeit nicht verfügbar. Es wurde kein neues Ergebnis erstellt. Bitte später erneut versuchen.'});
}
