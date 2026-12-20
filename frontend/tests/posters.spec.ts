import { test, expect, type Page } from "@playwright/test"
import jsQR from "jsqr"
import { readFile } from "node:fs/promises"

const room = {
  id: 71,
  title: "Room near Gandhi Maidan",
  type: "Single Room",
  city: "Patna",
  locality: "Rajendra Nagar",
  monthlyRentPaise: 500000,
  description: "Owner note",
  imageUrl: null,
  distanceKm: null,
  createdAt: "2026-12-12T00:00:00Z",
  address: "Gandhi Maidan, Patna, Bihar",
  pinCode: "800004",
  status: "PUBLISHED",
  moderationStatus: "APPROVED",
  latitude: null,
  longitude: null,
}
async function mock(page: Page, initial = room) {
  let current = { ...initial },
    visits = 0
  await page.route("**/api/v1/**", async (route) => {
    const path = new URL(route.request().url()).pathname
    if (path.endsWith("/auth/refresh"))
      return route.fulfill({ json: { accessToken: "poster-fixture" } })
    if (path.endsWith("/auth/me"))
      return route.fulfill({
        json: {
          id: 1,
          name: "Poster owner",
          email: "poster@example.invalid",
          roles: ["OWNER"],
        },
      })
    if (path.endsWith("/owner/properties"))
      return route.fulfill({ json: [current] })
    if (path.endsWith("/poster") || path === `/api/v1/properties/${room.id}`)
      return route.fulfill({ json: current })
    if (path.endsWith("/qr-stats"))
      return route.fulfill({ json: { totalVisits: 3, last30Days: 2 } })
    if (path.endsWith("/qr-visit")) {
      visits++
      return route.fulfill({ status: 204 })
    }
    if (path.endsWith("/photos")) return route.fulfill({ json: [] })
    return route.fulfill({ json: [] })
  })
  return {
    update: (value: Partial<typeof room>) => {
      current = { ...current, ...value }
    },
    visits: () => visits,
  }
}
async function rgba(page: Page, data: string, width?: number) {
  const pixels = await page.evaluate(
    async ({ data, width }) => {
      const img = new Image()
      img.src = data
      await img.decode()
      const c = document.createElement("canvas")
      c.width = width || img.width
      c.height = Math.round((img.height * c.width) / img.width)
      const ctx = c.getContext("2d")!
      ctx.drawImage(img, 0, 0, c.width, c.height)
      const bytes = ctx.getImageData(0, 0, c.width, c.height).data
      const chunks: string[] = []
      for (let i = 0; i < bytes.length; i += 8192)
        chunks.push(String.fromCharCode(...bytes.subarray(i, i + 8192)))
      return { width: c.width, height: c.height, base64: btoa(chunks.join("")) }
    },
    { data, width }
  )
  return {
    width: pixels.width,
    height: pixels.height,
    data: new Uint8ClampedArray(Buffer.from(pixels.base64, "base64")),
  }
}
async function decode(page: Page, data: string, width = 700) {
  const pixels = await rgba(page, data, width)
  const result = jsQR(pixels.data, pixels.width, pixels.height)
  expect(result?.data).toBe("http://127.0.0.1:3100/rooms/71?via=qr")
  return pixels
}

