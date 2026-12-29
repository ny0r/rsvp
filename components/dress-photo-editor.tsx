"use client";

import { ChangeEvent, PointerEvent, useEffect, useMemo, useRef, useState } from "react";
import { updateDressPhoto, updateOutfit } from "@/app/admin/actions";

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

const SHAPES = [["Original", 0], ["Square", 1], ["Portrait", 4 / 5], ["Landscape", 4 / 3]] as const;
const SIZES = [["Small", 280], ["Medium", 420], ["Large", 1000]] as const;
type View = { zoom: number; x: number; y: number };
const START: View = { zoom: 1, x: 0, y: 0 };

// How big the picture is compared with the frame, so it always covers it.
function spread(image: HTMLImageElement, ratio: number, zoom: number) {
  const own = image.naturalWidth / image.naturalHeight;
  return { wide: Math.max(1, own / ratio) * zoom, tall: Math.max(1, ratio / own) * zoom };
}

function fit(image: HTMLImageElement, ratio: number, { zoom, x, y }: View): View {
  const z = Math.min(4, Math.max(1, zoom));
  const { wide, tall } = spread(image, ratio, z);
  const clamp = (value: number, limit: number) => Math.min(limit, Math.max(-limit, value));
  return { zoom: z, x: clamp(x, (wide - 1) / 2), y: clamp(y, (tall - 1) / 2) };
}

function cut(image: HTMLImageElement, ratio: number, view: View, size: number) {
  const { wide, tall } = spread(image, ratio, view.zoom);
  const width = image.naturalWidth / wide;
  const height = image.naturalHeight / tall;
  const left = (image.naturalWidth - width) / 2 - view.x * width;
  const top = (image.naturalHeight - height) / 2 - view.y * height;
  for (let side: number = size; side >= 200; side -= 80) {
    const canvas = document.createElement("canvas");
    const longest = Math.min(side, Math.max(width, height));
    canvas.width = Math.round(ratio >= 1 ? longest : longest * ratio);
    canvas.height = Math.round(ratio >= 1 ? longest / ratio : longest);
    const context = canvas.getContext("2d");
    if (!context) break;
    context.fillStyle = "#fff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, left, top, width, height, 0, 0, canvas.width, canvas.height);
    const data = canvas.toDataURL("image/jpeg", 0.82);
    if (data.length <= LIMIT) return data;
  }
  return "";
}

type Outfit = { side: "ladies" | "gents"; title: string; name: string };

