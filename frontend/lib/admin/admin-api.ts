export class AdminError extends Error {
  constructor(
    message: string,
    public status: number
  ) {
    super(message)
  }
}
export async function adminApi<T>(path: string, body?: unknown): Promise<T> {
  const response = await fetch("/api/v1/admin" + path, {
    method: body === undefined ? "GET" : "POST",
    credentials: "same-origin",
    cache: "no-store",
    headers: {
      "X-Requested-With": "RoomKhojo",
      ...(body === undefined ? {} : { "Content-Type": "application/json" }),
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  })
  if (!response.ok) {
    let message = "Request failed. Please try again."
    try {
      const data = await response.json()
      message = data.message || data.detail || data.error || message
    } catch {}
    throw new AdminError(message, response.status)
  }
  const text = await response.text()
  return (text ? JSON.parse(text) : undefined) as T
}
export type AdminUser = {
  mobile: string
  id: number
  name: string
  email: string
  role: string
  permissions: string[]
  mustChangePassword: boolean
}
