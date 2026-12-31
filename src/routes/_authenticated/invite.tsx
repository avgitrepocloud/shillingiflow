import { createFileRoute } from "@tanstack/react-router";
import { Gift } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useReferral } from "@/components/referral-prompt";

export const Route = createFileRoute("/_authenticated/invite")({
  head: () => ({ meta: [{ title: "Invite friends — SHILLINGI FLOW" }] }),
  component: InvitePage,
});

function InvitePage() {
  const { data } = useReferral();
  const share = async () => {
    const text = `Join me on SHILLINGI FLOW: ${window.location.origin}/auth and enter my code ${data?.code}`;
    try {
      if (navigator.share) await navigator.share({ text });
      else { await navigator.clipboard.writeText(text); toast.success("Invite copied"); }
    } catch { /* sharing was cancelled */ }
  };
  return (
    <div className="mx-auto max-w-md space-y-5 p-4 md:p-8">
      <section className="hero rounded-3xl p-6 text-center">
        <Gift className="mx-auto h-10 w-10" />
        <h1 className="mt-3 font-display text-2xl font-semibold">Get up to 35 free days</h1>
        <p className="mt-4 text-xs opacity-80">Your code</p>
        <p className="num text-4xl font-bold tracking-[0.2em]">{data?.code ?? "······"}</p>
        <Button className="mt-4 rounded-full bg-white px-8 text-[#0f0f0f] hover:bg-white/90" disabled={!data} onClick={share}>Share invite</Button>
      </section>
      <p className="text-center text-sm">{data?.used ?? 0} of 5 rewards earned</p>
      <ol className="card-surface space-y-3 p-5 text-sm">
        <li><b>1. Share your code</b> with a friend who is new to SHILLINGI FLOW.</li>
        <li><b>2. They sign up</b>, confirm their email and enter your code.</li>
        <li><b>3. You get 7 free days</b> straight away, up to 5 times.</li>
      </ol>
    </div>
  );
}
