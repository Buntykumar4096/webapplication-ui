import { test, expect, type Page } from "@playwright/test"
const future = (days: number) =>
  new Date(Date.now() + days * 86400000).toISOString().slice(0, 10)
const base = {
  id: 95,
  title: "Upcoming room",
  type: "1 RK",
  city: "Patna",
  locality: "University",
  address: null,
  pinCode: null,
  monthlyRentPaise: 300000,
  description: "Owner note",
  imageUrl: null,
  status: "PUBLISHED",
  moderationStatus: "APPROVED",
  createdAt: "2026-12-01T00:00:00Z",
  locationShared: false,
  availability: {
    status: "UPCOMING_VACANCY",
    expectedDate: future(10),
    advanceEnquiries: false,
    advanceVisits: true,
    occupantConsent: true,
    remarks: "Subject to current tenant moving out",
    daysRemaining: 10,
    version: 1,
    confirmationPending: false,
  },
}
async function fixture(page: Page, owner = false) {
  const state = {
    room: structuredClone(base),
    subscribed: false,
    searches: [] as URL[],
    updates: [] as unknown[],
    visits: [] as { id: number; requestedFor: string; status: string }[],
    multipart: "",
  }
  await page.route("**/api/v1/**", async (r) => {
    const url = new URL(r.request().url()),
      p = url.pathname,
      method = r.request().method()
    if (p.endsWith("/auth/refresh"))
      return r.fulfill({ json: { accessToken: "fixture" } })
    if (p.endsWith("/auth/me"))
      return r.fulfill({
        json: {
          id: owner ? 8 : 9,
          name: owner ? "Owner" : "Seeker",
          email: "fixture@example.invalid",
          roles: ["TENANT"],
          emailVerified: true,
          googleLinked: true,
        },
      })
    if (p.endsWith("/counts"))
      return r.fulfill({ json: { messages: 0, notifications: 0 } })
    if (p.endsWith("/communications/ticket"))
      return r.fulfill({ status: 403, json: {} })
    if (p === "/api/v1/properties") {
      state.searches.push(url)
      return r.fulfill({ json: [state.room] })
    }
    if (p === "/api/v1/properties/95") return r.fulfill({ json: state.room })
    if (p.endsWith("/photos")) return r.fulfill({ json: [] })
    if (p === "/api/v1/owner/properties")
      return r.fulfill({ json: [state.room] })
    if (p === "/api/v1/owner/properties/95" && method === "GET")
      return r.fulfill({
        json: {
          property: {
            ...state.room,
            contactPhone: null,
            contactConsent: false,
          },
          photos: [{ id: 1, url: "/api/v1/properties/images/1" }],
        },
      })
    if (p === "/api/v1/owner/properties/95" && method === "PUT") {
      state.multipart = r.request().postDataBuffer()?.toString() || ""
      return r.fulfill({ status: 204 })
    }
    if (p.endsWith("/availability")) {
      const body = r.request().postDataJSON()
      state.updates.push(body)
      state.room = {
        ...state.room,
        availability: { ...state.room.availability, ...body.availability },
      }
      return r.fulfill({ status: 204 })
    }
    if (p.endsWith("/interest"))
      return r.fulfill({
        json: {
          subscribers: [{ name: "Interested seeker" }],
          subscriberCount: 1,
          enquiryCount: 2,
          visits: [],
        },
      })
    if (p.endsWith("/vacancy/subscription")) {
      state.subscribed = method === "PUT"
      return r.fulfill({ status: 204 })
    }
    if (p.endsWith("/vacancy"))
      return r.fulfill({
        json: { owner, subscribed: state.subscribed, visits: state.visits },
      })
    if (p.endsWith("/visits") && method === "POST") {
      state.visits = [
        {
          id: 1,
          requestedFor: r.request().postDataJSON().requestedFor,
          status: "PENDING",
        },
      ]
      return r.fulfill({ json: { id: 1 } })
    }
    if (p.includes("/visits/")) {
      state.visits = state.visits.map((v) => ({
        ...v,
        status: r.request().postDataJSON().status,
      }))
      return r.fulfill({ status: 204 })
    }
    if (p.includes("/images/")) return r.fulfill({ status: 404 })
    return r.fulfill({ json: [] })
  })
  return state
}
test("mobile search keeps location and budget with availability/date filters and honest vacancy badges", async ({
  page,
}, info) => {
  const state = await fixture(page)
  await page.setViewportSize({ width: 375, height: 900 })
  await page.goto("/")
  await page.getByLabel("City or locality").fill("Patna")
  await page.getByRole("button", { name: "Filters", exact: true }).click()
  await page
    .getByRole("region", { name: "Filter rooms", exact: true })
    .getByLabel("Monthly budget")
    .fill("4000")
  await page.getByRole("tab", { name: "Availability", exact: true }).click()
  await page.getByRole("radio", { name: "Upcoming", exact: true }).check()
  await page.getByRole("button", { name: "Search rooms", exact: true }).click()
  await expect.poll(() => state.searches.length).toBe(1)
  expect(state.searches[0].searchParams.get("availability")).toBe("UPCOMING")
  expect(state.searches[0].searchParams.get("location")).toBe("Patna")
  expect(state.searches[0].searchParams.get("maxRentPaise")).toBe("400000")
  await expect(
    page
      .getByRole("article", { name: "Upcoming room" })
      .getByText("Upcoming Vacancy", { exact: true })
  ).toHaveCount(1)
  await expect(
    page.getByRole("button", { name: "Notify Me", exact: true })
  ).toBeVisible()
  await expect(
    page.getByRole("button", { name: "Message owner", exact: true })
  ).toHaveCount(0)
  await page
    .getByRole("region", { name: "Filter rooms", exact: true })
    .getByLabel("Preferred move-in date")
    .fill(future(15))
  await page.getByRole("button", { name: "Search rooms", exact: true }).click()
  await expect.poll(() => state.searches.length).toBe(2)
  expect(state.searches[1].searchParams.get("moveInDate")).toBe(future(15))
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth
    )
  ).toBe(true)
  await page.screenshot({
    path: info.outputPath("upcoming-search-mobile.png"),
    fullPage: true,
  })
})
test("owner edit validates future dates and saves visits without a separate consent checkbox", async ({
  page,
}) => {
  const state = await fixture(page, true)
  await page.goto("/edit-room/95")
  await expect(
    page.getByRole("combobox", { name: "Room availability", exact: true })
  ).toHaveText("Upcoming Vacancy")
  await page.getByLabel("Expected availability date").fill("2020-01-01")
  await page.getByRole("button", { name: "Save changes", exact: true }).click()
  await expect(
    page
      .getByRole("alert")
      .filter({ hasText: "Choose a future expected availability date" })
  ).toContainText("future expected availability date")
  expect(state.multipart).toBe("")
  await page.getByLabel("Expected availability date").fill(future(20))
  await expect(
    page.getByRole("checkbox", {
      name: "The current occupant has consented",
      exact: false,
    })
  ).toHaveCount(0)
  await page
    .getByRole("checkbox", { name: "Allow advance room visits", exact: true })
    .uncheck()
  await page
    .getByRole("checkbox", { name: "Allow advance room visits", exact: true })
    .check()
  await page.getByRole("button", { name: "Save changes", exact: true }).click()
  await expect(
    page.getByRole("heading", { name: "Room updated successfully." })
  ).toBeVisible()
  expect(state.multipart).toContain("UPCOMING_VACANCY")
  expect(state.multipart).toContain(future(20))
  expect(state.multipart).toContain('"occupantConsent":true')
})
test("seekers subscribe/unsubscribe and request a consent-based visit without reserving the room", async ({
  page,
}) => {
  const state = await fixture(page)
  await page.goto("/rooms/95")
  await page.getByRole("button", { name: "Notify Me", exact: true }).click()
  await expect(
    page.getByRole("button", {
      name: "Unsubscribe from vacancy alerts",
      exact: true,
    })
  ).toBeVisible()
  expect(state.subscribed).toBe(true)
  await page
    .getByRole("button", {
      name: "Unsubscribe from vacancy alerts",
      exact: true,
    })
    .click()
  expect(state.subscribed).toBe(false)
  await page
    .getByRole("button", { name: "Schedule Visit", exact: true })
    .click()
  await page
    .getByLabel("Preferred visit time (India time)")
    .fill(future(2) + "T11:30")
  await page.getByRole("button", { name: "Request visit", exact: true }).click()
  await expect(
    page.getByText("Visit request sent.", { exact: false })
  ).toBeVisible()
  expect(state.visits[0].status).toBe("PENDING")
  expect(state.room.availability.status).toBe("UPCOMING_VACANCY")
  await page.getByRole("button", { name: "Cancel visit", exact: true }).click()
  await expect(
    page.getByText("IST · CANCELLED", { exact: false })
  ).toBeVisible()
})
test("owner manages the same listing and sees interest/enquiry counts", async ({
  page,
}) => {
  const state = await fixture(page, true)
  await page.goto("/profile")
  await page
    .getByRole("button", { name: "Room actions: Upcoming room", exact: true })
    .click()
  await page
    .getByRole("menuitem", { name: "Manage availability", exact: true })
    .click()
  const dialog = page.getByRole("dialog")
  await expect(
    dialog.getByText("Interested seeker", { exact: true })
  ).toBeVisible()
  await expect(
    dialog.getByRole("link", { name: "2 enquiries", exact: true })
  ).toBeVisible()
  await expect(
    dialog.getByText("Interested seekers & visits", { exact: true })
  ).toHaveCount(0)
  await expect(
    dialog.getByRole("button", { name: "Confirm available now", exact: true })
  ).toHaveCount(0)
  await expect(
    dialog.getByRole("button", { name: "Cancel upcoming vacancy", exact: true })
  ).toHaveCount(0)
  await dialog
    .getByRole("combobox", { name: "Room availability", exact: true })
    .click()
  await page.getByRole("option", { name: "Available Now", exact: true }).click()
  await expect(dialog.getByLabel("Expected availability date")).toHaveCount(0)
  await dialog
    .getByRole("button", { name: "Save availability", exact: true })
    .click()
  await expect(dialog).toHaveCount(0)
  expect(
    (state.updates[0] as { availability: { status: string } }).availability
      .status
  ).toBe("AVAILABLE_NOW")
  await expect(page.getByTestId("owner-availability")).toHaveText(
    "Available Now"
  )
})
test("overdue expected dates show confirmation pending instead of confirmed availability", async ({
  page,
}) => {
  const state = await fixture(page)
  state.room.availability = {
    ...state.room.availability,
    expectedDate: "2020-01-01",
    confirmationPending: true,
    daysRemaining: 0,
  }
  await page.goto("/rooms/95")
  await expect(
    page.getByText("Availability Confirmation Pending", { exact: true })
  ).toHaveCount(2)
  await expect(page.getByText("Available Now", { exact: true })).toHaveCount(0)
  await expect(
    page.getByText("0 days remaining (expected)", { exact: true })
  ).toHaveCount(0)
})

