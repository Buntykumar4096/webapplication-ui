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
      brand = header.getByRole("link", { name: "Kamrawala home" })
    await expect(brand).toBeVisible()
    await expect(page).toHaveTitle(/Kamrawala/)
    const bb = await brand.boundingBox()
    expect(bb!.width).toBeGreaterThanOrEqual(
      width < 375 ? 140 : width < 640 ? 180 : 240
    )
    expect(bb!.height).toBeGreaterThan(35)
    const messages = header.getByRole("link", {
        name: "Messages",
        exact: true,
      }),
      notifications = header.getByRole("link", {
        name: "Notifications",
        exact: true,
      })
    await expect(messages.getByLabel("Unread messages")).toHaveText("2")
    await expect(notifications.getByLabel("Unread notifications")).toHaveText(
      "1"
    )
    expect(await messages.innerText()).not.toContain("Messages")
    expect(await notifications.innerText()).not.toContain("Notifications")
    if (width < 640) {
      await expect(
        header.getByRole("button", { name: "My profile: Bunty" })
      ).toHaveCount(0)
      await expect(
        header.getByRole("button", { name: "Settings", exact: true })
      ).toBeVisible()
      const nav = page.getByRole("navigation", { name: "Mobile navigation" })
      await expect(
        nav.getByRole("button", { name: "Profile", exact: true })
      ).toBeVisible()
      await expect(
        nav.getByRole("link", { name: "List room", exact: true })
      ).toHaveClass(/bg-primary/)
      await expect(
        page.getByRole("heading", { name: "Have a room to rent?", exact: true })
      ).toBeVisible()
    } else {
      const avatar = header.getByRole("button", { name: "My profile: Bunty" }),
        nav = header.getByRole("navigation", { name: "Main navigation" }),
        list = nav.getByRole("link", { name: "List your room" })
      await expect(avatar).toBeVisible()
      await expect(
        page.getByRole("navigation", { name: "Mobile navigation" })
      ).toHaveCount(0)
      const a = await avatar.boundingBox(),
        l = await list.boundingBox(),
        m = await messages.boundingBox()
      expect(
        Math.abs(a!.y + a!.height / 2 - bb!.y - bb!.height / 2)
      ).toBeLessThan(2)
      if (width < 1024) expect(l!.y).toBeGreaterThan(bb!.y + bb!.height)
      else {
        expect(
          Math.abs(l!.y + l!.height / 2 - bb!.y - bb!.height / 2)
        ).toBeLessThan(2)
        expect(l!.width).toBeLessThan(220)
        expect(m!.width).toBe(44)
        expect(a!.width).toBe(48)
        expect((await header.locator("select").boundingBox())!.width).toBe(112)
      }
    }
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth
      )
    ).toBe(true)
    await page.screenshot({ path: testInfo.outputPath("reference-header.png") })
    if (width < 640)
      await header
        .getByRole("button", { name: "Settings", exact: true })
        .click()
    const settings =
      width < 640
        ? header.getByRole("dialog", { name: "Settings", exact: true })
        : header
    await settings
      .getByRole("button", { name: "Night theme", exact: true })
      .click()
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark")
    if (width < 640) await page.keyboard.press("Escape")
    await page.screenshot({
      path: testInfo.outputPath("kamrawala-dark-header.png"),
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
  const trigger = page
    .getByRole("navigation", { name: "Mobile navigation" })
    .getByRole("button", { name: "Profile", exact: true })
  await expect(trigger).toBeVisible()
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight))
  await trigger.click()
  const menu = page.getByRole("menu", { name: "My profile", exact: true })
  await expect(menu).toBeVisible()
  expect((await trigger.boundingBox())!.y).toBeGreaterThan(650)
  expect(
    (await menu.boundingBox())!.y + (await menu.boundingBox())!.height
  ).toBeLessThan((await trigger.boundingBox())!.y)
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

test("mobile settings and compact search work without losing saved/profile navigation", async ({
  page,
}) => {
  await fixture(page)
  await page.setViewportSize({ width: 375, height: 850 })
  await page.goto("/")
  const header = page.locator("header").first()
  await header.getByRole("button", { name: "Settings", exact: true }).click()
  const dialog = header.getByRole("dialog")
  await dialog.locator("select").selectOption("hi")
  await expect(page.locator("html")).toHaveAttribute("lang", "hi")
  await dialog.locator("select").selectOption("en")
  await page.keyboard.press("Escape")
  const location = await page
      .getByLabel("City or locality", { exact: true })
      .boundingBox(),
    near = await page
      .getByRole("button", { name: "Search near me", exact: true })
      .boundingBox()
  expect(near!.x).toBeGreaterThan(location!.x)
  expect(near!.x + near!.width).toBeLessThan(location!.x + location!.width)
  const budget = await page
      .getByLabel("Monthly budget", { exact: true })
      .boundingBox(),
    type = await page
      .getByRole("combobox", { name: "Room type", exact: true })
      .boundingBox()
  expect(Math.abs(budget!.y - type!.y)).toBeLessThan(2)
  await expect(
    page.getByRole("combobox", { name: "Availability", exact: true })
  ).toHaveCount(0)
  await page.getByRole("button", { name: "Filters", exact: true }).click()
  await expect(
    page.getByRole("combobox", { name: "Availability", exact: true })
  ).toBeVisible()
  const nav = page.getByRole("navigation", { name: "Mobile navigation" })
  await nav.getByRole("button", { name: "Profile", exact: true }).click()
  await page.getByRole("menuitem", { name: "My profile", exact: true }).click()
  await expect(page).toHaveURL(/profile$/)
  await nav.getByRole("button", { name: "Saved", exact: true }).click()
  await expect(page).toHaveURL(/#saved$/)
  await expect(
    page.getByRole("heading", { name: "Your saved rooms", exact: true })
  ).toBeVisible()
  await nav.getByRole("button", { name: "Profile", exact: true }).click()
  await page.getByRole("menuitem", { name: "Log out", exact: true }).click()
  await expect(
    nav.getByRole("link", { name: "Log in", exact: true })
  ).toBeVisible()
  await expect(
    page.getByRole("heading", { name: "Your saved rooms", exact: true })
  ).toHaveCount(0)
})
