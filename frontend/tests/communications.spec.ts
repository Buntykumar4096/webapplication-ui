import { test, expect, type Page } from "@playwright/test"
import { readFileSync } from "node:fs"
import { execFileSync } from "node:child_process"
import path from "node:path"
import { randomUUID } from "node:crypto"
const root = path.resolve(import.meta.dirname, "../.."),
  suffix = randomUUID(),
  owner = "comm-e2e-" + suffix + "-owner@example.invalid",
  seeker = "comm-e2e-" + suffix + "-seeker@example.invalid",
  password = randomUUID()
let room = 0
function mysql(sql: string) {
  const env = Object.fromEntries(
    readFileSync(path.join(root, ".local-mysql/local.env"), "utf8")
      .trim()
      .split(/\r?\n/)
      .map((line) => {
        const i = line.indexOf("=")
        return [line.slice(0, i), line.slice(i + 1)]
      })
  )
  return execFileSync(
    path.join(root, ".local-mysql/mysql-8.4.13-winx64/bin/mysql.exe"),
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
    { env: { ...process.env, MYSQL_PWD: env.MYSQL_PASSWORD }, encoding: "utf8" }
  ).trim()
}
async function login(page: Page, email: string) {
  await page.goto("/account")
  await page.getByLabel("Email address").fill(email)
  await page.getByLabel("Password", { exact: true }).fill(password)
  await page.getByRole("button", { name: "Log in", exact: true }).last().click()
  await expect(page).toHaveURL(/\/$/)
}
test.describe("real communications integration", () => {
  test.skip(process.env.RUN_COMM_E2E !== "true", "Requires local MySQL and API")
  test.beforeAll(async ({ request }) => {
    for (const [email, name] of [
      [owner, "Realtime owner"],
      [seeker, "Realtime seeker"],
    ]) {
      const r = await request.post("/api/v1/auth/register", {
        headers: { "X-Requested-With": "RoomKhojo" },
        data: { name, email, password },
      })
      expect(r.status()).toBe(201)
    }
    room = Number(
      mysql(
        "INSERT INTO properties(owner_user_id,title,category,city,locality,monthly_rent_paise,description,status,moderation_status,negotiable) SELECT user_id,'Realtime test room','1 RK','Patna','Test locality',300000,'E2E fixture','PUBLISHED','APPROVED',TRUE FROM users WHERE email='" +
          owner +
          "'; SELECT LAST_INSERT_ID();"
      )
    )
  })
  test.afterAll(() => {
    const ids =
        "SELECT user_id FROM users WHERE email IN ('" +
        owner +
        "','" +
        seeker +
        "')",
      convs =
        "SELECT conversation_id FROM conversations WHERE owner_id IN (" +
        ids +
        ") OR seeker_id IN (" +
        ids +
        ")"
    mysql(
      "DELETE FROM communication_push_queue WHERE conversation_id IN (" +
        convs +
        ");DELETE FROM communication_notifications WHERE user_id IN (" +
        ids +
        ");DELETE FROM chat_messages WHERE conversation_id IN (" +
        convs +
        ");DELETE FROM rent_offers WHERE conversation_id IN (" +
        convs +
        ");DELETE FROM conversation_members WHERE conversation_id IN (" +
        convs +
        ");DELETE FROM conversations WHERE owner_id IN (" +
        ids +
        ") OR seeker_id IN (" +
        ids +
        ");DELETE FROM communication_tickets WHERE user_id IN (" +
        ids +
        ");DELETE FROM communication_preferences WHERE user_id IN (" +
        ids +
        ");DELETE FROM push_subscriptions WHERE user_id IN (" +
        ids +
        ");DELETE FROM saved_properties WHERE user_id IN (" +
        ids +
        ");DELETE FROM audit_logs WHERE user_id IN (" +
        ids +
        ");DELETE FROM properties WHERE owner_user_id IN (" +
        ids +
        ");DELETE FROM refresh_tokens WHERE user_id IN (" +
        ids +
        ");DELETE FROM user_roles WHERE user_id IN (" +
        ids +
        ");DELETE FROM users WHERE email IN ('" +
        owner +
        "','" +
        seeker +
        "');"
    )
    expect(
      mysql(
        "SELECT COUNT(*) FROM users WHERE email IN ('" +
          owner +
          "','" +
          seeker +
          "')"
      )
    ).toBe("0")
  })
  test("owner/seeker chat over actual WebSocket, seen receipt and rent discussion in messages", async ({
    page,
    browser,
  }) => {
    const context = await browser.newContext({
        baseURL: "http://127.0.0.1:3100",
      }),
      ownerPage = await context.newPage()
    const serverErrors: string[] = []
    for (const client of [page, ownerPage])
      client.on("response", (response) => {
        if (
          response.url().includes("/api/v1/communications/") &&
          response.status() >= 500
        )
          serverErrors.push(
            response.status() + " " + new URL(response.url()).pathname
          )
      })
    try {
      await login(page, seeker)
      await page.goto("/rooms/" + room)
      await page
        .getByRole("button", { name: "Message owner", exact: true })
        .click()
      await expect(page).toHaveURL(/messages\?conversation=/)
      await expect(
        page.getByRole("status").filter({ hasText: "Connected" })
      ).toBeVisible()
      const url = page.url()
      await login(ownerPage, owner)
      await ownerPage.goto(url)
      await expect(
        ownerPage.getByRole("status").filter({ hasText: "Connected" })
      ).toBeVisible()
      await expect(
        ownerPage.getByRole("link", { name: "Realtime test room", exact: true })
      ).toBeVisible()
      await page
        .getByLabel("Message", { exact: true })
        .fill("Hello owner, is this room available? 🙂")
      await expect(
        ownerPage.getByText("Typing…", { exact: true })
      ).toBeVisible()
      await page.getByRole("button", { name: "Send", exact: true }).click()
      await expect(
        ownerPage
          .getByLabel("Conversation messages")
          .getByText("Hello owner, is this room available? 🙂", {
            exact: true,
          })
      ).toBeVisible()
      await expect(page.getByText(/✓✓ Seen/)).toBeVisible()
      await ownerPage
        .getByLabel("Message", { exact: true })
        .fill("Yes, it is available.")
      await ownerPage.getByRole("button", { name: "Send", exact: true }).click()
      await expect(
        page
          .getByLabel("Conversation messages")
          .getByText("Yes, it is available.", { exact: true })
      ).toBeVisible()
      await expect(
        page.getByRole("button", { name: "Negotiate rent" })
      ).toHaveCount(0)
      await page
        .getByLabel("Message", { exact: true })
        .fill("Can we agree on 2500 per month?")
      await page.getByRole("button", { name: "Send", exact: true }).click()
      await expect(
        ownerPage.getByLabel("Conversation messages").getByText("Can we agree on 2500 per month?", { exact: true })
      ).toBeVisible()
      await ownerPage
        .getByLabel("Message", { exact: true })
        .fill("Yes, we can discuss that rent.")
      await ownerPage.getByRole("button", { name: "Send", exact: true }).click()
      await expect(
        page.getByLabel("Conversation messages").getByText("Yes, we can discuss that rent.", { exact: true })
      ).toBeVisible()
      expect(
        mysql(
          "SELECT COUNT(*) FROM rent_offers o JOIN conversations c ON c.conversation_id=o.conversation_id WHERE c.property_id=" +
            room
        )
      ).toBe("0")
      await page.setViewportSize({ width: 375, height: 812 })
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth
        )
      ).toBe(true)
      await page.goto("/notifications")
      await expect(
        page.getByRole("heading", { name: /Notifications/ })
      ).toBeVisible()
      await expect(
        page.getByText("Rent offer alerts", { exact: true })
      ).toHaveCount(0)
      await page.goto("/negotiations")
      await expect(page).toHaveURL(/messages$/)
      expect(serverErrors).toEqual([])
    } finally {
      await context.close()
    }
  })
})
test("PWA serves branded manifest and offline fallback without caching private API", async ({
  page,
  context,
  request,
}) => {
  const manifest = await (await request.get("/manifest.webmanifest")).json()
  expect(manifest.name).toBe("Kamrawala")
  expect(manifest.display).toBe("standalone")
  expect(manifest.icons).toHaveLength(3)
  const sw = await (await request.get("/sw.js")).text()
  expect(sw).toContain('cache:"no-store"')
  await page.goto("/")
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready
  })
  await expect
    .poll(() =>
      page.evaluate(() => Boolean(navigator.serviceWorker.controller))
    )
    .toBe(true)
  const urls = await page.evaluate(async () => {
    const keys = await caches.keys()
    return (
      await Promise.all(
        keys
          .filter((k) => k.startsWith("kamrawala-public-"))
          .map(async (k) =>
            (await (await caches.open(k)).keys()).map(
              (r) => new URL(r.url).pathname
            )
          )
      )
    ).flat()
  })
  const binding = await page.evaluate(async () => {
    const registration = await navigator.serviceWorker.ready
    const message = (data: unknown) =>
      new Promise<{ enabled?: boolean; ok?: boolean }>((resolve) => {
        const channel = new MessageChannel()
        channel.port1.onmessage = (e) => resolve(e.data)
        registration.active!.postMessage(data, [channel.port2])
      })
    await message({ type: "BIND_PUSH", value: "test-only-not-an-auth-token" })
    const before = await message({ type: "PUSH_STATUS" })
    await message({ type: "BIND_PUSH", value: null })
    const after = await message({ type: "PUSH_STATUS" })
    return { before: before.enabled, after: after.enabled }
  })
  expect(binding).toEqual({ before: true, after: false })
  expect(urls).toContain("/offline.html")
  expect(
    urls.some(
      (u) =>
        u.startsWith("/api/") || u === "/messages" || u === "/notifications"
    )
  ).toBe(false)
  await context.setOffline(true)
  await page.goto("/messages")
  await expect(
    page.getByRole("heading", { name: /You’re offline/ })
  ).toBeVisible()
  await context.setOffline(false)
})
