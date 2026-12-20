import { test, expect, type Page } from "@playwright/test"
const room = {
  id: 95,
  title: "Login gated room",
  type: "1 RK",
  city: "Patna",
  locality: "Area",
  monthlyRentPaise: 500000,
  description: "Private owner note",
  imageUrl: null,
  status: "PUBLISHED",
  createdAt: "2026-12-19T00:00:00Z",
  locationShared: false,
}
async function fixture(page: Page, initial = true) {
  let signedIn = initial,
    details = 0,
    photos = 0
  await page.route("**/api/v1/**", async (r) => {
    const p = new URL(r.request().url()).pathname
    if (p.endsWith("/auth/login")) {
      signedIn = true
      return r.fulfill({ json: { accessToken: "fixture" } })
    }
    if (p.endsWith("/auth/refresh"))
      return r.fulfill({
        status: signedIn ? 200 : 401,
        json: signedIn ? { accessToken: "fixture" } : {},
      })
    if (p.endsWith("/auth/me"))
      return r.fulfill({
        status: signedIn ? 200 : 401,
        json: signedIn
          ? {
              id: 8,
              name: "Bunty",
              email: "fixture@example.invalid",
              roles: ["TENANT"],
            }
          : {},
      })
    if (p === "/api/v1/properties")
      return r.fulfill({ json: [{ ...room, description: null }] })
    if (p === "/api/v1/properties/95") {
      details++
      return r.fulfill({ json: room })
    }
    if (p.endsWith("/vacancy"))
      return r.fulfill({
        json: { subscribed: false, owner: false, visits: [] },
      })
    if (p.endsWith("/photos")) {
      photos++
      return r.fulfill({ json: [] })
    }
    if (p.endsWith("/communications/ticket"))
      return r.fulfill({ status: 403, json: {} })
    if (p.endsWith("/counts"))
      return r.fulfill({ json: { messages: 2, notifications: 1 } })
    return r.fulfill({ json: [] })
  })
  return { details: () => details, photos: () => photos }
}
for (const width of [320, 375, 768, 1024, 1440])
  test(`compact navigation stays aligned at ${width}px`, async ({
    page,
  }, testInfo) => {
    await fixture(page)
    await page.setViewportSize({ width, height: 900 })
    await page.goto("/")
    const header = page.locator("header").first(),
      nav = header.getByRole("navigation", { name: "Main navigation" }),
      avatar = header.getByRole("button", { name: "My profile: Bunty" })
    await expect(avatar).toBeVisible()
    const messages = nav.getByRole("link", { name: "Messages", exact: true }),
      notifications = nav.getByRole("link", {
        name: "Notifications",
        exact: true,
      })
    await expect(messages.locator("svg")).toBeVisible()
    await expect(notifications.locator("svg")).toBeVisible()
    expect(await messages.innerText()).not.toContain("Messages")
    const a = await avatar.boundingBox(),
      m = await messages.boundingBox(),
      n = await notifications.boundingBox(),
      list = await nav
        .getByRole("link", { name: "List your room" })
        .boundingBox(),
      brand = await header
        .getByRole("link", { name: "Kamrawala home" })
        .boundingBox()
    expect(
      Math.abs(a!.y + a!.height / 2 - brand!.y - brand!.height / 2)
    ).toBeLessThan(2)
    const logo = header.getByRole("img", { name: "Kamrawala", exact: true })
    await expect(logo).toBeVisible()
    expect(
      await logo.evaluate(
        (image) =>
          (image as HTMLImageElement).complete &&
          (image as HTMLImageElement).naturalWidth > 0
      )
    ).toBe(true)
    expect(brand!.width).toBeGreaterThanOrEqual(
      width < 375 ? 140 : width < 640 ? 180 : 240
    )
    expect(brand!.height).toBeGreaterThan(35)
    await expect(page).toHaveTitle(/Kamrawala/)
    expect(Math.abs(m!.y - n!.y)).toBeLessThan(2)
    expect(
      Math.abs(list!.y + list!.height / 2 - m!.y - m!.height / 2)
    ).toBeLessThan(2)
    if (width < 1024) expect(list!.y).toBeGreaterThan(brand!.y + brand!.height)
    else {
      expect(
        Math.abs(list!.y + list!.height / 2 - brand!.y - brand!.height / 2)
      ).toBeLessThan(2)
      expect(list!.width).toBeLessThan(220)
      expect(m!.width).toBe(44)
      expect(n!.width).toBe(44)
      expect(a!.width).toBe(48)
      expect((await header.locator("select").boundingBox())!.width).toBe(112)
      expect(
        (await header
          .getByRole("button", { name: "Night theme", exact: true })
          .boundingBox())!.width
      ).toBe(48)
    }
    await expect(messages.getByLabel("Unread messages")).toHaveText("2")
    await expect(notifications.getByLabel("Unread notifications")).toHaveText(
      "1"
    )
    expect(await notifications.innerText()).not.toContain("Notifications")
    await page.screenshot({
      path: testInfo.outputPath("reference-header.png"),
      fullPage: false,
    })
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth
      )
    ).toBe(true)
    await header
      .getByRole("button", { name: "Night theme", exact: true })
      .click()
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark")
    expect(
      await header
        .getByRole("link", { name: "Kamrawala home", exact: true })
        .evaluate((e) => getComputedStyle(e).backgroundColor)
    ).toBe("rgb(255, 255, 255)")
    await page.screenshot({
      path: testInfo.outputPath("kamrawala-dark-header.png"),
      fullPage: false,
    })
  })
