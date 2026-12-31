import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Bell, Check, Crown, Star, User } from "lucide-react";
import { Price, PromoBox, usePricing } from "@/components/price-list";
import { useWorkspace } from "@/components/workspace-provider";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/components/auth-provider";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";

type Pack = "personal" | "business" | "both";
type Access = { exempt: boolean; ends: string; paid: boolean; pack: Pack | null };

const PACKS: Record<Pack, { name: string; includes: string[] }> = {
  personal: { name: "Personal", includes: ["Money in and out with quick entry", "Debts, savings, investments and goals", "Budgets and reports"] },
  business: { name: "Business", includes: ["Business money in and out", "Clients, projects and invoices", "Equipment and business reports"] },
  both: { name: "Personal + Business", includes: ["Everything in Personal", "Everything in Business", "One sign-in for both sides"] },
};
const SIX_HOURS = 6 * 3_600_000;
const gold = "bg-[color:var(--color-gold)] text-[color:var(--color-gold-foreground)] hover:bg-[color:var(--color-gold)]/90";

export function TrialBanner() {
  const { user } = useAuth();
  const { workspace, setWorkspace } = useWorkspace();
  const [open, setOpen] = useState(false);
  const [choice, setChoice] = useState<Pack>("both");
  const [hidden, setHidden] = useState(false);
  const [months, setMonths] = useState(1);
  const [currency, setCurrency] = useState<"kes" | "usd">("kes");
  const pricing = usePricing();
  const { data } = useQuery({
    queryKey: ["my-access", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const db = supabase as unknown as { rpc: (fn: string) => Promise<{ data: Access | null }> };
      return (await db.rpc("my_access")).data;
    },
  });

  // A blocked save shows the packs instead of a small error message.
  useEffect(() => {
    const show = () => { setOpen(true); setTimeout(() => toast.dismiss(), 300); };
    window.addEventListener("shilingi:upgrade", show);
    return () => window.removeEventListener("shilingi:upgrade", show);
  }, []);
  // Live countdown to the real end time.
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);

  const active = data && !data.exempt ? data : null;
  const days = active ? Math.ceil((new Date(active.ends).getTime() - Date.now()) / 86_400_000) : null;
  const only = active?.paid && active.pack !== "both" ? active.pack : null;

  // Trying to open the side that is not in the pack: sell that side.
  useEffect(() => {
    if (only && workspace !== only) {
      setChoice(workspace);
      setOpen(true);
      setWorkspace(only);
    }
  }, [only, workspace, setWorkspace]);

  // Ended: show the packs at every sign-in.
  useEffect(() => {
    if (!user || days === null || days > 0) return;
    const key = `ended-${user.id}-${user.last_sign_in_at}`;
    try {
      if (sessionStorage.getItem(key)) return;
      sessionStorage.setItem(key, "1");
    } catch { /* storage blocked */ }
    setOpen(true);
  }, [user, days]);

  // Last 3 days: at most 2 reminders a day, at least 6 hours apart.
  useEffect(() => {
    if (!user || days === null || days > 3 || days <= 0) return;
    const remind = () => {
      const key = `remind-${user.id}`;
      const today = new Date().toDateString();
      try {
        const last = JSON.parse(localStorage.getItem(key) ?? "{}") as { day?: string; count?: number; at?: number };
        const count = last.day === today ? (last.count ?? 0) : 0;
        if (count >= 2 || Date.now() - (last.at ?? 0) < SIX_HOURS) return;
        localStorage.setItem(key, JSON.stringify({ day: today, count: count + 1, at: Date.now() }));
      } catch { return; }
      setOpen(true);
    };
    remind();
    const timer = setInterval(remind, 10 * 60_000);
    return () => clearInterval(timer);
  }, [user, days]);

  if (!active || days === null) return null;
  const ended = days <= 0;
  const trial = !active.paid;
  const left = `${days} ${days === 1 ? "day" : "days"}`;
  const s = Math.max(0, Math.floor((new Date(active.ends).getTime() - now) / 1000));
  const countdown = `${Math.floor(s / 86400)}d ${Math.floor(s / 3600) % 24}h ${Math.floor(s / 60) % 60}m ${s % 60}s`;
  const plan = active.paid && active.pack ? `${PACKS[active.pack].name} pack` : "Free trial";

  return (
    <>
      {ended || (days <= 3 && !hidden) ? (
        <div role="status" className="urgent m-3 flex flex-wrap items-center gap-3 rounded-2xl p-4 text-sm">
          <Bell className="h-7 w-7 shrink-0 animate-bounce motion-reduce:animate-none" />
          <span className="min-w-0 flex-1 font-medium">
            {ended ? "Your access has ended. You can view and download, but not add." : <>Your {trial ? "free trial" : "access"} ends in <b className="num text-lg">{countdown}</b></>}
          </span>
          <Button className="rounded-full bg-white text-[#0f0f0f] hover:bg-white/90" onClick={() => setOpen(true)}>See packs</Button>
          {!ended && <Button variant="outline" className="rounded-full border-white/60 bg-transparent" onClick={() => setHidden(true)}>Dismiss</Button>}
        </div>
      ) : (
        <div className="flex justify-end px-4 pt-2">
          <button type="button" onClick={() => setOpen(true)} className="flex items-center gap-1.5 rounded-full border border-[color:var(--color-gold)] px-3 py-1 text-xs">
            <Crown className="h-3 w-3" />{plan} · {left} left
          </button>
        </div>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[92vh] max-w-md overflow-y-auto border-2 border-[#ffb020]">
          <div className="urgent -mx-2 rounded-2xl p-4 text-center">
            <Crown className="mx-auto h-8 w-8" />
            <p className="num mt-1 text-2xl font-bold">{ended ? "Adding entries is locked" : countdown}</p>
            <p className="text-xs">{ended ? "Join a pack to carry on tracking." : "Then adding new entries locks."}</p>
          </div>
          <DialogTitle className="text-center text-2xl">{ended ? "Keep your money on track" : "Choose your pack"}</DialogTitle>
          <DialogDescription className="text-center">{ended ? "Your records are safe. Join a pack to add to them again." : `${left} left on your ${trial ? "free trial" : "plan"}.`}</DialogDescription>
          {trial && !ended && (
            <ol className="space-y-3 text-sm">
              {([[User, "Today", "Everything is open, free."], [Bell, "Day 5", "We remind you the trial is ending."], [Star, "Day 7", "Join a pack to keep adding records."]] as const).map(([Icon, when, what]) => (
                <li key={when} className="flex items-center gap-3">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[color:var(--color-gold)] text-[color:var(--color-gold-foreground)]"><Icon className="h-4 w-4" /></span>
                  <span><b>{when}</b><br /><span className="text-muted-foreground">{what}</span></span>
                </li>
              ))}
            </ol>
          )}
          <div className="flex flex-wrap items-center justify-center gap-2">
            {[1, 6, 12].map((m) => <Button key={m} type="button" size="sm" variant={months === m ? "default" : "outline"} onClick={() => setMonths(m)}>{m === 1 ? "Monthly" : `${m} months`}</Button>)}
            <Button type="button" size="sm" variant="ghost" onClick={() => setCurrency(currency === "kes" ? "usd" : "kes")}>{currency === "kes" ? "Show USD" : "Show KSh"}</Button>
          </div>
          {(Object.keys(PACKS) as Pack[]).map((p) => (
            <button key={p} type="button" aria-pressed={choice === p} onClick={() => setChoice(p)}
              className={`rounded-xl border-2 p-4 text-left ${choice === p ? "border-[color:var(--color-gold)] bg-[color:var(--color-surface-2)]" : "border-[color:var(--color-hairline)]"}`}>
              <span className="flex justify-between gap-2 font-semibold"><span>{PACKS[p].name}</span><span className="text-xs font-normal text-muted-foreground"><Price pricing={pricing} pack={p} months={months} currency={currency} /></span></span>
              {choice === p && PACKS[p].includes.map((line) => (
                <span key={line} className="mt-1.5 flex items-center gap-2 text-sm"><Check className="h-4 w-4 shrink-0 text-[color:var(--color-gold)]" />{line}</span>
              ))}
            </button>
          ))}
          <PromoBox pricing={pricing} />
          <Button asChild className={`rounded-full py-6 ${gold}`}>
            <a href={`mailto:projectfilesav@gmail.com?subject=${encodeURIComponent(`I want the ${PACKS[choice].name} pack (${months} months)`)}&body=${encodeURIComponent(`My account: ${user?.email ?? ""}\nOffer code: ${pricing?.offer?.code ?? "none"}`)}`}>Ask to join {PACKS[choice].name}</a>
          </Button>
        </DialogContent>
      </Dialog>
    </>
  );
}
