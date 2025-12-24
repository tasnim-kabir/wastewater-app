"use client";

import React, { useEffect } from "react";
import { useAuth } from "../../lib/AuthProvider";
import { signOut } from "firebase/auth";
import { auth } from "../../lib/firebase";
import { useRouter } from "next/navigation";
import Link from "next/link";

export default function DashboardPage() {
  const { user, loading, error } = useAuth();
  const r = useRouter();

  useEffect(() => {
    if (!loading && !user) r.replace("/login");
  }, [loading, user, r]);

  if (loading) return <main style={{ padding: 24 }}>Loading...</main>;

  if (error) {
    return (
      <main style={{ padding: 24 }}>
        <h1 style={{ fontSize: 18, fontWeight: 900 }}>Auth Error</h1>
        <pre style={{ marginTop: 12, whiteSpace: "pre-wrap" }}>{error}</pre>
        <div style={{ marginTop: 12 }}>
          <Link href="/login">Go to Login</Link>
        </div>
      </main>
    );
  }

  if (!user) return null;

  return (
    <main style={{ maxWidth: 720, margin: "0 auto", padding: 24 }}>
      <h1 style={{ fontSize: 24, fontWeight: 900 }}>Dashboard</h1>
      <p style={{ marginTop: 8 }}>
        Signed in as: <b>{user.email}</b>
      </p>

      <div style={{ display: "flex", gap: 12, marginTop: 16 }}>
        <Link href="/" style={{ textDecoration: "underline", fontWeight: 700 }}>
          Go to Solver
        </Link>

        <button
          onClick={() => signOut(auth)}
          style={{
            padding: "10px 14px",
            borderRadius: 10,
            fontWeight: 900,
            background: "#111827",
            color: "white",
            cursor: "pointer",
          }}
        >
          Logout
        </button>
      </div>

      <div style={{ marginTop: 24, padding: 16, border: "1px solid #e5e7eb", borderRadius: 12 }}>
        <h2 style={{ fontSize: 18, fontWeight: 900 }}>Next: Phase 2</h2>
        <ul style={{ marginTop: 10, paddingLeft: 18, lineHeight: 1.8 }}>
          <li>Question bank in Firestore</li>
          <li>Mock exams (timed, scored)</li>
          <li>Progress tracking (attempts, accuracy)</li>
          <li>Admin import tool (JSON → Firestore)</li>
        </ul>
      </div>
    </main>
  );
}
