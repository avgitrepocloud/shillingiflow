import { Link, useRouterState } from "@tanstack/react-router";
import { ArrowLeftRight, House, PieChart, Plus, User, Wallet } from "lucide-react";
import { fetchAll } from "@/lib/fetch-all";
import { ThemeToggle } from "./theme-toggle";
import { useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { useWorkspace } from "./workspace-provider";
import { useAuth } from "./auth-provider";
import { supabase } from "@/integrations/supabase/client";
import { QuickCapture } from "./quick-capture";
import { LegalFooter } from "./legal-footer";

import { formatCurrency } from "@/lib/format";
import { cn } from "@/lib/utils";

const nav = [
  { label: "Home", to: "/dashboard", icon: House, pages: [["/dashboard", "Home"]] },
  { label: "Transactions", to: "/transactions", icon: ArrowLeftRight, pages: [["/transactions", "In and out"], ["/recurring", "Recurring"], ["/search", "Search"]] },
  { label: "Money", to: "/debts", icon: Wallet, pages: [["/debts", "Debts"], ["/savings", "Savings"], ["/investments", "Investments"], ["/goals", "Goals"]] },
  { label: "Analytics", to: "/reports", icon: PieChart, pages: [["/reports", "Reports"], ["/budgets", "Budgets"]] },
  { label: "Profile", to: "/profile", icon: User, pages: [["/profile", "Profile"], ["/invite", "Invite"], ["/recycle", "Recycle bin"], ["/settings", "Settings"], ["/security", "Security"], ["/categories", "Categories"], ["/backup", "Backup"], ["/clients", "Clients"], ["/projects", "Projects"], ["/invoices", "Invoices"], ["/equipment", "Equipment"], ["/access-control", "Access"], ["/control", "Control"]] },
] as const;

const LOW_BALANCE_THRESHOLD = 500;


export function AppShell({ children }: { children: ReactNode }) {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const { workspace, setWorkspace, currency } = useWorkspace();
  const { user } = useAuth();
  const [captureOpen, setCaptureOpen] = useState(false);

  const { data: balance = 0 } = useQuery({
    queryKey: ["balance-alert", user?.id, workspace],
    enabled: !!user,
    refetchInterval: 30_000,
    queryFn: async () => {
      const data = await fetchAll((from, to) => supabase
        .from("transactions").select("amount, type")
        .eq("workspace", workspace).is("deleted_at", null).order("id").range(from, to));
      let bal = 0;
      for (const t of data) {
        const amt = Number(t.amount) || 0;
        if (t.type === "income" || t.type === "savings_withdrawal") bal += amt;
        else if (t.type === "expense" || t.type === "savings_deposit") bal -= amt;
      }
      return bal;
    },
  });
  const current = nav.find((n) => n.pages.some(([to]) => pathname === to || pathname.startsWith(to + "/")));
  const lowBalance = user != null && balance < LOW_BALANCE_THRESHOLD;


  return (
    <div className="flex min-h-screen w-full bg-background text-foreground">
      {/* Sidebar — desktop */}
      <aside className="navbar sticky top-0 hidden h-screen w-56 shrink-0 flex-col px-3 py-6 md:flex">
        <div className="mb-8 px-2 font-display text-sm font-semibold">SHILLINGI FLOW</div>
        <nav className="flex flex-col gap-1">
          {nav.map((n) => (
            <Link key={n.to} to={n.to} data-on={current === n} className="flex items-center gap-3 rounded-full px-4 py-2.5 text-sm">
              <n.icon className="h-4 w-4" />{n.label}
            </Link>
          ))}
        </nav>
      </aside>

      {/* Main */}
      <div className="flex min-w-0 flex-1 flex-col pb-20 md:pb-0">
        {/* Header */}
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-[color:var(--color-hairline)] bg-background/90 px-4 backdrop-blur md:px-6">
          <div className="flex items-center gap-3">
            {/* Workspace toggle */}
            <div className="flex items-center rounded-lg border border-[color:var(--color-hairline)] p-0.5">
              {(["personal", "business"] as const).map((w) => (
                <button
                  key={w}
                  onClick={() => setWorkspace(w)}
                  className={cn(
                    "rounded-md px-3 py-1 text-xs font-medium capitalize transition-colors",
                    workspace === w
                      ? "bg-[color:var(--color-surface-2)] text-foreground"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {w}
                </button>
              ))}
            </div>
            {lowBalance && (

              <span
                title={`Balance is below ${formatCurrency(LOW_BALANCE_THRESHOLD, { currency })}`}
                className="hidden items-center gap-1.5 rounded-md border border-[color:var(--color-negative)]/60 bg-[color:var(--color-negative)]/10 px-2 py-1 text-[11px] font-medium text-[color:var(--color-negative)] sm:inline-flex"
                style={{ animation: "low-balance-pulse 2.4s ease-in-out infinite" }}
              >
                <span className="h-1.5 w-1.5 rounded-full bg-[color:var(--color-negative)]" />
                Low balance · {formatCurrency(balance, { currency })}
              </span>
            )}
          </div>
          <div className="flex items-center gap-2">
          <ThemeToggle />
          <button
            onClick={() => setCaptureOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[color:var(--color-gold)] px-3 py-1.5 text-xs font-medium text-[color:var(--color-gold-foreground)] transition-opacity hover:opacity-90"
          >
            <Plus className="h-3.5 w-3.5" strokeWidth={2.5} />
            Quick add
            <kbd className="ml-1 hidden rounded bg-black/15 px-1.5 py-0.5 text-[10px] font-normal sm:inline">N</kbd>
          </button>
          </div>
        </header>

        {current && current.label !== "Profile" && current.pages.length > 1 && (
          <div className="flex gap-2 overflow-x-auto px-4 pt-3 md:px-6">
            {current.pages.map(([to, label]) => (
              <Link key={to} to={to} className={cn("shrink-0 rounded-full border border-[color:var(--color-hairline)] px-4 py-1.5 text-xs",
                pathname.startsWith(to) ? "bg-[color:var(--color-gold)] text-[color:var(--color-gold-foreground)]" : "bg-[color:var(--color-card)]")}>
                {label}
              </Link>
            ))}
          </div>
        )}


        <main className="flex-1">{children}</main>

        <LegalFooter className="mb-14 md:mb-0" />
      </div>


      {/* Bottom bar — phones */}
      <nav className="navbar fixed inset-x-3 bottom-3 z-30 flex rounded-full p-1.5 shadow-lg md:hidden">
        {nav.map((n) => (
          <Link key={n.to} to={n.to} data-on={current === n} className="flex min-w-0 flex-1 flex-col items-center gap-0.5 rounded-full py-1.5 text-[10px]">
            <n.icon className="h-5 w-5" /><span className="max-w-full truncate">{n.label}</span>
          </Link>
        ))}
      </nav>

      <QuickCapture open={captureOpen} onOpenChange={setCaptureOpen} />
      {lowBalance && <div className="low-balance-frame" aria-hidden="true" />}
    </div>

  );
}
