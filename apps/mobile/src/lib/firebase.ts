import { initializeApp, type FirebaseApp } from "firebase/app";
import { getAuth, type Auth } from "firebase/auth";
import { FIREBASE_CONFIG, FIREBASE_ENABLED } from "./config";

// Initialized lazily and only when real Firebase config is present. The phone
// OTP flow uses these; otherwise the app falls back to dev auth.
let app: FirebaseApp | null = null;
let auth: Auth | null = null;

export function getFirebaseAuth(): Auth | null {
  if (!FIREBASE_ENABLED) return null;
  if (!auth) {
    app = initializeApp(FIREBASE_CONFIG);
    auth = getAuth(app);
  }
  return auth;
}
