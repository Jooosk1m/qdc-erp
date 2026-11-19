"use client";

import { Fragment, useSyncExternalStore, type ReactNode, type RefObject } from "react";
import { usePathname } from "next/navigation";
import { ChevronRight, Menu } from "lucide-react";
import { titleFor } from "@/lib/nav";

const dateFormat = new Intl.DateTimeFormat("en-PH", {
  weekday: "short",
  day: "numeric",
  month: "short",
  year: "numeric",
});
const noopSubscribe = () => () => {};

type TopbarProps = {
  onMenuClick: () => void;
  menuRef?: RefObject<HTMLButtonElement | null>;
  /** Page-level actions (e.g. "New sale") render on the right. */
  children?: ReactNode;
};

export default function Topbar({ onMenuClick, menuRef, children }: TopbarProps) {
  const pathname = usePathname();
  const { title, parent } = titleFor(pathname);
  // Empty on the server, real date on the client: no hydration mismatch.
  const today = useSyncExternalStore(noopSubscribe, () => dateFormat.format(new Date()), () => "");
  const trail = parent ? [parent, title] : [title];

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center gap-2 border-b border-line bg-surface px-3 md:px-6">
      <button
        ref={menuRef}
        type="button"
        onClick={onMenuClick}
        aria-label="Open navigation"
        className="grid size-11 shrink-0 place-items-center rounded-lg text-ink outline-none transition-colors duration-150 hover:bg-ground active:bg-line focus-visible:ring-2 focus-visible:ring-accent lg:hidden"
      >
        <Menu className="size-5" strokeWidth={1.75} aria-hidden />
      </button>

      <nav aria-label="Breadcrumb" className="min-w-0 flex-1">
        <ol className="flex min-w-0 items-center gap-1.5 text-lg font-semibold leading-6">
          {trail.map((label, i) => {
            const last = i === trail.length - 1;
            return (
              <Fragment key={label}>
                {i > 0 && (
                  <ChevronRight className="size-4 shrink-0 text-ink-muted" strokeWidth={2} aria-hidden />
                )}
                <li
                  aria-current={last ? "page" : undefined}
                  className={`truncate ${last ? "text-ink" : "text-ink-muted font-medium"}`}
                >
                  {label}
                </li>
              </Fragment>
            );
          })}
        </ol>
      </nav>

      <div className="flex shrink-0 items-center gap-3">
        <span className="hidden min-w-38 text-right text-sm text-ink-muted md:block">{today}</span>
        {children}
      </div>
    </header>
  );
}