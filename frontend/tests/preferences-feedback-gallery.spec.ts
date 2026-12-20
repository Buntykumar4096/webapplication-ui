import { test, expect, type Page } from "@playwright/test"

const room = {
  id: 51,
  title: "Gallery room",
  type: "Room",
  city: "Patna",
  locality: "Rajendra Nagar",
  monthlyRentPaise: 500000,
  description: "Two room photos",
  imageUrl: "/api/v1/properties/images/1",
  distanceKm: null,
  createdAt: "2026-12-12T00:00:00Z",
  address: null,
  pinCode: null,
}

test("homepage does not fetch rooms until a location is selected", async ({
  page,
}) => {
  await mockApi(page)
  const requests: string[] = []
  page.on("request", (request) => {
    if (new URL(request.url()).pathname === "/api/v1/properties")
      requests.push(request.url())
  })
  await page.goto("/")
  await expect(
    page.getByText(
      "Choose a city/locality or use Search near me to find rooms."
    )
  ).toHaveCount(0)
  await page.getByLabel("Monthly budget").fill("6000")
  await page.getByRole("button", { name: "Search rooms", exact: true }).click()
  expect(requests).toHaveLength(0)
  await page.getByLabel("City or locality", { exact: true }).fill("Patna")
  await page.getByRole("button", { name: "Search rooms", exact: true }).click()
  await expect(
    page.getByRole("link", { name: "View Gallery room", exact: true })
  ).toBeVisible()
  expect(new URL(requests[0]).searchParams.get("location")).toBe("Patna")
  await page.getByLabel("City or locality", { exact: true }).fill("Jamui")
  await expect(
    page.getByRole("link", { name: "View Gallery room", exact: true })
  ).toHaveCount(0)
})
async function mockApi(page: Page, signedIn = true) {
  let availabilityStatus = "PUBLISHED"
  await page.route("**/api/v1/**", async (route) => {
    const path = new URL(route.request().url()).pathname
    if (
      path === "/api/v1/owner/properties/51" &&
      route.request().method() === "GET"
    )
      return route.fulfill({
        json: {
          property: {
            badges: ["Family Only", "Girls Only"],
            title: room.title,
            type: "Single Room",
            city: room.city,
            locality: room.locality,
            monthlyRentPaise: room.monthlyRentPaise,
            description: room.description,
            contactPhone: "9876543210",
            contactConsent: true,
            latitude: 25.6,
            longitude: 85.1,
            address: "Original address",
            pinCode: "800016",
          },
          photos: [
            { id: 1, url: "/api/v1/properties/images/1" },
            { id: 2, url: "/api/v1/properties/images/2" },
          ],
        },
      })
    if (path.includes("/properties/images/"))
      return route.fulfill({
        contentType: "image/svg+xml",
        body: '<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100"><rect width="100" height="100" fill="green"/></svg>',
      })
    if (path.endsWith("/auth/refresh") && !signedIn)
      return route.fulfill({ status: 401, json: {} })
    if (path.endsWith("/auth/login")) {
      signedIn = true
      return route.fulfill({ json: { accessToken: "test-session" } })
    }
    if (path.endsWith("/auth/refresh"))
      return route.fulfill({ json: { accessToken: "test-session" } })
    if (path.endsWith("/auth/me"))
      return route.fulfill({
        json: {
          id: 1,
          name: "Bunty",
          email: "test@example.com",
          roles: ["TENANT"],
        },
      })
    if (path.endsWith("/poster"))
      return route.fulfill({
        json: { ...room, status: "PUBLISHED", moderationStatus: "APPROVED" },
      })
    if (path === "/api/v1/properties/51") return route.fulfill({ json: room })
    if (path.endsWith("/vacancy"))
      return route.fulfill({
        json: { owner: false, subscribed: false, visits: [] },
      })
    if (path.endsWith("/photos"))
      return route.fulfill({
        json: ["/api/v1/properties/images/1", "/api/v1/properties/images/2"],
      })
    if (path.endsWith("/feedback"))
      return route.fulfill({ status: 201, body: "" })
    if (path.endsWith("/availability")) {
      availabilityStatus = route.request().postDataJSON().available
        ? "PUBLISHED"
        : "BOOKED"
      return route.fulfill({ status: 204 })
    }
    if (path.endsWith("/properties"))
      return route.fulfill({ json: [{ ...room, status: availabilityStatus }] })
    return route.fulfill({ json: [] })
  })
}

