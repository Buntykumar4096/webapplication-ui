"use client"
import { Suspense, useEffect, useSyncExternalStore } from "react"
import { usePathname, useSearchParams } from "next/navigation"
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
    if (!active) return
    let finish: (() => void) | undefined
    const timer = setTimeout(() => {
      finish = beginProgress(label)
    }, 180)
    return () => {
      clearTimeout(timer)
      finish?.()
    }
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
          className="pointer-events-none fixed inset-0 z-[90] grid place-items-center p-4"
          data-testid="loading-progress"
        >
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
            className="text-center text-primary dark:text-[#62edd0]"
          >
            <div className="relative size-48 sm:size-52">
              <svg
                viewBox="0 0 200 200"
                className="size-full"
                aria-hidden="true"
              >
                {Array.from({ length: 60 }, (_, index) => (
                  <line
                    key={index}
                    x1="100"
                    y1="10"
                    x2="100"
                    y2="29"
                    transform={`rotate(${index * 6} 100 100)`}
                    stroke="currentColor"
                    strokeWidth="4"
                    opacity={
                      index < Math.ceil(progress.value * 0.6) ? 0.85 : 0.15
                    }
                  />
                ))}
                {progress.value < 100 && (
                  <g className="origin-center motion-safe:animate-[spin_2.4s_linear_infinite]">
                    {Array.from({ length: 8 }, (_, index) => (
                      <line
                        key={index}
                        x1="100"
                        y1="10"
                        x2="100"
                        y2="29"
                        transform={`rotate(${index * 6} 100 100)`}
                        stroke="currentColor"
                        strokeWidth="4"
                        opacity={(index + 1) / 8}
                      />
                    ))}
                  </g>
                )}
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-2">
                <span className="text-xs font-bold tracking-[0.28em] uppercase">
                  {t("Loading")}
                </span>
                <span className="font-mono text-2xl font-bold tabular-nums">
                  {progress.value}%
                </span>
                {progress.value !== 100 && (
                  <span className="text-[10px] text-primary/70 dark:text-emerald-100/70">
                    {t("estimated")}
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
