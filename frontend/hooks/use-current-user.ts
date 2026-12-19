"use client"
import { useEffect, useSyncExternalStore } from "react"
import {
  accountSnapshot,
  serverAccountSnapshot,
  subscribeAccount,
  loadAccount,
  resetAccount,
} from "@/lib/auth/session"
import { useLoadingProgress } from "@/components/shared/loading-progress"

export function useCurrentUser() {
  const account = useSyncExternalStore(
    subscribeAccount,
    accountSnapshot,
    serverAccountSnapshot
  )
  useLoadingProgress(account.loading, "Loading your account…")
  useEffect(() => {
    void loadAccount().catch(() => {})
    const visible = () => {
      if (document.visibilityState === "visible")
        void loadAccount().catch(() => {})
    }
    document.addEventListener("visibilitychange", visible)
    return () => document.removeEventListener("visibilitychange", visible)
  }, [])
  return {
    ...account,
    setUser: (user: typeof account.user) => resetAccount(user, true),
  }
}
