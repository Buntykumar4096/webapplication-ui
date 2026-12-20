import { api, ApiError, restoreSessionUser } from "@/lib/api"
import type { User } from "@/types"

type Account = { user: User | null; loading: boolean; error: string }
const initial: Account = { user: null, loading: true, error: "" }
let account = initial,
  checkedAt = 0,
  generation = 0
let pending: Promise<User | null> | null = null
const listeners = new Set<() => void>()
const freshness = 30_000
function publish(value: Account) {
  account = value
  listeners.forEach((listener) => listener())
}
export const accountSnapshot = () => account
export const serverAccountSnapshot = () => initial
function expired() {
  resetAccount(null, true)
}
export function subscribeAccount(listener: () => void) {
  listeners.add(listener)
  if (listeners.size === 1)
    window.addEventListener("kamrawala-session-expired", expired)
  return () => {
    listeners.delete(listener)
    if (!listeners.size)
      window.removeEventListener("kamrawala-session-expired", expired)
  }
}
export function resetAccount(user: User | null = null, settled = false) {
  generation++
  pending = null
  checkedAt = settled ? Date.now() : 0
  publish({ user, loading: !settled, error: "" })
}
export function loadAccount(): Promise<User | null> {
  if (pending) return pending
  if (checkedAt && Date.now() - checkedAt < freshness)
    return Promise.resolve(account.user)
  const version = generation
  const task = (async () => {
    try {
      let user: User | null
      try {
        const restored = await restoreSessionUser()
        user =
          restored === undefined
            ? await (await api("/auth/me", {}, true)).json()
            : restored
      } catch (error) {
        if (
          error instanceof ApiError &&
          (error.status === 401 || error.status === 403)
        )
          user = null
        else throw error
      }
      if (version === generation) {
        checkedAt = Date.now()
        publish({ user, loading: false, error: "" })
      }
      return version === generation ? user : account.user
    } catch (error) {
      if (version === generation) {
        checkedAt = Date.now() - freshness + 5000
        publish({
          ...account,
          loading: false,
          error: "Unable to load your account. Please check the connection.",
        })
      }
      throw error
    } finally {
      if (version === generation) pending = null
    }
  })()
  pending = task
  return task
}
