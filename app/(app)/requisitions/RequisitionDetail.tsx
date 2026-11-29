"use client";

import { useState } from "react";
import Link from "next/link";
import { api, useLoad } from "@/lib/client";
import { btnDanger, btnPrimary, btnSecondary, ErrorNote, fmtDate, fmtQty, input, StatusBadge } from "@/components/ui";
import type { RoleName } from "@/lib/api";

type Detail = {
  id: number;
  rfNumber: string;
  status: string;
  purpose: string;
  returnReason: string | null;
  dateNeeded: string | null;
  createdAt: string;
  requestedById: number;
  requestedBy: { fullName: string };
  reviewedBy: { fullName: string } | null;
  department: { name: string };
  location: { name: string };
  items: {
    id: number;
    qtyRequested: string;
    qtyReserved: string;
    qtyIssued: string;
    item: { name: string; unit: { abbreviation: string } };
  }[];
  issuanceSlips: { id: number; isNumber: string; status: string; items: { id: number; requisitionItemId: number; qtyIssued: string }[] }[];
  replenishmentRequests: { id: number; repfNumber: string; status: string; type: string }[];
};

const CANCELLABLE = ["DRAFT", "SUBMITTED", "APPROVED", "RETURNED", "PENDING", "READY_TO_ISSUE"];

