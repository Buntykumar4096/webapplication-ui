import { test, expect } from "@playwright/test"

test.use({
  viewport: { width: 375, height: 850 },
  hasTouch: true,
  isMobile: true,
})
test("mobile filters preserve selections, send real search parameters and reset without losing location", async ({
  page,
}, info) => {
  const searches: URL[] = []
  await page.route("**/api/v1/**", (route) => {
    const url = new URL(route.request().url())
    if (url.pathname.endsWith("/auth/refresh"))
      return route.fulfill({ status: 401, json: {} })
    if (url.pathname === "/api/v1/properties") searches.push(url)
    return route.fulfill({ json: [] })
  })
  await page.goto("/")
  await page.getByLabel("City or locality", { exact: true }).fill("Patna")
  await expect(
    page.getByLabel("Monthly budget", { exact: true })
  ).not.toBeVisible()
  await expect(
    page.getByRole("combobox", { name: "Room type", exact: true })
  ).not.toBeVisible()
  await page.getByRole("button", { name: "Filters", exact: true }).tap()
  const panel = page.getByRole("region", { name: "Filter rooms", exact: true })
  await panel.getByLabel("Monthly budget", { exact: true }).fill("8000")
  await panel.getByRole("tab", { name: "Room type", exact: true }).tap()
  await panel.getByRole("combobox", { name: "Room type", exact: true }).tap()
  await page.getByRole("option", { name: "1 RK", exact: true }).tap()
  await panel.getByRole("tab", { name: "Availability", exact: true }).tap()
  await panel.getByRole("radio", { name: "Upcoming", exact: true }).check()
  const date = new Date()
  date.setDate(date.getDate() + 20)
  const value = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`
  await panel.getByLabel("Preferred move-in date").fill(value)
  await panel.getByRole("tab", { name: "Tenants", exact: true }).tap()
  await panel.getByRole("radio", { name: "Girls", exact: true }).check()
  await page.screenshot({ path: info.outputPath("filter-tenants-mobile.png") })
  await panel.getByRole("button", { name: "Close filters", exact: true }).tap()
  await expect(panel).toHaveCount(0)
  await page.getByRole("button", { name: "Search rooms", exact: true }).tap()
  await expect.poll(() => searches.length).toBe(1)
  const params = searches[0].searchParams
  expect(Object.fromEntries(params)).toMatchObject({
    location: "Patna",
    maxRentPaise: "800000",
    type: "1 RK",
    availability: "UPCOMING",
    moveInDate: value,
    tenant: "GIRLS",
  })
  expect(params.has("radiusKm")).toBe(false)
  await page.getByRole("button", { name: "Filters", exact: true }).tap()
  await panel.getByRole("tab", { name: "Availability", exact: true }).tap()
  await expect(panel.getByLabel("Preferred move-in date")).toHaveValue(value)
  await panel.getByRole("radio", { name: "Available", exact: true }).check()
  await expect(panel.getByLabel("Preferred move-in date")).toHaveCount(0)
  await page.getByRole("button", { name: "Search rooms", exact: true }).tap()
  await expect.poll(() => searches.length).toBe(2)
  expect(searches[1].searchParams.get("availability")).toBe("NOW")
  expect(searches[1].searchParams.has("moveInDate")).toBe(false)
  await panel.getByRole("button", { name: "Reset all", exact: true }).tap()
  await page.getByRole("button", { name: "Search rooms", exact: true }).tap()
  await expect.poll(() => searches.length).toBe(3)
  expect(Object.fromEntries(searches[2].searchParams)).toMatchObject({
    location: "Patna",
    availability: "ALL",
  })
  for (const key of [
    "tenant",
    "type",
    "maxRentPaise",
    "moveInDate",
    "radiusKm",
  ])
    expect(searches[2].searchParams.has(key)).toBe(false)
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth
    )
  ).toBe(true)
})
