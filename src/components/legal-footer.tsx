import { useSiteSettings } from "@/lib/site";
import { Link } from "@tanstack/react-router";

export function LegalFooter({ className = "" }: { className?: string }) {
  const { copyright } = useSiteSettings();
  return (
    <footer
      className={`flex flex-col items-center justify-between gap-1.5 border-t border-[color:var(--color-hairline)] px-5 py-3 text-[11px] text-muted-foreground sm:flex-row ${className}`}
    >
      <span>{copyright || "© 2026 AV Productions. All rights reserved."}</span>
      <nav className="flex items-center gap-4">
        <button type="button" className="hover:text-foreground" onClick={() => {
          const light = !document.documentElement.classList.contains("light");
          document.documentElement.classList.toggle("light", light);
          document.documentElement.classList.toggle("dark", !light);
          try { localStorage.setItem("theme", light ? "light" : "dark"); } catch { /* ignore */ }
        }}>Light / Dark</button>
        <Link to="/privacy" className="transition-colors hover:text-foreground">
          Privacy Policy
        </Link>
        <Link to="/terms" className="transition-colors hover:text-foreground">
          Terms of Service
        </Link>
      </nav>
    </footer>
  );
}
