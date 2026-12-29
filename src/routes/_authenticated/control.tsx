import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { requestPasswordReset } from "@/lib/access-control.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export const Route = createFileRoute("/_authenticated/control")({
  head: () => ({ meta: [{ title: "Control room — SHILLINGITRACK" }] }),
  component: ControlRoom,
});

type Row = { id: string; email: string; joined: string; last_seen: string | null; role: string | null; status: string | null; notes: { note: string; at: string }[] };
const db = supabase as unknown as { rpc: (fn: string, args?: object) => Promise<{ data: unknown; error: { message: string } | null }> };
const day = (d: string | null) => (d ? new Date(d).toLocaleDateString("en-KE", { day: "numeric", month: "short", year: "numeric" }) : "never");

function ControlRoom() {
  const users = useQuery({
    queryKey: ["admin-users"],
    retry: false,
    queryFn: async () => {
      const { data, error } = await db.rpc("admin_users");
      if (error) throw new Error(error.message);
      return data as Row[];
    },
  });
  if (users.isLoading) return <p className="p-6 text-sm text-muted-foreground">Loading…</p>;
  if (users.error) return <p role="alert" className="p-6 text-sm">{users.error.message}</p>;
  return (
    <div className="mx-auto max-w-3xl space-y-4 p-4 md:p-8">
      <h1 className="font-display text-xl font-semibold">Control room</h1>
      <p className="text-xs text-muted-foreground">{users.data!.length} account(s). No transactions are shown here.</p>
      {users.data!.map((u) => <UserCard key={u.id} user={u} reload={() => void users.refetch()} />)}
    </div>
  );
}

function UserCard({ user, reload }: { user: Row; reload: () => void }) {
  const [note, setNote] = useState("");
  const reset = useServerFn(requestPasswordReset);
  const paused = user.status === "revoked";
  const run = async (fn: string, args: object, done: string) => {
    const { error } = await db.rpc(fn, args);
    if (error) return toast.error(error.message);
    toast.success(done);
    setNote("");
    reload();
  };
  return (
    <section className="card-surface space-y-3 p-4">
      <div>
        <p className="break-all text-sm font-medium">{user.email}</p>
        <p className="text-xs text-muted-foreground">
          {user.role ?? "not invited"} · {paused ? "paused" : "active"} · joined {day(user.joined)} · last sign-in {day(user.last_seen)}
        </p>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant="outline" onClick={async () => {
          try {
            await reset({ data: { email: user.email, redirectTo: `${window.location.origin}/reset-password` } });
            toast.success("Reset email requested");
          } catch { toast.error("Could not request the email."); }
        }}>Send password reset</Button>
        {user.role !== "owner" && (
          <Button size="sm" variant="outline" onClick={() => void run("admin_set_paused", { target: user.id, paused: !paused }, paused ? "Account resumed" : "Account paused")}>
            {paused ? "Resume" : "Pause"}
          </Button>
        )}
      </div>
      {user.notes.map((n) => <p key={n.at} className="text-xs"><span className="text-muted-foreground">{day(n.at)}: </span>{n.note}</p>)}
      <div className="flex gap-2">
        <Input value={note} maxLength={2000} onChange={(e) => setNote(e.target.value)} placeholder="Support note" />
        <Button size="sm" disabled={!note.trim()} onClick={() => void run("admin_add_note", { target: user.id, body: note }, "Note saved")}>Add</Button>
      </div>
    </section>
  );
}