test("owner edit loads existing details and saves retained photos", async ({
  page,
}) => {
  await mockApi(page)
  await page.goto("/profile")
  await page
    .getByRole("button", { name: "Room actions: Gallery room", exact: true })
    .click()
  await page.getByRole("menuitem", { name: "Edit room", exact: true }).click()
  await expect(page.getByLabel("Room title", { exact: false })).toHaveValue(
    "Gallery room"
  )
  await expect(page.getByLabel("Monthly rent", { exact: false })).toHaveValue(
    "5000"
  )
  await expect(
    page.getByLabel("Your mobile number", { exact: false })
  ).toHaveValue("9876543210")
  await page
    .getByRole("button", { name: "Room highlights (2)", exact: true })
    .click()
  await expect(
    page.getByRole("checkbox", { name: "Family only", exact: true })
  ).toBeChecked()
  await expect(
    page.getByRole("checkbox", { name: "Only for girls", exact: true })
  ).toBeChecked()
  await page
    .getByRole("checkbox", { name: "Only for girls", exact: true })
    .uncheck()
  await page
    .getByRole("checkbox", { name: "Only for boys", exact: true })
    .check()
  await page.keyboard.press("Escape")
  await page.getByLabel("Room title", { exact: false }).fill("Updated room")
  await page.getByRole("button", { name: "Remove photo 2" }).click()
  const saved = page.waitForRequest(
    (request) =>
      request.method() === "PUT" &&
      request.url().endsWith("/owner/properties/51")
  )
  await page.getByRole("button", { name: "Save changes", exact: true }).click()
  const request = await saved
  expect(request.postDataBuffer()?.toString()).toContain("retainedPhotoIds")
  expect(request.postDataBuffer()?.toString()).toContain("Updated room")
  expect(request.postDataBuffer()?.toString()).toContain(
    '"badges":["Family Only","Boys Only"]'
  )
  await expect(
    page.getByText("Room updated successfully.", { exact: true })
  ).toBeVisible()
})

test("password visibility and clear sign-in confirmation", async ({ page }) => {
  await mockApi(page, false)
  await page.goto("/account")
  const password = page.getByLabel("Password", { exact: true })
  await password.fill("testing-password-123")
  await page.getByRole("button", { name: "Show password", exact: true }).click()
  await expect(password).toHaveAttribute("type", "text")
  await page.getByRole("button", { name: "Hide password", exact: true }).click()
  await expect(password).toHaveAttribute("type", "password")
  await page.getByLabel("Email address").fill("test@example.com")
  await page.getByRole("button", { name: "Log in", exact: true }).last().click()
  await expect(page).toHaveURL("http://127.0.0.1:3100/")
  await expect(
    page.getByText("Signed in successfully.", { exact: true })
  ).toBeVisible()
  await expect(page.getByText("Bunty", { exact: false }).first()).toBeVisible()
  await expect(
    page.getByRole("link", { name: "My profile: Bunty" })
  ).toHaveText("B")
})

test("room listing asks for login before showing fields", async ({ page }) => {
  await mockApi(page, false)
  await page.goto("/list-room")
  await expect(
    page.getByText("Log in before filling in your room details.")
  ).toBeVisible()
  await expect(page.getByLabel("Room title", { exact: true })).toHaveCount(0)
  await expect(
    page.getByRole("link", { name: "Log in / Sign up" })
  ).toBeVisible()
})

test("Hindi and night theme persist across navigation and reload", async ({
  page,
}) => {
  await mockApi(page)
  await page.goto("/")
  await page.getByLabel("Language / भाषा").selectOption("hi")
  await expect(
    page.getByRole("button", { name: "कमरे खोजें", exact: true })
  ).toBeVisible()
  await page.getByRole("button", { name: "रात की थीम" }).click()
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark")
  await page.reload()
  await expect(page.locator("html")).toHaveAttribute("lang", "hi")
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark")
  await page.goto("/account")
  await expect(page.getByLabel("ईमेल पता")).toBeVisible()
})

