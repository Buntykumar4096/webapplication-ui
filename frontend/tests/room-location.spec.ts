import { test, expect } from "@playwright/test"

test("nearby search names its location and retains GPS when filters change", async ({
  page,
}) => {
  await page.route("**/api/v1/properties?*", (route) =>
    route.fulfill({ json: [] })
  )
  await page.goto("/")
  const nearby = page.waitForRequest(
    (request) =>
      request.url().includes("/properties?") &&
      request.url().includes("lat=25.6")
  )
  await page
    .getByRole("button", { name: "Search near me", exact: true })
    .click()
  const first = new URL((await nearby).url())
  expect(first.searchParams.get("lon")).toBe("85.1")
  expect(first.searchParams.has("radiusKm")).toBe(false)
  const status = page.getByRole("status", { name: "Nearby search location" })
  await expect(status).toContainText("Searching around Test Area, Patna, Bihar")
  await page.getByLabel("Monthly budget").fill("7000")
  const filtered = page.waitForRequest((request) =>
    request.url().includes("maxRentPaise=700000")
  )
  await page.getByRole("button", { name: "Search rooms", exact: true }).click()
  expect(new URL((await filtered).url()).searchParams.get("lat")).toBe("25.6")
  await expect(status).toBeVisible()
  await page.getByLabel("Within").click()
  const radius = page.waitForRequest((request) =>
    request.url().includes("radiusKm=10")
  )
  await page.getByRole("option", { name: "10 km", exact: true }).click()
  await radius
  await expect(status).toContainText("Searching within 10 km")
  await page.getByLabel("City or locality").fill("Jamui")
  await expect(status).toHaveCount(0)
  const manual = page.waitForRequest((request) =>
    request.url().includes("location=Jamui")
  )
  await page.getByRole("button", { name: "Search rooms", exact: true }).click()
  expect(new URL((await manual).url()).searchParams.has("lat")).toBe(false)
})

test.beforeEach(async ({ page }) => {
  await page.route("**/api/v1/locations/reverse?*", (route) =>
    route.fulfill({
      json: {
        city: "Patna",
        locality: "Test Area",
        address: "Test Area, Patna, Bihar",
      },
    })
  )
  await page.route("**/api/v1/auth/refresh", (route) =>
    route.fulfill({ json: { accessToken: "location-test-token" } })
  )
  await page.route("**/api/v1/auth/me", (route) =>
    route.fulfill({
      json: {
        id: 1,
        name: "Location test",
        email: "test@example.invalid",
        roles: ["OWNER"],
      },
    })
  )
})

test("missing room fields are identified next to each control", async ({
  page,
}) => {
  await page.goto("/list-room")
  await page.getByRole("button", { name: "Add room", exact: true }).click()
  await expect(page.locator("#title-error")).toHaveText("Enter the room title.")
  await expect(page.locator("#type-error")).toHaveText("Select a room type.")
  await expect(page.locator("#rent-error")).toHaveText(
    "Enter the monthly rent."
  )
  await expect(page.locator("#city-error")).toBeVisible()
  await expect(page.locator("#locality-error")).toBeVisible()
  await expect(page.locator("#room-photos-error")).toBeVisible()
  await expect(page.getByLabel("Room title")).toHaveAttribute(
    "aria-invalid",
    "true"
  )
  await expect(page.getByLabel("Your mobile number")).toHaveAttribute(
    "aria-invalid",
    "false"
  )
  await expect(page.getByLabel("Room title")).toBeFocused()
  await page.getByLabel("Room title").fill("Test room")
  await expect(page.locator("#title-error")).toHaveCount(0)
  await page.getByLabel("PIN code").fill("123")
  await page.getByRole("button", { name: "Add room", exact: true }).click()
  await expect(page.locator("#pin-code-error")).toHaveText(
    "Enter a valid 6-digit PIN code."
  )
})

test("room location updates live and reports denied permissions", async ({
  page,
  context,
}) => {
  await page.goto("/list-room")
  await page.getByLabel("City", { exact: false }).fill("Patna")
  await page.getByLabel("Locality / area").fill("Test Area")
  await page.getByLabel("Room location").click()
  await expect(
    page.getByRole("status").filter({ hasText: "Test Area, Patna, Bihar" })
  ).toContainText("Test Area, Patna, Bihar")
  await context.setGeolocation({ latitude: 25.61, longitude: 85.12 })
  await expect(
    page.getByRole("status").filter({ hasText: "Test Area, Patna, Bihar" })
  ).toContainText("Test Area, Patna, Bihar")
  await page.getByLabel("Room location").click()
  await expect(
    page.getByRole("status").filter({ hasText: "Test Area, Patna, Bihar" })
  ).toContainText("Test Area, Patna, Bihar")

  await page.evaluate(() => {
    Object.defineProperty(navigator.geolocation, "getCurrentPosition", {
      configurable: true,
      value: (_success: PositionCallback, error: PositionErrorCallback) => {
        setTimeout(() => error({ code: 1 } as GeolocationPositionError), 0)
        return 123
      },
    })
  })
  await page.getByLabel("Room location").click()
  await expect(page.getByText(/Location permission blocked/)).toBeVisible()
  await expect(
    page.getByRole("status").filter({ hasText: "Room map pin saved" })
  ).toBeVisible()
})

test("GPS fills empty address fields and preserves manual edits", async ({
  page,
}) => {
  await page.route("**/api/v1/locations/reverse?*", (route) =>
    route.fulfill({
      json: {
        city: "Jamui",
        locality: "Simaria",
        address: "Simaria, Jamui, Bihar",
        pinCode: "811307",
      },
    })
  )
  await page.goto("/list-room")
  await page.getByLabel("Room location").click()
  await expect(page.getByLabel("City", { exact: false })).toHaveValue("Jamui")
  await expect(page.getByLabel("Locality / area")).toHaveValue("Simaria")
  await expect(page.getByLabel("Address", { exact: true })).toHaveValue(
    "Simaria, Jamui, Bihar"
  )
  await expect(page.getByLabel("PIN code")).toHaveValue("811307")
  await expect(
    page.getByRole("status").filter({ hasText: "Simaria, Jamui, Bihar" })
  ).toHaveText("Simaria, Jamui, Bihar")
  await expect(page.getByText(/Accuracy|25\.600000/)).toHaveCount(0)
  await page.getByLabel("Locality / area").fill("My area")
  await expect(
    page.getByRole("status").filter({ hasText: "Simaria, Jamui, Bihar" })
  ).toHaveCount(0)
  await page.getByLabel("Room location").click()
  await expect(
    page.getByRole("status").filter({ hasText: "Simaria, Jamui, Bihar" })
  ).toHaveText("Simaria, Jamui, Bihar")
  await expect(page.getByLabel("Locality / area")).toHaveValue("My area")
})

test("address service failure leaves manual address entry available", async ({
  page,
}) => {
  await page.route("**/api/v1/locations/reverse?*", (route) =>
    route.fulfill({ status: 503, json: {} })
  )
  await page.goto("/list-room")
  await page.getByLabel("Room location").click()
  await expect(page.getByText(/address could not be found/i)).toBeVisible()
  await page.getByLabel("City", { exact: false }).fill("Jamui")
  await page.getByLabel("Locality / area").fill("Simaria")
  await expect(page.getByLabel("City", { exact: false })).toHaveValue("Jamui")
  await expect(page.getByLabel("Locality / area")).toHaveValue("Simaria")
  await expect(
    page.getByRole("status").filter({ hasText: "Room map pin saved" })
  ).toBeVisible()
})