export default function RequisitionDetail({ id, user }: { id: number; user: { id: number; role: RoleName } }) {
  const { data: r, error: loadError, reload } = useLoad<Detail>(`/api/requisitions/${id}`);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [returning, setReturning] = useState(false);
  const [reason, setReason] = useState("");

  async function run(path: string, body?: unknown, confirmMsg?: string) {
    if (confirmMsg && !window.confirm(confirmMsg)) return;
    setBusy(true);
    setError(null);
    try {
      await api(path, { method: "POST", body });
      setReturning(false);
      setReason("");
      reload();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  }

  if (loadError) return <ErrorNote>{loadError}</ErrorNote>;
  if (!r) return <p className="text-ink-muted">Loading…</p>;

  const role = user.role;
  const isOwner = role === "REQUESTOR" && r.requestedById === user.id;
  const isStore = role === "STOREKEEPER" || role === "ADMIN";
  const isReviewer = role === "DEPT_HEAD" || role === "ADMIN";
  const hasOpenSlip = r.issuanceSlips.some((s) => s.status === "PREPARED");
  const hasUnissued = r.items.some((i) => Number(i.qtyReserved) > Number(i.qtyIssued));
  const itemById = new Map(r.items.map((i) => [i.id, i]));

  const canEdit = isOwner && (r.status === "DRAFT" || r.status === "RETURNED");
  const canCancel = (isOwner || role === "ADMIN") && CANCELLABLE.includes(r.status);
  const canReview = isReviewer && r.status === "SUBMITTED";
  const canReserve = isStore && r.status === "APPROVED";
  const canPrepare = isStore && (r.status === "READY_TO_ISSUE" || r.status === "PENDING") && !hasOpenSlip && hasUnissued;
  const base = `/api/requisitions/${id}`;

  return (
    <div className="flex max-w-3xl flex-col gap-5">
      <section className="rounded-xl border border-line bg-surface p-5">
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="text-lg font-semibold">{r.rfNumber}</h2>
          <StatusBadge status={r.status} />
        </div>
        <dl className="mt-4 grid grid-cols-1 gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
          <div><dt className="text-ink-muted">Requested by</dt><dd>{r.requestedBy.fullName}</dd></div>
          <div><dt className="text-ink-muted">Department</dt><dd>{r.department.name}</dd></div>
          <div><dt className="text-ink-muted">Location</dt><dd>{r.location.name}</dd></div>
          <div><dt className="text-ink-muted">Date needed</dt><dd>{fmtDate(r.dateNeeded)}</dd></div>
          <div><dt className="text-ink-muted">Created</dt><dd>{fmtDate(r.createdAt)}</dd></div>
          <div><dt className="text-ink-muted">Reviewed by</dt><dd>{r.reviewedBy?.fullName ?? "—"}</dd></div>
          <div className="sm:col-span-2"><dt className="text-ink-muted">Purpose</dt><dd className="whitespace-pre-wrap">{r.purpose}</dd></div>
        </dl>
        {r.status === "RETURNED" && r.returnReason && (
          <p className="mt-4 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
            Returned: {r.returnReason}
          </p>
        )}
      </section>

      <section className="overflow-x-auto rounded-xl border border-line bg-surface">
        <table className="w-full min-w-120 text-left text-sm">
          <thead className="border-b border-line text-ink-muted">
            <tr>
              <th className="px-4 py-3 font-medium">Item</th>
              <th className="px-4 py-3 text-right font-medium">Requested</th>
              <th className="px-4 py-3 text-right font-medium">Reserved</th>
              <th className="px-4 py-3 text-right font-medium">Issued</th>
            </tr>
          </thead>
          <tbody>
            {r.items.map((i) => (
              <tr key={i.id} className="border-b border-line last:border-0">
                <td className="px-4 py-3">{i.item.name}</td>
                <td className="px-4 py-3 text-right">{fmtQty(i.qtyRequested)} {i.item.unit.abbreviation}</td>
                <td className="px-4 py-3 text-right">{fmtQty(i.qtyReserved)}</td>
                <td className="px-4 py-3 text-right">{fmtQty(i.qtyIssued)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      {error && <ErrorNote>{error}</ErrorNote>}

      <div className="flex flex-wrap gap-3">
        {canEdit && <Link href={`/requisitions/${id}/edit`} className={btnSecondary}>Edit</Link>}
        {canEdit && <button disabled={busy} onClick={() => run(`${base}/submit`)} className={btnPrimary}>Submit for approval</button>}
        {canReview && <button disabled={busy} onClick={() => run(`${base}/approve`)} className={btnPrimary}>Approve</button>}
        {canReview && <button disabled={busy} onClick={() => setReturning((v) => !v)} className={btnSecondary}>Return…</button>}
        {canReserve && <button disabled={busy} onClick={() => run(`${base}/reserve`)} className={btnPrimary}>Reserve stock</button>}
        {canPrepare && <button disabled={busy} onClick={() => run(`${base}/prepare-issuance`)} className={btnPrimary}>Prepare issuance slip</button>}
        {canCancel && (
          <button disabled={busy} onClick={() => run(`${base}/cancel`, undefined, "Cancel this requisition? Reserved stock will be released.")} className={btnDanger}>
            Cancel requisition
          </button>
        )}
      </div>

      {returning && canReview && (
        <form
          onSubmit={(e) => { e.preventDefault(); void run(`${base}/return`, { reason }); }}
          className="flex flex-col gap-3 rounded-xl border border-line bg-surface p-4"
        >
          <label className="text-sm font-medium">
            Reason for returning
            <textarea value={reason} onChange={(e) => setReason(e.target.value)} rows={2} maxLength={255} required className={`${input} mt-1 py-2`} />
          </label>
          <button type="submit" disabled={busy || !reason.trim()} className={`${btnPrimary} self-start`}>Return to requestor</button>
        </form>
      )}

      {r.issuanceSlips.length > 0 && (
        <section className="flex flex-col gap-3">
          <h3 className="text-sm font-semibold text-ink-muted">Issuance slips</h3>
          {r.issuanceSlips.map((s) => (
            <div key={s.id} className="rounded-xl border border-line bg-surface p-4">
              <div className="flex flex-wrap items-center gap-3">
                <span className="font-medium">{s.isNumber}</span>
                <StatusBadge status={s.status} />
              </div>
              <ul className="mt-2 text-sm">
                {s.items.map((l) => {
                  const it = itemById.get(l.requisitionItemId);
                  return <li key={l.id}>{it?.item.name ?? "Item"}: {fmtQty(l.qtyIssued)} {it?.item.unit.abbreviation}</li>;
                })}
              </ul>
              {s.status === "PREPARED" && (
                <div className="mt-3 flex flex-wrap gap-3">
                  {isOwner && (
                    <button
                      disabled={busy}
                      onClick={() => run(`/api/issuance-slips/${s.id}/acknowledge`, undefined, "Sign to confirm you received these items. Stock is deducted when you sign.")}
                      className={btnPrimary}
                    >
                      Sign (received)
                    </button>
                  )}
                  {isStore && <button disabled={busy} onClick={() => run(`/api/issuance-slips/${s.id}/void`)} className={btnDanger}>Void slip</button>}
                </div>
              )}
            </div>
          ))}
        </section>
      )}

      {r.replenishmentRequests.length > 0 && (
        <section>
          <h3 className="mb-2 text-sm font-semibold text-ink-muted">Replenishment requests</h3>
          <ul className="flex flex-col gap-2 text-sm">
            {r.replenishmentRequests.map((q) => (
              <li key={q.id} className="flex items-center gap-3">
                <span className="font-medium">{q.repfNumber}</span>
                <StatusBadge status={q.status} />
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
