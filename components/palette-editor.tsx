"use client";

import { ChangeEvent, useState } from "react";
import { updatePalette } from "@/app/admin/actions";
import { shrink } from "@/components/dress-photo-editor";

export function PaletteEditor({ colors, photo }: { colors: string; photo: string | null }) {
  const [picked, setPicked] = useState("");
  const [error, setError] = useState("");

  async function choose(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      setPicked(await shrink(file));
      setError("");
    } catch {
      setError("That picture could not be used. Please choose a JPG or PNG photo.");
    }
  }

  return (
    <form action={updatePalette} className="photo-editor">
      <p className="event-settings-help"><strong>Color palette.</strong> Type hex codes, add a photo, or both.</p>
      <label htmlFor="palette-colors">Hex codes, separated by commas (up to 8)</label>
      <input id="palette-colors" name="colors" type="text" maxLength={80} defaultValue={colors} placeholder="#E8B4B8, #CDE5D3, #D9B77E" />
      {(picked || photo) && <img className="dress-photo" src={picked || photo || ""} alt="Color palette preview" />}
      <label htmlFor="palette-photo">Palette photo</label>
      <input id="palette-photo" type="file" accept="image/*" onChange={choose} />
      {error && <p className="form-message error-message" role="alert">{error}</p>}
      <input type="hidden" name="photo" value={picked} />
      {photo && <label><input type="checkbox" name="removePhoto" value="1" /> Remove palette photo</label>}
      <div className="photo-actions"><button className="submit-button" type="submit">Save palette</button></div>
    </form>
  );
}
