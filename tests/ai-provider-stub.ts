// Local test substitute only. No network or provider SDK import.
export const Type = {OBJECT:'object',STRING:'string',NUMBER:'number',ARRAY:'array',BOOLEAN:'boolean'};
export class GoogleGenAI {
  constructor(_options: unknown) {}
  models = {generateContent: async () => {
    const state = globalThis as any;
    state.__bauProviderCalls = (state.__bauProviderCalls ?? 0) + 1;
    if (state.__bauProviderMode === 'error') throw new Error('sensitive-provider-detail-fixture');
    return {text: state.__bauProviderMode === 'malformed' ? '{invalid' : JSON.stringify(state.__bauProviderResult)};
  }};
}
