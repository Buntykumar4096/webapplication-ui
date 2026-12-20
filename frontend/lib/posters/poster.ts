import { normalizeBadges, badgeLabel } from "@/config/room-badges"
import type { Room } from "@/types"

export type PosterSize = "A4" | "A5" | "A4-2"
export type PosterTone = "color" | "mono"
export const paperSizes = {
  "A4-2": { widthMm: 210, heightMm: 297, width: 2480, height: 3508 },
  A4: { widthMm: 210, heightMm: 297, width: 2480, height: 3508 },
  A5: { widthMm: 148, heightMm: 210, width: 1748, height: 2480 },
} as const

export function roomPublicUrl(id: number, origin: string, qr = false) {
  if (!Number.isSafeInteger(id) || id < 1) throw new Error("Invalid room ID")
  const url = new URL(origin)
  if (!/^https?:$/.test(url.protocol) || url.username || url.password)
    throw new Error("Invalid public site URL")
  return `${url.origin}/rooms/${id}${qr ? "?via=qr" : ""}`
}

export function publicSiteOrigin() {
  return process.env.NEXT_PUBLIC_SITE_URL || window.location.origin
}

let fontReady: Promise<void> | undefined
async function loadFont() {
  if (!fontReady)
    fontReady = (async () => {
      const font = new FontFace(
        "KamrawalaPoster",
        "url(/fonts/NotoSansDevanagari.ttf)",
        { weight: "100 900" }
      )
      document.fonts.add(await font.load())
      await document.fonts.load('700 48px "KamrawalaPoster"')
    })().catch((error) => {
      fontReady = undefined
      throw error
    })
  return fontReady
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = () =>
      reject(new Error("Unable to load the Kamrawala logo. Please try again."))
    image.src = src
  })
}

