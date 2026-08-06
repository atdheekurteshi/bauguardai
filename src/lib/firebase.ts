import { initializeApp } from "firebase/app";
import { getAuth, GoogleAuthProvider, signInWithPopup } from "firebase/auth";
import { getFirestore, doc, getDocFromServer } from "firebase/firestore";
import firebaseConfig from "../../firebase-applet-config.json";

const app = initializeApp(firebaseConfig);
console.log("Firebase config:", firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app, (firebaseConfig as any).firestoreDatabaseId);

export const googleProvider = new GoogleAuthProvider();

export function signInAsGuest() {
  return {
    uid: "guest-user-" + Math.random().toString(36).substring(2, 9),
    displayName: "Guest Candidate",
    email: "guest@dach-matcher.com",
    photoURL: null,
    isAnonymous: true,
  } as any;
}

export async function signInWithGoogle() {
  try {
    const result = await signInWithPopup(auth, googleProvider);
    return result.user;
  } catch (error: any) {
    console.error("Auth Error:", error);
    if (error?.code === "auth/api-key-not-valid" || error?.message?.includes("api-key-not-valid")) {
      console.warn("Firebase Auth API Key is restricted or invalid. Activating guest mode fallback.");
      return signInAsGuest();
    }
    throw error;
  }
}

/*
async function testConnection() {
  try {
    await getDocFromServer(doc(db, "test", "connection"));
  } catch (error) {
    if (error instanceof Error && error.message.includes("the client is offline")) {
      console.error("Please check your Firebase configuration.");
    }
  }
}
testConnection();
*/
