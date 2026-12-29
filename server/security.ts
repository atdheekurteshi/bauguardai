import type {ErrorRequestHandler, RequestHandler} from 'express';
import {rateLimit} from 'express-rate-limit';
import helmet from 'helmet';

/** Production only: Vite's development client needs inline scripts and a websocket. */
export function securityHeaders(env: Record<string, string | undefined>): RequestHandler {
  if (env.NODE_ENV !== 'production') return helmet({contentSecurityPolicy: false, strictTransportSecurity: false});
  const emulator = env.FIREBASE_AUTH_EMULATOR_HOST;
  return helmet({
    contentSecurityPolicy: {
      useDefaults: false,
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'"],
        // The report brings its print rules in an inline style element.
        styleSrc: ["'self'", "'unsafe-inline'"],
        imgSrc: ["'self'", 'data:', 'blob:'],
        fontSrc: ["'self'", 'data:'],
        connectSrc: ["'self'", 'https://identitytoolkit.googleapis.com', 'https://securetoken.googleapis.com', ...(emulator ? [`http://${emulator}`] : [])],
        objectSrc: ["'none'"],
        baseUri: ["'self'"],
        formAction: ["'self'"],
        frameAncestors: ["'none'"],
      },
    },
    referrerPolicy: {policy: 'strict-origin-when-cross-origin'},
  });
}

/** Coarse per-address brake in front of sign-in checks. The durable daily limits are separate. */
export const requestBrake = (): RequestHandler => rateLimit({
  windowMs: 60_000, limit: 120, standardHeaders: 'draft-8', legacyHeaders: false,
  message: {code: 'TOO_MANY_REQUESTS', error: 'Zu viele Anfragen. Bitte kurz warten und erneut versuchen.'},
});

/** Answer malformed or oversized bodies with JSON and no internal detail. */
export const requestErrors: ErrorRequestHandler = (error, _req, res, next) => {
  if (res.headersSent) return next(error);
  const status = error?.status === 413 ? 413 : error?.status >= 400 && error?.status < 500 ? 400 : 500;
  if (status === 500) console.error(JSON.stringify({severity: 'ERROR', message: 'request_failed', error: error?.name}));
  res.status(status).json(status === 413
    ? {code: 'TOO_LARGE', error: 'Die Anfrage ist zu groß.'}
    : status === 400 ? {code: 'INVALID_INPUT', error: 'Ungültige Anfrage.'} : {code: 'SERVER_ERROR', error: 'Interner Fehler. Bitte später erneut versuchen.'});
};