export async function renderPoster(
  room: Room,
  size: PosterSize,
  tone: PosterTone,
  origin: string,
  selectedBadges?: string[]
) {
  const [module, logo] = await Promise.all([
    import("qrcode-generator"),
    loadImage("/brand/kamrawala-logo.png"),
    loadFont(),
  ])
  const qr = module.default(0, "H")
  qr.addData(roomPublicUrl(room.id, origin, true), "Byte")
  qr.make()
  const paper = paperSizes[size]
  const canvas = document.createElement("canvas")
  canvas.width = paper.width
  canvas.height = paper.height
  const context = canvas.getContext("2d")
  if (!context)
    throw new Error("Your browser does not support poster generation.")
  const ctx: CanvasRenderingContext2D = context
  // Fixed design coordinates, printed at approximately 300 DPI for either paper size.
  const scale = paper.width / 1240
  ctx.scale(scale, scale)
  const height = paper.height / scale
  const ink = tone === "mono" ? "#111111" : "#203e33"
  const green = tone === "mono" ? "#111111" : "#286d58"
  ctx.fillStyle = "#fff"
  ctx.fillRect(0, 0, 1240, height)
  ctx.strokeStyle = green
  ctx.lineWidth = 8
  ctx.strokeRect(35, 35, 1170, height - 70)
  ctx.save()
  if (tone === "mono") ctx.filter = "grayscale(1) contrast(1.5)"
  ctx.drawImage(logo, 170, 52, 900, 300)
  ctx.restore()
  ctx.textAlign = "center"
  ctx.textBaseline = "middle"
  function text(
    value: string,
    y: number,
    maxSize: number,
    maxWidth = 1080,
    color = ink,
    weight = 700
  ) {
    let fontSize = maxSize
    ctx.font = `${weight} ${fontSize}px "KamrawalaPoster", sans-serif`
    while (ctx.measureText(value).width > maxWidth && fontSize > 19) {
      fontSize--
      ctx.font = `${weight} ${fontSize}px "KamrawalaPoster", sans-serif`
    }
    ctx.fillStyle = color
    ctx.fillText(value, 620, y, maxWidth)
  }
  if (size === "A4-2") {
    // Each copy fills one 210 x 148.5 mm half of an A4 sheet.
    const halfHeight = 877
    ctx.clearRect(0, 0, 1240, height)
    ctx.fillStyle = "#fff"
    ctx.fillRect(0, 0, 1240, height)
    for (let copy = 0; copy < 2; copy++) {
      ctx.save()
      ctx.translate(0, copy * halfHeight)
      ctx.strokeStyle = green
      ctx.lineWidth = 4
      ctx.strokeRect(30, 25, 1180, halfHeight - 50)
      ctx.save()
      if (tone === "mono") ctx.filter = "grayscale(1) contrast(1.5)"
      ctx.drawImage(logo, 85, 35, 620, 207)
      ctx.restore()
      ctx.fillStyle = tone === "mono" ? "#fff" : green
      ctx.fillRect(65, 230, 660, 165)
      if (tone === "mono") {
        ctx.strokeStyle = ink
        ctx.strokeRect(65, 230, 660, 165)
      }
      ctx.textAlign = "center"
      ctx.font = '900 125px "KamrawalaPoster",sans-serif'
      ctx.fillStyle = tone === "mono" ? ink : "#fff"
      ctx.fillText("TO-LET", 395, 322)
      function line(
        value: string,
        x: number,
        y: number,
        font: number,
        max: number
      ) {
        let f = font
        ctx.font = "700 " + f + 'px "KamrawalaPoster",sans-serif'
        while (ctx.measureText(value).width > max && f > 20) {
          f--
          ctx.font = "700 " + f + 'px "KamrawalaPoster",sans-serif'
        }
        ctx.fillStyle = ink
        ctx.fillText(value, x, y, max)
      }
      line(
        "\u0905\u092c \u0906\u092a \u0915\u092e\u0930\u093e \u0928\u0939\u0940\u0902,",
        395,
        450,
        40,
        640
      )
      line(
        "\u0915\u092e\u0930\u093e \u0906\u092a\u0915\u094b \u0922\u0942\u0902\u0922\u0947\u0917\u093e!",
        395,
        510,
        40,
        640
      )
      line(room.type, 395, 590, 46, 640)
      line(room.locality + ", " + room.city, 395, 655, 30, 640)
      const badges = normalizeBadges(selectedBadges ?? room.badges).map(
        badgeLabel
      )
      for (let i = 0; i < badges.length; i++)
        line(badges[i], 395, 685 + i * 22, 22, 640)
      const quiet = 4,
        count = qr.getModuleCount(),
        cell = Math.floor((340 * scale) / (count + quiet * 2)),
        pixels = (count + quiet * 2) * cell,
        x = Math.round(815 * scale),
        y = Math.round((copy * halfHeight + 260) * scale)
      ctx.save()
      ctx.setTransform(1, 0, 0, 1, 0, 0)
      ctx.imageSmoothingEnabled = false
      ctx.fillStyle = "#fff"
      ctx.fillRect(x, y, pixels, pixels)
      ctx.fillStyle = "#000"
      for (let r = 0; r < count; r++)
        for (let c = 0; c < count; c++)
          if (qr.isDark(r, c))
            ctx.fillRect(
              x + (c + quiet) * cell,
              y + (r + quiet) * cell,
              cell,
              cell
            )
      ctx.restore()
      line("Scan to view room", 980, 660, 30, 390)
      line("Photos & availability", 980, 710, 24, 390)
      ctx.fillStyle = green
      ctx.fillRect(33, halfHeight - 90, 1174, 62)
      ctx.font = '800 38px "KamrawalaPoster",sans-serif'
      ctx.fillStyle = "#fff"
      ctx.fillText("Kamrawala.com", 620, halfHeight - 55)
      ctx.restore()
    }
    ctx.strokeStyle = "#aaa"
    ctx.lineWidth = 1
    ctx.setLineDash([8, 8])
    ctx.beginPath()
    ctx.moveTo(20, halfHeight)
    ctx.lineTo(1220, halfHeight)
    ctx.stroke()
    ctx.setLineDash([])
    return canvas
  }
  if (tone === "color") {
    ctx.fillStyle = green
    ctx.fillRect(60, 340, 1120, 260)
    text("TO-LET", 475, 210, 1080, "#fff", 900)
  } else {
    ctx.strokeStyle = "#111"
    ctx.lineWidth = 3
    ctx.strokeRect(60, 340, 1120, 260)
    text("TO-LET", 475, 210, 1080, "#111", 900)
  }
  text("अब आप कमरा नहीं,", 677, 58)
  text("कमरा आपको ढूंढेगा!", 762, 58)
  text(room.type, 875, 68)
  text(
    normalizeBadges(selectedBadges ?? room.badges)
      .map(badgeLabel)
      .join(" � "),
    975,
    42,
    1060,
    green
  )
  text(`${room.locality}, ${room.city}`, 1060, 40)
  // QR is always pure black on white. At least four quiet-zone modules on each side.
  const count = qr.getModuleCount(),
    quiet = 4
  const cell = Math.floor((440 * scale) / (count + quiet * 2))
  const qrPixels = (count + quiet * 2) * cell
  const qrX = Math.round(95 * scale),
    qrY = Math.round(1120 * scale)
  ctx.save()
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  ctx.imageSmoothingEnabled = false
  ctx.fillStyle = "#fff"
  ctx.fillRect(qrX, qrY, qrPixels, qrPixels)
  ctx.fillStyle = "#000"
  for (let row = 0; row < count; row++)
    for (let col = 0; col < count; col++)
      if (qr.isDark(row, col))
        ctx.fillRect(
          qrX + (col + quiet) * cell,
          qrY + (row + quiet) * cell,
          cell,
          cell
        )
  ctx.restore()
  ctx.textAlign = "left"
  ctx.fillStyle = ink
  ctx.font = '800 48px "KamrawalaPoster", sans-serif'
  ctx.fillText("Scan to view room", 590, 1220)
  ctx.font = '500 34px "KamrawalaPoster", sans-serif'
  for (const [index, line] of [
    "Room photos & location",
    "Current rent & availability",
    "Contact the room owner",
  ].entries())
    ctx.fillText(line, 590, 1310 + index * 70)
  ctx.textAlign = "center"
  const approved = room.moderationStatus === "APPROVED"
  const status = !approved
    ? "NOT PUBLIC · Check listing status before displaying this poster"
    : room.status === "BOOKED"
      ? "BOOKED / UNAVAILABLE · Scan for latest status"
      : "Scan for the latest availability and price"
  text(status, 1580, 27, 1080)
  if (tone === "color") {
    ctx.fillStyle = green
    ctx.fillRect(39, height - 130, 1162, 91)
  }
  text(
    "Kamrawala.com",
    height - 82,
    62,
    1080,
    tone === "color" ? "#fff" : ink,
    900
  )
  return canvas
}

