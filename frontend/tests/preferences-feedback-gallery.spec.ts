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
  ).toBeVisible()
  await page.getByLabel("Monthly budget").fill("6000")
  await page.getByRole("button", { name: "Search rooms", exact: true }).click()
  expect(requests).toHaveLength(0)
  await page.getByLabel("City or locality", { exact: true }).fill("Patna")
  await page.getByRole("button", { name: "Search rooms", exact: true }).click()
  await expect(
    page.getByRole("button", { name: "View Gallery room", exact: true })
  ).toBeVisible()
  expect(new URL(requests[0]).searchParams.get("location")).toBe("Patna")
  await page.getByLabel("City or locality", { exact: true }).fill("Jamui")
  await expect(
    page.getByRole("button", { name: "View Gallery room", exact: true })
  ).toHaveCount(0)
})
async function mockApi(page: Page, signedIn = true) {
  await page.route("**/api/v1/**", async (route) => {
    const path = new URL(route.request().url()).pathname
    if (
      path === "/api/v1/owner/properties/51" &&
      route.request().method() === "GET"
    )
      return route.fulfill({
        json: {
          property: {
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
    if (path.endsWith("/photos"))
      return route.fulfill({
        json: ["/api/v1/properties/images/1", "/api/v1/properties/images/2"],
      })
    if (path.endsWith("/feedback"))
      return route.fulfill({ status: 201, body: "" })
    if (path.endsWith("/properties")) return route.fulfill({ json: [room] })
    return route.fulfill({ json: [] })
  })
}

test("owner edit loads existing details and saves retained photos", async ({
  page,
}) => {
  await mockApi(page)
  await page.goto("/profile")
  await page.getByRole("link", { name: "Edit room", exact: true }).click()
  await expect(page.getByLabel("Room title", { exact: false })).toHaveValue(
    "Gallery room"
  )
  await expect(page.getByLabel("Monthly rent", { exact: false })).toHaveValue(
    "5000"
  )
  await expect(
    page.getByLabel("Your mobile number", { exact: false })
  ).toHaveValue("9876543210")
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
  await expect(
    page.getByText("Room updated and submitted for review.", { exact: true })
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
    .getByRole("button", { name: "View Gallery room", exact: true })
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
  await page.getByRole("button", { name: "Mark booked / unavailable" }).click()
  await expect(
    page.getByText("Room marked booked. It is hidden from search.")
  ).toBeVisible()
  await page.getByRole("button", { name: "Available again" }).click()
  await expect(page.getByText("Room is available again.")).toBeVisible()
  await page.getByRole("button", { name: "Delete room", exact: true }).click()
  const dialog = page.getByRole("dialog")
  await expect(
    dialog.getByRole("heading", { name: "Delete room?" })
  ).toBeVisible()
  await dialog.getByRole("button", { name: "Cancel", exact: true }).click()
  await expect(
    page.getByRole("button", { name: "View Gallery room", exact: true })
  ).toBeVisible()
  await page.getByRole("button", { name: "Delete room", exact: true }).click()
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
    page.getByRole("button", { name: "View Gallery room", exact: true })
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
