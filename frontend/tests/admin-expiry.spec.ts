import { test, expect } from "@playwright/test"
const secret = "TESTONLYKEYNOTAREALAUTHENTICATOR"
function challenge(seconds: number) {
  return (
    Buffer.from(JSON.stringify({ alg: "HS256" })).toString("base64url") +
    "." +
    Buffer.from(
      JSON.stringify({ exp: Math.floor(Date.now() / 1000) + seconds })
    ).toString("base64url") +
    ".test-signature"
  )
}
test("expired MFA challenge returns to password form instead of trapping the user", async ({
  page,
}) => {
  await page.route("**/api/v1/admin/auth/login", (route) =>
    route.fulfill({
      json: { challenge: challenge(300), enrollmentRequired: true, secret },
    })
  )
  await page.route("**/api/v1/admin/auth/verify", (route) =>
    route.fulfill({
      status: 401,
      json: {
        message: "Administrator challenge expired or invalid. Sign in again.",
      },
    })
  )
  await page.goto("/admin/login")
  await page.getByLabel("Email address").fill("admin@example.invalid")
  await page.getByLabel("Password", { exact: true }).fill("test-only-password")
  await page.getByRole("button", { name: "Continue", exact: true }).click()
  await expect(page.getByRole("timer")).toBeVisible()
  await page.getByLabel("6-digit authenticator code").fill("123456")
  await page.getByRole("button", { name: "Verify and sign in" }).click()
  await expect(
    page.getByRole("heading", { name: "Admin sign in", exact: true })
  ).toBeVisible()
  await expect(page.locator(".admin-error[role=alert]")).toContainText("Sign-in setup expired")
  await expect(page.locator(".admin-secret")).toHaveCount(0)
  await expect(page.getByLabel("Password", { exact: true })).toHaveValue("")
})
test("countdown automatically removes expired enrollment key", async ({
  page,
}) => {
  await page.clock.install()
  await page.route("**/api/v1/admin/auth/login", (route) =>
    route.fulfill({
      json: { challenge: challenge(60), enrollmentRequired: true, secret },
    })
  )
  await page.goto("/admin/login")
  await page.getByLabel("Email address").fill("admin@example.invalid")
  await page.getByLabel("Password", { exact: true }).fill("test-only-password")
  await page.getByRole("button", { name: "Continue", exact: true }).click()
  await expect(page.locator(".admin-secret")).toBeVisible()
  await page.clock.fastForward(61000)
  await expect(
    page.getByRole("heading", { name: "Admin sign in", exact: true })
  ).toBeVisible()
  await expect(page.locator(".admin-secret")).toHaveCount(0)
})