test("all uploaded photos are available in room gallery", async ({ page }) => {
  await mockApi(page)
  await page.goto("/")
  await page.getByLabel("City or locality", { exact: true }).fill("Patna")
  await page.getByRole("button", { name: "Search rooms", exact: true }).click()
  await page
    .getByRole("link", { name: "View Gallery room", exact: true })
    .click()
  await expect(page.getByText("1 / 2", { exact: true })).toBeVisible()
  await page.getByRole("button", { name: "Next photo" }).click()
  await expect(page.getByText("2 / 2", { exact: true })).toBeVisible()
  await expect(
    page.getByRole("img", { name: "Gallery room — 2" })
  ).toBeVisible()
})

test("signed-in user can send feedback and sees confirmation", async ({
  page,
}) => {
  await mockApi(page)
  await page.goto("/feedback")
  await page
    .getByLabel("Feedback message")
    .fill("Please add more location options.")
  const submitted = page.waitForRequest(
    (request) =>
      request.url().endsWith("/feedback") && request.method() === "POST"
  )
  await page.getByRole("button", { name: "Send feedback" }).click()
  expect((await submitted).postDataJSON()).toEqual({
    message: "Please add more location options.",
    category: "GENERAL_FEEDBACK",
    propertyId: null,
  })
  await expect(
    page.getByText("Thank you! Your feedback has been sent.")
  ).toBeVisible()
})

test("owner can book, restore and confirm listing deletion", async ({
  page,
}) => {
  await mockApi(page)
  await page.goto("/profile")
  await page
    .getByRole("button", { name: "Room actions: Gallery room", exact: true })
    .click()
  await page.getByRole("menuitem", { name: "Mark booked", exact: true }).click()
  await expect(
    page.getByText("Room marked booked. It is hidden from search.")
  ).toBeVisible()
  await page
    .getByRole("button", { name: "Room actions: Gallery room", exact: true })
    .click()
  await page
    .getByRole("menuitem", { name: "Available again", exact: true })
    .click()
  await expect(page.getByText("Room is available again.")).toBeVisible()
  await page
    .getByRole("button", { name: "Room actions: Gallery room", exact: true })
    .click()
  await page.getByRole("menuitem", { name: "Delete room", exact: true }).click()
  const dialog = page.getByRole("dialog")
  await expect(
    dialog.getByRole("heading", { name: "Delete room?" })
  ).toBeVisible()
  await dialog.getByRole("button", { name: "Cancel", exact: true }).click()
  await expect(
    page.getByRole("link", { name: "View Gallery room", exact: true })
  ).toBeVisible()
  await page
    .getByRole("button", { name: "Room actions: Gallery room", exact: true })
    .click()
  await page.getByRole("menuitem", { name: "Delete room", exact: true }).click()
  const deleted = page.waitForRequest(
    (request) =>
      request.method() === "DELETE" &&
      request.url().endsWith("/owner/properties/51")
  )
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Delete room", exact: true })
    .click()
  await deleted
  await expect(page.getByText("Room removed from your listings.")).toBeVisible()
  await expect(
    page.getByRole("link", { name: "View Gallery room", exact: true })
  ).toHaveCount(0)
})

