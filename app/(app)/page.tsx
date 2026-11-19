import Link from "next/link";
import type { ReactNode } from "react";
import { Boxes, Factory, Tractor, Wallet, type LucideIcon } from "lucide-react";

// Sample data: replace with Prisma queries.
const summary = [
  { label: "Sales today", value: "₱48,250", note: "₱41,900 yesterday" },
  { label: "Items below reorder level", value: "7", note: "2 are out of stock" },
  { label: "Farm tasks due this week", value: "12", note: "4 are due today" },
  { label: "Payables due in 7 days", value: "₱126,400", note: "3 supplier invoices" },
];

const attention: {
  icon: LucideIcon;
  text: string;
  action: string;
  href: string;
}[] = [
  { icon: Boxes, text: "Layer feed (50 kg sack) is down to 6 sacks", action: "Reorder", href: "/purchasing" },
  { icon: Tractor, text: "Banana block B is ready to harvest on Monday", action: "Open farm", href: "/farm" },
  { icon: Factory, text: "Batch 114 finishes packing today", action: "View batch", href: "/production" },
  { icon: Wallet, text: "Lipa Agri Supply invoice is due Nov 24", action: "Pay invoice", href: "/finance/payables" },
];

const recentSales = [
  { time: "9:42 AM", detail: "Eggs (3 trays), rice 25 kg", amount: "₱2,140" },
  { time: "9:15 AM", detail: "Native chicken ×2", amount: "₱1,300" },
  { time: "8:50 AM", detail: "Banana (lakatan) 15 kg", amount: "₱900" },
  { time: "8:20 AM", detail: "Feed, layer 50 kg ×4", amount: "₱6,000" },
];

function Panel({
  title,
  href,
  linkLabel,
  children,
}: {
  title: string;
  href: string;
  linkLabel: string;
  children: ReactNode;
}) {
  return (
    <section className="rounded-lg border border-line bg-surface">
      <header className="flex items-center justify-between border-b border-line px-4 py-3">
        <h2 className="text-sm font-semibold">{title}</h2>
        <Link href={href} className="text-sm text-lake underline-offset-2 hover:underline">
          {linkLabel}
        </Link>
      </header>
      {children}
    </section>
  );
}

export default function DashboardPage() {
  return (
    <div className="space-y-6">
      {/* Summary: one bordered band, cells divided by hairlines */}
      <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-line bg-line lg:grid-cols-4">
        {summary.map((s) => (
          <div key={s.label} className="bg-surface p-4">
            <dt className="text-sm text-muted">{s.label}</dt>
            <dd className="mt-1 text-2xl font-semibold tabular-nums">{s.value}</dd>
            <p className="mt-1 text-xs text-muted">{s.note}</p>
          </div>
        ))}
      </dl>

      <div className="grid gap-6 lg:grid-cols-5">
        <div className="lg:col-span-3">
          <Panel title="Needs attention" href="/inventory" linkLabel="See all alerts">
            <ul className="divide-y divide-line">
              {attention.map(({ icon: Icon, text, action, href }) => (
                <li key={text} className="flex items-center gap-3 px-4 py-3">
                  <Icon className="size-4.5 shrink-0 text-muted" aria-hidden />
                  <span className="flex-1 text-sm">{text}</span>
                  <Link
                    href={href}
                    className="shrink-0 rounded-md border border-line px-3 py-1 text-sm hover:bg-field"
                  >
                    {action}
                  </Link>
                </li>
              ))}
            </ul>
          </Panel>
        </div>

        <div className="lg:col-span-2">
          <Panel title="Recent sales" href="/reports" linkLabel="Open reports">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <caption className="sr-only">Sales recorded today at Main Store</caption>
                <thead className="sr-only">
                  <tr>
                    <th scope="col">Time</th>
                    <th scope="col">Items</th>
                    <th scope="col">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {recentSales.map((r) => (
                    <tr key={r.time}>
                      <td className="px-4 py-3 whitespace-nowrap text-muted tabular-nums">{r.time}</td>
                      <td className="py-3">{r.detail}</td>
                      <td className="px-4 py-3 text-right font-medium tabular-nums">{r.amount}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Panel>
        </div>
      </div>
    </div>
  );
}