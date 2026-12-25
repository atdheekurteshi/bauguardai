import type {RequestHandler} from 'express';

type Limits = Record<string, number>;
const optionalText = (body: Record<string, unknown>, limits: Limits) =>
  Object.entries(limits).every(([key, max]) => body[key] === undefined || body[key] === null || (typeof body[key] === 'string' && (body[key] as string).length <= max));
const validHistory = (value: unknown) => Array.isArray(value) && value.length > 0 && value.length <= 50 && value.every(entry =>
  entry && typeof entry === 'object' && typeof entry.role === 'string' && typeof entry.text === 'string' && entry.text.trim() && entry.text.length <= 10_000);

function check(limits: Limits, extra: (body: Record<string, unknown>) => boolean = () => true): RequestHandler {
  return (req, res, next) => {
    const body = req.body;
    if (!body || typeof body !== 'object' || Array.isArray(body) || !optionalText(body, limits) || !extra(body)) {
      res.status(400).json({code: 'INVALID_INPUT', error: 'Ungültige oder zu lange Eingabe.'});
      return;
    }
    next();
  };
}

/** Bounds everything that ends up in a paid provider prompt. */
export const validateChat = check({customText: 200_000, companyType: 500, viennaDistrict: 500}, body => validHistory(body.history));
export const validateClause = check({clauseText: 20_000, targetNorm: 500, companyType: 500});
export const validatePricing = check({positionName: 1_000, viennaDistrict: 500, companyType: 500});
export const validateLetter = check({letterType: 500, context: 200_000, documentName: 500, companyName: 500, viennaDistrict: 500});
