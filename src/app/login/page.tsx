"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";

export default function LoginPage() {
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();
  const params = useSearchParams();

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const res = await fetch("/api/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password }),
    });
    if (res.ok) {
      router.push(params.get("from") || "/");
    } else {
      setError("Wrong password.");
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center p-8">
      <form onSubmit={submit} className="w-full max-w-sm rounded-card border border-line bg-panel p-6">
        <h1 className="font-display text-2xl font-bold">Ledgerly</h1>
        <input
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Password"
          autoFocus
          className="mt-4 w-full rounded-lg border border-line bg-bg p-3 text-ink outline-none"
        />
        {error && <p className="mt-2 text-sm text-accent">{error}</p>}
        <button className="mt-4 w-full rounded-lg bg-accent p-3 font-semibold text-accent-ink">
          Enter
        </button>
      </form>
    </main>
  );
}
