import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { RotateCcw, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/_authenticated/recycle")({
  head: () => ({ meta: [{ title: "Recycle bin — SHILLINGI FLOW" }] }),
  component: RecyclePage,
});

type Item = { key: string; at: string; what: string; n: number; label: string | null };
const db = supabase as unknown as { rpc: (fn: string, args: object) => Promise<{ data: unknown; error: { message: string } | null }> };

function RecyclePage() {
  const qc = useQueryClient();
  const { data, isLoading } = useQuery({ queryKey: ["bin"], queryFn: async () => (await db.rpc("bin_list", { is_crm: false })).data as Item[] | null });
  const restore = async (key: string) => {
    const { error } = await db.rpc("bin_restore", { p_key: key, is_crm: false });
    if (error) return toast.error(error.message);
    toast.success("Restored");
    void qc.invalidateQueries();
  };
  return (
    <div className="mx-auto max-w-xl space-y-3 p-4 md:p-8">
      <h1 className="flex items-center gap-2 font-display text-xl font-semibold"><Trash2 className="h-5 w-5" />Recycle bin</h1>
      <p className="text-xs text-muted-foreground">Deleted items stay here for 30 days.</p>
      {!isLoading && !data?.length && <p className="card-surface p-6 text-sm text-muted-foreground">Nothing here.</p>}
      {data?.map((i) => (
        <div key={i.key} className="card-surface flex items-center gap-3 p-4">
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm">{i.label ?? i.what}</p>
            <p className="text-xs text-muted-foreground">{i.what.replace(/_/g, " ")}{i.n > 1 ? ` (${i.n} records)` : ""}, {new Date(i.at).toLocaleDateString("en-KE")}</p>
          </div>
          <Button size="sm" variant="outline" onClick={() => void restore(i.key)}><RotateCcw className="mr-1 h-3 w-3" />Restore</Button>
        </div>
      ))}
    </div>
  );
}
