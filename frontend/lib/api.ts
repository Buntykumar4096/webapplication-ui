export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number
  ) {
    super(message)
    this.name = "ApiError"
  }
}

let tokenVersion = 0
let accessToken: string | null = null
let pendingRefresh: Promise<boolean> | null = null

export function setAccessToken(value: string | null) {
  accessToken = value
  tokenVersion++
}

function requestSignal(signal?: AbortSignal | null) {
  const timer = new AbortController()
  const timeout = setTimeout(
    () => timer.abort(new DOMException("Request timed out", "TimeoutError")),
    150_000
  )
  const controller = new AbortController()
  const signals = [signal, timer.signal].filter(
    (value): value is AbortSignal => !!value
  )
  const cleanup = () => {
    clearTimeout(timeout)
    for (const source of signals) source.removeEventListener("abort", abort)
  }
  const abort = () => {
    const source = signals.find((value) => value.aborted)
    controller.abort(source?.reason)
    cleanup()
  }
  for (const source of signals) {
    if (source.aborted) {
      abort()
      break
    }
    source.addEventListener("abort", abort, { once: true })
  }
  return {
    signal: controller.signal,
    cleanup: () => {
      clearTimeout(timeout)
      timer.signal.removeEventListener("abort", abort)
    },
  }
}

async function request(path: string, options: RequestInit = {}) {
  const headers = new Headers(options.headers)
  headers.set("X-Requested-With", "RoomKhojo")
  if (accessToken) headers.set("Authorization", `Bearer ${accessToken}`)
  const deadline = requestSignal(options.signal)
  try {
    return await fetch(`/api/v1${path}`, {
      ...options,
      headers,
      credentials: "same-origin",
      cache: "no-store",
      signal: deadline.signal,
    })
  } catch (error) {
    if (options.signal?.aborted) throw error
    if (error instanceof DOMException && error.name === "TimeoutError")
      throw new ApiError(
        "The server is taking too long. Please try again shortly.",
        408
      )
    throw new ApiError("Check your internet connection and try again.", 0)
  } finally {
    deadline.cleanup()
  }
}

async function refreshSession() {
  if (!pendingRefresh) {
    const version = tokenVersion
    pendingRefresh = (async () => {
      const response = await request("/auth/refresh", { method: "POST" })
      if (version !== tokenVersion) return !!accessToken
      if (!response.ok) {
        accessToken = null
        tokenVersion++
        if (typeof window !== "undefined")
          window.dispatchEvent(new Event("kamrawala-session-expired"))
        return false
      }
      const data = await response.json()
      if (version !== tokenVersion) return !!accessToken
      accessToken = data.accessToken
      tokenVersion++
      return true
    })().finally(() => {
      pendingRefresh = null
    })
  }
  return pendingRefresh
}

export async function settleSessionRefresh() {
  await pendingRefresh?.catch(() => {})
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
