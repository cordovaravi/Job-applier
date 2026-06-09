import AsyncStorage from "@react-native-async-storage/async-storage";
import React, { createContext, useContext, useEffect, useMemo, useState } from "react";
import { setAuthToken } from "../lib/api";
import { FIREBASE_ENABLED } from "../lib/config";

const TOKEN_KEY = "auth.token";

interface AuthState {
  token: string | null;
  ready: boolean;
  firebaseEnabled: boolean;
  signInWithToken: (token: string) => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [token, setToken] = useState<string | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    (async () => {
      const saved = await AsyncStorage.getItem(TOKEN_KEY);
      if (saved) {
        setToken(saved);
        setAuthToken(saved);
      }
      setReady(true);
    })();
  }, []);

  const value = useMemo<AuthState>(
    () => ({
      token,
      ready,
      firebaseEnabled: FIREBASE_ENABLED,
      signInWithToken: async (t: string) => {
        setToken(t);
        setAuthToken(t);
        await AsyncStorage.setItem(TOKEN_KEY, t);
      },
      signOut: async () => {
        setToken(null);
        setAuthToken(null);
        await AsyncStorage.removeItem(TOKEN_KEY);
      },
    }),
    [token, ready]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
