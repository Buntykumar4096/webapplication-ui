import { test, expect, type Page } from "@playwright/test"
const rooms = Array.from({ length: 4 }, (_, index) => ({
  id: 95 + index,
  title: ["New room", "Furnished room", "Paying guest", "Shared flat"][index],
  type: ["1 RK", "1 BHK", "Paying Guest (PG)", "2 BHK"][index],
  city: "Patna",
  locality: "Rajendra Nagar",
  monthlyRentPaise: (2000 + index * 1000) * 100,
  imageUrl: null,
  createdAt: "2026-12-01T00:00:00Z",
  status: "PUBLISHED",
  badges: ["Girls Only", "Family Only"],
  availability: {
    status: index === 0 ? "UPCOMING_VACANCY" : "AVAILABLE_NOW",
    expectedDate: index === 0 ? "2027-01-15" : null,
    advanceEnquiries: true,
  },
}))
async function fixture(page: Page) {
  const requests: URL[] = []
  await page.route("**/api/v1/**", (route) => {
    const url = new URL(route.request().url()),
      path = url.pathname
    if (path.endsWith("/auth/refresh"))
      return route.fulfill({ json: { accessToken: "fixture" } })
    if (path.endsWith("/auth/me"))
      return route.fulfill({
        json: {
          id: 8,
          name: "Bunty",
          email: "fixture@example.invalid",
          roles: ["TENANT"],
        },
      })
    if (path.endsWith("/counts"))
      return route.fulfill({ json: { messages: 2, notifications: 1 } })
    if (path.endsWith("/communications/ticket"))
      return route.fulfill({ status: 403, json: {} })
    if (path.endsWith("/tenant/saved-properties"))
      return route.fulfill({ json: [95] })
    if (path.endsWith("/tenant/saved-room-details"))
      return route.fulfill({ json: [rooms[0]] })
    if (path === "/api/v1/properties") {
      requests.push(url)
      return route.fulfill({ json: rooms })
    }
    if (/^\/api\/v1\/properties\/\d+$/.test(path))
      return route.fulfill({
        json: rooms.find((room) => room.id === Number(path.split("/").pop())),
      })
    return route.fulfill({ json: [] })
  })
  return requests
}
for (const width of [640, 768, 1024, 1280, 1440])
  test(`laptop and tablet discovery layout at ${width}px`, async ({
    page,
  }, info) => {
    await fixture(page)
    await page.setViewportSize({ width, height: 1100 })
    await page.goto("/")
    const header = page.locator("header").first(),
      nav = header.getByRole("navigation", {
        name: "Main navigation",
        exact: true,
      })
    await expect(
      nav.getByRole("link", { name: "Explore", exact: true })
    ).toHaveAttribute("aria-current", "page")
    await expect(
      nav.getByRole("button", { name: "Saved (1)", exact: true })
    ).toBeVisible()
    await expect(
      nav.getByRole("link", { name: "My Listings", exact: true })
    ).toBeVisible()
    await expect(
      page.getByRole("navigation", { name: "Mobile navigation" })
    ).toHaveCount(0)
    const form = page.getByRole("form", {
      name: "Find your next room",
      exact: true,
    })
    await expect(
      form.getByRole("combobox", { name: "Monthly budget", exact: true })
    ).toBeVisible()
    await expect(
      form.getByRole("combobox", { name: "Availability", exact: true })
    ).toBeVisible()
    await expect(
      form.getByRole("button", { name: /More filters/ })
    ).toBeVisible()
    await expect(
      page.getByText("Rooms posted by owners", { exact: true })
    ).toBeVisible()
    await form.getByLabel("City or locality", { exact: true }).fill("Patna")
    await form
      .getByRole("button", { name: "Search rooms", exact: true })
      .click()
    await expect(page.getByRole("article")).toHaveCount(4)
    const boxes = await page.getByRole("article").evaluateAll((elements) =>
      elements.map((el) => {
        const r = el.getBoundingClientRect()
        return { x: r.x, y: r.y, width: r.width }
      })
    )
    expect(Math.abs(boxes[0].y - boxes[1].y)).toBeLessThan(2)
    if (width >= 1024)
      expect(
        Math.max(...boxes.map((b) => b.y)) - Math.min(...boxes.map((b) => b.y))
      ).toBeLessThan(2)
    else expect(boxes[2].y).toBeGreaterThan(boxes[0].y)
    const available = page.getByRole("article", {
      name: "Furnished room",
      exact: true,
    })
    await expect(
      available.getByText("Available Now", { exact: true })
    ).toBeVisible()
    await expect(
      available.getByRole("link", { name: "Details", exact: true })
    ).toBeVisible()
    expect(
      await available
        .getByRole("button", { name: "Message owner", exact: true })
        .innerText()
    ).toBe("")
    await page.evaluate(() => window.scrollTo(0, 0))
    await page.screenshot({
      path: info.outputPath("desktop-discovery.png"),
      fullPage: true,
    })
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth
      )
    ).toBe(true)
  })

test("desktop filters, saved navigation and custom budget reuse the real search flow", async ({
  page,
}) => {
  const requests = await fixture(page)
  await page.setViewportSize({ width: 1440, height: 1100 })
  await page.goto("/")
  const form = page.getByRole("form", {
    name: "Find your next room",
    exact: true,
  })
  await form.getByLabel("City or locality", { exact: true }).fill("Patna")
  await form
    .getByRole("combobox", { name: "Monthly budget", exact: true })
    .click()
  await page.getByRole("option", { name: "Custom budget", exact: true }).click()
  await form
    .getByRole("spinbutton", { name: "Custom budget", exact: true })
    .fill("6500")
  await form.getByRole("combobox", { name: "Room type", exact: true }).click()
  await page.getByRole("option", { name: "1 RK", exact: true }).click()
  await form
    .getByRole("combobox", { name: "Availability", exact: true })
    .click()
  await page.getByRole("option", { name: "Upcoming", exact: true }).click()
  await form
    .getByLabel("Preferred move-in date", { exact: true })
    .fill("2027-01-15")
  await form.getByRole("button", { name: /More filters/ }).click()
  await form.getByRole("radio", { name: "Girls", exact: true }).check()
  await form.getByRole("button", { name: "Search rooms", exact: true }).click()
  await expect.poll(() => requests.length).toBe(1)
  expect(Object.fromEntries(requests[0].searchParams)).toMatchObject({
    location: "Patna",
    maxRentPaise: "650000",
    type: "1 RK",
    availability: "UPCOMING",
    moveInDate: "2027-01-15",
    tenant: "GIRLS",
  })
  expect(requests[0].searchParams.has("radiusKm")).toBe(false)
  await form.getByRole("button", { name: /Remove filter: Budget/ }).click()
  await expect(
    form.getByRole("combobox", { name: "Monthly budget", exact: true })
  ).toHaveText("Any budget")
  const nav = page.getByRole("navigation", {
    name: "Main navigation",
    exact: true,
  })
  await nav.getByRole("button", { name: "Saved (1)", exact: true }).click()
  await expect(
    page.getByRole("heading", { name: "Your saved rooms", exact: true })
  ).toBeVisible()
  await expect(page.getByRole("article")).toHaveCount(1)
  await nav.getByRole("link", { name: "Explore", exact: true }).click()
  await expect(
    page.getByRole("heading", { name: "Rooms in Patna", exact: true })
  ).toBeVisible()
  await expect(page.getByRole("article")).toHaveCount(4)
})
