"use client";

import { useId, useState, type ReactNode } from "react";
import { ChevronRight } from "lucide-react";

type Props = {
  number: string;
  summary: ReactNode;
  children: ReactNode;
};

export default function PurchasingCard({ number, summary, children }: Props) {
  const [expanded, setExpanded] = useState(false);
  const panelId = useId();
  const label = `${expanded ? "Collapse" : "Expand"} ${number}`;

  return (
    <section className="min-w-0 rounded-2xl border border-line bg-surface p-5 sm:p-6">
      <header className="flex items-start gap-2 sm:gap-4">
        <div className="flex min-w-0 flex-1 flex-wrap items-start justify-between gap-3">{summary}</div>
        <button type="button" className="grid size-11 shrink-0 place-items-center rounded-md text-ink-muted hover:bg-sage print:hidden"
          aria-expanded={expanded} aria-controls={panelId} aria-label={label} title={label}
          onClick={() => setExpanded(value => !value)}>
          <ChevronRight size={18} aria-hidden className={`transition-transform ${expanded ? "rotate-90" : ""}`} />
        </button>
      </header>
      <div id={panelId} hidden={!expanded} className="print:block">{children}</div>
    </section>
  );
}
