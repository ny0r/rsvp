"use client";

import { type ReactNode, useEffect, useRef, useState } from "react";

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const pad = (n: number) => String(n).padStart(2, "0");

type FieldProps = { id: string; name: string; defaultValue: string };

// Shared trigger and popover. The hidden input keeps the form values unchanged.
function PickerShell({ id, name, value, text, children }: { id: string; name: string; value: string; text: string; children: (close: () => void) => ReactNode }) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const close = () => { setOpen(false); trigger.current?.focus(); };

  useEffect(() => {
    if (!open) return;
    const outside = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [open]);

  return (
    <div className="picker" ref={root} onKeyDown={(event) => { if (event.key === "Escape" && open) close(); }}>
      <input type="hidden" name={name} value={value} />
      <button ref={trigger} id={id} type="button" className="picker-trigger" aria-expanded={open} aria-describedby={`${id}-value`} onClick={() => setOpen(!open)}>
        <span id={`${id}-value`}>{text}</span>
      </button>
      {open && <div className="picker-popover" role="dialog" aria-labelledby={id}>{children(close)}</div>}
    </div>
  );
}

export function DatePicker({ id, name, defaultValue }: FieldProps) {
  const [value, setValue] = useState(defaultValue);
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Manila" }).format(new Date());
  const [view, setView] = useState((defaultValue || today).slice(0, 7));
  const [year, month] = view.split("-").map(Number);
  const offset = new Date(Date.UTC(year, month - 1, 1)).getUTCDay();
  const days = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const shift = (by: number) => setView(new Date(Date.UTC(year, month - 1 + by, 1)).toISOString().slice(0, 7));
  const text = value
    ? new Intl.DateTimeFormat("en-PH", { dateStyle: "long", timeZone: "UTC" }).format(new Date(value))
    : "Choose a date";

  return (
    <PickerShell id={id} name={name} value={value} text={text}>
      {(close) => {
        const pick = (next: string) => { setValue(next); setView((next || today).slice(0, 7)); close(); };
        return (
          <>
            <div className="picker-header">
              <button type="button" onClick={() => shift(-1)} aria-label="Previous month">‹</button>
              <strong aria-live="polite">{MONTHS[month - 1]} {year}</strong>
              <button type="button" onClick={() => shift(1)} aria-label="Next month">›</button>
            </div>
            <div className="picker-days">
              {["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"].map((day) => <span key={day}>{day}</span>)}
              {Array.from({ length: offset }, (_, i) => <i key={`blank-${i}`} />)}
              {Array.from({ length: days }, (_, i) => {
                const date = `${view}-${pad(i + 1)}`;
                return (
                  <button type="button" key={date} className={date === today ? "picker-today" : ""} aria-pressed={date === value} aria-label={`${MONTHS[month - 1]} ${i + 1}, ${year}`} onClick={() => pick(date)}>
                    {i + 1}
                  </button>
                );
              })}
            </div>
            <div className="picker-footer">
              <button type="button" onClick={() => pick("")}>Clear</button>
              <button type="button" onClick={() => pick(today)}>Today</button>
            </div>
          </>
        );
      }}
    </PickerShell>
  );
}

export function TimePicker({ id, name, defaultValue }: FieldProps) {
  const [value, setValue] = useState(defaultValue);
  const [hours, minutes] = (value || "18:00").split(":").map(Number);
  const hour = hours % 12 || 12;
  const period = hours < 12 ? "AM" : "PM";
  const set = (h: number, m: number, p: string) => setValue(`${pad((h % 12) + (p === "PM" ? 12 : 0))}:${pad(m)}`);
  const text = value ? `${hour}:${pad(minutes)} ${period}` : "Choose a time";

  const column = <T extends string | number>(label: string, options: T[], selected: T, choose: (option: T) => void) => (
    <div className="picker-column" role="group" aria-label={label}>
      {options.map((option) => (
        <button type="button" key={option} aria-pressed={Boolean(value) && option === selected} onClick={() => choose(option)}
          ref={(node) => { if (node && option === selected && node.parentElement && !node.parentElement.dataset.scrolled) { node.parentElement.scrollTop = node.offsetTop - node.parentElement.offsetTop; node.parentElement.dataset.scrolled = "1"; } }}>
          {typeof option === "number" ? pad(option) : option}
        </button>
      ))}
    </div>
  );

  return (
    <PickerShell id={id} name={name} value={value} text={text}>
      {(close) => (
        <>
          <div className="picker-time">
            {column("Hour", [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], hour, (h) => set(h, minutes, period))}
            {column("Minute", Array.from({ length: 60 }, (_, i) => i), minutes, (m) => set(hour, m, period))}
            {column("AM or PM", ["AM", "PM"], period, (p) => set(hour, minutes, p))}
          </div>
          <div className="picker-footer">
            <button type="button" onClick={() => { setValue(""); close(); }}>Clear</button>
            <button type="button" onClick={() => { setValue(`${pad(hours)}:${pad(minutes)}`); close(); }}>Done</button>
          </div>
        </>
      )}
    </PickerShell>
  );
}
