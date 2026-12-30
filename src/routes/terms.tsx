import { parseDoc, useSiteSettings } from "@/lib/site";
import { createFileRoute } from "@tanstack/react-router";
import { LegalDocumentView } from "@/components/legal-document";
import { LegalFooter } from "@/components/legal-footer";
import { TERMS_OF_SERVICE } from "@/lib/legal-content";

export const Route = createFileRoute("/terms")({
  head: () => ({
    meta: [
      { title: "Terms of Service — SHILLINGI FLOW" },
      {
        name: "description",
        content:
          "The terms governing use of SHILLINGI FLOW, a personal and business financial record-keeping tool by AV Productions.",
      },
      { property: "og:title", content: "Terms of Service — SHILLINGI FLOW" },
      {
        property: "og:description",
        content:
          "The terms governing use of SHILLINGI FLOW, a personal and business financial record-keeping tool.",
      },
      { property: "og:type", content: "article" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: TermsPage,
});

function TermsPage() {
  const saved = useSiteSettings().terms;
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <main className="flex-1">
        <LegalDocumentView doc={saved ? parseDoc(saved) : TERMS_OF_SERVICE} />
      </main>
      <LegalFooter />
    </div>
  );
}
