import Constants from "expo-constants";

type Extra = {
  apiBaseUrl: string;
  firebase: { apiKey: string; authDomain: string; projectId: string; appId: string };
};

const extra = (Constants.expoConfig?.extra ?? {}) as Partial<Extra>;

export const API_BASE_URL = extra.apiBaseUrl ?? "http://localhost:3000";
export const FIREBASE_CONFIG = extra.firebase ?? {
  apiKey: "",
  authDomain: "",
  projectId: "",
  appId: "",
};

// When Firebase isn't configured we run a dev auth flow that asks the API to
// trust the phone number as the uid (requires DEV_AUTH_BYPASS=true on the API).
export const FIREBASE_ENABLED = Boolean(FIREBASE_CONFIG.apiKey);
