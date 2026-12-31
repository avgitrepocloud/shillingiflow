import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/components/auth-provider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";

type Referral = { code: string; used: number; can_redeem: boolean };
const db = supabase as unknown as { rpc: (fn: string, args?: object) => Promise<{ data: unknown; error: { message: string } | null }> };

export function useReferral() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ["referral", user?.id],
    enabled: !!user,
    queryFn: async () => (await db.rpc("my_referral")).data as Referral | null,
  });
}

/** Asked once, just after a new account is confirmed. */
export function ReferralPrompt() {
  const { user } = useAuth();
  const { data } = useReferral();
  const qc = useQueryClient();
  const [code, setCode] = useState("");
  const [closed, setClosed] = useState(() => typeof localStorage !== "undefined" && !!localStorage.getItem(`ref-asked-${user?.id}`));
  const close = () => { localStorage.setItem(`ref-asked-${user?.id}`, "1"); setClosed(true); };
  const redeem = async (e: React.FormEvent) => {
    e.preventDefault();
    const { error } = await db.rpc("redeem_code", { p_code: code });
    if (error) return toast.error(error.message);
    toast.success("Code accepted. Your friend just got 7 free days.");
    close();
    void qc.invalidateQueries({ queryKey: ["referral"] });
  };
  return (
    <Dialog open={!!data?.can_redeem && !closed} onOpenChange={(o) => !o && close()}>
      <DialogContent className="max-w-sm">
        <DialogTitle>Do you have a referral code?</DialogTitle>
        <DialogDescription>Enter your friend’s code, or skip.</DialogDescription>
        <form onSubmit={redeem} className="space-y-3">
          <Input value={code} maxLength={6} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="e.g. 4DG5GY" aria-label="Referral code" />
          <Button type="submit" disabled={code.length !== 6} className="w-full bg-[color:var(--color-gold)] text-[color:var(--color-gold-foreground)]">Apply code</Button>
          <Button type="button" variant="ghost" className="w-full" onClick={close}>No, skip</Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
