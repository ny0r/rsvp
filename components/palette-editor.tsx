"use client";

import { ChangeEvent, useState } from "react";
import { updatePalette } from "@/app/admin/actions";
import { shrink } from "@/components/dress-photo-editor";
import type { readPalette } from "@/lib/palette";

type Props = { palette: ReturnType<typeof readPalette>; photo: string | null };

export function PaletteEditor({ palette, photo }: Props) {
  const [rows, setRows] = useState(() => Array.from({ length: 8 }, (_, index) => palette.swatches[index] ?? { color: "", name: "" }));
  const change = (index: number, key: "color" | "name", value: string) =>
    setRows((old) => old.map((row, at) => (at === index ? { ...row, [key]: value } : row)));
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
      <p className="event-settings-help"><strong>Color palette.</strong> Up to 8 colors, each with a name. Leave a color code empty to remove that color.</p>
      <label htmlFor="palette-title">Palette title</label>
      <input id="palette-title" name="title" type="text" maxLength={30} defaultValue={palette.title} />
      <div className="swatch-rows">
        {rows.map((row, index) => (
          <div className="swatch-row" key={index}>
            <span aria-hidden="true" style={{ background: /^#?[0-9a-f]{6}$/i.test(row.color.trim()) ? "#" + row.color.trim().replace("#", "") : "transparent" }} />
            <input name="color" type="text" maxLength={7} aria-label={"Color " + (index + 1) + " code"} placeholder="#F9B7C3" value={row.color} onChange={(event) => change(index, "color", event.target.value)} />
            <input name="colorName" type="text" maxLength={20} aria-label={"Color " + (index + 1) + " name"} placeholder="Name" value={row.name} onChange={(event) => change(index, "name", event.target.value)} />
          </div>
        ))}
      </div>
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
