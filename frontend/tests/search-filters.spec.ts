import { test, expect } from "@playwright/test"

test.beforeEach(async ({ page }) => {
  await page.route("**/api/v1/auth/refresh", (r) =>
    r.fulfill({ status: 401, json: {} })
  )
  await page.route("**/api/v1/properties?*", (r) => r.fulfill({ json: [] }))
  await page.route("**/api/v1/locations/reverse?*", (r) =>
    r.fulfill({
      json: {
        city: "Patna",
        locality: "Rajendra Nagar",
        address: "Rajendra Nagar, Patna, Bihar",
        searchLocation: "Rajendra Nagar,Patna,Bihar,India",
      },
    })
  )
})

test("typed partial place search has no automatic GPS or distance constraint", async ({
  page,
}) => {
  await page.goto("/")
  await expect(page.getByLabel("Within", { exact: true })).toHaveText("None")
  await page.evaluate(() => {
    Object.defineProperty(navigator.geolocation, "getCurrentPosition", {
      configurable: true,
      value: () => {
        throw new Error("Typed search must not request GPS")
      },
    })
  })
  await page.getByLabel("City or locality", { exact: true }).fill("ptna")
  const sent = page.waitForRequest((r) => r.url().includes("location=ptna"))
  await page.getByRole("button", { name: "Search rooms", exact: true }).click()
  const params = new URL((await sent).url()).searchParams
  expect(params.has("lat")).toBe(false)
  expect(params.has("radiusKm")).toBe(false)
})

test("near me defaults to address matching and radius can be added then removed", async ({
  page,
}) => {
  await page.goto("/")
  const first = page.waitForRequest(
    (r) => r.url().includes("/properties?") && r.url().includes("lat=25.6")
  )
  await page
    .getByRole("button", { name: "Search near me", exact: true })
    .click()
  const params = new URL((await first).url()).searchParams
  expect(params.has("radiusKm")).toBe(false)
  expect(params.get("location")).toBe("Patna,Rajendra Nagar")
  await page.getByLabel("Within", { exact: true }).click()
  const limited = page.waitForRequest((r) => r.url().includes("radiusKm=5"))
  await page.getByRole("option", { name: "5 km", exact: true }).click()
  await limited
  await expect(
    page.getByRole("status", { name: "Nearby search location" })
  ).toContainText("Searching within 5 km")
  await page.getByLabel("Within", { exact: true }).click()
  const unlimited = page.waitForRequest(
    (r) => r.url().includes("/properties?") && !r.url().includes("radiusKm=")
  )
  await page.getByRole("option", { name: "None", exact: true }).click()
  await unlimited
  await expect(page.getByLabel("Within", { exact: true })).toHaveText("None")
})

test("distance filter requests GPS and preserves the typed place", async ({
  page,
}) => {
  await page.goto("/")
  await page.getByLabel("City or locality", { exact: true }).fill("Patan")
  await page.getByLabel("Within", { exact: true }).click()
  const request = page.waitForRequest((r) => r.url().includes("radiusKm=10"))
  await page.getByRole("option", { name: "10 km", exact: true }).click()
  const params = new URL((await request).url()).searchParams
  expect(params.get("location")).toBe("Patan")
  expect(params.get("lat")).toBe("25.6")
  await expect(
    page.getByLabel("City or locality", { exact: true })
  ).toHaveValue("Patan")
  await page.getByLabel("City or locality", { exact: true }).fill("Bihar")
  await expect(page.getByLabel("Within", { exact: true })).toHaveText("None")
})

test("failed reverse lookup does not list arbitrary rooms without a radius", async ({
  page,
}) => {
  await page.route("**/api/v1/locations/reverse?*", (r) =>
    r.fulfill({ status: 503, json: {} })
  )
  let requested = false
  page.on("request", (r) => {
    if (r.url().includes("/properties?")) requested = true
  })
  await page.goto("/")
  await page
    .getByRole("button", { name: "Search near me", exact: true })
    .click()
  await expect(
    page
      .getByText(
        "Enter a city or choose a distance filter to search using GPS."
      )
      .first()
  ).toBeVisible()
  expect(requested).toBe(false)
})
