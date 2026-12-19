"use client"
import { useEffect, useState } from "react"
import { Button } from "@/components/ui/button"
import { registration } from "@/lib/pwa"
type InstallEvent = Event & {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: string }>
}
export function PwaControls() {
  const [prompt, setPrompt] = useState<InstallEvent | null>(null),
    [installed, setInstalled] = useState(true),
    [instructions, setInstructions] = useState(false),
    [update, setUpdate] = useState<ServiceWorker | null>(null)
  useEffect(() => {
    queueMicrotask(() =>
      setInstalled(
        matchMedia("(display-mode: standalone)").matches ||
          Boolean(
            (navigator as Navigator & { standalone?: boolean }).standalone
          )
      )
    )
    const capture = (e: Event) => {
        e.preventDefault()
        setPrompt(e as InstallEvent)
      },
      done = () => setInstalled(true)
    window.addEventListener("beforeinstallprompt", capture)
    window.addEventListener("appinstalled", done)
    const hadController = Boolean(navigator.serviceWorker?.controller)
    let reload = false
    const changed = () => {
      if (hadController && !reload) {
        reload = true
        location.reload()
      }
    }
    if ("serviceWorker" in navigator) {
      void registration()
        .then((r) => {
          if (r.waiting) setUpdate(r.waiting)
          r.onupdatefound = () => {
            const worker = r.installing
            if (worker)
              worker.onstatechange = () => {
                if (
                  worker.state === "installed" &&
                  navigator.serviceWorker.controller
                )
                  setUpdate(worker)
              }
          }
        })
        .catch(() => {})
      navigator.serviceWorker.addEventListener("controllerchange", changed)
    }
    return () => {
      window.removeEventListener("beforeinstallprompt", capture)
      window.removeEventListener("appinstalled", done)
      navigator.serviceWorker?.removeEventListener("controllerchange", changed)
    }
  }, [])
  return (
    <footer className="mx-auto flex max-w-7xl flex-wrap items-center justify-end gap-3 px-4 py-5 text-sm">
      {!installed && (
        <Button
          variant="outline"
          size="sm"
          onClick={() => {
            if (prompt)
              void prompt
                .prompt()
                .then(() => prompt.userChoice)
                .then((choice) => {
                  if (choice.outcome === "accepted") setInstalled(true)
                })
            else setInstructions((v) => !v)
          }}
        >
          Install App
        </Button>
      )}
      {update && (
        <Button
          size="sm"
          onClick={() => update.postMessage({ type: "SKIP_WAITING" })}
        >
          Update app
        </Button>
      )}
      {instructions && !installed && (
        <p className="max-w-lg">
          Android/Desktop: browser menu → Install app. iPhone/iPad: Safari →
          Share → Add to Home Screen. Installation and push depend on browser
          support.
        </p>
      )}
    </footer>
  )
}
