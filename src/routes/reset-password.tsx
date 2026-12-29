import { createFileRoute, Link } from "@tanstack/react-router";
import { useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";

export const Route = createFileRoute("/reset-password")({
  ssr: false,
  head: () => ({ meta: [{ title: "Reset password — SHILLINGITRACK" }] }),
  component: ResetPasswordPage,
});

const gold = "w-full bg-[color:var(--color-gold)] text-[color:var(--color-gold-foreground)] hover:bg-[color:var(--color-gold)]/90";

function ResetPasswordPage() {
  // The one-time token is only used when the button is pressed, so an email
  // scanner that merely opens the link cannot use it up.
  const [token] = useState(() => new URLSearchParams(window.location.search).get("token_hash"));
  const verified = useRef(false);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [factorId, setFactorId] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [done, setDone] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage("");
    if (password.length < 8) return setMessage("Use at least 8 characters.");
    if (password !== confirm) return setMessage("The two passwords do not match.");
    setBusy(true);
    try {
      if (!verified.current) {
        const { error } = await supabase.auth.verifyOtp({ type: "recovery", token_hash: token! });
        if (error) throw new Error("This link has expired or was already used. Request a new one from the sign-in page.");
        verified.current = true;
      }

      // Accounts with two-step verification must enter a code before changing the password.
      const { data: level, error: levelError } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
      if (levelError) throw levelError;
      if (level.nextLevel === "aal2" && level.currentLevel !== "aal2") {
        const { data: factors, error } = await supabase.auth.mfa.listFactors();
        if (error) throw error;
        const id = factors.totp[0]?.id;
        if (!id) throw new Error("Two-step verification is on, but no authenticator was found.");
        setFactorId(id);
        if (!code) return setMessage("Enter the 6-digit code from your authenticator app, then press the button again.");
        const { error: codeError } = await supabase.auth.mfa.challengeAndVerify({ factorId: id, code: code.trim() });
        if (codeError) throw codeError;
      }

      const { error } = await supabase.auth.updateUser({ password });
      if (error) throw error;
      // Sign out everywhere so only the new password works from now on.
      await supabase.auth.signOut({ scope: "global" });
      setDone(true);
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "The password was not changed. Try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center px-4">
      <div className="card-surface w-full max-w-sm space-y-4 p-6">
        {done ? (
          <>
            <h1 className="font-display text-xl font-semibold">Password changed</h1>
            <p className="text-sm text-muted-foreground">Sign in with your new password.</p>
            <Button asChild className={gold}><Link to="/auth">Go to sign in</Link></Button>
          </>
        ) : !token ? (
          <>
            <h1 className="font-display text-xl font-semibold">Open the link from your email</h1>
            <p className="text-sm text-muted-foreground">To reset your password, press “Forgot?” on the sign-in page and use the newest email.</p>
            <Button asChild className={gold}><Link to="/auth">Go to sign in</Link></Button>
          </>
        ) : (
          <form onSubmit={submit} className="space-y-4">
            <h1 className="font-display text-xl font-semibold">Set a new password</h1>
            <div>
              <label className="mb-1.5 block text-xs text-muted-foreground">New password</label>
              <PasswordInput required autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="At least 8 characters" />
            </div>
            <div>
              <label className="mb-1.5 block text-xs text-muted-foreground">Confirm password</label>
              <PasswordInput required autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
            </div>
            {factorId && (
              <div>
                <label className="mb-1.5 block text-xs text-muted-foreground">Authenticator code</label>
                <Input inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} onChange={(e) => setCode(e.target.value)} />
              </div>
            )}
            {message && <p role="alert" className="text-sm text-destructive">{message}</p>}
            <Button type="submit" disabled={busy} className={gold}>{busy ? "Updating…" : "Update password"}</Button>
          </form>
        )}
      </div>
    </div>
  );
}
