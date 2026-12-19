import type { User } from "@/types"
import { api, setAccessToken, settleSessionRefresh } from "@/lib/api"
import { loadAccount, resetAccount } from "./session"
import { clearPushBinding, disablePush } from "@/lib/pwa"

export async function login(email: string, password: string) {
  await Promise.all([
    clearPushBinding().catch(() => {}),
    settleSessionRefresh(),
  ])
  const response = await api("/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: email.trim(), password }),
  })
  const data: { accessToken: string; user?: User | null } =
    await response.json()
  setAccessToken(data.accessToken)
  resetAccount(data.user || null, !!data.user)
  if (!data.user) void loadAccount().catch(() => {})
  window.dispatchEvent(new Event("kamrawala-auth-changed"))
}
export async function signup(
  name: string,
  email: string,
  password: string,
  mobile: string
) {
  const response = await api("/auth/register", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name: name.trim(),
      email: email.trim(),
      password,
      mobile,
    }),
  })
  return response.json() as Promise<{
    challenge: string
    email: string
    verificationRequired: boolean
  }>
}
export const currentUser = loadAccount
export async function logout() {
  await settleSessionRefresh()
  await disablePush().catch(() => {})
  await api("/auth/logout", { method: "POST" })
  setAccessToken(null)
  resetAccount(null, true)
  window.dispatchEvent(new Event("kamrawala-auth-changed"))
}