for (const size of ["A4", "A5"])
  for (const tone of ["color", "mono"])
    test(`real ${size} ${tone} PNG and PDF contain a decodable permanent QR`, async ({
      page,
    }, testInfo) => {
      const fixture = await mock(page)
      await page.goto("/profile")
      await page
        .getByRole("button", { name: "Generate To-Let Poster", exact: true })
        .click()
      await expect(
        page.getByText("QR visits in the last 30 days: 2")
      ).toBeVisible()
      if (size === "A5") {
        await page.getByLabel("Paper size").click()
        await page.getByRole("option", { name: "A5", exact: true }).click()
      }
      if (tone === "mono") {
        await page.getByLabel("Poster color").click()
        await page
          .getByRole("option", {
            name: "Ink-saving black & white",
            exact: true,
          })
          .click()
      }
      const preview = page.getByTestId("poster-preview")
      await expect(preview).toBeVisible()
      const source = (await preview.getAttribute("src"))!
      await decode(page, source)
      const dimensions = await page.evaluate(async (src) => {
        const image = new Image()
        image.src = src
        await image.decode()
        return { width: image.width, height: image.height }
      }, source)
      expect(dimensions).toEqual(
        size === "A4"
          ? { width: 2480, height: 3508 }
          : { width: 1748, height: 2480 }
      )
      if (tone === "mono") {
        const pixels = await rgba(page, source, 400)
        let delta = 0
        for (let i = 0; i < pixels.data.length; i += 4)
          delta = Math.max(
            delta,
            Math.abs(pixels.data[i] - pixels.data[i + 1]),
            Math.abs(pixels.data[i] - pixels.data[i + 2])
          )
        expect(delta).toBeLessThanOrEqual(1)
      }
      const png = page.waitForEvent("download")
      await page
        .getByRole("button", { name: "Download PNG", exact: true })
        .click()
      const pngDownload = await png,
        pngPath = testInfo.outputPath(`${size}-${tone}.png`)
      await pngDownload.saveAs(pngPath)
      expect(pngDownload.suggestedFilename()).toContain(`${size}-${tone}.png`)
      const bytes = await readFile(pngPath)
      expect(bytes.subarray(1, 4).toString()).toBe("PNG")
      await decode(page, "data:image/png;base64," + bytes.toString("base64"))
      fixture.update({ monthlyRentPaise: 650000 })
      const pdf = page.waitForEvent("download")
      await page
        .getByRole("button", { name: "Download PDF", exact: true })
        .click()
      const pdfDownload = await pdf,
        pdfPath = testInfo.outputPath(`${size}-${tone}.pdf`)
      await pdfDownload.saveAs(pdfPath)
      const body = await readFile(pdfPath),
        text = body.toString("latin1")
      expect(text.startsWith("%PDF-1.4")).toBe(true)
      expect(text).toMatch(
        size === "A4"
          ? /MediaBox \[0 0 595\.276 841\.890\]/
          : /MediaBox \[0 0 419\.528 595\.276\]/
      )
      const xref = Number(text.match(/startxref\n(\d+)/)![1])
      expect(body.subarray(xref, xref + 4).toString()).toBe("xref")
      const offsets = text.slice(xref).split("\n").slice(3, 8)
      offsets.forEach((entry, index) => {
        const offset = Number(entry.slice(0, 10))
        expect(body.subarray(offset, offset + 7).toString()).toBe(
          `${index + 1} 0 obj`
        )
      })
      const header = /4 0 obj\n<<[^]*?\/Length (\d+) >>\nstream\n/.exec(text)!
      const jpegStart = header.index + header[0].length,
        jpeg = body.subarray(jpegStart, jpegStart + Number(header[1]))
      expect(jpeg[0]).toBe(255)
      expect(jpeg[1]).toBe(216)
      await decode(page, "data:image/jpeg;base64," + jpeg.toString("base64"))
      expect(fixture.visits()).toBe(0)
    })

test("QR page requires login, then reads updated price and availability and deduplicates visits", async ({
  page,
}) => {
  const fixture = await mock(page)
  await page.goto("/rooms/71?via=qr")
  await expect(
    page.getByRole("heading", { name: room.title, exact: true })
  ).toBeVisible()
  await expect(
    page.getByRole("status").filter({ hasText: "Available" })
  ).toBeVisible()
  await expect.poll(() => fixture.visits()).toBe(1)
  fixture.update({ monthlyRentPaise: 700000, status: "BOOKED" })
  await page.reload()
  await expect(
    page.getByText("Booked / Unavailable", { exact: true })
  ).toBeVisible()
  await expect(page.getByText("₹7,000.00")).toBeVisible()
  expect(fixture.visits()).toBe(1)
  await expect(
    page.getByRole("button", { name: "Save room", exact: true })
  ).toBeDisabled()
})

test("hidden room never renders fields, photos or records visits", async ({
  page,
}) => {
  const fixture = await mock(page)
  await page.route("**/api/v1/properties/71", (r) =>
    r.fulfill({ status: 404, json: {} })
  )
  await page.goto("/rooms/71?via=qr")
  await expect(
    page.getByRole("heading", { name: "This room is not publicly available." })
  ).toBeVisible()
  await expect(page.getByText(room.title)).toHaveCount(0)
  expect(fixture.visits()).toBe(0)
})