test("feedback history shows status and public admin reply without asking for room ID", async ({
  page,
}) => {
  await mockApi(page)
  await page.route("**/api/v1/feedback/mine?*", (route) =>
    route.fulfill({
      json: {
        items: [
          {
            id: 8,
            message: "Please fix this location.",
            category: "INCORRECT_INFORMATION",
            propertyId: 51,
            roomTitle: "Gallery room",
            ownerName: "Room owner",
            status: "RESOLVED",
            response: "The address has been corrected.",
            createdAt: "2026-12-17T01:00:00Z",
            updatedAt: "2026-12-17T02:00:00Z",
          },
        ],
        total: 1,
      },
    })
  )
  await page.goto("/feedback")
  await expect(
    page.getByRole("heading", { name: "My feedback & complaints" })
  ).toBeVisible()
  await expect(page.getByText("Resolved", { exact: true })).toBeVisible()
  await expect(
    page.getByText("The address has been corrected.", { exact: true })
  ).toBeVisible()
  await expect(page.getByLabel("Room ID (optional)")).toHaveCount(0)
})
test("owner complaint automatically attaches room and owner and keeps its status", async ({
  page,
}) => {
  await mockApi(page)
  let sent = false
  await page.route("**/api/v1/feedback/context/51", (route) =>
    route.fulfill({
      json: {
        id: 51,
        title: "Gallery room",
        city: "Patna",
        locality: "Rajendra Nagar",
        ownerName: "Room owner",
      },
    })
  )
  await page.route("**/api/v1/feedback/mine?*", (route) =>
    route.fulfill({
      json: {
        items: sent
          ? [
              {
                id: 9,
                message: "Owner is asking for extra charges.",
                category: "OWNER_COMPLAINT",
                propertyId: 51,
                roomTitle: "Gallery room",
                ownerName: "Room owner",
                status: "OPEN",
                response: null,
                createdAt: new Date().toISOString(),
                updatedAt: new Date().toISOString(),
              },
            ]
          : [],
        total: sent ? 1 : 0,
      },
    })
  )
  await page.route("**/api/v1/feedback", async (route) => {
    expect(route.request().postDataJSON()).toEqual({
      message: "Owner is asking for extra charges.",
      category: "OWNER_COMPLAINT",
      propertyId: 51,
    })
    sent = true
    await route.fulfill({ status: 201, body: "" })
  })
  await page.goto("/feedback?room=51&category=OWNER_COMPLAINT")
  await expect(page.getByText("Gallery room", { exact: true })).toBeVisible()
  await expect(
    page.getByText("Owner: Room owner", { exact: true })
  ).toBeVisible()
  await expect(page.getByLabel("Room ID (optional)")).toHaveCount(0)
  await page
    .getByLabel("Feedback message")
    .fill("Owner is asking for extra charges.")
  await page.getByRole("button", { name: "Send feedback", exact: true }).click()
  await expect(page.getByText("Submitted", { exact: true })).toBeVisible()
})

test("room complaint survives the login step", async ({ page }) => {
  await mockApi(page, false)
  await page.route("**/api/v1/feedback/context/51", (route) =>
    route.fulfill({
      json: {
        id: 51,
        title: "Gallery room",
        city: "Patna",
        locality: "Rajendra Nagar",
        ownerName: "Room owner",
      },
    })
  )
  await page.goto("/feedback?room=51&category=OWNER_COMPLAINT")
  await page.getByRole("link", { name: "Log in", exact: true }).click()
  await page.getByLabel("Email address").fill("test@example.com")
  await page.getByLabel("Password", { exact: true }).fill("test-password-123")
  await page.getByRole("button", { name: "Log in", exact: true }).last().click()
  await expect(page).toHaveURL(/feedback\?room=51&category=OWNER_COMPLAINT/)
  await expect(page.getByText("Gallery room", { exact: true })).toBeVisible()
  await expect(page.getByRole("combobox", { name: "Category" })).toContainText(
    "Complaint about owner"
  )
})

test("photos come after room details and camera photos append alongside gallery photos", async ({
  page,
}) => {
  await mockApi(page)
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto("/list-room")
  await expect(page.getByLabel("Room title", { exact: false })).toBeVisible()
  expect(
    await page
      .locator("#description")
      .evaluate((element) =>
        Boolean(
          element.compareDocumentPosition(
            document.getElementById("room-photos")!
          ) & Node.DOCUMENT_POSITION_FOLLOWING
        )
      )
  ).toBeTruthy()
  await page.getByRole("button", { name: "Add room", exact: true }).click()
  await expect(page.getByLabel("Room title", { exact: false })).toBeFocused()
  await expect(page.getByLabel("Take a room photo")).toHaveAttribute(
    "capture",
    "environment"
  )
  const payload = {
    name: "camera.png",
    mimeType: "image/png",
    buffer: Buffer.from(
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a5ZkAAAAASUVORK5CYII=",
      "base64"
    ),
  }
  const camera = page.waitForEvent("filechooser")
  await page.getByRole("button", { name: "Take photo", exact: true }).click()
  await (await camera).setFiles(payload)
  await expect(
    page.getByRole("img", { name: "Room photo 1", exact: true })
  ).toBeVisible()
  const gallery = page.waitForEvent("filechooser")
  await page.getByRole("button", { name: "Choose photos", exact: true }).click()
  await (
    await gallery
  ).setFiles(
    Array.from({ length: 7 }, (_, i) => ({
      ...payload,
      name: "gallery-" + i + ".png",
    }))
  )
  await expect(
    page.getByRole("img", { name: /^Room photo [0-9]+$/ })
  ).toHaveCount(8)
  await expect(
    page.getByRole("button", { name: "Take photo", exact: true })
  ).toBeDisabled()
  await expect(
    page.getByRole("button", { name: "Choose photos", exact: true })
  ).toBeDisabled()
  await page
    .getByRole("button", { name: "Remove photo 1", exact: true })
    .click()
  await expect(
    page.getByRole("button", { name: "Take photo", exact: true })
  ).toBeEnabled()
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth
    )
  ).toBeTruthy()
})

