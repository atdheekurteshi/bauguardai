import type {User} from '../types';

export type AccountUser = {uid: string; email: string; companyName: string; verified: boolean};

/** Everything the interface needs from a sign-in provider. */
export interface Account {
  current(): AccountUser | null;
  subscribe(listener: () => void): () => void;
  register(input: {email: string; password: string; companyName: string}): Promise<void>;
  signIn(email: string, password: string): Promise<void>;
  resetPassword(email: string): Promise<void>;
  resendVerification(): Promise<void>;
  /** Re-reads the account after the person used the link in the email. */
  refresh(): Promise<void>;
  signOut(): Promise<void>;
  /** Permanently removes the sign-in account. */
  remove(password: string): Promise<void>;
  token(): Promise<string | null>;
}

const messages: Record<string, string> = {
  'auth/invalid-credential': 'E-Mail-Adresse oder Passwort ist falsch.',
  'auth/wrong-password': 'E-Mail-Adresse oder Passwort ist falsch.',
  'auth/user-not-found': 'E-Mail-Adresse oder Passwort ist falsch.',
  'auth/invalid-email': 'Bitte eine gültige E-Mail-Adresse eingeben.',
  'auth/email-already-in-use': 'Mit dieser E-Mail-Adresse ist keine neue Registrierung möglich. Bitte anmelden oder das Passwort zurücksetzen.',
  'auth/weak-password': 'Das Passwort ist zu schwach. Bitte ein längeres wählen.',
  'auth/password-does-not-meet-requirements': 'Das Passwort erfüllt die Anforderungen nicht. Bitte ein längeres mit Buchstaben, Ziffern und Sonderzeichen wählen.',
  'auth/too-many-requests': 'Zu viele Versuche. Bitte später erneut versuchen.',
  'auth/user-disabled': 'Dieses Konto ist gesperrt.',
  'auth/network-request-failed': 'Keine Verbindung. Bitte Internetverbindung prüfen und erneut versuchen.',
};
export function accountError(error: unknown): string {
  const code = (error as {code?: unknown} | null)?.code;
  return typeof code === 'string' && Object.hasOwn(messages, code) ? messages[code] : 'Das hat nicht geklappt. Bitte erneut versuchen.';
}

/** Gives a verified account the same shape as the local demo session. */
export function createAccountSession(account: Account, onSignOutFailed: () => void) {
  return {
    load(): User | null {
      const user = account.current();
      return user?.verified ? {email: user.email, companyName: user.companyName, companyType: 'Bauunternehmen', subscriptionPlan: 'Free'} : null;
    },
    save(user: User): User { return user; },
    close() { account.signOut().catch(onSignOutFailed); },
  };
}
