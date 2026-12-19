import { test, expect } from "@playwright/test"
import { readFileSync } from "node:fs"
import { execFileSync } from "node:child_process"
import path from "node:path"
import { randomUUID, createHmac, createHash } from "node:crypto"
const project = path.resolve(import.meta.dirname, "../.."),
  suffix = randomUUID(),
  email = "admin-e2e-" + suffix + "@example.invalid",
  password = randomUUID()
function mysql(sql: string) {
  const config = Object.fromEntries(
    readFileSync(path.join(project, ".local-mysql/local.env"), "utf8")
      .trim()
      .split(/\r?\n/)
      .map((line) => {
        const i = line.indexOf("=")
        return [line.slice(0, i), line.slice(i + 1)]
      })
  )
  return execFileSync(
    path.join(project, ".local-mysql/mysql-8.4.13-winx64/bin/mysql.exe"),
    [
      "--no-defaults",
      "--protocol=TCP",
      "--host=127.0.0.1",
      "--user=roomkhojo",
      "--database=roomkhojo",
      "--batch",
      "--skip-column-names",
      "-e",
      sql,
    ],
    {
      env: { ...process.env, MYSQL_PWD: config.MYSQL_PASSWORD },
      encoding: "utf8",
    }
  ).trim()
}
function totp(secret: string) {
  let buffer = 0,
    bits = 0
  const bytes: number[] = []
  for (const c of secret) {
    buffer = (buffer << 5) | "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567".indexOf(c)
    bits += 5
    if (bits >= 8) {
      bits -= 8
      bytes.push((buffer >> bits) & 255)
    }
  }
  const clock = Buffer.alloc(8)
  clock.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30000)))
  const hash = createHmac("sha1", Buffer.from(bytes)).update(clock).digest(),
    offset = hash[19] & 15
  return String((hash.readUInt32BE(offset) & 0x7fffffff) % 1000000).padStart(
    6,
    "0"
  )
}
test.describe("real database admin browser flow", () => {
  test.skip(
    process.env.RUN_ADMIN_E2E !== "true",
    "Requires the local MySQL/API integration environment"
  )
  test.beforeAll(async ({ request }) => {
    const response = await request.post("/api/v1/auth/register", {
      headers: { "X-Requested-With": "RoomKhojo" },
      data: { name: "Admin browser verification", email, password },
    })
    expect(response.status()).toBe(201)
    mysql(
      `INSERT INTO user_roles(user_id,role_id) SELECT u.user_id,r.role_id FROM users u JOIN roles r ON r.role_code='SUPER_ADMIN' WHERE u.email='${email}'; INSERT INTO admin_security(user_id) SELECT user_id FROM users WHERE email='${email}';`
    )
  })
  test.afterAll(() => {
    const ids = `SELECT user_id FROM users WHERE email='${email}'`
    const hash = createHash("sha256")
      .update("login-email:" + email)
      .digest("hex")
    mysql(
      `DELETE FROM communication_tickets WHERE user_id IN (${ids}); DELETE FROM communication_preferences WHERE user_id IN (${ids}); DELETE FROM admin_sessions WHERE user_id IN (${ids}); DELETE FROM admin_security WHERE user_id IN (${ids}); DELETE FROM audit_logs WHERE user_id IN (${ids}); DELETE FROM refresh_tokens WHERE user_id IN (${ids}); DELETE FROM user_roles WHERE user_id IN (${ids}); DELETE FROM users WHERE email='${email}'; DELETE FROM admin_login_limits WHERE bucket_hash='${hash}';`
    )
  })
  test("password, MFA, database dashboard, responsive navigation and logout", async ({
    page,
    request,
  }, info) => {
    const unauthorized = await request.get("/api/v1/admin/dashboard")
    expect(unauthorized.status()).toBe(401)
    await page.goto("/account")
    await page.getByLabel("Email address").fill(email)
    await page.getByLabel("Password", { exact: true }).fill(password)
    await page.getByRole("button", { name: "Show password" }).click()
    await expect(page.getByLabel("Password", { exact: true })).toHaveAttribute(
      "type",
      "text"
    )
    await page
      .getByRole("button", { name: "Log in", exact: true })
      .last()
      .click()
    await expect(
      page.getByText("Set up your authenticator", { exact: true })
    ).toBeVisible()
    const secret = (await page.locator(".admin-secret").innerText()).trim()
    await page.getByLabel("6-digit authenticator code").fill(totp(secret))
    await page.getByRole("button", { name: "Verify and sign in" }).click()
    await expect(page).toHaveURL(/\/admin\/dashboard$/)
    await expect(
      page.getByRole("heading", { name: "Dashboard", exact: true })
    ).toBeVisible()
    await expect(page.locator(".admin-stats .admin-card")).toHaveCount(8)
    await expect(
      page.getByRole("link", { name: "Admin Management", exact: true })
    ).toBeVisible()
    await page.screenshot({
      path: info.outputPath("admin-desktop.png"),
      fullPage: true,
    })
    await page.getByRole("link", { name: "Users", exact: true }).click()
    await page.getByRole("textbox", { name: "Search", exact: true }).fill(email)
    await page.getByRole("button", { name: "Search", exact: true }).click()
    await expect(
      page.getByRole("cell", { name: email, exact: true })
    ).toBeVisible()
    await page.getByRole("button", { name: "Manage", exact: true }).click()
    await expect(page.getByRole("dialog")).toBeVisible()
    await page.getByRole("button", { name: "Close details" }).click()
    await page.setViewportSize({ width: 390, height: 844 })
    await page.getByRole("button", { name: "Toggle navigation" }).click()
    await expect(
      page.getByRole("link", { name: "Reports & Feedback", exact: true })
    ).toBeVisible()
    await page
      .getByRole("link", { name: "Reports & Feedback", exact: true })
      .click()
    await expect(
      page.getByRole("heading", { name: "Reports & Feedback", exact: true })
    ).toBeVisible()
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth
      )
    ).toBeTruthy()
    await page.screenshot({
      path: info.outputPath("admin-mobile.png"),
      fullPage: true,
    })
    await page.locator(".admin-header summary").click()
    await page
      .locator(".admin-account-menu")
      .getByRole("button", { name: "Log out", exact: true })
      .click()
    await expect(page).toHaveURL(/\/admin\/login$/)
  })
})