test("normal room links and Do Not Track do not write QR analytics", async ({
  page,
}) => {
  const fixture = await mock(page)
  await page.goto("/rooms/71")
  await expect(page.getByRole("heading", { name: room.title })).toBeVisible()
  expect(fixture.visits()).toBe(0)
  await page.addInitScript(() =>
    Object.defineProperty(navigator, "doNotTrack", {
      configurable: true,
      value: "1",
    })
  )
  await page.goto("/rooms/71?via=qr")
  await expect(page.getByRole("heading", { name: room.title })).toBeVisible()
  expect(fixture.visits()).toBe(0)
})

test("poster is offered after listing; pending listing warns before printing", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const original = CanvasRenderingContext2D.prototype.fillText
    CanvasRenderingContext2D.prototype.fillText = function (
      ...args: Parameters<CanvasRenderingContext2D["fillText"]>
    ) {
      const target = window as unknown as { posterText?: string[] }
      ;(target.posterText ??= []).push(args[0])
      return original.apply(this, args)
    }
  })
  await mock(page, { ...room, moderationStatus: "PENDING_REVIEW" })
  await page.goto("/profile")
  await page.getByRole("button", { name: "Generate To-Let Poster" }).click()
  await expect(
    page.getByText(
      "This listing is not public. Its QR page will not show room details until the restriction is removed."
    )
  ).toBeVisible()
  await expect(page.getByTestId("poster-preview")).toBeVisible()
})

test("WhatsApp shares real room link and unsupported native sharing downloads image", async ({
  page,
}) => {
  await mock(page)
  await page.goto("/profile")
  await page.getByRole("button", { name: "Generate To-Let Poster" }).click()
  await expect(page.getByTestId("poster-preview")).toBeVisible()
  const url = new URL(
    (await page
      .getByRole("link", { name: "Share on WhatsApp" })
      .getAttribute("href"))!
  )
  expect(url.host).toBe("wa.me")
  expect(url.searchParams.get("text")).toContain(
    "http://127.0.0.1:3100/rooms/71"
  )
  await page.evaluate(() =>
    Object.defineProperty(navigator, "canShare", {
      configurable: true,
      value: () => false,
    })
  )
  const download = page.waitForEvent("download")
  await page.getByRole("button", { name: "Share poster", exact: true }).click()
  expect((await download).suggestedFilename()).toContain(".png")
  await expect(
    page.getByText(
      "Poster downloaded. Attach it in WhatsApp or use the WhatsApp link below."
    )
  ).toBeVisible()
})

test("A5 print uses isolated full physical page and leaves app chrome out", async ({
  page,
}) => {
  await mock(page)
  await page.goto("/profile")
  await page.getByRole("button", { name: "Generate To-Let Poster" }).click()
  await page.getByLabel("Paper size").click()
  await page.getByRole("option", { name: "A5", exact: true }).click()
  await expect(page.getByTestId("poster-preview")).toBeVisible()
  // Suppress the OS print dialog in automation, retaining the real iframe layout.
  await page.evaluate(() => {
    const original = document.createElement.bind(document)
    document.createElement = ((
      tag: string,
      options?: ElementCreationOptions
    ) => {
      const element = original(tag, options)
      if (tag === "iframe")
        setTimeout(() => {
          ;(element as HTMLIFrameElement).contentWindow!.print = () => {}
        }, 0)
      return element
    }) as typeof document.createElement
  })
  await page.getByRole("button", { name: "Print poster", exact: true }).click()
  const frame = page.frameLocator(
    'iframe[title="Print Kamrawala To-Let poster"]'
  )
  await expect(frame.locator("img")).toBeVisible()
  const css = await frame.locator("style").textContent()
  expect(css).toContain("size:A5 portrait")
  expect(css).toContain("width:148mm")
  expect(css).toContain("height:210mm")
  await expect(frame.locator("header")).toHaveCount(0)
})