test("owners have no duplicate availability button next to messages and no empty interest panel", async ({
  page,
}) => {
  await fixture(page, true)
  await page.route("**/api/v1/owner/properties/95/interest", (r) =>
    r.fulfill({
      json: {
        subscribers: [],
        subscriberCount: 0,
        enquiryCount: 0,
        visits: [],
      },
    })
  )
  await page.goto("/rooms/95")
  await expect(
    page.getByRole("heading", { name: "Upcoming room", exact: true })
  ).toBeVisible()
  await expect(
    page.getByRole("link", { name: "Manage availability", exact: true })
  ).toHaveCount(0)
  await page.goto("/profile")
  await page
    .getByRole("button", { name: "Room actions: Upcoming room", exact: true })
    .click()
  await page
    .getByRole("menuitem", { name: "Manage availability", exact: true })
    .click()
  const dialog = page.getByRole("dialog")
  await expect(
    dialog.getByRole("button", { name: "Save availability", exact: true })
  ).toBeVisible()
  await expect(
    dialog.getByText("Interested seekers & visits", { exact: true })
  ).toHaveCount(0)
  await expect(
    dialog.getByText("0 vacancy alert subscribers", { exact: false })
  ).toHaveCount(0)
  await expect(dialog.getByText("0 enquiries", { exact: true })).toHaveCount(0)
})

