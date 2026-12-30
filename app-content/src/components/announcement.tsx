import { useSiteSettings } from "@/lib/site";

export function Announcement() {
  const { announcement } = useSiteSettings();
  if (!announcement) return null;
  return <div role="status" className="border-b border-[color:var(--color-gold)] px-5 py-2 text-center text-sm">{announcement}</div>;
}
