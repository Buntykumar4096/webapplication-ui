import { verificationCode } from "./helpers/verified-signup"
import { test, expect, type Page } from "@playwright/test"
import { execFileSync } from "node:child_process"
import { readFileSync, readdirSync, unlinkSync } from "node:fs"
import path from "node:path"
import { randomUUID } from "node:crypto"

const project = path.resolve(import.meta.dirname, "../..")
const suffix = randomUUID().replaceAll("-", "")
const ownerEmail = `e2e-owner-${suffix}@example.invalid`
const tenantEmail = `e2e-tenant-${suffix}@example.invalid`
const password = randomUUID()
const title = `Test room ${suffix.slice(0, 8)}`

// The local test database is used; cleanup only touches the two unique test accounts.
function mysql(sql: string) {
  const config = Object.fromEntries(
    readFileSync(path.join(project, ".local-mysql/local.env"), "utf8")
      .trim()
      .split(/\r?\n/)
      .map((line) => {
        const index = line.indexOf("=")
        return [line.slice(0, index), line.slice(index + 1)]
      })
  )
  const distribution = readdirSync(path.join(project, ".local-mysql")).find(
    (name) => name.startsWith("mysql-") && name.endsWith("-winx64")
  )
  if (!distribution)
    throw new Error("The local MySQL test instance is not initialized.")
  const executable = path.join(
    project,
    ".local-mysql",
    distribution,
    "bin/mysql.exe"
  )
  return execFileSync(
    executable,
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
      windowsHide: true,
    }
  ).trim()
}

async function signUp(page: Page, name: string, email: string) {
  await page.goto("/account")
  await page
    .getByRole("button", { name: "Sign up", exact: true })
    .first()
    .click()
  await page.getByLabel("Full name").fill(name)
  await page.getByLabel("Mobile number", { exact: true }).fill("9876543210")
  await page.getByLabel("Email address").fill(email)
  await page.getByLabel("Password", { exact: true }).fill(password)
  await page.getByRole("button", { name: "Create account" }).click()
  await page.getByLabel("Verification code").fill(await verificationCode(email))
  await page.getByRole("button", { name: "Verify code", exact: true }).click()
  await expect(page).toHaveURL("http://127.0.0.1:3100/")
  await expect(page.getByRole("link", { name: /^My profile:/ })).toBeVisible()
}

test.afterAll(() => {
  const emails = `'${ownerEmail}','${tenantEmail}'`
  const userIds = `SELECT user_id FROM users WHERE email IN (${emails})`
  const roomIds = `SELECT property_id FROM properties WHERE owner_user_id IN (${userIds})`
  const keys = mysql(
    `SELECT storage_key FROM property_images WHERE property_id IN (${roomIds});`
  )
    .split(/\r?\n/)
    .filter(Boolean)
  mysql(
    `DELETE FROM communication_tickets WHERE user_id IN (${userIds}); DELETE FROM communication_preferences WHERE user_id IN (${userIds}); DELETE FROM audit_logs WHERE user_id IN (${userIds}); DELETE FROM saved_properties WHERE user_id IN (${userIds}) OR property_id IN (${roomIds}); DELETE FROM property_images WHERE property_id IN (${roomIds}); DELETE FROM properties WHERE owner_user_id IN (${userIds}); DELETE FROM refresh_tokens WHERE user_id IN (${userIds}); DELETE FROM user_roles WHERE user_id IN (${userIds}); DELETE FROM users WHERE email IN (${emails});`
  )
  for (const key of keys) {
    if (!/^[0-9a-f-]{36}\.jpg$/.test(key))
      throw new Error("Unexpected test photo key")
    unlinkSync(path.join(project, "backend/uploads", key))
  }
})

