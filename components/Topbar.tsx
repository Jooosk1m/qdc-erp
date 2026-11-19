import { Bell, Search } from "lucide-react";

export default function TopBar() {
  return (
    <header className="sticky top-0 z-10 flex h-16 items-center gap-3 border-b border-(--line) bg-(--canvas)/90 px-4 backdrop-blur sm:px-6">
      <label className="relative w-full max-w-70">
        <span className="sr-only">Search</span>
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-(--mute)" aria-hidden />
        <input
          type="search"
          placeholder="Search anything..."
          className="h-10 w-full rounded-full border border-(--line) bg-white pl-10 pr-14 text-sm placeholder:text-(--mute) outline-offset-2 focus-visible:outline-2 focus-visible:outline-(--acc)"
        />
        <kbd className="absolute right-3 top-1/2 -translate-y-1/2 rounded-md border border-(--line) bg-(--canvas) px-1.5 py-0.5 text-[11px] text-(--mute)">
          ⌘ K
        </kbd>
      </label>

      <div className="ml-auto flex items-center gap-2">
        <button
          aria-label="Notifications, 3 new"
          className="relative grid h-10 w-10 place-items-center rounded-full border border-(--line) bg-white outline-offset-2 hover:bg-(--canvas) focus-visible:outline-2 focus-visible:outline-(--acc)"
        >
          <Bell className="h-4.5 w-4.5" aria-hidden />
          <span className="absolute right-2.5 top-2.5 h-2 w-2 rounded-full bg-[#e5484d] ring-2 ring-white" />
        </button>
        <button
          aria-label="Account menu"
          className="grid h-10 w-10 place-items-center rounded-full bg-(--acc) text-sm font-medium text-white outline-offset-2 focus-visible:outline-2 focus-visible:outline-(--acc)"
        >
          AV
        </button>
      </div>
    </header>
  );
}