// With "outfit", the form saves one side of the outfit guide: its photo and the name shown under it.
export function DressPhotoEditor({ photo, outfit }: { photo: string | null; outfit?: Outfit }) {
  const fileId = (outfit?.side ?? "dress") + "-photo-file";
  const [image, setImage] = useState<HTMLImageElement | null>(null);
  const [shape, setShape] = useState(0);
  const [size, setSize] = useState<number>(1000);
  const [view, setView] = useState<View>(START);
  const [error, setError] = useState("");
  const last = useRef<{ x: number; y: number } | null>(null);
  const ratio = image ? SHAPES[shape][1] || image.naturalWidth / image.naturalHeight : 1;
  const picked = useMemo(() => (image ? cut(image, ratio, view, size) : ""), [image, ratio, view, size]);

  useEffect(() => () => { if (image?.src.startsWith("blob:")) URL.revokeObjectURL(image.src); }, [image]);

  async function load(source: string) {
    const next = new Image();
    next.src = source;
    try {
      await next.decode();
      setError("");
      // Outfit photos start in the same upright shape that guests see.
      setShape(outfit ? 2 : 0);
      setView(START);
      setImage(next);
    } catch {
      setImage(null);
      setError("That picture could not be used. Please choose a JPG or PNG photo.");
    }
  }

  function choose(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (file) load(URL.createObjectURL(file));
  }

  function change(update: (current: View) => View) {
    if (image) setView((current) => fit(image, ratio, update(current)));
  }

  function move(event: PointerEvent<HTMLDivElement>) {
    const before = last.current;
    if (!before) return;
    const now = { x: event.clientX, y: event.clientY };
    const box = event.currentTarget.getBoundingClientRect();
    last.current = now;
    change((v) => ({ ...v, x: v.x + (now.x - before.x) / box.width, y: v.y + (now.y - before.y) / box.height }));
  }

  const { wide, tall } = image ? spread(image, ratio, view.zoom) : { wide: 1, tall: 1 };

  return (
    <form action={outfit ? updateOutfit : updateDressPhoto} className="photo-editor">
      <p className="event-settings-help">{outfit
        ? <><strong>{outfit.title}.</strong> Photo and outfit name under “Strictly follow” on the second page.</>
        : <><strong>Colorway and dress code photo.</strong> It shows under “Strictly follow” on the second page.</>}</p>
      {outfit && <input type="hidden" name="side" value={outfit.side} />}
      {image ? (
        <>
          <div className="dress-crop" style={{ aspectRatio: ratio, width: `min(100%, ${Math.round(360 * ratio)}px)` }}
            onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); last.current = { x: e.clientX, y: e.clientY }; }}
            onPointerMove={move} onPointerUp={() => { last.current = null; }} onPointerCancel={() => { last.current = null; }}>
            <img src={image.src} alt="Cropped dress code photo preview" draggable={false}
              style={{ width: `${wide * 100}%`, height: `${tall * 100}%`, left: `${(0.5 - wide / 2 + view.x) * 100}%`, top: `${(0.5 - tall / 2 + view.y) * 100}%` }} />
          </div>
          <div className="crop-choices" role="group" aria-label="Crop shape">
            {SHAPES.map(([label], index) => <button key={label} type="button" aria-pressed={shape === index} onClick={() => { setShape(index); setView(START); }}>{label}</button>)}
          </div>
          <div className="photo-zoom">
            <button type="button" aria-label="Zoom out" onClick={() => change((v) => ({ ...v, zoom: v.zoom - 0.2 }))}>−</button>
            <input type="range" aria-label="Zoom" min={1} max={4} step={0.01} value={view.zoom}
              onChange={(e) => { const zoom = Number(e.target.value); change((v) => ({ ...v, zoom })); }} />
            <button type="button" aria-label="Zoom in" onClick={() => change((v) => ({ ...v, zoom: v.zoom + 0.2 }))}>+</button>
          </div>
          <div className="crop-choices" role="group" aria-label="Photo size">
            {SIZES.map(([label, value]) => <button key={label} type="button" aria-pressed={size === value} onClick={() => setSize(value)}>{label}</button>)}
          </div>
          <p className="event-settings-help">Drag the photo to move it, then save.</p>
        </>
      ) : photo && (
        <>
          <img className="dress-photo" src={photo} alt="Dress code photo preview" />
          <button type="button" className="secondary-link" onClick={() => load(photo)}>Crop or zoom this photo</button>
        </>
      )}
      <label htmlFor={fileId}>{photo ? "Change photo" : "Choose a photo"}</label>
      <input id={fileId} type="file" accept="image/*" onChange={choose} />
      {error && <p className="form-message error-message" role="alert">{error}</p>}
      <input type="hidden" name="photo" value={picked} />
      {outfit && (
        <>
          <label htmlFor={outfit.side + "-outfit"}>What {outfit.title.toLowerCase()} wear</label>
          <input id={outfit.side + "-outfit"} name="outfit" type="text" maxLength={80} defaultValue={outfit.name} />
        </>
      )}
      <div className="photo-actions">
        {(picked || outfit) && <button className="submit-button" type="submit">{outfit ? "Save " + outfit.title.toLowerCase() : "Save photo"}</button>}
        {photo && !picked && <button className="secondary-link" type="submit" name="remove" value="1">Remove photo</button>}
      </div>
    </form>
  );
}
