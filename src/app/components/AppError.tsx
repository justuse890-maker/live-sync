import { useRouteError } from "react-router";

/**
 * Shown instead of a blank or developer error page when a screen crashes.
 * Nothing is lost: data is saved on the phone as it's entered, so going Home or reloading is safe.
 */
export function AppError() {
  const error = useRouteError() as { message?: string } | undefined;
  const detail = error && typeof error.message === "string" ? error.message : "";
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-background px-6 text-center text-foreground">
      <h1 className="text-xl font-bold">Something went wrong on this screen</h1>
      <p className="max-w-sm text-sm leading-relaxed text-muted-foreground">Your data is safe on this phone. Go back to Home, or reload the app. If it keeps happening, please send us a screenshot from Help and support.</p>
      <div className="flex w-full max-w-xs flex-col gap-2">
        <button onClick={() => { window.location.hash = "#/"; window.location.reload(); }} className="min-h-12 rounded-xl bg-primary text-sm font-semibold text-primary-foreground">Go to Home</button>
        <button onClick={() => window.location.reload()} className="min-h-12 rounded-xl border border-border text-sm font-semibold">Reload</button>
      </div>
      {detail && <p className="max-w-sm break-words text-xs text-muted-foreground">Details: {detail}</p>}
    </div>
  );
}
