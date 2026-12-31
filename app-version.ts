declare const __APP_VERSION__: string;

/** Build version baked in at build time; identical in the client bundle and the server worker of one build. */
export const APP_VERSION: string = typeof __APP_VERSION__ === "string" ? __APP_VERSION__ : "dev";

/** Versions are "YYYYMMDDTHHMMSS-xxxxxx", so lexical comparison orders them by build time. */
export function isOlderThan(running: string, min: string | null | undefined): boolean {
  if (!min) return false;
  return running < min;
}

export function isChunkLoadError(err: unknown): boolean {
  const msg = err instanceof Error ? `${err.name} ${err.message}` : String(err ?? "");
  return /Failed to fetch dynamically imported module|Importing a module script failed|error loading dynamically imported module|ChunkLoadError|Loading chunk [\w-]+ failed|Unable to preload CSS|Failed to load module script|reading 'component'/i.test(msg);
}

/** A broken screen with old files can only be fixed by reloading. Once a minute at most, so it never loops. */
export function reloadOnce(): boolean {
  try {
    if (Date.now() - Number(sessionStorage.getItem("sf-chunk-reload-at") || 0) < 60_000) return false;
    sessionStorage.setItem("sf-chunk-reload-at", String(Date.now()));
  } catch {
    return false;
  }
  window.location.reload();
  return true;
}
