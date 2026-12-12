import { api, ApiError, setAccessToken } from "@/lib/api"
import type { User } from "@/types"

export async function login(email: string, password: string) {
  const response = await api("/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: email.trim(), password }),
  })
  setAccessToken((await response.json()).accessToken)
}
export async function signup(name: string, email: string, password: string) {
  await api("/auth/register", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name: name.trim(), email: email.trim(), password }),
  })
  await login(email, password)
}
export async function currentUser(): Promise<User | null> {
  try {
    return await (await api("/auth/me", {}, true)).json()
  } catch (error) {
    if (
      error instanceof ApiError &&
      (error.status === 401 || error.status === 403)
    )
      return null
    throw error
  }
}
export async function logout() {
  await api("/auth/logout", { method: "POST" })
  setAccessToken(null)
}
