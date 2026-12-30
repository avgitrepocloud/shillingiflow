import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { toast } from "sonner";
import { useAuth } from "@/components/auth-provider";
import { LegalFooter } from "@/components/legal-footer";

import { Intro } from "@/components/intro";
import { attemptSignIn, requestPasswordReset } from "@/lib/access-control.functions";
import { startPasskeyAuthentication, finishPasskeyAuthentication } from "@/lib/passkeys.functions";
import { Fingerprint, Lock, Mail, ShieldCheck } from "lucide-react";

export const Route = createFileRoute("/auth")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Sign in — SHILLINGI FLOW" },
      { name: "description", content: "Sign in or create your SHILLINGI FLOW account." },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: AuthPage,
});

type Mode = "signin" | "signup" | "forgot" | "mfa";

function AuthPage() {
  const [mode, setMode] = useState<Mode>("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  // MFA challenge state
  const [mfaFactorId, setMfaFactorId] = useState<string | null>(null);
  const [mfaChallengeId, setMfaChallengeId] = useState<string | null>(null);
  const [mfaCode, setMfaCode] = useState("");

  const { user } = useAuth();
  const navigate = useNavigate();
  const doSignIn = useServerFn(attemptSignIn);
  const [intro, setIntro] = useState(false);
  useEffect(() => {
    try { setIntro(!localStorage.getItem("intro-seen")); } catch { /* storage blocked: skip the intro */ }
  }, []);
  const doReset = useServerFn(requestPasswordReset);
  const startPasskey = useServerFn(startPasskeyAuthentication);
  const finishPasskey = useServerFn(finishPasskeyAuthentication);

  const passkeySignIn = async () => {
    if (!email) { toast.error("Enter your email first."); return; }
    if (typeof window === "undefined" || !window.PublicKeyCredential) {
      toast.error("This browser does not support passkeys.");
      return;
    }
    setBusy(true);
    try {
      const start = await startPasskey({ data: { email } });
      if (!start.ok) { toast.error(start.message); return; }
      const { startAuthentication } = await import("@simplewebauthn/browser");
      const response = await startAuthentication({ optionsJSON: start.options as never });
      const res = await finishPasskey({ data: { email, response } });
      if (!res.ok) { toast.error(res.message); return; }
      const { error } = await supabase.auth.verifyOtp({ type: "email", token_hash: res.tokenHash });
      if (error) throw new Error(error.message);
      await continueAfterSession();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Passkey sign-in failed";
      toast.error(/NotAllowed/i.test(msg) ? "Passkey prompt cancelled." : msg);
    } finally {
      setBusy(false);
    }
  };

  const continueAfterSession = async () => {
    // Detect required MFA step-up
    const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
    if (aal?.nextLevel === "aal2" && aal.currentLevel !== "aal2") {
      const { data: factors } = await supabase.auth.mfa.listFactors();
      const totp = factors?.totp?.find((f) => f.status === "verified");
      if (totp) {
        const { data: challenge, error } = await supabase.auth.mfa.challenge({ factorId: totp.id });
        if (error || !challenge) { toast.error(error?.message ?? "Could not start 2FA"); return; }
        setMfaFactorId(totp.id);
        setMfaChallengeId(challenge.id);
        setMode("mfa");
        return;
      }
    }
    navigate({ to: "/dashboard", replace: true });
  };

  // Never jump to the dashboard directly: a signed-in session may still owe a two-step code.
  useEffect(() => {
    if (user && (mode === "signin" || mode === "signup") && !busy) void continueAfterSession();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, mode, busy]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      if (mode === "forgot") {
        await doReset({ data: { email, redirectTo: `${window.location.origin}/reset-password` } });
        // Always generic — don't reveal existence.
        toast.success("If that address has an account, a reset link is on the way.");
        setMode("signin");
        return;
      }
      if (mode === "mfa") {
        if (!mfaFactorId || !mfaChallengeId) return;
        const { error } = await supabase.auth.mfa.verify({
          factorId: mfaFactorId, challengeId: mfaChallengeId, code: mfaCode,
        });
        if (error) throw new Error(error.message);
        navigate({ to: "/dashboard", replace: true });
        return;
      }
      if (mode === "signup") {
        const { error } = await supabase.auth.signUp({ email, password, options: { emailRedirectTo: `${window.location.origin}/auth` } });
        if (error) throw new Error(error.message);
        toast.success("Check your email and click the link to confirm your account.", { duration: 12000 });
        setMode("signin"); setPassword("");
        return;
      }
      // signin
      const res = await doSignIn({ data: { email, password } });
      if (!res.ok) { toast.error(res.message); return; }
      const { error } = await supabase.auth.setSession(res.session);
      if (error) throw new Error(error.message);
      await continueAfterSession();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Sign in failed");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col">
      {intro && <Intro onDone={(next) => {
        try { localStorage.setItem("intro-seen", "1"); } catch { /* ignore */ }
        setMode(next); setIntro(false);
      }} />}
      <div className="flex flex-1 items-center justify-center px-4 py-10">
      <div className="w-full max-w-sm">

        <div className="mb-8 text-center">
          <div className="mb-3 inline-flex h-10 w-10 items-center justify-center rounded-lg bg-[color:var(--color-gold)] text-[color:var(--color-gold-foreground)] font-display font-bold">S</div>
          <h1 className="font-display text-2xl font-semibold">SHILLINGI FLOW</h1>
          <p className="mt-1 text-sm text-muted-foreground">Every shilling, clear direction.</p>
        </div>

        <form onSubmit={submit} className="card-surface space-y-4 p-6">
          {mode === "mfa" ? (
            <>
              <div className="flex items-center gap-2 text-sm">
                <ShieldCheck className="h-4 w-4 text-[color:var(--color-gold)]" />
                <span>Enter the 6-digit code from your authenticator app.</span>
              </div>
              <Input
                inputMode="numeric" autoComplete="one-time-code" maxLength={6}
                value={mfaCode} onChange={(e) => setMfaCode(e.target.value.replace(/\D/g, ""))}
                placeholder="123456" className="tracking-[0.5em] text-center text-lg"
              />
              <Button type="submit" disabled={busy || mfaCode.length !== 6}
                className="w-full bg-[color:var(--color-gold)] text-[color:var(--color-gold-foreground)] hover:bg-[color:var(--color-gold)]/90">
                {busy ? "Verifying…" : "Verify"}
              </Button>
              <button type="button" onClick={async () => {
                  await supabase.auth.signOut({ scope: "local" }); // this device only
                  setMode("signin"); setPassword(""); setMfaCode("");
                  setMfaFactorId(null); setMfaChallengeId(null);
                }} className="w-full text-center text-xs text-muted-foreground hover:text-foreground">
                Cancel and sign out
              </button>
            </>
          ) : (
            <>
              <div>
                <label className="mb-1.5 flex items-center gap-1.5 text-xs text-muted-foreground">
                  <Mail className="h-3 w-3" /> Email
                </label>
                <Input type="email" required autoComplete="email" value={email}
                  onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" />
              </div>
              {(mode === "signin" || mode === "signup") && (
                <div>
                  <div className="mb-1.5 flex items-center justify-between">
                    <label className="flex items-center gap-1.5 text-xs text-muted-foreground">
                      <Lock className="h-3 w-3" /> Password
                    </label>
                    {mode === "signin" && <button type="button" onClick={() => setMode("forgot")}
                      className="text-xs text-[color:var(--color-gold)] hover:underline">
                      Forgot?
                    </button>}
                  </div>
                  <PasswordInput required minLength={8} autoComplete={mode === "signup" ? "new-password" : "current-password"}
                    value={password} onChange={(e) => setPassword(e.target.value)} />
                </div>
              )}
              <Button type="submit" disabled={busy}
                className="w-full bg-[color:var(--color-gold)] text-[color:var(--color-gold-foreground)] hover:bg-[color:var(--color-gold)]/90">
                {busy ? "Please wait…" : mode === "signin" ? "Sign in" : mode === "signup" ? "Create account" : "Send reset link"}
              </Button>

              {mode === "signin" && (
                <button
                  type="button"
                  onClick={passkeySignIn}
                  disabled={busy}
                  className="flex w-full items-center justify-center gap-2 rounded-md border border-[color:var(--color-hairline)] px-3 py-2 text-xs text-muted-foreground hover:bg-[color:var(--color-surface-2)]"
                >
                  <Fingerprint className="h-4 w-4" />
                  Use passkey / biometric
                </button>
              )}

              {mode === "forgot" && (
                <button type="button" onClick={() => setMode("signin")}
                  className="w-full text-center text-xs text-muted-foreground hover:text-foreground">
                  Back to sign in
                </button>
              )}
            </>
          )}
        </form>

        {(mode === "signin" || mode === "signup") && (
          <button type="button" onClick={() => setMode(mode === "signin" ? "signup" : "signin")}
            className="mt-6 w-full text-center text-sm text-[color:var(--color-gold)] hover:underline">
            {mode === "signin" ? "New here? Create an account" : "Already have an account? Sign in"}
          </button>
        )}
      </div>
      </div>
      <LegalFooter />
    </div>
  );
}

