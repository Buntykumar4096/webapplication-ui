"use client"
import { Suspense, useEffect, useSyncExternalStore } from "react"
import { usePathname, useSearchParams } from "next/navigation"
import { House } from "lucide-react"
import { useT } from "@/components/shared/app-preferences"
import {
  beginProgress,
  beginNavigation,
  completeNavigation,
  progressSnapshot,
  serverProgressSnapshot,
  subscribeProgress,
} from "@/lib/loading-progress"

export function useLoadingProgress(active: boolean, label = "Loading…") {
  useEffect(() => {
    if (active) return beginProgress(label)
  }, [active, label])
}
function NavigationObserver() {
  const pathname = usePathname(),
    params = useSearchParams(),
    query = params.toString()
  useEffect(() => {
    completeNavigation()
  }, [pathname, query])
  return null
}
export function LoadingProgress() {
  const progress = useSyncExternalStore(
      subscribeProgress,
      progressSnapshot,
      serverProgressSnapshot
    ),
    t = useT()
  useEffect(() => {
    function clicked(event: MouseEvent) {
      if (
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey ||
        event.defaultPrevented
      )
        return
      const anchor =
        event.target instanceof Element ? event.target.closest("a[href]") : null
      if (
        !(anchor instanceof HTMLAnchorElement) ||
        anchor.hasAttribute("download") ||
        (anchor.target && anchor.target !== "_self")
      )
        return
      const next = new URL(anchor.href, location.href)
      if (
        next.origin !== location.origin ||
        (next.pathname === location.pathname && next.search === location.search)
      )
        return
      beginNavigation()
    }
    document.addEventListener("click", clicked, true)
    window.addEventListener("popstate", beginNavigation)
    return () => {
      document.removeEventListener("click", clicked, true)
      window.removeEventListener("popstate", beginNavigation)
      completeNavigation()
    }
  }, [])
  return (
    <>
      <Suspense fallback={null}>
        <NavigationObserver />
      </Suspense>
      {progress.visible && (
        <div
          className="pointer-events-none fixed inset-x-0 top-0 z-[90]"
          data-testid="loading-progress"
        >
          <div className="h-1 overflow-hidden bg-primary/10" aria-hidden="true">
            <div
              className="h-full bg-primary transition-[width] duration-300 ease-out motion-reduce:transition-none"
              style={{ width: progress.value + "%" }}
            />
          </div>
          <div
            role="progressbar"
            aria-label={t("Loading progress")}
            aria-valuemin={1}
            aria-valuemax={100}
            aria-valuenow={progress.value}
            aria-valuetext={
              progress.value === 100
                ? "100%"
                : progress.value + "% " + t("estimated")
            }
            className="mx-3 mt-3 ml-auto flex w-fit max-w-[calc(100%-1.5rem)] items-center gap-3 rounded-2xl border border-primary/20 bg-card/95 px-4 py-3 text-foreground shadow-soft backdrop-blur-sm sm:mr-6"
          >
            <span className="grid size-10 shrink-0 place-items-center rounded-full bg-primary/10 text-primary">
              <House
                className="size-5 motion-safe:animate-pulse"
                aria-hidden="true"
              />
            </span>
            <div className="min-w-0">
              <p className="text-sm font-semibold">{t(progress.label)}</p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {t(
                  progress.slow
                    ? "Taking a little longer. Please wait…"
                    : "Please wait a moment"
                )}
              </p>
            </div>
            <div className="shrink-0 text-right">
              <p className="text-xl font-bold text-primary tabular-nums">
                {progress.value}
                <span className="text-sm">%</span>
              </p>
              {progress.value !== 100 && (
                <p className="text-[10px] text-muted-foreground">
                  {t("estimated")}
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  )
}
