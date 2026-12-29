"use client";

import { ChangeEvent, useState } from "react";
import { updateDressPhoto } from "@/app/admin/actions";

const LIMIT = 300000;

// Shrinks the picture in the browser without cropping it, so the whole colorway stays visible.
export async function shrink(file: File) {
  const image = new Image();
  const url = URL.createObjectURL(file);
  image.src = url;
  try {
    await image.decode();
    for (let side = 1000; side >= 400; side -= 150) {
      const scale = Math.min(1, side / Math.max(image.naturalWidth, image.naturalHeight));
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(image.naturalWidth * scale);
      canvas.height = Math.round(image.naturalHeight * scale);
      const context = canvas.getContext("2d");
      if (!context) break;
      context.fillStyle = "#fff";
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      const data = canvas.toDataURL("image/jpeg", 0.8);
      if (data.length <= LIMIT) return data;
    }
    throw new Error("too large");
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function DressPhotoEditor({ photo }: { photo: string | null }) {
  const [picked, setPicked] = useState("");
  const [error, setError] = useState("");

  async function choose(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    setError("");
    try {
      setPicked(await shrink(file));
    } catch {
      setPicked("");
      setError("That picture could not be used. Please choose a JPG or PNG photo.");
    }
  }

  const preview = picked || photo;

  return (
    <form action={updateDressPhoto} className="photo-editor">
      <p className="event-settings-help"><strong>Colorway and dress code photo.</strong> It shows under Good to know on the RSVP page.</p>
      {preview && <img className="dress-photo" src={preview} alt="Dress code photo preview" />}
      <label htmlFor="dress-photo-file">{photo ? "Change photo" : "Choose a photo"}</label>
      <input id="dress-photo-file" type="file" accept="image/*" onChange={choose} />
      {error && <p className="form-message error-message" role="alert">{error}</p>}
      <input type="hidden" name="photo" value={picked} />
      <div className="photo-actions">
        {picked && <button className="submit-button" type="submit">Save photo</button>}
        {photo && !picked && <button className="secondary-link" type="submit" name="remove" value="1">Remove photo</button>}
      </div>
    </form>
  );
}
