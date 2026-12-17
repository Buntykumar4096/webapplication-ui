"use client"

import { useT } from "@/components/shared/app-preferences"

import { useRef } from "react"
import { Camera, ImagePlus, UploadCloud, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { RoomImage } from "@/components/shared/room-image"
import type { RoomPhoto } from "@/hooks/use-list-room"

export function PhotoUpload({
  photos,
  onAdd,
  onRemove,
}: {
  photos: RoomPhoto[]
  onAdd: (files: FileList | null) => void
  onRemove: (index: number) => void
}) {
  const t = useT()

  const inputRef = useRef<HTMLInputElement>(null)
  const cameraRef = useRef<HTMLInputElement>(null)
  return (
    <section aria-labelledby="photos-heading">
      <div className="mb-5 flex items-center gap-3">
        <span className="grid size-11 shrink-0 place-items-center rounded-lg bg-muted text-primary">
          <ImagePlus className="size-6" />
        </span>
        <h2 id="photos-heading" className="text-xl font-bold">
          {t("Add photos of your room")}
        </h2>
      </div>
      <div
        id="room-photos"
        className="flex flex-wrap items-center gap-4 rounded-lg border border-dashed border-primary/30 bg-muted/30 p-5"
        onDragOver={(event) => event.preventDefault()}
        onDrop={(event) => {
          event.preventDefault()
          onAdd(event.dataTransfer.files)
        }}
      >
        <UploadCloud className="size-10 text-primary/60" />
        <div className="min-w-0 flex-1 basis-40">
          <h3 className="font-semibold">{t("Upload room photos")}</h3>
          <p className="mt-2 text-xs text-muted-foreground">
            {t("JPG or PNG · Up to 5 MB each · Maximum 8 photos")}
            <span className="mt-1 block">
              {t(
                "Photos are automatically compressed to less than 150 KB before storage."
              )}
            </span>
          </p>
        </div>
        <Button
          variant="outline"
          className="w-full sm:w-auto"
          disabled={photos.length >= 8}
          onClick={() => inputRef.current?.click()}
        >
          {t("Choose photos")}
        </Button>
        <Button
          variant="outline"
          className="w-full sm:w-auto"
          disabled={photos.length >= 8}
          onClick={() => cameraRef.current?.click()}
        >
          <Camera className="size-4" aria-hidden="true" />
          {t("Take photo")}
        </Button>
        <Input
          ref={cameraRef}
          type="file"
          accept="image/jpeg,image/png"
          capture="environment"
          className="hidden"
          aria-label={t("Take a room photo")}
          onChange={(event) => {
            onAdd(event.target.files)
            event.target.value = ""
          }}
        />
        <Input
          ref={inputRef}
          type="file"
          accept="image/jpeg,image/png"
          multiple
          className="hidden"
          aria-label={t("Room photos")}
          onChange={(event) => {
            onAdd(event.target.files)
            event.target.value = ""
          }}
        />
      </div>
      {photos.length > 0 && (
        <div className="mt-4 grid grid-cols-3 gap-3 sm:grid-cols-4">
          {photos.map((photo, index) => (
            <div key={photo.url} className="relative">
              <RoomImage
                src={photo.url}
                alt={`Room photo ${index + 1}`}
                className="h-28 rounded-md"
              />
              {index === 0 && (
                <span className="absolute bottom-2 left-2 rounded bg-card px-2 py-1 text-[10px] font-bold text-primary">
                  {t("COVER")}
                </span>
              )}
              <Button
                variant="outline"
                size="icon"
                className="absolute top-1 right-1 size-7 rounded-full"
                aria-label={`Remove photo ${index + 1}`}
                onClick={() => onRemove(index)}
              >
                <X className="size-4" />
              </Button>
            </div>
          ))}
        </div>
      )}
    </section>
  )
}
