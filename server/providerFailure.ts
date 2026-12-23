import type {Response} from 'express';
export function providerFailure(res: Response) {
  return res.status(503).json({code:'AI_UNAVAILABLE',error:'Der KI-Dienst ist derzeit nicht verfügbar. Es wurde kein neues Ergebnis erstellt. Bitte später erneut versuchen.'});
}