test("cards remain public, details require login and return to the QR room", async ({
  page,
}) => {
  const f = await fixture(page, false)
  await page.goto("/")
  await page.getByLabel("City or locality").fill("Patna")
  await page.getByRole("button", { name: "Search rooms", exact: true }).click()
  await page
    .getByRole("link", { name: "View Login gated room", exact: true })
    .click()
  await expect(page).toHaveURL(/rooms\/95$/)
  expect(f.details()).toBe(0)
  await page.goto("/rooms/95?via=qr")
  await expect(
    page.getByRole("heading", { name: "Log in to view room details" })
  ).toBeVisible()
  expect(f.photos()).toBe(0)
  await expect(page.getByText("Private owner note")).toHaveCount(0)
  await page
    .getByRole("link", { name: "Log in / Sign up", exact: true })
    .click()
  await page.getByLabel("Email address").fill("fixture@example.invalid")
  await page.getByLabel("Password", { exact: true }).fill("test-only-password")
  await page.getByRole("button", { name: "Log in", exact: true }).last().click()
  await expect(page).toHaveURL(/rooms\/95\?via=qr$/)
  await expect(
    page.getByText("Private owner note", { exact: true })
  ).toBeVisible()
  await expect(
    page.getByRole("button", { name: "Show owner contact" })
  ).toHaveCount(0)
})
test("suspension review link appears only after a suspended sign-in response", async ({
  page,
}) => {
  await fixture(page, false)
  let suspended = false
  await page.route("**/api/v1/auth/login", (r) =>
    r.fulfill({
      status: 403,
      json: {
        message: suspended
          ? "Your account is suspended."
          : "Invalid email or password",
      },
    })
  )
  await page.goto("/account")
  const appeal = page.getByRole("link", { name: /Suspended account/ })
  await expect(appeal).toHaveCount(0)
  await page.getByLabel("Email address").fill("fixture@example.invalid")
  await page.getByLabel("Password", { exact: true }).fill("test-only-password")
  await page.getByRole("button", { name: "Log in", exact: true }).last().click()
  await expect(
    page.getByText("Invalid email or password", { exact: true })
  ).toBeVisible()
  await expect(appeal).toHaveCount(0)
  suspended = true
  await page.getByRole("button", { name: "Log in", exact: true }).last().click()
  await expect(appeal).toBeVisible()
  await page
    .getByRole("button", { name: "Sign up", exact: true })
    .first()
    .click()
  await expect(appeal).toHaveCount(0)
})

test("profile menu stays reachable on scroll, works on profile and Back returns to the previous page", async ({
  page,
}, info) => {
  await fixture(page)
  await page.setViewportSize({ width: 375, height: 800 })
  await page.goto("/")
  const trigger = page.getByRole("button", { name: "My profile: Bunty" })
  await expect(trigger).toBeVisible()
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight))
  await trigger.click()
  const menu = page.getByRole("menu", { name: "My profile", exact: true })
  await expect(menu).toBeVisible()
  expect((await trigger.boundingBox())!.y).toBeLessThan(200)
  await page.screenshot({ path: info.outputPath("profile-menu.png") })
  await page.keyboard.press("Escape")
  await expect(menu).toHaveCount(0)
  await expect(trigger).toBeFocused()
  await trigger.click()
  await page.getByRole("menuitem", { name: "My profile", exact: true }).click()
  await expect(page).toHaveURL(/profile$/)
  await trigger.click()
  await expect(
    page.getByRole("menuitem", { name: "Feedback", exact: true })
  ).toBeVisible()
  await page.getByRole("menuitem", { name: "Feedback", exact: true }).click()
  await expect(page).toHaveURL(/feedback$/)
  await page.getByRole("button", { name: "Back", exact: true }).click()
  await expect(page).toHaveURL(/profile$/)
  await page.getByRole("button", { name: "Back", exact: true }).click()
  await expect(page).toHaveURL(/\/$/)
})
test("Back goes home for a directly opened page and menu closes on outside click", async ({
  page,
}) => {
  await fixture(page)
  await page.goto("/profile")
  await expect(
    page.getByRole("button", { name: "Back", exact: true })
  ).toBeVisible()
  await page.getByRole("button", { name: "My profile: Bunty" }).click()
  await expect(page.getByRole("menu")).toBeVisible()
  await page.getByRole("heading", { name: "My rooms", exact: true }).click()
  await expect(page.getByRole("menu")).toHaveCount(0)
  await page.getByRole("button", { name: "Back", exact: true }).click()
  await expect(page).toHaveURL(/\/$/)
})
