import {report} from '../fixtures/report.mjs';
// Stands in for the paid provider in the account test server. No network.
export const Type = {OBJECT: 'object', STRING: 'string', NUMBER: 'number', ARRAY: 'array', BOOLEAN: 'boolean'};
export class GoogleGenAI {
  constructor(_options: unknown) {}
  models = {generateContent: async () => ({text: JSON.stringify(report), candidates: [{finishReason: 'STOP'}]})};
}
