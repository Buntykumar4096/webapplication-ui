import { test, expect, type Page } from "@playwright/test"
test.use({ serviceWorkers: "block" })
const offered = {
    id: 62,
    title: "Negotiable room",
    type: "1 RK",
    city: "Patna",
    locality: "Area",
    monthlyRentPaise: 500000,
    description: "Private owner note",
    imageUrl: null,
    status: "PUBLISHED",
    createdAt: "2026-12-19T00:00:00Z",
    negotiable: true,
    locationShared: false,
  },
  fixed = { ...offered, id: 61, title: "Fixed room", negotiable: false }
async function fixture(page: Page, signedIn = true) {
  const started: number[] = []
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
        json: {
          id: 2,
          name: "Seeker",
          email: "fixture@example.invalid",
          roles: ["TENANT"],
        },
      })
    if (p === "/api/v1/properties" || p === "/api/v1/owner/properties")
      return r.fulfill({ json: [offered, fixed] })
    if (p === "/api/v1/properties/62" || p === "/api/v1/properties/61")
      return r.fulfill({ json: p.endsWith("62") ? offered : fixed })
    if (p.endsWith("/photos")) return r.fulfill({ json: [] })
    if (p.endsWith("/communications/ticket"))
      return r.fulfill({ status: 403, json: {} })
    if (p.endsWith("/communications/counts"))
      return r.fulfill({ json: { messages: 0, notifications: 0 } })
    if (
      p.endsWith("/communications/conversations") &&
      r.request().method() === "POST"
    ) {
      started.push(r.request().postDataJSON().roomId)
      return r.fulfill({ json: { id: 500 } })
    }
    if (p.endsWith("/communications/conversations"))
      return r.fulfill({
        json: [
          {
            id: 500,
            roomId: 62,
            roomTitle: offered.title,
            roomType: "1 RK",
            rent: 500000,
            negotiable: true,
            participantName: "Owner",
            participantId: 1,
            imageId: null,
            latestMessage: "Hello",
            latestAt: null,
            unreadCount: 0,
            muted: false,
            blocked: false,
            archived: false,
          },
        ],
      })
    if (p.endsWith("/messages"))
      return r.fulfill({
        json: {
          ownerId: 1,
          roomId: 62,
          roomTitle: offered.title,
          participantId: 1,
          negotiable: true,
          online: false,
          settings: { archived: false, muted: false, blocked: false },
          items: [],
          offers: [],
        },
      })
    return r.fulfill({ json: [] })
  })
  return { started }
}
async function ads(page: Page) {
  await page.goto("/")
  await page.getByLabel("City or locality").fill("Patna")
  await page.getByRole("button", { name: "Search rooms", exact: true }).click()
  await expect(page.getByRole("article", { name: offered.title })).toBeVisible()
}
for (const target of ["photo", "name", "address"])
  test(`room ${target} opens the full listing page`, async ({ page }) => {
    await fixture(page)
    await ads(page)
    const card = page.getByRole("article", { name: offered.title })
    await card
      .getByRole("link", {
        name:
          target === "photo"
            ? "View " + offered.title
            : target === "name"
              ? offered.title
              : "Area, Patna",
        exact: true,
      })
      .click()
    await expect(page).toHaveURL(/rooms\/62$/)
    await expect(
      page.getByRole("heading", { name: offered.title, exact: true })
    ).toBeVisible()
    await expect(page.getByRole("dialog")).toHaveCount(0)
    await expect(
      page.getByRole("link", { name: "Open room page" })
    ).toHaveCount(0)
    await expect(
      page.getByRole("button", { name: "Negotiate rent", exact: true })
    ).toBeVisible()
  })
test("message on the ad starts a conversation for exactly that room", async ({
  page,
}) => {
  const f = await fixture(page)
  await ads(page)
  await page
    .getByRole("article", { name: offered.title })
    .getByRole("button", { name: "Message owner", exact: true })
    .click()
  await expect(page).toHaveURL(/messages\?conversation=500$/)
  expect(f.started).toEqual([62])
  await expect(page.getByLabel("Filter room ID")).toHaveCount(0)
  await expect(page.getByText("#62", { exact: false })).toHaveCount(0)
})
test("negotiate on the ad opens a prominent proposal form on mobile", async ({
  page,
}) => {
  const f = await fixture(page)
  await page.setViewportSize({ width: 375, height: 812 })
  await ads(page)
  await page
    .getByRole("article", { name: offered.title })
    .getByRole("button", { name: "Negotiate rent", exact: true })
    .click()
  await expect(page).toHaveURL(/messages\?conversation=500&offer=1$/)
  expect(f.started).toEqual([62])
  const form = page.getByRole("form", { name: "Rent offer", exact: true })
  await expect(form).toBeVisible()
  await expect(form).toBeInViewport()
  await expect(page.getByLabel("Search conversations")).toBeHidden()
  await expect(
    page.getByRole("heading", { name: "Monthly rent offer" })
  ).toBeVisible()
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth
    )
  ).toBe(true)
})
test("login resumes negotiation for the clicked ad without asking for an ID", async ({
  page,
}) => {
  const f = await fixture(page, false)
  await ads(page)
  await page
    .getByRole("article", { name: offered.title })
    .getByRole("button", { name: "Negotiate rent", exact: true })
    .click()
  await expect(page).toHaveURL(/account\?returnTo=/)
  expect(f.started).toEqual([])
  await page.getByLabel("Email address").fill("fixture@example.invalid")
  await page.getByLabel("Password", { exact: true }).fill("test-only-password")
  await page.getByRole("button", { name: "Log in", exact: true }).last().click()
  await expect(page).toHaveURL(/messages\?conversation=500&offer=1$/)
  await expect(page.getByRole("form", { name: "Rent offer" })).toBeVisible()
  expect(f.started).toEqual([62])
})
test("fixed rent stays explicit and never enables an unauthorized offer", async ({
  page,
}) => {
  await fixture(page)
  await ads(page)
  const card = page.getByRole("article", { name: fixed.title })
  await expect(card.getByText("Fixed rent", { exact: true })).toBeVisible()
  await expect(
    card.getByRole("button", { name: "Negotiate rent" })
  ).toHaveCount(0)
  await expect(
    card.getByRole("button", { name: "Message owner" })
  ).toBeVisible()
})
test("owner can open messages from their ad with context already selected", async ({
  page,
}) => {
  await fixture(page)
  await page.goto("/profile")
  await page
    .getByRole("article", { name: offered.title })
    .getByRole("link", { name: "Messages & offers", exact: true })
    .click()
  await expect(page).toHaveURL(/messages\?room=62$/)
  await expect(
    page.getByText("Messages for this listing", { exact: false })
  ).toBeVisible()
  await expect(page.getByLabel("Filter room ID")).toHaveCount(0)
  await page
    .getByRole("link", { name: "Rent negotiations", exact: true })
    .click()
  await expect(page).toHaveURL(/negotiations\?room=62$/)
  await expect(page.getByLabel("Room ID", { exact: true })).toHaveCount(0)
})