test("new listing immediately offers the poster for its server-assigned room ID", async ({
  page,
}) => {
  await mock(page, { ...room, moderationStatus: "PENDING_REVIEW" })
  await page.route("**/api/v1/owner/properties", (route) =>
    route.request().method() === "POST"
      ? route.fulfill({ status: 201, json: { id: 71 } })
      : route.fulfill({ json: [room] })
  )
  await page.goto("/list-room")
  await page.getByLabel("Room title", { exact: false }).fill(room.title)
  await page.getByLabel("Room type", { exact: false }).click()
  await page.getByRole("option", { name: "Single Room", exact: true }).click()
  await page.locator("#rent").fill("5000")
  await page.getByLabel("City", { exact: false }).fill("Patna")
  await page.getByLabel("Locality / area").fill("Rajendra Nagar")
  const chooser = page.waitForEvent("filechooser")
  await page.getByRole("button", { name: "Choose photos", exact: true }).click()
  await (
    await chooser
  ).setFiles({
    name: "room.png",
    mimeType: "image/png",
    buffer: Buffer.from(
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a5ZkAAAAASUVORK5CYII=",
      "base64"
    ),
  })
  await page.getByRole("button", { name: "Add room", exact: true }).click()
  await expect(
    page.getByRole("heading", {
      name: "Your room is now listed.",
    })
  ).toBeVisible()
  await page.getByRole("button", { name: "Generate To-Let Poster" }).click()
  await expect(page.getByTestId("poster-preview")).toBeVisible()
})

test("poster controls and preview fit a 320px phone", async ({ page }) => {
  await mock(page)
  await page.setViewportSize({ width: 320, height: 800 })
  await page.goto("/profile")
  await page
    .getByRole("button", { name: "Generate To-Let Poster", exact: true })
    .click()
  await expect(page.getByTestId("poster-preview")).toBeAttached()
  const fits = await page
    .getByRole("dialog")
    .evaluate((element) => element.scrollWidth <= element.clientWidth + 1)
  expect(fits).toBe(true)
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth
    )
  ).toBe(true)
})

for (const tone of ["Color", "Ink-saving black & white"])
  test(
    "A4 two-up " + tone + " has two independently scannable QR codes",
    async ({ page }, testInfo) => {
      await page.addInitScript(() => {
        const original = CanvasRenderingContext2D.prototype.fillText
        CanvasRenderingContext2D.prototype.fillText = function (
          ...args: Parameters<CanvasRenderingContext2D["fillText"]>
        ) {
          const target = window as unknown as { posterText?: string[] }
          ;(target.posterText ??= []).push(args[0])
          return original.apply(this, args)
        }
      })
      await mock(page, {
        ...room,
        badges: ["Girls Only", "Other: Near college"],
      } as typeof room)
      await page.goto("/profile")
      await page
        .getByRole("button", { name: "Generate To-Let Poster", exact: true })
        .click()
      await page.getByLabel("Paper size").click()
      await page
        .getByRole("option", { name: "A4 - 2 half-page posters", exact: true })
        .click()
      if (tone !== "Color") {
        await page.getByLabel("Poster color").click()
        await page.getByRole("option", { name: tone, exact: true }).click()
      }
      await expect(
        page.getByRole("checkbox", { name: "Only for girls", exact: true })
      ).toBeChecked()
      await page
        .getByRole("checkbox", { name: "Near college", exact: true })
        .uncheck()
      const preview = page.getByTestId("poster-preview")
      await expect(preview).toBeVisible()
      await page.waitForTimeout(300)
      const src = (await preview.getAttribute("src"))!
      const drawn = await page.evaluate(
        () => (window as unknown as { posterText: string[] }).posterText
      )
      expect(drawn.some((text) => /5,000|5000|6,500/.test(text))).toBe(false)
      expect(drawn).toContain("Only for girls")
      for (const half of [0, 1]) {
        const crop = await page.evaluate(
          async ({ src, half }) => {
            const img = new Image()
            img.src = src
            await img.decode()
            const c = document.createElement("canvas")
            c.width = 1240
            c.height = 877
            c.getContext("2d")!.drawImage(
              img,
              0,
              half * 1754,
              2480,
              1754,
              0,
              0,
              1240,
              877
            )
            return c.toDataURL("image/png")
          },
          { src, half }
        )
        await decode(page, crop, 1240)
      }
      const download = page.waitForEvent("download")
      await page
        .getByRole("button", { name: "Download PDF", exact: true })
        .click()
      const pdf = await download,
        path = testInfo.outputPath("two-up.pdf")
      await pdf.saveAs(path)
      expect((await readFile(path)).toString("latin1")).toContain(
        "/MediaBox [0 0 595.276 841.890]"
      )
      await page.screenshot({
        path: testInfo.outputPath("two-up-preview.png"),
        fullPage: true,
      })
    }
  )
