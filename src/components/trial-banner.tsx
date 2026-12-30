import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/components/auth-provider";

type Access = { exempt: boolean; ends: string; paid: boolean };

export function TrialBanner() {
  const { user } = useAuth();
  const [hidden, setHidden] = useState(false);
  const { data } = useQuery({
    queryKey: ["my-access", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const db = supabase as unknown as { rpc: (fn: string) => Promise<{ data: Access | null }> };
      return (await db.rpc("my_access")).data;
    },
  });
  if (!data || data.exempt) return null;
  const days = Math.ceil((new Date(data.ends).getTime() - Date.now()) / 86_400_000);
  if (days > 3 || (days > 0 && hidden)) return null;
  return (
    <div role="status" className="flex items-center justify-center gap-3 border-b border-[color:var(--color-negative)] px-4 py-2 text-center text-sm">
      <span>{days > 0 ? `Your ${data.paid ? "access" : "free trial"} ends in ${days} ${days === 1 ? "day" : "days"}.` : "Your access has ended. You can view and download your data, but not add to it."}</span>
      {days > 0 && <button type="button" className="underline" onClick={() => setHidden(true)}>Dismiss</button>}
    </div>
  );
}
