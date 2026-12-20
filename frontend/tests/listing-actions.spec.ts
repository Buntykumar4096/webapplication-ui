import { test, expect, type Page } from "@playwright/test"
import { roomBadges } from "../config/room-badges"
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
    badges: ["Girls Only", "Boys Only", "Family Only", "Bachelors Only"],
    negotiable: true,
    locationShared: false,
  },
  fixed = {
    ...offered,
    id: 61,
    title: "Fixed room",
    negotiable: false,
    badges: [],
  }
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
    ).toHaveCount(0)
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
test("badges wrap on mobile and chat has no separate negotiation controls", async ({
  page,
}) => {
  const f = await fixture(page)
  await page.setViewportSize({ width: 375, height: 812 })
  await ads(page)
  const card = page.getByRole("article", { name: offered.title })
  const highlights = card.getByRole("list", { name: "Room highlights" })
  await expect(
    highlights.getByText("Only for girls", { exact: true })
  ).toBeVisible()
  await expect(
    highlights.getByText("Bachelor only", { exact: true })
  ).toBeVisible()
  await expect(highlights.getByRole("listitem")).toHaveCount(4)
  await expect(
    card.getByRole("button", { name: "Negotiate rent" })
  ).toHaveCount(0)
  await card.getByRole("button", { name: "Message owner" }).click()
  await expect(page).toHaveURL(/messages\?conversation=500$/)
  expect(f.started).toEqual([62])
  await expect(page.getByRole("form", { name: "Rent offer" })).toHaveCount(0)
  await expect(
    page.getByRole("link", { name: "Rent negotiations" })
  ).toHaveCount(0)
  await expect(page.getByLabel("Message", { exact: true })).toBeVisible()
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth
    )
  ).toBe(true)
})

test("login resumes messaging for the clicked ad", async ({ page }) => {
  const f = await fixture(page, false)
  await ads(page)
  await page
    .getByRole("article", { name: offered.title })
    .getByRole("button", { name: "Message owner" })
    .click()
  await expect(page).toHaveURL(/account\?returnTo=/)
  expect(f.started).toEqual([])
  await page.getByLabel("Email address").fill("fixture@example.invalid")
  await page.getByLabel("Password", { exact: true }).fill("test-only-password")
  await page.getByRole("button", { name: "Log in", exact: true }).last().click()
  await expect(page).toHaveURL(/messages\?conversation=500$/)
  expect(f.started).toEqual([62])
})

test("non-negotiable ads omit the fixed rent label and offer action", async ({
  page,
}) => {
  await fixture(page)
  await ads(page)
  const card = page.getByRole("article", { name: fixed.title })
  await expect(card.getByText("Fixed rent", { exact: true })).toHaveCount(0)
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
    .getByRole("link", { name: "Messages", exact: true })
    .click()
  await expect(page).toHaveURL(/messages\?room=62$/)
  await expect(
    page.getByText("Messages for this listing", { exact: false })
  ).toBeVisible()
  await expect(page.getByLabel("Filter room ID")).toHaveCount(0)
  await expect(
    page.getByRole("link", { name: "Rent negotiations" })
  ).toHaveCount(0)
})

for (const width of [375, 768])
  test(
    "all badge selections remain optional and fit at " + width + "px",
    async ({ page }, testInfo) => {
      await fixture(page)
      await page.setViewportSize({ width, height: 900 })
      await page.goto("/list-room")
      const group = page.getByRole("group", {
        name: "Room highlights (optional)",
      })
      const trigger = group.getByRole("button", {
        name: "Room highlights (0)",
        exact: true,
      })
      await expect(group.getByRole("checkbox")).toHaveCount(0)
      await trigger.click()
      await expect(group.getByRole("checkbox")).toHaveCount(5)
      await expect(
        page.locator("input[placeholder], textarea[placeholder]")
      ).toHaveCount(0)
      for (const badge of roomBadges) {
        const checkbox = group.getByRole("checkbox", {
          name: (
            {
              "Girls Only": "Only for girls",
              "Boys Only": "Only for boys",
              "Family Only": "Family only",
              "Bachelors Only": "Bachelor only",
            } as Record<string, string>
          )[badge],
          exact: true,
        })
        await expect(checkbox).not.toBeChecked()
        await checkbox.check()
        await expect(checkbox).toBeChecked()
      }
      await group
        .getByRole("checkbox", { name: "Only for girls", exact: true })
        .uncheck()
      await expect(
        group.getByRole("checkbox", { name: "Only for girls", exact: true })
      ).not.toBeChecked()
      await page.keyboard.press("Escape")
      await expect(group.getByRole("checkbox")).toHaveCount(0)
      await expect(group.getByRole("button")).toBeFocused()
      await group.getByRole("button").click()
      await expect(
        group.getByRole("checkbox", { name: "Only for boys", exact: true })
      ).toBeChecked()
      await page.getByLabel("Room title", { exact: false }).click()
      await expect(group.getByRole("checkbox")).toHaveCount(0)
      await expect(page).toHaveURL(/list-room$/)
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth
        )
      ).toBe(true)
      await page.route("**/api/v1/properties?*", (route) =>
        route.fulfill({ json: [{ ...offered, badges: [...roomBadges] }] })
      )
      await ads(page)
      const list = page
        .getByRole("article", { name: offered.title })
        .getByRole("list", { name: "Room highlights" })
      await expect(list.getByRole("listitem")).toHaveCount(4)
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth
        )
      ).toBe(true)
      await page.screenshot({
        path: testInfo.outputPath("all-badges.png"),
        fullPage: true,
      })
    }
  )

test("Other room type and highlight are editable and phone sharing has no control", async ({
  page,
}) => {
  await fixture(page)
  await page.goto("/list-room")
  await page.getByLabel("Room type", { exact: false }).first().click()
  await page.getByRole("option", { name: "Other", exact: true }).click()
  await page
    .getByLabel("Other room type", { exact: true })
    .fill("Studio with kitchen")
  const group = page.getByRole("group", { name: "Room highlights (optional)" })
  await group.getByRole("button").click()
  await expect(group.getByRole("checkbox")).toHaveCount(5)
  await group.getByRole("checkbox", { name: "Other", exact: true }).click()
  await page
    .getByLabel("Other room highlight", { exact: true })
    .fill("Women working professionals")
  await expect(page.getByLabel("Other room type", { exact: true })).toHaveValue(
    "Studio with kitchen"
  )
  await expect(
    page.getByLabel("Other room highlight", { exact: true })
  ).toHaveValue("Women working professionals")
  await expect(
    page.getByText(
      "Allow logged-in users to see my phone number to contact me.",
      { exact: true }
    )
  ).toHaveCount(0)
})
test("homepage is usable while a sleeping backend refresh is pending", async ({
  page,
}) => {
  await page.route("**/api/v1/auth/refresh", () => new Promise(() => {}))
  await page.goto("/")
  await expect(
    page.getByLabel("City or locality", { exact: true })
  ).toBeVisible()
  await page.getByLabel("City or locality", { exact: true }).fill("Patna")
  await expect(page.getByTestId("loading-progress")).toHaveCount(0)
})