async function mockMapTiles(page: Page) {
  await page.route("https://tile.openstreetmap.org/**", (route) =>
    route.fulfill({
      contentType: "image/svg+xml",
      body: '<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256"><rect width="256" height="256" fill="#edf4e9"/></svg>',
    })
  )
}
test("owner can select a different room location without using device GPS", async ({
  page,
}) => {
  await mockApi(page)
  await mockMapTiles(page)
  await page.setViewportSize({ width: 390, height: 844 })
  await page.addInitScript(() => {
    navigator.geolocation.getCurrentPosition = () => {
      throw new Error("Unexpected GPS request")
    }
  })
  let searches = 0
  await page.route("**/api/v1/locations/search?*", (route) => {
    searches++
    return route.fulfill({
      json: [{ latitude: 24.9, longitude: 86.2, label: "Simaria, Jamui" }],
    })
  })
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
  await page.route("**/api/v1/owner/properties", (route) =>
    route.fulfill({ status: 201, json: { id: 52 } })
  )
  await page.goto("/list-room")
  await page.getByLabel("Room title", { exact: false }).fill("Remote room")
  await page.getByLabel("Room type").click()
  await page.getByRole("option", { name: "Single Room", exact: true }).click()
  await page.getByLabel("Monthly rent").fill("3000")
  await page
    .getByRole("button", { name: "Choose room on map", exact: true })
    .click()
  await page.getByLabel("Room address or locality").fill("Simaria Jamui")
  expect(searches).toBe(0)
  await page.getByRole("button", { name: "Find on map", exact: true }).click()
  await page
    .getByRole("button", { name: "Simaria, Jamui", exact: true })
    .click()
  await expect(page.locator(".leaflet-container")).toBeVisible()
  await page
    .getByRole("application", { name: "Room location map" })
    .click({ position: { x: 145, y: 110 } })
  await page
    .getByRole("button", { name: "Use this room location", exact: true })
    .click()
  await expect(page.getByLabel("City", { exact: false })).toHaveValue("Jamui")
  await expect(page.getByLabel("Locality / area")).toHaveValue("Simaria")
  await page.getByLabel("City", { exact: false }).fill("Jamui City")
  await expect(
    page.getByRole("button", { name: "Remove map location" })
  ).toBeVisible()
  await page.getByLabel("Room photos", { exact: true }).setInputFiles({
    name: "room.png",
    mimeType: "image/png",
    buffer: Buffer.from(
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a5ZkAAAAASUVORK5CYII=",
      "base64"
    ),
  })
  const posted = page.waitForRequest(
    (request) =>
      request.method() === "POST" && request.url().endsWith("/owner/properties")
  )
  await page.getByRole("button", { name: "Add room", exact: true }).click()
  const body = (await posted).postDataBuffer()!.toString()
  expect(body).toMatch(/"latitude":24\./)
  expect(body).toMatch(/"longitude":86\./)
  await expect(
    page.getByRole("heading", {
      name: "Your room is now listed.",
    })
  ).toBeVisible()
})
test("room map is optional and an existing location can be removed", async ({
  page,
}) => {
  await mockApi(page)
  await page.goto("/edit-room/51")
  await expect(
    page.getByRole("button", { name: "Remove map location" })
  ).toBeVisible()
  await page.getByRole("button", { name: "Remove map location" }).click()
  const saved = page.waitForRequest(
    (request) =>
      request.method() === "PUT" &&
      request.url().endsWith("/owner/properties/51")
  )
  await page.getByRole("button", { name: "Save changes", exact: true }).click()
  const body = (await saved).postDataBuffer()!.toString()
  expect(body).toContain('"latitude":null')
  expect(body).toContain('"longitude":null')
})
test("searcher can view the shared pin and calculate distance from their own location", async ({
  page,
}) => {
  await mockApi(page)
  await mockMapTiles(page)
  await page.route("**/api/v1/properties/51", (r) =>
    r.fulfill({
      json: {
        ...room,
        latitude: 25.61,
        longitude: 85.11,
        locationShared: true,
      },
    })
  )
  await page.route("**/api/v1/properties?*", (route) =>
    route.fulfill({
      json: [
        { ...room, latitude: 25.61, longitude: 85.11, locationShared: true },
      ],
    })
  )
  await page.goto("/")
  await page.getByLabel("City or locality", { exact: true }).fill("Patna")
  await page.getByRole("button", { name: "Search rooms", exact: true }).click()
  await page.getByRole("link", { name: "Gallery room", exact: true }).click()
  await page.getByRole("button", { name: "Distance from my location" }).click()
  await expect(
    page.getByText(/Approximate distance from you: 1.5 km/)
  ).toBeVisible()
  await page.getByRole("button", { name: "Show room on map" }).click()
  await expect(page.locator(".leaflet-container")).toBeVisible()
  await expect(
    page.getByRole("link", { name: "Open map and directions" })
  ).toHaveAttribute("href", /destination=25.61%2C85.11/)
})

