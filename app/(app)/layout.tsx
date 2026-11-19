import Sidebar from "@/components/Sidebar";

import TopBar from "@/components/Topbar";

// Every page inside app/(app)/ gets this shell automatically.
export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen bg-(--canvas) text-(--ink)">
      <Sidebar />
      <div className="min-w-0 flex-1">
        <TopBar />
        <main className="p-4 sm:p-6">{children}</main>
      </div>
    </div>
  );
}
