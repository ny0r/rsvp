"use client";

import { ChangeEvent, useState } from "react";
import { updateCoverPhoto } from "@/app/admin/actions";

const SIZE = 480;

// Crops the picture to a square and shrinks it in the browser, so any phone photo is small enough to save.
async function shrink(file: File) {
  const image = await createImageBitmap(file);
  const side = Math.min(image.width, image.height);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = SIZE;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("No canvas");
  context.drawImage(image, (image.width - side) / 2, (image.height - side) / 2, side, side, 0, 0, SIZE, SIZE);
  return canvas.toDataURL("image/jpeg", 0.82);
}

export function PhotoEditor({ photo }: { photo: string | null }) {
  const [picked, setPicked] = useState("");
  const [error, setError] = useState("");
  const shown = picked || photo;

  async function choose(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    setError("");
    try {
      setPicked(await shrink(file));
    } catch {
      setPicked("");
      setError("That picture could not be read. Please choose a JPG or PNG photo.");
    }
  }

  return (
    <form action={updateCoverPhoto} className="photo-editor">
      <p className="event-settings-help"><strong>Front page photo.</strong> It shows in a circle. Anyone with your invitation link can see it.</p>
      {shown && <img className="photo-preview" src={shown} alt="Front page photo preview" />}
      <label htmlFor="cover-photo-file">{photo ? "Change photo" : "Choose a photo"}</label>
      <input id="cover-photo-file" type="file" accept="image/*" onChange={choose} />
      {error && <p className="form-message error-message" role="alert">{error}</p>}
      <input type="hidden" name="photo" value={picked} />
      <div className="photo-actions">
        {picked && <button className="submit-button" type="submit">Save photo</button>}
        {photo && !picked && <button className="secondary-link" type="submit" name="remove" value="1">Remove photo</button>}
      </div>
    </form>
  );
}
