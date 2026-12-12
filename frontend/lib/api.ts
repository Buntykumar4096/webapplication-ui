export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number
  ) {
    super(message)
    this.name = "ApiError"
  }
}

let accessToken: string | null = null
let pendingRefresh: Promise<boolean> | null = null

export function setAccessToken(value: string | null) {
  accessToken = value
}

async function request(path: string, options: RequestInit = {}) {
  const headers = new Headers(options.headers)
  headers.set("X-Requested-With", "RoomKhojo")
  if (accessToken) headers.set("Authorization", `Bearer ${accessToken}`)
  return fetch(`/api/v1${path}`, {
    ...options,
    headers,
    credentials: "same-origin",
    cache: "no-store",
  })
}

async function refreshSession() {
  if (!pendingRefresh) {
    pendingRefresh = (async () => {
      const response = await request("/auth/refresh", { method: "POST" })
      if (!response.ok) {
        accessToken = null
        return false
      }
      accessToken = (await response.json()).accessToken
      return true
    })().finally(() => {
      pendingRefresh = null
    })
  }
  return pendingRefresh
}

export async function api(
  path: string,
  options: RequestInit = {},
  authenticated = false
) {
  if (authenticated && !accessToken && !(await refreshSession()))
    throw new ApiError("Please log in to continue.", 401)
  let response = await request(path, options)
  if (
    authenticated &&
    (response.status === 401 || response.status === 403) &&
    (await refreshSession())
  )
    response = await request(path, options)
  if (!response.ok) {
    let message =
      response.status === 409 && path === "/auth/register"
        ? "This email is already registered. Please log in or use another email."
        : response.status >= 500
          ? "The server is temporarily unavailable. Please try again shortly."
          : response.status === 401 || response.status === 403
            ? "Please log in to continue."
            : "Unable to complete the request. Please try again."
    try {
      const body = await response.json()
      if (typeof body.message === "string" && body.message.trim())
        message = body.message
    } catch {
      /* The server may return an empty error body. */
    }
    throw new ApiError(message, response.status)
  }
  return response
}
