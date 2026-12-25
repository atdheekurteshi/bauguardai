import {initializeApp} from 'firebase/app';
import {
  browserLocalPersistence, connectAuthEmulator, createUserWithEmailAndPassword, deleteUser, EmailAuthProvider, initializeAuth,
  onIdTokenChanged, reauthenticateWithCredential, reload, sendEmailVerification, sendPasswordResetEmail,
  signInWithEmailAndPassword, signOut, updateProfile, type User,
} from 'firebase/auth';
import type {Account} from './account';

export type FirebaseSettings = {projectId: string; apiKey: string; authDomain: string; emulatorHost?: string};

/** Resolves once a saved sign-in has been restored, so the first screen is already the right one. */
export async function createFirebaseAccount(settings: FirebaseSettings): Promise<Account> {
  const {emulatorHost, ...options} = settings;
  const auth = initializeAuth(initializeApp(options), {persistence: browserLocalPersistence});
  auth.languageCode = 'de';
  if (emulatorHost) connectAuthEmulator(auth, `http://${emulatorHost}`, {disableWarnings: true});
  const listeners = new Set<() => void>();
  const changed = () => listeners.forEach(listener => listener());
  onIdTokenChanged(auth, changed);
  await auth.authStateReady();
  const signedIn = (): User => {
    if (!auth.currentUser) throw new Error('Not signed in');
    return auth.currentUser;
  };
  return {
    current() {
      const user = auth.currentUser;
      return user && {uid: user.uid, email: user.email ?? '', companyName: user.displayName?.trim() || user.email || 'Mein Betrieb', verified: user.emailVerified};
    },
    subscribe(listener) { listeners.add(listener); return () => { listeners.delete(listener); }; },
    async register({email, password, companyName}) {
      const {user} = await createUserWithEmailAndPassword(auth, email, password);
      await updateProfile(user, {displayName: companyName});
      changed();
      await sendEmailVerification(user);
    },
    async signIn(email, password) { await signInWithEmailAndPassword(auth, email, password); },
    async resetPassword(email) {
      // Do not reveal whether an address has an account.
      try { await sendPasswordResetEmail(auth, email); }
      catch (error) { if ((error as {code?: string}).code !== 'auth/user-not-found') throw error; }
    },
    async resendVerification() { await sendEmailVerification(signedIn()); },
    async refresh() {
      const user = signedIn();
      await reload(user);
      // The server reads the verified flag from the token, so an old token must be replaced.
      if (user.emailVerified) await user.getIdToken(true);
      changed();
    },
    async signOut() { await signOut(auth); },
    async remove(password) {
      const user = signedIn();
      await reauthenticateWithCredential(user, EmailAuthProvider.credential(user.email ?? '', password));
      await deleteUser(user);
    },
    async token() { return auth.currentUser ? auth.currentUser.getIdToken() : null; },
  };
}
