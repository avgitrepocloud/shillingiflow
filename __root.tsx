import { isChunkLoadError, reloadOnce } from "@/lib/app-version";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
} from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";
import { Toaster } from "@/components/ui/sonner";

import appCss from "../styles.css?url";
import { AuthProvider } from "@/components/auth-provider";
import { supabase } from "@/integrations/supabase/client";
import { AppErrorBoundary, CalmScreen, PrimaryAction, SecondaryAction } from "@/components/error-boundary";
import { UpdateWatcher } from "@/components/update-watcher";

function NotFoundComponent() {
  return (
    <CalmScreen title="This page doesn't exist" body="The link may be out of date, or the address was mistyped.">
      <PrimaryAction href="/dashboard">Go to Dashboard</PrimaryAction>
    </CalmScreen>
  );
}

function ErrorComponent({ error, reset }: { error: unknown; reset: () => void }) {
  if (typeof window !== "undefined" && isChunkLoadError(error)) reloadOnce();
  console.error("[SHILLINGI FLOW] route error:", error);
  const router = useRouter();
  return (
    <CalmScreen
      title="Something went wrong"
      body="We couldn't load this screen. Your data is safe — nothing was changed."
    >
      <PrimaryAction onClick={() => { router.invalidate(); reset(); }}>Try again</PrimaryAction>
      <SecondaryAction href="/dashboard">Go to Dashboard</SecondaryAction>
    </CalmScreen>
  );
}


export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { name: "theme-color", content: "#14161B" },
      { title: "SHILLINGI FLOW — Personal & business financial OS" },
      { name: "description", content: "A quiet, confident money tracker. Log an entry in plain language, see every number recompute instantly." },
      { name: "author", content: "SHILLINGI FLOW" },
      { property: "og:title", content: "SHILLINGI FLOW — Personal & business financial OS" },
      { property: "og:description", content: "A quiet, confident money tracker. Log an entry in plain language, see every number recompute instantly." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "twitter:title", content: "SHILLINGI FLOW — Personal & business financial OS" },
      { name: "twitter:description", content: "A quiet, confident money tracker. Log an entry in plain language, see every number recompute instantly." },
    ],
    links: [
      { rel: "stylesheet", href: appCss },
      { rel: "icon", href: "/favicon.ico", type: "image/x-icon" },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      { rel: "stylesheet", href: "https://fonts.googleapis.com/css2?family=IBM+Plex+Sans:wght@300;400;500;600&family=Space+Grotesk:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500&display=swap" },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className="dark" suppressHydrationWarning>
      <head>
        <HeadContent />
        <script dangerouslySetInnerHTML={{ __html: `try{if(localStorage.getItem("theme")==="light")document.documentElement.className="light"}catch(e){}` }} />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  const router = useRouter();

  useEffect(() => {
    const { data: sub } = supabase.auth.onAuthStateChange((event) => {
      if (event !== "SIGNED_IN" && event !== "SIGNED_OUT" && event !== "USER_UPDATED") return;
      router.invalidate();
      if (event !== "SIGNED_OUT") queryClient.invalidateQueries();
    });
    return () => sub.subscription.unsubscribe();
  }, [router, queryClient]);

  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <AppErrorBoundary>
          <Outlet />
        </AppErrorBoundary>
        <Toaster theme="dark" position="bottom-right" />
        <UpdateWatcher />
      </AuthProvider>
    </QueryClientProvider>
  );
}
