import type { RequestHandler } from 'express';
import { validateAnalysisInput } from './validateAnalysisInput';

// Shared by the production route and offline HTTP integration tests.
export const validateAnalysisRequest: RequestHandler = (req, res, next) => {
  const error = validateAnalysisInput(req.body);
  if (error) {
    res.status(400).json({ error });
    return;
  }
  next();
};
