import { ChevronLeft, ChevronRight } from "lucide-react";

type Props = { page: number; pageCount: number; total: number; noun: string; onPage: (p: number) => void };

const arrow =
  "grid size-11 place-items-center rounded-lg text-ink outline-none transition-colors hover:bg-ground focus-visible:ring-2 focus-visible:ring-accent disabled:opacity-40 disabled:hover:bg-transparent";

export default function Pagination({ page, pageCount, total, noun, onPage }: Props) {
  return (
    <div className="flex items-center justify-between border-t border-line px-4 py-3 text-sm text-ink-muted">
      <span>{total} {noun}{total === 1 ? "" : "s"}</span>
      {pageCount > 1 && <div className="flex items-center gap-3">
        <button aria-label="Previous page" disabled={page <= 1} onClick={() => onPage(page - 1)} className={arrow}>
          <ChevronLeft className="size-4" aria-hidden />
        </button>
        <span>Page {page} of {pageCount}</span>
        <button aria-label="Next page" disabled={page >= pageCount} onClick={() => onPage(page + 1)} className={arrow}>
          <ChevronRight className="size-4" aria-hidden />
        </button>
      </div>}
    </div>
  );
}
