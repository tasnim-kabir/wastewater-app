"use client";

import React, { useState } from "react";
import { createUserWithEmailAndPassword } from "firebase/auth";
import { auth } from "../../lib/firebase";
import { useRouter } from "next/navigation";
import Link from "next/link";

export default function RegisterPage() {
  const r = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  const onRegister = async () => {
    setLoading(true);
    try {
      await createUserWithEmailAndPassword(auth, email.trim(), password);
      r.push("/dashboard");
    } catch (e: any) {
      alert(e?.message ?? "Registration failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main style={{ maxWidth: 420, margin: "0 auto", padding: 24 }}>
      <h1 style={{ fontSize: 24, fontWeight: 900, marginBottom: 16 }}>Create account</h1>

      <div style={{ display: "grid", gap: 12 }}>
        <input
          style={{ padding: 12, border: "1px solid #ccc", borderRadius: 10 }}
          placeholder="Email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />

        <input
          style={{ padding: 12, border: "1px solid #ccc", borderRadius: 10 }}
          placeholder="Password (min 6 characters)"
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />

        <button
          onClick={onRegister}
          disabled={loading || !email || password.length < 6}
          style={{
            padding: 12,
            borderRadius: 10,
            fontWeight: 900,
            background: "#111827",
            color: "white",
            opacity: loading || !email || password.length < 6 ? 0.5 : 1,
            cursor: loading ? "wait" : "pointer",
          }}
        >
          {loading ? "Creating..." : "Create account"}
        </button>

        <div style={{ fontSize: 14 }}>
          Already have an account? <Link href="/login">Login</Link>
        </div>
      </div>
    </main>
  );
}
