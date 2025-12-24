"use client";

import React, { useEffect } from "react";
import { useAuth } from "../../lib/AuthProvider";
import { signOut } from "firebase/auth";
import { auth } from "../../lib/firebase";
import { useRouter } from "next/navigation";
import Link from "next/link";

export default function DashboardPage() {
  const { user, loading, error } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading && !user) {
      router.replace("/login");
    }
  }, [loading, user, router]);

  if (loading) {
    return <main style={{ padding: 24 }}>Loading...</main>;
  }

  if (error) {
    return (
      <main style={{ padding: 24 }}>
        <h1>Auth Error</h1>
        <pre>{error}</pre>
      </main>
    );
  }

  if (!user) return null;

  return (
    <main style={{ maxWidth: 720, margin: "0 auto", padding: 24 }}>
      <h1 style={{ fontSize: 24, fontWeight: 900 }}>Dashboard</h1>

      <p style={{ marginTop: 8 }}>
        Signed in as <b>{user.email}</b>
      </p>

      <div style={{ display: "flex", gap: 12, marginTop: 20 }}>
        <Link href="/" style={{ fontWeight: 700 }}>
          Go to Solver
        </Link>

        <button
          onClick={async () => {
            await signOut(auth);
            router.push("/login");
          }}
          style={{
            padding: "10px 16px",
            borderRadius: 10,
            background: "#111827",
            color: "white",
            fontWeight: 900,
            cursor: "pointer",
          }}
        >
          Logout
        </button>
      </div>
    </main>
  );
}
