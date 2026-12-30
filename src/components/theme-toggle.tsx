import { Moon, Sun } from "lucide-react";

export function ThemeToggle() {
  return (
    <button type="button" aria-label="Switch between light and dark mode" title="Light / dark"
      className="flex h-9 w-9 items-center justify-center rounded-full border border-[color:var(--color-hairline)] bg-[color:var(--color-card)]"
      onClick={() => {
        const light = !document.documentElement.classList.contains("light");
        document.documentElement.classList.toggle("light", light);
        document.documentElement.classList.toggle("dark", !light);
        try { localStorage.setItem("theme", light ? "light" : "dark"); } catch { /* ignore */ }
      }}>
      <Sun className="theme-sun h-4 w-4" /><Moon className="theme-moon h-4 w-4" />
    </button>
  );
}
