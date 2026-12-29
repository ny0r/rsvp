import { createHash } from "node:crypto";

// Uploaded photos are saved as text in the event settings. Each one is served from its own
// address, so the page itself stays small and phones can keep the photos they already have.
export const photoColumns = {
  cover: "cover_photo",
  dress: "dress_code_photo",
  palette: "palette_photo",
  ladies: "ladies_photo",
  gents: "gents_photo"
} as const;

export type PhotoName = keyof typeof photoColumns;

export function photoVersion(data: string) {
  return createHash("sha256").update(data).digest("hex").slice(0, 16);
}

// The version changes whenever the photo does, so a new upload shows right away.
export function photoUrl(name: PhotoName, data: string | null | undefined) {
  return data ? `/photo/${name}?v=${photoVersion(data)}` : null;
}
