// Only known codes get a specific text. Server-provided wording is never shown.
const messages: Record<string, string> = {
  SIGN_IN_REQUIRED: 'Deine Anmeldung ist abgelaufen. Bitte melde dich ab und wieder an. Deine Eingabe bleibt bis dahin erhalten.',
  USAGE_LIMIT: 'Das tägliche KI-Limit ist erreicht. Deine Eingabe bleibt erhalten. Bitte morgen erneut versuchen.',
  TOO_MANY_REQUESTS: 'Zu viele Anfragen in kurzer Zeit. Deine Eingabe bleibt erhalten. Bitte kurz warten.',
  INVALID_INPUT: 'Die Eingabe ist ungültig oder zu lang. Bitte prüfen und erneut versuchen.',
  TOO_LARGE: 'Das Dokument ist zu groß. Bitte eine kleinere Datei wählen.',
};
export async function serviceMessage(response: Response): Promise<string | null> {
  try {
    const code = (await response.json())?.code;
    return typeof code === 'string' && Object.hasOwn(messages, code) ? messages[code] : null;
  } catch { return null; }
}
