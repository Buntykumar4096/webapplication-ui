import { test, expect } from "@playwright/test"
import { registerVerified, verificationCode } from "./helpers/verified-signup"
import { randomUUID } from "node:crypto"
import { readFileSync, readdirSync } from "node:fs"
import { execFileSync } from "node:child_process"
import path from "node:path"
test.use({ serviceWorkers: "block" })
const project = path.resolve(import.meta.dirname, "../.."),
  email = "e2e-recovery-" + randomUUID() + "@example.invalid",
  password = randomUUID(),
  changed = randomUUID()
function cleanup() {
  const settings = Object.fromEntries(
    readFileSync(path.join(project, ".local-mysql/local.env"), "utf8")
      .trim()
      .split(/\r?\n/)
      .map((line) => {
        const i = line.indexOf("=")
        return [line.slice(0, i), line.slice(i + 1)]
      })
  )
  const dir = readdirSync(path.join(project, ".local-mysql")).find(
    (name) => name.startsWith("mysql-") && name.endsWith("-winx64")
  )
  execFileSync(
    path.join(project, ".local-mysql", dir!, "bin/mysql.exe"),
    [
      "--no-defaults",
      "--host=127.0.0.1",
      "--user=roomkhojo",
      "--database=roomkhojo",
      "-e",
      "DELETE FROM audit_logs WHERE user_id IN (SELECT user_id FROM users WHERE email='" +
        email +
        "');DELETE FROM refresh_tokens WHERE user_id IN (SELECT user_id FROM users WHERE email='" +
        email +
        "');DELETE FROM user_roles WHERE user_id IN (SELECT user_id FROM users WHERE email='" +
        email +
        "');DELETE FROM users WHERE email='" +
        email +
        "';",
    ],
    {
      env: { ...process.env, MYSQL_PWD: settings.MYSQL_PASSWORD },
      windowsHide: true,
    }
  )
}
test.describe("real email/password recovery", () => {
  test.skip(
    process.env.RUN_AUTH_E2E !== "true",
    "Requires local MySQL/API and the in-memory SMTP mailbox"
  )
  test.afterAll(() => cleanup())
  test("delivered OTP resets password and revokes previous JWT and refresh sessions", async ({
    page,
    request,
  }) => {
    await registerVerified(request, {
      name: "Recovery fixture",
      email,
      password,
    })
    const login = await request.post("/api/v1/auth/login", {
      headers: { "X-Requested-With": "RoomKhojo" },
      data: { email, password },
    })
    expect(login.status()).toBe(200)
    const previous = (await login.json()).accessToken
    await page.goto("/forgot-password")
    await page.getByLabel("Email address").fill(email)
    await page
      .getByRole("button", { name: "Send verification code", exact: true })
      .click()
    await page
      .getByLabel("Verification code")
      .fill(await verificationCode(email))
    await page.getByRole("button", { name: "Verify code", exact: true }).click()
    await page.getByLabel("New password", { exact: true }).fill(changed)
    await page.getByLabel("Confirm new password", { exact: true }).fill(changed)
    await page
      .getByRole("button", { name: "Reset password", exact: true })
      .click()
    await expect(page.getByRole("status")).toContainText("Password updated")
    expect(
      (
        await request.get("/api/v1/auth/me", {
          headers: { Authorization: "Bearer " + previous },
        })
      ).status()
    ).toBe(403)
    expect(
      (
        await request.post("/api/v1/auth/refresh", {
          headers: { "X-Requested-With": "RoomKhojo" },
        })
      ).status()
    ).toBe(401)
    await page.getByRole("link", { name: "Log in", exact: true }).click()
    await page.getByLabel("Email address").fill(email)
    await page.getByLabel("Password", { exact: true }).fill(changed)
    await page
      .getByRole("button", { name: "Log in", exact: true })
      .last()
      .click()
    await expect(page).toHaveURL(/\/$/)
    await expect(
      page.getByRole("link", { name: "My profile: Recovery fixture" })
    ).toBeVisible()
  })
})
