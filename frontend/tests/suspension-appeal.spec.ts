import { test, expect } from "@playwright/test"
test("suspended owner can check reason, submit once and read administrator reply on mobile", async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 812 })
  await page.route("**/api/v1/auth/refresh", (r) =>
    r.fulfill({ status: 401, json: {} })
  )
  let sent = false
  await page.route("**/api/v1/auth/suspension", async (r) => {
    const body = r.request().postDataJSON()
    expect(body.email).toBe("owner@example.invalid")
    expect(body.password).toBe("test-only-password")
    if (body.message) {
      expect(body.message.length).toBeGreaterThanOrEqual(20)
      sent = true
    }
    await r.fulfill({
      json: {
        accountStatus: "BLOCKED",
        suspensionReason: "Misleading listing",
        appeals: sent
          ? [
              {
                id: 12,
                message: "Please review my account, I corrected the details.",
                status: "IN_REVIEW",
                response: "We are checking the corrected information",
                createdAt: "2026-12-19T00:00:00Z",
              },
            ]
          : [],
      },
    })
  })
  await page.goto("/suspension-appeal")
  await page.getByLabel("Account email").fill("owner@example.invalid")
  await page.getByLabel("Account password").fill("test-only-password")
  await page.getByRole("button", { name: /Check status/ }).click()
  await expect(
    page.getByText("Suspension reason: Misleading listing")
  ).toBeVisible()
  await page
    .getByLabel(/Why should your suspension/)
    .fill("Please review my account, I corrected the details.")
  await page.getByRole("button", { name: /Send review request/ }).click()
  await expect(page.getByRole("status")).toContainText("Request sent")
  await expect(
    page.getByText("Administrator: We are checking the corrected information")
  ).toBeVisible()
  await expect(
    page.getByRole("button", { name: /Send review request/ })
  ).toHaveCount(0)
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth
    )
  ).toBe(true)
})
test("admin can find pending appeals and accept with a required reply", async ({
  page,
}) => {
  await page.route("**/api/v1/admin/**", async (r) => {
    const url = new URL(r.request().url())
    if (url.pathname.endsWith("/auth/me"))
      return r.fulfill({
        json: {
          id: 1,
          name: "Admin",
          email: "admin@example.invalid",
          role: "SUPER_ADMIN",
          permissions: ["USERS", "LISTINGS"],
          mustChangePassword: false,
        },
      })
    if (url.pathname.endsWith("/users/8/appeals/12")) {
      expect(r.request().postDataJSON()).toEqual({
        status: "ACCEPTED",
        response: "Verified and restored",
      })
      return r.fulfill({ status: 204 })
    }
    if (url.pathname.endsWith("/users/8"))
      return r.fulfill({
        json: {
          user: {
            id: 8,
            name: "Owner",
            email: "owner@example.invalid",
            status: "BLOCKED",
            blockReason: "Abuse",
          },
          listings: [],
          appeals: [
            {
              id: 12,
              message: "Please review the corrected listing information.",
              status: "OPEN",
              response: "",
            },
          ],
        },
      })
    return r.fulfill({
      json: {
        items: [
          {
            id: 8,
            name: "Owner",
            email: "owner@example.invalid",
            status: "BLOCKED",
            pendingAppeals: 1,
          },
        ],
        total: 1,
        page: 0,
        size: 20,
      },
    })
  })
  await page.goto("/admin/users")
  await page
    .getByRole("combobox", { name: "Status", exact: true })
    .selectOption("PENDING_APPEAL")
  await page
    .getByRole("button", { name: /View|Manage/ })
    .first()
    .click()
  await expect(
    page.getByText("Please review the corrected listing information.")
  ).toBeVisible()
  await page.getByRole("combobox", { name: "Decision", exact: true }).selectOption("ACCEPTED")
  await page
    .getByLabel("Reply visible to account owner")
    .fill("Verified and restored")
  page.once("dialog", (d) => d.accept())
  await page.getByRole("button", { name: "Save appeal decision" }).click()
  await expect(page.getByText("Changes saved.")).toBeVisible()
})
