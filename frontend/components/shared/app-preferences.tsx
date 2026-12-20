"use client"

import {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
  useSyncExternalStore,
} from "react"
import { Moon, Sun, X, CheckCircle2 } from "lucide-react"
import { hindi } from "@/lib/translations"
import { Button } from "@/components/ui/button"

type PreferencesValue = {
  language: string
  theme: string
  t: (text: string) => string
  setLanguage: (value: string) => void
  setTheme: (value: string) => void
  notify: (message: string) => void
}
const Preferences = createContext<PreferencesValue | null>(null)
function subscribe(callback: () => void) {
  window.addEventListener("storage", callback)
  window.addEventListener("rk-preferences", callback)
  return () => {
    window.removeEventListener("storage", callback)
    window.removeEventListener("rk-preferences", callback)
  }
}
function snapshot() {
  return `${localStorage.getItem("rk-language") === "hi" ? "hi" : "en"}|${localStorage.getItem("rk-theme") === "dark" ? "dark" : "light"}`
}

export function AppPreferences({ children }: { children: React.ReactNode }) {
  const preferences = useSyncExternalStore(
    subscribe,
    snapshot,
    () => "en|light"
  )
  const [language, theme] = preferences.split("|")
  const [message, setMessage] = useState("")
  useEffect(() => {
    document.documentElement.lang = language
  }, [language])
  useEffect(() => {
    document.documentElement.dataset.theme = theme
  }, [theme])
  useEffect(() => {
    if (!message) return
    const timer = setTimeout(() => setMessage(""), 8000)
    return () => clearTimeout(timer)
  }, [message])
  const t = useCallback(
    (text: string) => (language === "hi" ? hindi[text] || text : text),
    [language]
  )
  function setLanguage(value: string) {
    localStorage.setItem("rk-language", value)
    window.dispatchEvent(new Event("rk-preferences"))
  }
  function setTheme(value: string) {
    localStorage.setItem("rk-theme", value)
    window.dispatchEvent(new Event("rk-preferences"))
  }
  return (
    <Preferences.Provider
      value={{ language, theme, t, setLanguage, setTheme, notify: setMessage }}
    >
      {children}
      {message && (
        <div
          role="status"
          className="fixed right-4 bottom-24 left-4 z-[100] flex items-center gap-4 rounded-2xl border border-primary/20 bg-card p-5 text-foreground shadow-2xl sm:bottom-6 sm:left-auto sm:w-96"
        >
          <span className="grid size-11 shrink-0 place-items-center rounded-full bg-primary/10 text-primary">
            <CheckCircle2 className="size-6" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="font-semibold">{t("Success")}</p>
            <p className="mt-1 text-sm text-muted-foreground">{t(message)}</p>
          </div>
          <Button
            size="icon"
            variant="ghost"
            onClick={() => setMessage("")}
            aria-label={t("Dismiss notification")}
          >
            <X className="size-4" />
          </Button>
        </div>
      )}
    </Preferences.Provider>
  )
}

export function usePreferences() {
  const value = useContext(Preferences)
  if (!value) throw new Error("Preferences provider missing")
  return value
}
export function useT() {
  return usePreferences().t
}

export function PreferenceControls({ compact = false }: { compact?: boolean }) {
  const { language, theme, setLanguage, setTheme, t } = usePreferences()
  return (
    <div
      className={
        "flex shrink-0 items-center " + (compact ? "gap-1.5 sm:gap-3" : "gap-2")
      }
    >
      <select
        aria-label="Language / भाषा"
        className={
          "rounded-xl border border-input bg-card text-foreground " +
          (compact
            ? "h-9 w-16 px-1 text-xs min-[375px]:w-[70px] sm:h-11 sm:w-24 sm:px-3 sm:text-sm lg:h-12 lg:w-28 lg:text-base"
            : "h-10 px-2 text-sm")
        }
        value={language}
        onChange={(event) => setLanguage(event.target.value)}
      >
        <option value="en">English</option>
        <option value="hi">हिन्दी</option>
      </select>
      <Button
        size="icon"
        variant="outline"
        className={
          compact
            ? "size-9 rounded-xl sm:size-11 lg:size-12 lg:[&_svg]:size-5"
            : undefined
        }
        aria-label={t(theme === "light" ? "Night theme" : "Day theme")}
        onClick={() => setTheme(theme === "light" ? "dark" : "light")}
      >
        {theme === "light" ? (
          <Moon className="size-4" />
        ) : (
          <Sun className="size-4" />
        )}
      </Button>
    </div>
  )
}
