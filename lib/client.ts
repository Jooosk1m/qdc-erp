import { confirmChange, notify } from "./feedback";
import { useCallback, useEffect, useState } from "react";

// fetch wrapper for client components. Throws Error(message) on any failure.
export async function api<T = unknown>(path: string, opts?: { method?: string; body?: unknown }): Promise<T> {
  const hasBody = opts?.body !== undefined;
  const res = await fetch(path, {
    method: opts?.method ?? "GET",
    headers: hasBody ? { "content-type": "application/json" } : undefined,
    body: hasBody ? JSON.stringify(opts!.body) : undefined,
  });
  const data = await res.json().catch(() => null);
  if (res.status === 401) {
    window.location.href = "/login";
    throw new Error("Please sign in.");
  }
  if (!res.ok) {
    const first = data?.issues?.[0];
    throw new Error(first ? `${data.error} ${first.path}: ${first.message}` : (data?.error ?? "Request failed."));
  }
  if (opts?.method && opts.method !== "GET") notify(opts.method === "DELETE" ? "Record deleted." : "Changes saved.");
  return data as T;
}

// GET on mount and whenever `path` changes. Pass null to skip. reload() refetches (old data stays visible).
export function useLoad<T>(path: string | null) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (path === null) return;
    let cancelled = false;
    api<T>(path)
      .then((d) => { if (!cancelled) { setData(d); setError(null); } })
      .catch((e: Error) => { if (!cancelled) setError(e.message); });
    return () => { cancelled = true; };
  }, [path, tick]);

  const reload = useCallback(() => setTick((t) => t + 1), []);
  return { data, error, loading: path !== null && data === null && error === null, reload };
}

// For buttons that POST an action. run() returns true on success; error text lands in `error`.
export function useAction(onDone: () => void) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run(path: string, body?: unknown, confirmMsg?: string): Promise<boolean> {
    if (confirmMsg) {
      const verb = path.endsWith("/cancel") ? (path.includes("purchase-orders") ? "Cancel purchase order" : "Cancel requisition")
        : path.endsWith("/acknowledge") ? "Sign for supplies" : path.endsWith("/void") ? "Void issuance slip" : path.endsWith("/deactivate") ? "Deactivate account" : "Confirm change";
      if (!await confirmChange(confirmMsg,verb)) return false;
    }
    setBusy(true);
    setError(null);
    try {
      await api(path, { method: "POST", body });
      onDone();
      return true;
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong.");
      return false;
    } finally {
      setBusy(false);
    }
  }
  return { busy, error, run };
}
