/** Everything the browser may know. Never add a secret here. The Firebase web key is public by design. */
export function publicConfig(env: Record<string, string | undefined>) {
  const value = (name: string) => env[name]?.trim() || undefined;
  const projectId = value('FIREBASE_PROJECT_ID'), apiKey = value('FIREBASE_WEB_API_KEY');
  return {
    auth: projectId && apiKey ? {
      projectId, apiKey,
      authDomain: value('FIREBASE_AUTH_DOMAIN') ?? `${projectId}.firebaseapp.com`,
      emulatorHost: value('FIREBASE_AUTH_EMULATOR_HOST'),
    } : null,
    operator: {
      name: value('OPERATOR_NAME'),
      address: value('OPERATOR_ADDRESS'),
      email: value('OPERATOR_EMAIL'),
      phone: value('OPERATOR_PHONE'),
      business: value('OPERATOR_BUSINESS'),
      managers: value('OPERATOR_MANAGERS'),
      register: value('OPERATOR_REGISTER'),
      vatId: value('OPERATOR_VAT_ID'),
      authority: value('OPERATOR_AUTHORITY'),
    },
  };
}
export type PublicConfig = ReturnType<typeof publicConfig>;

const REQUIRED = [
  'GEMINI_API_KEY', 'BAUGUARD_AI_USER_DAILY_LIMIT', 'BAUGUARD_AI_GLOBAL_DAILY_LIMIT',
  'FIREBASE_PROJECT_ID', 'FIREBASE_WEB_API_KEY',
  'OPERATOR_NAME', 'OPERATOR_ADDRESS', 'OPERATOR_EMAIL', 'OPERATOR_BUSINESS',
];

/** Settings that still stop a real launch, by name only so the list is safe to log. */
export function missingForLaunch(env: Record<string, string | undefined>): string[] {
  const missing = REQUIRED.filter(name => !env[name]?.trim());
  if (env.BAUGUARD_AI_ENABLED !== 'true') missing.unshift('BAUGUARD_AI_ENABLED=true');
  return missing;
}
