"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Sprout } from "lucide-react";

import { btnPrimary, input } from "@/components/ui";

export default function LoginForm() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    const form = new FormData(e.currentTarget);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email: form.get("email"), password: form.get("password") }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => null);
        setError(data?.error ?? "Could not sign in.");
        return;
      }
      router.replace("/");
      router.refresh();
    } catch {
      setError("Could not reach the server.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="w-full max-w-4xl overflow-hidden rounded-xl border border-line bg-surface shadow-sm md:grid md:grid-cols-[.85fr_1.15fr]">
      <div className="flex flex-col justify-between gap-12 login-field p-7 text-white md:p-9">
        <Sprout size={34} className="text-pick" aria-hidden />
        <div>
          <p className="text-2xl font-semibold tracking-tight">CADIACI ERP</p>
          <p className="mt-1 text-sm text-shell-muted">Agricultural training school</p>
        </div>
      </div>
      <div className="p-7 md:p-12">
        <h1 className="page-title mb-7 text-5xl">Sign in</h1>
        <label className="mb-4 block text-sm font-medium">
          Email
          <input name="email" type="email" required autoComplete="username" autoFocus className={`${input} mt-1`} />
        </label>
        <label className="mb-4 block text-sm font-medium">
          Password
          <input name="password" type="password" required autoComplete="current-password" className={`${input} mt-1`} />
        </label>

        {error && (
          <p role="alert" className="mb-4 text-sm text-red-700">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={busy}
          className={`${btnPrimary} w-full`}
        >
          {busy ? "Signing in…" : "Sign in"}
        </button>
      </div>
    </form>
  );
}