export function canvasPng(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (blob) =>
        blob ? resolve(blob) : reject(new Error("Unable to export poster.")),
      "image/png"
    )
  )
}

// A single-page PDF with a high-resolution JPEG canvas. Hindi glyphs are embedded as pixels,
// so recipients need no fonts or PDF library. Xref offsets are calculated from actual bytes.
export function canvasPdf(canvas: HTMLCanvasElement, size: PosterSize): Blob {
  const jpeg = Uint8Array.from(
    atob(canvas.toDataURL("image/jpeg", 0.98).split(",")[1]),
    (c) => c.charCodeAt(0)
  )
  const { widthMm, heightMm } = paperSizes[size],
    w = ((widthMm * 72) / 25.4).toFixed(3),
    h = ((heightMm * 72) / 25.4).toFixed(3)
  const encode = (s: string) => new TextEncoder().encode(s)
  const parts: Uint8Array[] = []
  const offsets: number[] = [0]
  let length = 0
  const add = (part: string | Uint8Array) => {
    const bytes = typeof part === "string" ? encode(part) : part
    parts.push(bytes)
    length += bytes.byteLength
  }
  const object = (id: number, body: string | Uint8Array[]) => {
    offsets[id] = length
    add(`${id} 0 obj\n`)
    if (typeof body === "string") add(body)
    else body.forEach(add)
    add("\nendobj\n")
  }
  add("%PDF-1.4\n%Kamrawala\n")
  object(1, "<< /Type /Catalog /Pages 2 0 R >>")
  object(2, "<< /Type /Pages /Kids [3 0 R] /Count 1 >>")
  object(
    3,
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${w} ${h}] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>`
  )
  object(4, [
    encode(
      `<< /Type /XObject /Subtype /Image /Width ${canvas.width} /Height ${canvas.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>\nstream\n`
    ),
    jpeg,
    encode("\nendstream"),
  ])
  const commands = `q\n${w} 0 0 ${h} 0 0 cm\n/Im0 Do\nQ\n`
  object(
    5,
    `<< /Length ${encode(commands).length} >>\nstream\n${commands}endstream`
  )
  const start = length
  add("xref\n0 6\n0000000000 65535 f \n")
  for (let id = 1; id <= 5; id++)
    add(`${String(offsets[id]).padStart(10, "0")} 00000 n \n`)
  add(`trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${start}\n%%EOF\n`)
  return new Blob(parts as BlobPart[], { type: "application/pdf" })
}

export function downloadBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob),
    link = document.createElement("a")
  link.href = url
  link.download = name
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 60000)
}

export function printPoster(canvas: HTMLCanvasElement, size: PosterSize) {
  const frame = document.createElement("iframe")
  frame.title = "Print Kamrawala To-Let poster"
  frame.style.cssText =
    "position:fixed;width:1px;height:1px;right:0;bottom:0;border:0"
  document.body.appendChild(frame)
  const doc = frame.contentDocument
  if (!doc) {
    frame.remove()
    throw new Error("Unable to open print layout. Download the PDF instead.")
  }
  doc.open()
  doc.write(
    `<!doctype html><html><head><title>Kamrawala To-Let Poster</title><style>@page{size:${size === "A4-2" ? "A4" : size} portrait;margin:0}html,body{margin:0;padding:0;background:white;width:${paperSizes[size].widthMm}mm;height:${paperSizes[size].heightMm}mm}img{display:block;width:${paperSizes[size].widthMm}mm;height:${paperSizes[size].heightMm}mm;object-fit:contain;print-color-adjust:exact;-webkit-print-color-adjust:exact}</style></head><body></body></html>`
  )
  doc.close()
  const image = doc.createElement("img")
  image.alt = "Kamrawala To-Let poster"
  image.onload = () => {
    frame.contentWindow?.focus()
    frame.contentWindow?.print()
  }
  image.src = canvas.toDataURL("image/png")
  doc.body.appendChild(image)
  frame.contentWindow?.addEventListener("afterprint", () => frame.remove(), {
    once: true,
  })
  setTimeout(() => frame.remove(), 300000)
}
