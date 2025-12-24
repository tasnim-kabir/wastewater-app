"use client";

import React, { createContext, useContext, useEffect, useMemo, useState } from "react";
import { User, onAuthStateChanged } from "firebase/auth";
import { auth, db } from "./firebase";
import { doc, serverTimestamp, setDoc } from "firebase/firestore";

type AuthState = {
  user: User | null;
  loading: boolean;
  error: string | null;
  refresh: () => void;
};

const AuthContext = createContext<AuthState>({
  user: null,
  loading: true,
  error: null,
  refresh: () => {},
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshTick, setRefreshTick] = useState(0);

  const refresh = () => setRefreshTick((x) => x + 1);

  useEffect(() => {
    let mounted = true;
    setLoading(true);
    setError(null);

    // Fail-safe: if Firebase never resolves, stop infinite Loading...
    const timeout = setTimeout(() => {
      if (!mounted) return;
      console.error("[AuthProvider] Timeout waiting for Firebase auth state.");
      setError(
        "Auth initialization timed out. Check Firebase env variables and browser console."
      );
      setLoading(false);
    }, 8000);

    console.log("[AuthProvider] Subscribing to onAuthStateChanged...");

    const unsub = onAuthStateChanged(
      auth,
      async (u) => {
        if (!mounted) return;

        clearTimeout(timeout);
        console.log("[AuthProvider] Auth state resolved:", u ? u.email : "SIGNED OUT");

        setUser(u);
        setLoading(false);

        // Create/merge user profile document on login
        if (u) {
          try {
            await setDoc(
              doc(db, "users", u.uid),
              {
                uid: u.uid,
                email: u.email ?? null,
                role: "user",
                lastLoginAt: serverTimestamp(),
                createdAt: serverTimestamp(),
              },
              { merge: true }
            );
          } catch (e: any) {
            console.error("[AuthProvider] Firestore user doc write failed:", e?.message ?? e);
            // Do NOT block login on Firestore failure
          }
        }
      },
      (err) => {
        if (!mounted) return;

        clearTimeout(timeout);
        console.error("[AuthProvider] onAuthStateChanged error:", err);
        setError(err?.message ?? "Auth listener error");
        setLoading(false);
      }
    );

    return () => {
      mounted = false;
      clearTimeout(timeout);
      unsub();
    };
  }, [refreshTick]);

  const value = useMemo(
    () => ({ user, loading, error, refresh }),
    [user, loading, error]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}
