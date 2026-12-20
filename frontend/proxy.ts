import { NextResponse, type NextRequest } from "next/server.js"

// A missing HttpOnly refresh cookie can never restore a session. Reject locally
// instead of waking the database-backed API for every anonymous page visit.
export function proxy(request: NextRequest) {
  if (request.method === "POST" && !request.cookies.get("rk_refresh")?.value) {
    return NextResponse.json(
      { message: "Please log in to continue." },
      {
        status: 401,
        headers: { "Cache-Control": "private, no-store", Vary: "Cookie" },
      }
    )
  }
  return NextResponse.next()
}
export const config = { matcher: ["/api/v1/auth/refresh"] }