for (const width of [320, 375])
  test(`upcoming card keeps date on photo and notify/message in one row at ${width}px`, async ({
    page,
  }, info) => {
    const state = await fixture(page)
    state.room.availability.advanceEnquiries = true
    Object.assign(state.room, { badges: ["Girls Only", "Family Only"] })
    await page.route("**/api/v1/communications/conversations", (route) =>
      route.fulfill({ json: { id: 18 } })
    )
    await page.setViewportSize({ width, height: 850 })
    await page.goto("/")
    await page.getByLabel("City or locality", { exact: true }).fill("Patna")
    await page
      .getByRole("button", { name: "Search rooms", exact: true })
      .click()
    const card = page.getByRole("article", {
        name: "Upcoming room",
        exact: true,
      }),
      badge = card.getByTestId("owner-availability")
    await expect(badge).toContainText("Upcoming Vacancy")
    await expect(badge.locator("time")).toHaveAttribute(
      "dateTime",
      state.room.availability.expectedDate
    )
    await expect(
      card.getByText("Upcoming Vacancy", { exact: true })
    ).toHaveCount(1)
    await expect(card.getByText(/days remaining/)).toHaveCount(0)
    const notify = card.getByRole("button", { name: "Notify Me", exact: true }),
      message = card.getByRole("button", { name: "Message owner", exact: true })
    await expect(message).toHaveText("")
    let n = await notify.boundingBox(),
      m = await message.boundingBox()
    expect(Math.abs(n!.y - m!.y)).toBeLessThan(2)
    expect(m!.x).toBeGreaterThan(n!.x + n!.width)
    await notify.click()
    await expect(
      card.getByRole("button", {
        name: "Unsubscribe from vacancy alerts",
        exact: true,
      })
    ).toHaveText("Subscribed")
    n = await card
      .getByRole("button", {
        name: "Unsubscribe from vacancy alerts",
        exact: true,
      })
      .boundingBox()
    m = await message.boundingBox()
    expect(Math.abs(n!.y - m!.y)).toBeLessThan(2)
    expect((await card.boundingBox())!.height).toBeLessThan(600)
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth
      )
    ).toBe(true)
    await card.scrollIntoViewIfNeeded()
    await page.screenshot({
      path: info.outputPath("compact-upcoming-card.png"),
    })
    await message.click()
    await expect(page).toHaveURL(/messages\?conversation=18$/)
  })
