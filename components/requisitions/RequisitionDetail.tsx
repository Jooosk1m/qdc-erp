"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, Printer } from "lucide-react";
import { useAction, useLoad } from "@/lib/client";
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
    item: { name: string; sku: string; unit: { name: string; abbreviation: string } };
  }[];
  issuanceSlips: {
    id: number;
    isNumber: string;
    status: string;
    preparedAt: string;
    items: { id: number; requisitionItemId: number; qtyIssued: string }[];
  }[];
  replenishmentRequests: { id: number; repfNumber: string; status: string; type: string }[];
};

const CANCELLABLE = ["DRAFT", "SUBMITTED", "APPROVED", "RETURNED", "PENDING", "READY_TO_ISSUE"];

// hide the sidebar and top bar when printing
const PRINT_CSS = `@media print { aside, header, nav, .no-print { display: none !important; } div.lg\\:pl-64 { padding-left: 0 !important; } }`;

function Field({ name, children, wide }: { name: string; children: React.ReactNode; wide?: boolean }) {
  return (
    <div className={wide ? "md:col-span-2" : ""}>
      <dt className="text-xs text-ink-muted">{name}</dt>
      <dd className="mt-1 text-[15px] whitespace-pre-wrap">{children}</dd>
    </div>
  );
}

export default function RequisitionDetail({ id, user }: { id: number; user: { id: number; role: RoleName } }) {
  const { data: r, error: loadError, reload } = useLoad<Detail>(`/api/requisitions/${id}`);
  const [returning, setReturning] = useState(false);
  const [reason, setReason] = useState("");
  const { busy, error, run } = useAction(() => { setReturning(false); setReason(""); reload(); });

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
    <div className="flex flex-col gap-6">
      <style>{PRINT_CSS}</style>

      <Link href="/requisitions" className="no-print inline-flex items-center gap-2 self-start text-sm text-ink-muted hover:text-ink">
        <ArrowLeft className="size-4" aria-hidden /> All requisitions
      </Link>

      <header className="flex flex-wrap items-start justify-between gap-4 border-b border-line pb-6">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-3xl font-semibold tracking-tight">{r.rfNumber}</h1>
            <StatusBadge status={r.status} />
          </div>
          <p className="mt-1 text-sm text-ink-muted">Supply requisition · {r.department.name}</p>
        </div>

        <div className="no-print flex flex-wrap items-center gap-3">
          {canEdit && <Link href={`/requisitions/${id}/edit`} className={btnSecondary}>Edit</Link>}
          {canEdit && <button disabled={busy} onClick={() => run(`${base}/submit`)} className={btnPrimary}>Submit for approval</button>}
          {canReview && <button disabled={busy} onClick={() => run(`${base}/approve`)} className={btnPrimary}>Approve</button>}
          {canReview && <button disabled={busy} onClick={() => setReturning((v) => !v)} className={btnSecondary}>Return…</button>}
          {canReserve && <button disabled={busy} onClick={() => run(`${base}/reserve`)} className={btnPrimary}>Reserve stock</button>}
          {canCancel && (
            <button disabled={busy} onClick={() => run(`${base}/cancel`, undefined, "Cancel this requisition? Reserved stock will be released.")} className={btnDanger}>
              Cancel requisition
            </button>
          )}
          <button onClick={() => window.print()} className={btnSecondary}><Printer className="size-4" aria-hidden /> Print</button>
        </div>
      </header>

      {error && <ErrorNote>{error}</ErrorNote>}

      {returning && canReview && (
        <form
          onSubmit={(e) => { e.preventDefault(); void run(`${base}/return`, { reason }); }}
          className="no-print flex flex-col gap-3 rounded-xl border border-line bg-surface p-4"
        >
          <label className="text-sm font-medium">
            Reason for returning
            <textarea value={reason} onChange={(e) => setReason(e.target.value)} rows={2} maxLength={255} required className={`${input} mt-1 py-2`} />
          </label>
          <button type="submit" disabled={busy || !reason.trim()} className={`${btnPrimary} self-start`}>Return to requestor</button>
        </form>
      )}

      {r.status === "RETURNED" && r.returnReason && (
        <p className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">Returned: {r.returnReason}</p>
      )}

      <dl className="grid grid-cols-1 gap-x-8 gap-y-5 border-b border-line pb-6 md:grid-cols-4">
        <Field name="Purpose" wide>{r.purpose}</Field>
        <Field name="Requested by">{r.requestedBy.fullName}</Field>
        <Field name="Date requested">{fmtDate(r.createdAt)}</Field>
        <Field name="Department" wide>{r.department.name}</Field>
        <Field name="Issuing location">{r.location.name}</Field>
        <Field name="Date needed">{fmtDate(r.dateNeeded)}</Field>
        {r.reviewedBy && <Field name="Reviewed by">{r.reviewedBy.fullName}</Field>}
      </dl>

      <section aria-label="Requested items">
        <div className="mb-3 flex items-baseline justify-between">
          <h2 className="text-base font-semibold">Requested items</h2>
          <span className="text-sm text-ink-muted">{r.items.length} item{r.items.length === 1 ? "" : "s"}</span>
        </div>
        <div className="overflow-x-auto rounded-xl border border-line bg-surface">
          <table className="w-full min-w-136 text-left text-sm">
            <thead className="border-b border-line bg-ground/60 text-ink-muted">
              <tr>
                <th className="px-4 py-3 font-medium">Item</th>
                <th className="px-4 py-3 font-medium">Unit</th>
                <th className="px-4 py-3 text-right font-medium">Requested</th>
                <th className="px-4 py-3 text-right font-medium">Reserved</th>
                <th className="px-4 py-3 text-right font-medium">Issued</th>
              </tr>
            </thead>
            <tbody>
              {r.items.map((i) => (
                <tr key={i.id} className="border-b border-line last:border-0">
                  <td className="px-4 py-4">
                    <div className="font-medium">{i.item.name}</div>
                    <div className="text-xs text-ink-muted">{i.item.sku}</div>
                  </td>
                  <td className="px-4 py-4 text-ink-muted">{i.item.unit.name}</td>
                  <td className="px-4 py-4 text-right font-mono tabular-nums">{fmtQty(i.qtyRequested)}</td>
                  <td className="px-4 py-4 text-right font-mono tabular-nums">{fmtQty(i.qtyReserved)}</td>
                  <td className="px-4 py-4 text-right font-mono tabular-nums">{fmtQty(i.qtyIssued)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section aria-label="Issuance slips">
        <div className="mb-3 flex items-baseline justify-between">
          <h2 className="text-base font-semibold">Issuance slips</h2>
          <span className="text-sm text-ink-muted">
            {r.issuanceSlips.length === 0 ? "No slips yet" : `${r.issuanceSlips.length} slip${r.issuanceSlips.length === 1 ? "" : "s"}`}
          </span>
        </div>

        {r.issuanceSlips.length === 0 && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-surface p-4">
            <p className="text-sm text-ink-muted">Nothing has been issued yet.</p>
            {canPrepare && <button disabled={busy} onClick={() => run(`${base}/prepare-issuance`)} className={`${btnPrimary} no-print`}>Prepare issuance slip</button>}
          </div>
        )}

        <div className="flex flex-col gap-3">
          {r.issuanceSlips.map((s) => (
            <div key={s.id} className="rounded-xl border border-line bg-surface p-4">
              <div className="flex flex-wrap items-center gap-3">
                <span className="font-semibold">{s.isNumber}</span>
                <StatusBadge status={s.status} />
                <span className="text-sm text-ink-muted">Prepared {fmtDate(s.preparedAt)}</span>
              </div>
              <ul className="mt-2 text-sm">
                {s.items.map((l) => {
                  const it = itemById.get(l.requisitionItemId);
                  return <li key={l.id}>{it?.item.name ?? "Item"}: {fmtQty(l.qtyIssued)} {it?.item.unit.abbreviation}</li>;
                })}
              </ul>
              {s.status === "PREPARED" && (
                <div className="no-print mt-3 flex flex-wrap gap-3">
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
          {r.issuanceSlips.length > 0 && canPrepare && (
            <button disabled={busy} onClick={() => run(`${base}/prepare-issuance`)} className={`${btnSecondary} no-print self-start`}>Prepare another issuance slip</button>
          )}
        </div>
      </section>

      {r.replenishmentRequests.length > 0 && (
        <section aria-label="Replenishment requests">
          <h2 className="mb-3 text-base font-semibold">Replenishment requests</h2>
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