test("owner and tenant workflows survive the frontend migration", async ({
  page,
  context,
}, testInfo) => {
  const consoleErrors: string[] = []
  page.on("pageerror", (error) => consoleErrors.push(error.message))
  await signUp(page, "Test Owner", ownerEmail)
  await page.route("**/api/v1/locations/reverse?*", (r) =>
    r.fulfill({
      json: {
        city: "E2E Patna",
        locality: "Test Area",
        address: "Test Area, E2E Patna",
        pinCode: "800001",
        searchLocation: "E2E Patna,Test Area",
      },
    })
  )
  await page.goto("/list-room")
  await page.getByLabel("Room photos").setInputFiles({
    name: "room.png",
    mimeType: "image/png",
    buffer: Buffer.from(
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a5ZkAAAAASUVORK5CYII=",
      "base64"
    ),
  })
  await page.getByLabel("Room title").fill(title)
  await page.getByLabel("Room type").click()
  await page.getByRole("option", { name: "Single Room", exact: true }).click()
  await page.getByLabel("Monthly rent").fill("6500")
  await page
    .getByRole("button", { name: "Room highlights (0)", exact: true })
    .click()
  await page
    .getByRole("checkbox", { name: "Only for girls", exact: true })
    .check()
  await page.getByRole("checkbox", { name: "Family only", exact: true }).check()
  await page.keyboard.press("Escape")
  await page.getByLabel("City", { exact: false }).fill("E2E Patna")
  await page.getByLabel("Locality / area").fill("Test Area")
  await page.getByLabel("Room location").click()
  await expect(page.getByLabel("Room location")).toHaveText(
    "Refresh live location"
  )
  await page.getByLabel("Your mobile number").fill("9000000000")
  await page.getByRole("checkbox", { name: /Share this room map/ }).check()
  await page.getByRole("checkbox", { name: /Allow logged-in users/ }).check()
  await page
    .getByLabel("Owner note (optional)")
    .fill("A test listing created during frontend verification.")
  await page.screenshot({
    path: testInfo.outputPath("owner-form.png"),
    fullPage: true,
  })
  await page.getByRole("button", { name: "Add room", exact: true }).click()
  await expect(
    page.getByRole("heading", { name: "Your room is now listed." })
  ).toBeVisible()
  await page.getByRole("link", { name: "My rooms", exact: true }).click()
  await expect(
    page.getByRole("link", { name: title, exact: true })
  ).toBeVisible()
  await expect(
    page
      .getByRole("list", { name: "Room highlights" })
      .getByText("Only for girls", { exact: true })
  ).toBeVisible()
  const photo = page.getByRole("img", { name: title, exact: true })
  await expect(photo).toHaveAttribute("src", /^blob:/)
  expect(
    await photo.evaluate(
      (image) =>
        (image as HTMLImageElement).complete &&
        (image as HTMLImageElement).naturalWidth > 0
    )
  ).toBeTruthy()
  await expect(page.getByText("Saved rooms", { exact: true })).toHaveCount(0)
  await page.screenshot({
    path: testInfo.outputPath("owner-profile.png"),
    fullPage: true,
  })
  await page.getByRole("button", { name: "Log out", exact: true }).click()
  await expect(page).toHaveURL("http://127.0.0.1:3100/")

  await page.goto("/account")
  await page
    .getByRole("button", { name: "Sign up", exact: true })
    .first()
    .click()
  mysql(
    "UPDATE auth_rate_limits SET window_start=DATE_SUB(UTC_TIMESTAMP(6),INTERVAL 61 SECOND) WHERE bucket_hash=SHA2('auth-limit:otp-cooldown:register:" +
      ownerEmail +
      "',256)"
  )
  await page.getByLabel("Full name").fill("Existing Owner")
  await page.getByLabel("Mobile number", { exact: true }).fill("9876543210")
  await page.getByLabel("Email address").fill(ownerEmail)
  await page.getByLabel("Password", { exact: true }).fill(password)
  await page.getByRole("button", { name: "Create account" }).click()
  await expect(
    page.getByRole("heading", { name: "Verify your email", exact: true })
  ).toBeVisible()
  await expect(page.getByRole("link", { name: /My profile:/ })).toHaveCount(0)

  await signUp(page, "Test Tenant", tenantEmail)
  await page.getByLabel("City or locality").fill("E2E Patna")
  await page.getByLabel("Monthly budget").fill("6000")
  await page.getByRole("button", { name: "Search rooms", exact: true }).click()
  await expect(
    page.getByRole("heading", { name: "No rooms found" })
  ).toBeVisible()
  await page.getByLabel("Monthly budget").fill("7000")
  await page.getByRole("button", { name: "Search rooms", exact: true }).click()
  await expect(
    page.getByRole("link", { name: `View ${title}`, exact: true })
  ).toBeVisible()
  await page
    .getByRole("button", { name: "Search near me", exact: true })
    .click()
  await expect(page.getByText(/0\.0 km away/)).toBeVisible()
  await page.getByRole("button", { name: `Save ${title}`, exact: true }).click()
  await expect(
    page.getByRole("button", { name: `Unsave ${title}`, exact: true })
  ).toHaveAttribute("aria-pressed", "true")
  await page.getByRole("link", { name: `View ${title}`, exact: true }).click()
  await expect(
    page.getByRole("heading", { name: title, exact: true })
  ).toBeVisible()
  await expect(
    page.getByRole("button", { name: "Show owner contact" })
  ).toHaveCount(0)
  await expect(
    page
      .getByRole("list", { name: "Room highlights" })
      .getByText("Family only", { exact: true })
  ).toBeVisible()
  await page.goBack()
  await expect(page.getByRole("dialog")).toHaveCount(0)
  await page.getByRole("button", { name: /Saved \(1\)/ }).click()
  await expect(
    page.getByRole("heading", { name: "Your saved rooms" })
  ).toBeVisible()
  await page.reload()
  await page.getByRole("button", { name: /Saved \(1\)/ }).click()
  await expect(
    page.getByRole("link", { name: `View ${title}`, exact: true })
  ).toBeVisible()

  await page.setViewportSize({ width: 390, height: 844 })
  await expect(
    page
      .getByRole("navigation", { name: "Main navigation" })
      .getByRole("link", { name: /^My profile:/ })
  ).toBeVisible()
  await expect(
    page.locator("footer").getByRole("button", { name: "Log out", exact: true })
  ).toBeVisible()
  await page.getByLabel("Monthly budget").fill("9000")
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth
    )
  ).toBeTruthy()
  await page.screenshot({
    path: testInfo.outputPath("mobile-home.png"),
    fullPage: true,
  })
  await page.setViewportSize({ width: 1440, height: 1000 })
  await page.goto("/profile")
  await expect(
    page.getByRole("heading", { name: "You haven’t added a room yet" })
  ).toBeVisible()
  await page.getByRole("button", { name: "Log out", exact: true }).click()
  await page.goto("/account")
  await page.getByLabel("Email address").fill(ownerEmail)
  await page.getByLabel("Password", { exact: true }).fill(password)
  await page.getByRole("button", { name: "Log in", exact: true }).last().click()
  await expect(page).toHaveURL("http://127.0.0.1:3100/")
  await page.goto("/profile")
  await expect(
    page.getByRole("link", { name: title, exact: true })
  ).toBeVisible()
  await context.clearPermissions()
  const ownerId = `SELECT user_id FROM users WHERE email = '${ownerEmail}'`
  expect(
    mysql(`SELECT COUNT(*) FROM property_images i JOIN properties p ON p.property_id = i.property_id
      WHERE p.owner_user_id IN (${ownerId}) AND i.storage_key IS NOT NULL AND i.image_data IS NULL
        AND i.file_url = CONCAT('/api/v1/properties/images/', i.property_image_id)
        AND i.mime_type = 'image/jpeg' AND i.file_size_bytes > 0 AND LENGTH(i.file_hash) = 64
        AND i.uploaded_by_user_id = p.owner_user_id AND i.created_by_user_id = p.owner_user_id;`)
  ).toBe("1")
  expect(
    Number(
      mysql(`SELECT COUNT(*) FROM audit_logs WHERE user_id IN (${ownerId})
      AND event_type IN ('USER_REGISTERED', 'USER_LOGIN', 'PROPERTY_CREATED');`)
    )
  ).toBeGreaterThanOrEqual(4)
  await page.goto("/list-room")
  await page.getByLabel("Room photos").setInputFiles({
    name: "manual-room.png",
    mimeType: "image/png",
    buffer: Buffer.from(
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a5ZkAAAAASUVORK5CYII=",
      "base64"
    ),
  })
  await page.getByLabel("Room title").fill(`${title} manual`)
  await page.getByLabel("Room type").click()
  await page.getByRole("option", { name: "Single Room", exact: true }).click()
  await page.getByLabel("Monthly rent").fill("6500")
  await page.getByLabel("City", { exact: false }).fill("Jamui")
  await page.getByLabel("Locality / area").fill("Simaria")
  await page
    .getByLabel("Address", { exact: true })
    .fill("House 12, Main Road, Simaria")
  await page.getByLabel("PIN code").fill("811307")

  await page.getByRole("button", { name: "Add room", exact: true }).click()
  await expect(
    page.getByRole("heading", { name: "Your room is now listed." })
  ).toBeVisible()
  expect(
    mysql(`SELECT COUNT(*) FROM properties WHERE owner_user_id IN (${ownerId})
    AND city = 'Jamui' AND locality = 'Simaria' AND address = 'House 12, Main Road, Simaria'
    AND pin_code = '811307' AND contact_phone IS NULL AND contact_consent = FALSE AND latitude IS NULL AND longitude IS NULL;`)
  ).toBe("1")
  await page.goto("/")
  await page.getByLabel("City or locality").fill("Jamui")
  await page.getByRole("button", { name: "Search rooms", exact: true }).click()
  await expect(
    page.getByRole("link", { name: `View ${title} manual`, exact: true })
  ).toBeVisible()
  await page
    .getByRole("link", { name: `View ${title} manual`, exact: true })
    .click()
  await expect(page.locator("article").first()).toContainText(
    "House 12, Main Road, Simaria"
  )
  await expect(page.locator("article").first()).toContainText("811307")
  await page.goBack()
  await page.route("**/api/v1/locations/reverse?*", (route) =>
    route.fulfill({
      json: {
        city: "Different City",
        locality: "Simaria",
        address: "Simaria, Jamui, Bihar",
        pinCode: "811307",
        searchLocation: "Different City,Simaria,Jamui,811307",
      },
    })
  )
  await context.grantPermissions(["geolocation"])
  await page
    .getByRole("button", { name: "Search near me", exact: true })
    .click()
  await expect(
    page.getByRole("status", { name: "Nearby search location" })
  ).toContainText("Simaria, Jamui, Bihar")
  await expect(
    page.getByRole("link", { name: `View ${title} manual`, exact: true })
  ).toBeVisible()
  await page.getByRole("button", { name: "Log out", exact: true }).click()
  await expect(
    page.getByRole("link", { name: "Log in / Sign up", exact: true })
  ).toBeVisible()
  await expect(
    page.getByRole("button", { name: "Log out", exact: true })
  ).toHaveCount(0)
  expect(consoleErrors).toEqual([])
})
