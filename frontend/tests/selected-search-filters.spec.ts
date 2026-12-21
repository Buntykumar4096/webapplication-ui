import { test, expect } from "@playwright/test"

test.use({
  viewport: { width: 375, height: 850 },
  isMobile: true,
  hasTouch: true,
})
test("selected filter chips appear immediately and each cross updates results without clearing other filters", async ({
  page,
}, info) => {
  const requests: URL[] = []
  await page.route("**/api/v1/**", (route) => {
    const url = new URL(route.request().url())
    if (url.pathname.endsWith("/auth/refresh"))
      return route.fulfill({ status: 401, json: {} })
    if (url.pathname === "/api/v1/properties") requests.push(url)
    return route.fulfill({ json: [] })
  })
  await page.goto("/")
  await page.getByLabel("City or locality", { exact: true }).fill("Patna")
  const chips = page.getByRole("region", {
    name: "Selected filters",
    exact: true,
  })
  await expect(chips).toHaveCount(0)
  await page.getByRole("button", { name: "Filters", exact: true }).tap()
  const panel = page.getByRole("region", { name: "Filter rooms", exact: true })
  await panel.getByLabel("Monthly budget", { exact: true }).fill("8000")
  await expect(
    chips.getByRole("button", { name: /Remove filter: Budget/ })
  ).toContainText("8k")
  await panel.getByRole("tab", { name: "Room type", exact: true }).tap()
  await panel.getByRole("radio", { name: "1 RK", exact: true }).check()
  await panel.getByRole("tab", { name: "Availability", exact: true }).tap()
  await panel.getByRole("radio", { name: "Upcoming", exact: true }).check()
  const date = new Date()
  date.setDate(date.getDate() + 20)
  const value = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`
  await panel.getByLabel("Preferred move-in date").fill(value)
  await panel.getByRole("tab", { name: "Tenants", exact: true }).tap()
  await panel.getByRole("radio", { name: "Girls", exact: true }).check()
  await expect(chips.getByRole("button")).toHaveCount(5)
  const chipPositions = await chips
    .getByRole("button")
    .evaluateAll((elements) =>
      elements.map((el) => el.getBoundingClientRect().top)
    )
  expect(Math.max(...chipPositions) - Math.min(...chipPositions)).toBeLessThan(
    2
  )
  expect(requests).toHaveLength(0)
  await panel.getByRole("button", { name: "Close filters", exact: true }).tap()
  await chips.scrollIntoViewIfNeeded()
  await page.screenshot({ path: info.outputPath("selected-filter-chips.png") })
  await page.getByRole("button", { name: "Search rooms", exact: true }).tap()
  await expect.poll(() => requests.length).toBe(1)
  await chips.getByRole("button", { name: /Remove filter: Budget/ }).tap()
  await expect.poll(() => requests.length).toBe(2)
  expect(requests[1].searchParams.has("maxRentPaise")).toBe(false)
  expect(Object.fromEntries(requests[1].searchParams)).toMatchObject({
    location: "Patna",
    type: "1 RK",
    availability: "UPCOMING",
    moveInDate: value,
    tenant: "GIRLS",
  })
  await chips.getByRole("button", { name: /Remove filter: Move-in/ }).tap()
  await expect.poll(() => requests.length).toBe(3)
  expect(requests[2].searchParams.has("moveInDate")).toBe(false)
  expect(requests[2].searchParams.get("availability")).toBe("UPCOMING")
  await chips
    .getByRole("button", { name: "Remove filter: Upcoming", exact: true })
    .tap()
  await expect.poll(() => requests.length).toBe(4)
  expect(requests[3].searchParams.get("availability")).toBe("ALL")
  await chips.getByRole("button", { name: /Remove filter: Tenants/ }).tap()
  await expect.poll(() => requests.length).toBe(5)
  expect(requests[4].searchParams.has("tenant")).toBe(false)
  await chips.getByRole("button", { name: /Remove filter: Room type/ }).tap()
  await expect.poll(() => requests.length).toBe(6)
  await expect(chips).toHaveCount(0)
  expect(Object.fromEntries(requests[5].searchParams)).toMatchObject({
    location: "Patna",
    availability: "ALL",
  })
  for (const key of [
    "type",
    "tenant",
    "moveInDate",
    "maxRentPaise",
    "radiusKm",
  ])
    expect(requests[5].searchParams.has(key)).toBe(false)
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth
    )
  ).toBe(true)
})

test("removing a radius chip keeps the searched location and GPS while removing only the distance limit", async ({
  page,
}) => {
  const requests: URL[] = []
  await page.route("**/api/v1/**", (route) => {
    const url = new URL(route.request().url())
    if (url.pathname.endsWith("/auth/refresh"))
      return route.fulfill({ status: 401, json: {} })
    if (url.pathname.endsWith("/locations/reverse"))
      return route.fulfill({
        json: {
          city: "Patna",
          locality: "Rajendra Nagar",
          address: "Rajendra Nagar, Patna",
        },
      })
    if (url.pathname === "/api/v1/properties") requests.push(url)
    return route.fulfill({ json: [] })
  })
  await page.goto("/")
  await page.getByLabel("City or locality", { exact: true }).fill("Patna")
  await page.getByRole("button", { name: "Filters", exact: true }).tap()
  const panel = page.getByRole("region", { name: "Filter rooms", exact: true })
  await panel.getByRole("tab", { name: "Availability", exact: true }).tap()
  await panel.getByLabel("Within", { exact: true }).click()
  await page.getByRole("option", { name: "5 km", exact: true }).click()
  const chips = page.getByRole("region", {
    name: "Selected filters",
    exact: true,
  })
  await expect(
    chips.getByRole("button", {
      name: "Remove filter: Within: 5 km",
      exact: true,
    })
  ).toBeVisible()
  await expect
    .poll(
      () =>
        requests.filter((r) => r.searchParams.get("radiusKm") === "5").length
    )
    .toBeGreaterThan(0)
  await expect(
    page.getByRole("status", { name: "Nearby search location" })
  ).toContainText("Rajendra Nagar, Patna")
  await page.evaluate(() =>
    Object.defineProperty(navigator.geolocation, "getCurrentPosition", {
      configurable: true,
      value: () => {
        throw new Error("Removing a filter must not request GPS again")
      },
    })
  )
  const request = page.waitForRequest(
    (r) =>
      r.url().includes("/properties?") &&
      !new URL(r.url()).searchParams.has("radiusKm")
  )
  await chips
    .getByRole("button", { name: "Remove filter: Within: 5 km", exact: true })
    .tap()
  const params = new URL((await request).url()).searchParams
  expect(params.get("location")).toBe("Patna")
  expect(params.get("lat")).toBe("25.6")
  await expect(panel.getByLabel("Within", { exact: true })).toHaveText("None")
  await expect(chips).toHaveCount(0)
})
