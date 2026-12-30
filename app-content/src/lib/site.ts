import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { LegalDoc } from "@/lib/legal-content";

/** Text the owner edits in the CRM. An empty result means "use the built-in text". */
export function useSiteSettings() {
  return useQuery({
    queryKey: ["site-settings"],
    staleTime: 60_000,
    queryFn: async () => {
      const db = supabase as unknown as { from: (t: string) => { select: (c: string) => Promise<{ data: { key: string; value: string }[] | null }> } };
      const { data } = await db.from("site_settings").select("key, value");
      return Object.fromEntries((data ?? []).map((r) => [r.key, r.value])) as Record<string, string>;
    },
  }).data ?? {};
}

/** Title, "last updated" line, intro, "## Heading" sections, then "---" and the footer. */
export function parseDoc(text: string): LegalDoc {
  const [body, footer = ""] = text.replace(/\r/g, "").split("\n---\n");
  const [head, ...rest] = body.split(/^## /m);
  const blocks = (s: string) => s.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
  const [title = "", lastUpdated = "", ...intro] = blocks(head);
  const sections = rest.map((s) => {
    const [heading, ...lines] = s.split("\n");
    return { heading, paragraphs: blocks(lines.join("\n")) };
  });
  return { title, lastUpdated, intro, sections, footer: footer.trim() };
}
