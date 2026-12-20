import { test, expect } from "@playwright/test"
import { NextRequest } from "next/server.js"
import { proxy } from "../proxy"
test("guests without a refresh cookie are rejected locally without waking the API", async ({
  request,
}) => {
  const start = Date.now(),
    r = await request.post("/api/v1/auth/refresh")
  expect(r.status()).toBe(401)
  expect(r.headers()["cache-control"]).toContain("no-store")
  expect(Date.now() - start).toBeLessThan(3000)
})
test("existing HttpOnly refresh cookies still go to the backend for validation", () => {
  const r = proxy(
    new NextRequest("http://localhost/api/v1/auth/refresh", {
      method: "POST",
      headers: { cookie: "rk_refresh=test-only-cookie" },
    })
  )
  expect(r.headers.get("x-middleware-next")).toBe("1")
  const empty = proxy(
    new NextRequest("http://localhost/api/v1/auth/refresh", {
      method: "POST",
      headers: { cookie: "rk_refresh=" },
    })
  )
  expect(empty.status).toBe(401)
})
test("split admin tables and lazy profile retain their functionality", async ({
  page,
}) => {
  await page.route("**/api/v1/auth/refresh", (r) =>
    r.fulfill({ status: 401, json: {} })
  )
  await page.route("**/api/v1/admin/**", (r) => {
    const p = new URL(r.request().url()).pathname
    if (p.endsWith("/auth/me"))
      return r.fulfill({
        json: {
          id: 1,
          name: "Admin Fixture",
          email: "admin@example.invalid",
          mobile: "",
          role: "SUPER_ADMIN",
          permissions: ["USERS", "LISTINGS", "REPORTS", "LOGS"],
          mustChangePassword: false,
        },
      })
    if (p.includes("/users"))
      return r.fulfill({
        json: {
          items: [
            {
              id: 9,
              name: "Seeker Fixture",
              email: "seeker@example.invalid",
              status: "ACTIVE",
            },
          ],
          total: 1,
          page: 0,
          size: 20,
        },
      })
    return r.fulfill({ json: {} })
  })
  await page.goto("/admin/users")
  await expect(
    page.getByRole("cell", { name: "Seeker Fixture", exact: true })
  ).toBeVisible()
  await page
    .getByRole("link", { name: "My Profile", exact: true })
    .first()
    .click()
  await expect(
    page.getByRole("heading", { name: "Account security", exact: true })
  ).toBeVisible()
  await expect(
    page.getByRole("button", { name: "Save securely", exact: true })
  ).toBeVisible()
})