test("owner can capture current room location and a later GPS error does not erase the saved pin", async ({
  page,
}) => {
  await mockApi(page)
  await page.route("**/api/v1/locations/reverse?*", (route) =>
    route.fulfill({
      json: {
        city: "Patna",
        locality: "Rajendra Nagar",
        address: "Rajendra Nagar, Patna",
        pinCode: "800016",
      },
    })
  )
  await page.goto("/list-room")
  await page.getByLabel("Room location", { exact: false }).click()
  await expect(page.getByText(/Room map pin saved:/)).toContainText(
    "25.60000, 85.10000"
  )
  await expect(page.getByLabel("City", { exact: false })).toHaveValue("Patna")
  await expect(page.getByLabel("Room location", { exact: false })).toHaveText(
    "Refresh live location"
  )
  await page.evaluate(() => {
    navigator.geolocation.getCurrentPosition = (_success, failure) =>
      failure?.({
        code: 1,
        message: "Denied",
        PERMISSION_DENIED: 1,
        POSITION_UNAVAILABLE: 2,
        TIMEOUT: 3,
      })
  })
  await page.getByLabel("Room location", { exact: false }).click()
  await expect(page.getByText(/Location permission blocked/)).toBeVisible()
  await expect(page.getByText(/Room map pin saved:/)).toContainText(
    "25.60000, 85.10000"
  )
})

for (const shared of [false, undefined])
  test(`private or legacy room pin never renders map or distance (${shared})`, async ({
    page,
  }) => {
    await mockApi(page)
    await page.route("**/api/v1/properties/51", (r) =>
      r.fulfill({
        json: {
          ...room,
          latitude: 25.61,
          longitude: 85.11,
          locationShared: shared,
        },
      })
    )
    await page.route("**/api/v1/properties?*", (route) =>
      route.fulfill({
        json: [
          {
            ...room,
            latitude: 25.61,
            longitude: 85.11,
            distanceKm: 1.5,
            locationShared: shared,
          },
        ],
      })
    )
    await page.goto("/")
    await page.getByLabel("City or locality", { exact: true }).fill("Patna")
    await page
      .getByRole("button", { name: "Search rooms", exact: true })
      .click()
    await expect(page.getByText(/km away \(straight line\)/)).toHaveCount(0)
    await page.getByRole("link", { name: "Gallery room", exact: true }).click()
    await expect(
      page.getByRole("button", { name: "Show room on map" })
    ).toHaveCount(0)
    await expect(
      page.getByRole("button", { name: "Distance from my location" })
    ).toHaveCount(0)
    await expect(
      page.getByRole("link", { name: "Open map and directions" })
    ).toHaveCount(0)
    await expect(page.locator(".leaflet-container")).toHaveCount(0)
  })

