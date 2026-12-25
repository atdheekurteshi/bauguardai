import {getApps, initializeApp} from 'firebase-admin/app';
import {getAuth} from 'firebase-admin/auth';
import {getFirestore, type Firestore} from 'firebase-admin/firestore';
import type {IdentityVerifier} from './providerAccess';
import {reserveProviderUsage, type AtomicUsageStore, type UsageReservation} from './providerUsage';

export const USAGE_COLLECTION = 'bauguard_ai_usage';
const RETENTION_DAYS = 35;

/** Daily counters in Firestore. Transactions keep them correct across instances and restarts. */
export function firestoreUsageStore(db: Firestore, now: () => Date = () => new Date()): AtomicUsageStore {
  // Counter keys contain slashes, which Firestore would read as nested paths.
  const doc = (key: string) => db.collection(USAGE_COLLECTION).doc(key.replaceAll('/', '~'));
  return {
    transaction: work => db.runTransaction(tx => work({
      readMany: async keys => (await tx.getAll(...keys.map(doc))).map(snapshot => {
        const data = snapshot.data();
        return data && {day: data.day, attempts: data.attempts};
      }),
      // expiresAt drives the Firestore TTL policy described in docs/GO-LIVE.md.
      write: (key, value) => {
        tx.set(doc(key), {...value, expiresAt: new Date(now().getTime() + RETENTION_DAYS * 86_400_000)});
      },
    })),
  };
}

/** Real sign-in and usage limits, or nothing at all when Firebase is not configured. */
export function firebaseDependencies(env: Record<string, string | undefined>): {verifyIdentity?: IdentityVerifier; reserveUsage?: UsageReservation} {
  const projectId = env.FIREBASE_PROJECT_ID?.trim();
  if (!projectId) return {};
  // The emulator accepts unsigned tokens, so it must never be reachable from a deployed service.
  if (env.K_SERVICE && (env.FIREBASE_AUTH_EMULATOR_HOST || env.FIRESTORE_EMULATOR_HOST)) {
    throw new Error('Firebase emulator variables must not be set on a deployed service.');
  }
  const app = getApps()[0] ?? initializeApp({projectId});
  const auth = getAuth(app);
  return {
    verifyIdentity: async token => {
      const decoded = await auth.verifyIdToken(token, true);
      if (decoded.email_verified !== true) throw new Error('Email address is not verified');
      return {uid: decoded.uid};
    },
    reserveUsage: reserveProviderUsage(firestoreUsageStore(getFirestore(app))),
  };
}
