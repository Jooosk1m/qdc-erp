"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Sprout } from "lucide-react";

const field =
  "min-h-11 w-full rounded-lg border border-line bg-surface px-3 text-[15px] outline-none " +
  "focus-visible:ring-2 focus-visible:ring-accent";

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
    <form onSubmit={onSubmit} className="w-full max-w-sm rounded-xl border border-line bg-surface p-6 shadow-sm">
      <div className="mb-6 flex items-center gap-3">
        <span className="grid size-10 place-items-center rounded-lg bg-shell text-shell-ink">
          <Sprout className="size-5" aria-hidden />
        </span>
        <div>
          <h1 className="text-lg font-semibold leading-6">CADIACI ERP</h1>
          <p className="text-sm text-ink-muted">Sign in to continue</p>
        </div>
      </div>

      <label className="mb-4 block text-sm font-medium">
        Email
        <input name="email" type="email" required autoComplete="username" autoFocus className={`${field} mt-1`} />
      </label>
      <label className="mb-4 block text-sm font-medium">
        Password
        <input name="password" type="password" required autoComplete="current-password" className={`${field} mt-1`} />
      </label>

      {error && (
        <p role="alert" className="mb-4 text-sm text-red-700">
          {error}
        </p>
      )}

      <button
        type="submit"
        disabled={busy}
        className="min-h-11 w-full rounded-lg bg-shell px-4 text-[15px] font-medium text-shell-ink outline-none transition-colors hover:bg-shell-raised focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 disabled:opacity-60"
      >
        {busy ? "Signing in…" : "Sign in"}
      </button>
    </form>
  );
}
