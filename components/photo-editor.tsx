"use client";

import { ChangeEvent, KeyboardEvent, PointerEvent, useEffect, useMemo, useRef, useState } from "react";
import { updateCoverPhoto } from "@/app/admin/actions";

const SIZE = 480;
const MAX_ZOOM = 4;

// Positions are measured in circle widths: 1 is the full width of the round preview.
type View = { zoom: number; x: number; y: number };
const START: View = { zoom: 1, x: 0, y: 0 };

// Keeps the zoom in range and stops the picture from leaving an empty gap inside the circle.
function fit(image: HTMLImageElement, { zoom, x, y }: View): View {
  const z = Math.min(MAX_ZOOM, Math.max(1, zoom));
  const short = Math.min(image.naturalWidth, image.naturalHeight);
  const limitX = ((image.naturalWidth / short) * z - 1) / 2;
  const limitY = ((image.naturalHeight / short) * z - 1) / 2;
  return { zoom: z, x: Math.min(limitX, Math.max(-limitX, x)), y: Math.min(limitY, Math.max(-limitY, y)) };
}

// Cuts out what is inside the circle and shrinks it in the browser, so any phone photo is small enough to save.
function crop(image: HTMLImageElement, { zoom, x, y }: View) {
  const side = Math.min(image.naturalWidth, image.naturalHeight) / zoom;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = SIZE;
  const context = canvas.getContext("2d");
  if (!context) return "";
  const left = (image.naturalWidth - side) / 2 - x * side;
  const top = (image.naturalHeight - side) / 2 - y * side;
  context.drawImage(image, left, top, side, side, 0, 0, SIZE, SIZE);
  return canvas.toDataURL("image/jpeg", 0.82);
}

export function PhotoEditor({ photo }: { photo: string | null }) {
  const [image, setImage] = useState<HTMLImageElement | null>(null);
  const [view, setView] = useState<View>(START);
  const [error, setError] = useState("");
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const picked = useMemo(() => (image ? crop(image, view) : ""), [image, view]);

  useEffect(() => () => { if (image) URL.revokeObjectURL(image.src); }, [image]);

  async function choose(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    setError("");
    const next = new Image();
    next.src = URL.createObjectURL(file);
    try {
      await next.decode();
      setView(START);
      setImage(next);
    } catch {
      URL.revokeObjectURL(next.src);
      setImage(null);
      setError("That picture could not be read. Please choose a JPG or PNG photo.");
    }
  }

  function change(update: (current: View) => View) {
    if (image) setView((current) => fit(image, update(current)));
  }

  // One finger or the mouse moves the picture, two fingers pinch to zoom.
  function move(event: PointerEvent<HTMLDivElement>) {
    const before = pointers.current.get(event.pointerId);
    if (!before) return;
    const now = { x: event.clientX, y: event.clientY };
    const other = [...pointers.current].find(([id]) => id !== event.pointerId)?.[1];
    pointers.current.set(event.pointerId, now);
    if (other) {
      const ratio = Math.hypot(now.x - other.x, now.y - other.y) / (Math.hypot(before.x - other.x, before.y - other.y) || 1);
      change((v) => ({ ...v, zoom: v.zoom * ratio }));
    } else {
      const width = event.currentTarget.clientWidth;
      change((v) => ({ ...v, x: v.x + (now.x - before.x) / width, y: v.y + (now.y - before.y) / width }));
    }
  }

  function release(event: PointerEvent<HTMLDivElement>) {
    pointers.current.delete(event.pointerId);
  }

  function nudge(event: KeyboardEvent<HTMLDivElement>) {
    const steps: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
    const step = steps[event.key];
    if (!step) return;
    event.preventDefault();
    change((v) => ({ ...v, x: v.x + step[0] * 0.03, y: v.y + step[1] * 0.03 }));
  }

  const short = image ? Math.min(image.naturalWidth, image.naturalHeight) : 1;
  const wide = image ? (image.naturalWidth / short) * view.zoom : 1;
  const tall = image ? (image.naturalHeight / short) * view.zoom : 1;

  return (
    <form action={updateCoverPhoto} className="photo-editor">
      <p className="event-settings-help"><strong>Front page photo.</strong> It shows in a circle. Anyone with your invitation link can see it.</p>
      {image ? (
        <>
          <div
            className="photo-crop" tabIndex={0} role="group" aria-label="Photo position. Drag or use the arrow keys to move it."
            onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY }); }}
            onPointerMove={move} onPointerUp={release} onPointerCancel={release} onKeyDown={nudge}
          >
            <img src={image.src} alt="Front page photo preview" draggable={false}
              style={{ width: `${wide * 100}%`, height: `${tall * 100}%`, left: `${(0.5 - wide / 2 + view.x) * 100}%`, top: `${(0.5 - tall / 2 + view.y) * 100}%` }} />
          </div>
          <div className="photo-zoom">
            <button type="button" aria-label="Zoom out" onClick={() => change((v) => ({ ...v, zoom: v.zoom - 0.2 }))}>−</button>
            <input type="range" aria-label="Zoom" min={1} max={MAX_ZOOM} step={0.01} value={view.zoom}
              onChange={(e) => { const zoom = Number(e.target.value); change((v) => ({ ...v, zoom })); }} />
            <button type="button" aria-label="Zoom in" onClick={() => change((v) => ({ ...v, zoom: v.zoom + 0.2 }))}>+</button>
          </div>
          <p className="event-settings-help">Drag the photo to move it. Use the slider to zoom, then save.</p>
        </>
      ) : photo && <img className="photo-preview" src={photo} alt="Front page photo preview" />}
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