test("owner explicitly enables sharing and can revoke it on edit", async ({
  page,
}) => {
  await mockApi(page)
  await page.goto("/edit-room/51")
  const share = page.getByRole("checkbox", {
    name: "Share this room map pin publicly (optional)",
  })
  await expect(share).not.toBeChecked()
  await expect(share).toBeEnabled()
  await share.check()
  const save = page.waitForRequest(
    (r) => r.method() === "PUT" && r.url().endsWith("/owner/properties/51")
  )
  await page.getByRole("button", { name: "Save changes", exact: true }).click()
  expect((await save).postDataBuffer()!.toString()).toContain(
    '"locationShared":true'
  )
  await page.route("**/api/v1/owner/properties/51", async (route) => {
    if (route.request().method() !== "GET")
      return route.fulfill({ status: 204 })
    return route.fulfill({
      json: {
        property: {
          title: room.title,
          type: "Single Room",
          city: room.city,
          locality: room.locality,
          monthlyRentPaise: room.monthlyRentPaise,
          description: "",
          latitude: 25.6,
          longitude: 85.1,
          locationShared: true,
        },
        photos: [{ id: 1, url: "/api/v1/properties/images/1" }],
      },
    })
  })
  await page.goto("/edit-room/51")
  await expect(share).toBeChecked()
  await share.uncheck()
  const revoke = page.waitForRequest(
    (r) => r.method() === "PUT" && r.url().endsWith("/owner/properties/51")
  )
  await page.getByRole("button", { name: "Save changes", exact: true }).click()
  expect((await revoke).postDataBuffer()!.toString()).toContain(
    '"locationShared":false'
  )
})

test("choosing GPS only fills a private pin until the owner opts in", async ({
  page,
}) => {
  await mockApi(page)
  await page.route("**/api/v1/locations/reverse?*", (route) =>
    route.fulfill({
      json: {
        city: "Patna",
        locality: "Rajendra Nagar",
        address: "Patna, Bihar",
      },
    })
  )
  await page.goto("/list-room")
  const share = page.getByRole("checkbox", {
    name: "Share this room map pin publicly (optional)",
  })
  await expect(share).not.toBeChecked()
  await expect(share).toBeDisabled()
  await page.getByLabel("Room location").click()
  await expect(share).toBeEnabled()
  await expect(share).not.toBeChecked()
  await share.check()
  await page
    .getByRole("button", { name: "Remove map location", exact: true })
    .click()
  await expect(share).not.toBeChecked()
  await expect(share).toBeDisabled()
})

for (const width of [320, 768])
  test(
    "owner icon row and photo availability fit " + width + "px",
    async ({ page }, testInfo) => {
      await mockApi(page)
      await page.setViewportSize({ width, height: 900 })
      await page.goto("/profile")
      const card = page.getByRole("article", {
        name: "Gallery room",
        exact: true,
      })
      const message = card.getByRole("link", { name: "Messages", exact: true }),
        qr = card.getByRole("button", {
          name: "Generate To-Let Poster",
          exact: true,
        }),
        actions = card.getByRole("button", {
          name: "Room actions: Gallery room",
          exact: true,
        })
      await expect(card.getByTestId("owner-availability")).toHaveText(
        "Available Now"
      )
      await expect(message).toHaveText("")
      await expect(qr).toHaveText("")
      const boxes = await Promise.all(
        [message, qr, actions].map((c) => c.boundingBox())
      )
      expect(boxes.every((b) => b && Math.abs(b.y - boxes[0]!.y) < 2)).toBe(
        true
      )
      await actions.click()
      await expect(page.getByRole("menuitem")).toHaveCount(4)
      await expect(
        page.getByRole("menuitem", { name: "Edit room", exact: true })
      ).toBeFocused()
      await page.keyboard.press("ArrowDown")
      await page.keyboard.press("ArrowDown")
      await expect(
        page.getByRole("menuitem", { name: "Mark booked", exact: true })
      ).toBeFocused()
      await page.screenshot({
        path: testInfo.outputPath("owner-action-menu.png"),
        fullPage: true,
      })
      await page.keyboard.press("Escape")
      await expect(actions).toBeFocused()
      await expect(page.getByRole("menu")).toHaveCount(0)
      await actions.click()
      await page
        .getByRole("menuitem", { name: "Mark booked", exact: true })
        .click()
      await expect(card.getByTestId("owner-availability")).toHaveText(
        "Occupied"
      )
      await expect(
        page.getByText("Room marked booked. It is hidden from search.", {
          exact: true,
        })
      ).toBeVisible()
      await actions.click()
      await page
        .getByRole("menuitem", { name: "Available again", exact: true })
        .click()
      await expect(card.getByTestId("owner-availability")).toHaveText(
        "Available Now"
      )
      await qr.click()
      await expect(page.getByRole("dialog")).toBeVisible()
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth
        )
      ).toBe(true)
    }
  )
