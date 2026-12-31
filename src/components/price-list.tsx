import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

type Pricing = { prices: { pack: string; months: number; kes: number | null; usd: number | null }[]; offer: { code: string; label: string; percent: number } | null };
const db = supabase as unknown as { rpc: (fn: string, args?: object) => Promise<{ data: unknown; error: { message: string } | null }> };

export function usePricing() {
  return useQuery({ queryKey: ["pricing"], queryFn: async () => (await db.rpc("pricing")).data as Pricing | null }).data;
}

export function Price({ pricing, pack, months, currency }: { pricing: Pricing | null | undefined; pack: string; months: number; currency: "kes" | "usd" }) {
  const base = pricing?.prices.find((p) => p.pack === pack && p.months === months)?.[currency];
  if (!base) return <>Price coming soon</>;
  const off = pricing?.offer?.percent ?? 0;
  const fmt = (n: number) => `${currency === "kes" ? "KSh" : "US$"} ${n.toLocaleString("en-KE", { maximumFractionDigits: currency === "kes" ? 0 : 2 })}`;
  return <>{off > 0 && <s className="mr-1 opacity-60">{fmt(base)}</s>}<b className="text-foreground">{fmt(base * (1 - off / 100))}</b></>;
}

export function PromoBox({ pricing }: { pricing: Pricing | null | undefined }) {
  const [code, setCode] = useState("");
  const qc = useQueryClient();
  const apply = async () => {
    const { data, error } = await db.rpc("claim_offer", { p_code: code });
    if (error || !data) return toast.error(error?.message ?? "That code is not valid.");
    toast.success("Code applied");
    void qc.invalidateQueries({ queryKey: ["pricing"] });
  };
  return (
    <div className="space-y-2">
      {pricing?.offer && <p className="text-center text-sm font-semibold text-[color:var(--color-gold)]">{pricing.offer.percent}% off{pricing.offer.label ? `: ${pricing.offer.label}` : ""}</p>}
      <div className="flex gap-2">
        <Input value={code} maxLength={12} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="Promo code" aria-label="Promo code" />
        <Button type="button" variant="outline" disabled={code.length < 3} onClick={apply}>Apply</Button>
      </div>
    </div>
  );
}
