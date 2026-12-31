import { createFileRoute, Link } from "@tanstack/react-router";
import { Briefcase, ChevronRight, DatabaseBackup, FileText, FolderKanban, LogOut, Settings, ShieldCheck, Tags, Users, Wrench, Trash2 } from "lucide-react";
import { useAuth } from "@/components/auth-provider";
import { ThemeToggle } from "@/components/theme-toggle";

export const Route = createFileRoute("/_authenticated/profile")({
  head: () => ({ meta: [{ title: "Profile — SHILLINGI FLOW" }] }),
  component: ProfilePage,
});

const GROUPS = [
  { title: "Account", items: [["/invite", "Invite friends, earn free days", Users], ["/settings", "Settings and customization", Settings], ["/security", "Security", ShieldCheck], ["/categories", "Categories", Tags], ["/backup", "Backup and restore", DatabaseBackup], ["/recycle", "Recycle bin", Trash2]] },
  { title: "Business", items: [["/clients", "Clients", Users], ["/projects", "Projects", FolderKanban], ["/invoices", "Invoices", FileText], ["/equipment", "Equipment", Wrench]] },
] as const;

function ProfilePage() {
  const { user, signOut } = useAuth();
  const email = user?.email ?? "";
  return (
    <div className="mx-auto max-w-xl space-y-4 p-4 md:p-8">
      <section className="hero flex items-center gap-4 rounded-2xl p-5">
        <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-white/15 text-xl font-semibold">{email.charAt(0).toUpperCase()}</div>
        <div className="min-w-0 flex-1">
          <p className="truncate font-display font-semibold">{(user?.user_metadata?.display_name as string) || email.split("@")[0]}</p>
          <p className="truncate text-xs opacity-80">{email}</p>
        </div>
      </section>
      <div className="card-surface flex items-center justify-between p-4 text-sm"><span>Appearance</span><ThemeToggle /></div>
      {GROUPS.map((g) => (
        <section key={g.title} className="card-surface p-2">
          <h2 className="flex items-center gap-2 px-3 py-2 text-xs text-muted-foreground">{g.title === "Business" && <Briefcase className="h-3 w-3" />}{g.title}</h2>
          {g.items.map(([to, label, Icon]) => (
            <Link key={to} to={to} className="flex items-center gap-3 rounded-lg px-3 py-3 text-sm hover:bg-[color:var(--color-surface-2)]">
              <Icon className="h-4 w-4 text-[color:var(--color-gold)]" /><span className="flex-1">{label}</span><ChevronRight className="h-4 w-4 text-muted-foreground" />
            </Link>
          ))}
        </section>
      ))}
      <button type="button" onClick={signOut} className="card-surface flex w-full items-center justify-center gap-2 p-3 text-sm text-[color:var(--color-negative)]"><LogOut className="h-4 w-4" />Sign out</button>
    </div>
  );
}
