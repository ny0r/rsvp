// One icon set: same 24px grid, stroke width and rounded ends everywhere.
const paths = {
  calendar: "M7 5.5h10a3 3 0 0 1 3 3V17a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3V8.5a3 3 0 0 1 3-3zM4 10.5h16M8.5 3.5v4M15.5 3.5v4M12 17l-2.3-2.2a1.5 1.5 0 0 1 2.3-1.9 1.5 1.5 0 0 1 2.3 1.9z",
  clock: "M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17zM12 7.5V12l3 2.5",
  venue: "M12 3.5c-4.5 0-8 3.5-8 8V20h16v-8.5c0-4.5-3.5-8-8-8zM9 20v-6a3 3 0 0 1 6 0v6",
  pin: "M12 3a7 7 0 0 1 7 7c0 4.5-7 11-7 11s-7-6.500-7-11a7 7 0 0 1 7-7zM10 13.500v-7h2.500a2.200 2.200 0 0 1 0 4.400H10",
  palette: "M12 3.5a8.5 8.5 0 1 0 0 17c1.5 0 2-1 1.5-2s0-2.5 1.500-2.500h2.500c2 0 3-1.500 3-3.500 0-5-4-9-8.500-9zM7.500 11h.01M10 7.500h.01M14.500 7.500h.01",
  heart: "M12 19.5 5.2 12.8a4.4 4.4 0 0 1 6.2-6.2l.6.6.6-.6a4.4 4.4 0 0 1 6.2 6.2z",
  search: "M10.5 4.5a6 6 0 1 0 0 12 6 6 0 0 0 0-12zM15 15l4.5 4.5",
  female: "M12 3a5.500 5.500 0 1 0 0 11 5.500 5.500 0 0 0 0-11zM12 14v7M8.500 17.500h7",
  male: "M10 9a5.500 5.500 0 1 0 0 11 5.500 5.500 0 0 0 0-11zM14 10.500 20 4.500M14.500 4H20v5.500",
  shirt: "M9 3v4l1.500 4L5 20c4 1.500 10 1.500 14 0l-5.500-9L15 7V3M9 7c1 1 2 1 3 0 1 1 2 1 3 0M10.500 11h3",
  gift: "M5 9h14a1 1 0 0 1 1 1v2H4v-2a1 1 0 0 1 1-1zM6 12v6a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2v-6M12 9v11M12 9C7 9 7 3.500 9.500 4S12 9 12 9zm0 0c5 0 5-5.500 2.500-5S12 9 12 9z",
  phone: "M12 4c5 0 8.500 3 8.500 7s-3.500 7-8.500 7c-1 0-2-.1-2.800-.4L5 20l1-3.800C4.500 14.900 3.500 13 3.500 11c0-4 3.500-7 8.500-7zM8.500 11h.01M12 11h.01M15.500 11h.01",
  left: "M19 12H5M11 6l-6 6 6 6",
  right: "M5 12h14M13 6l6 6-6 6"
};

export type IconName = keyof typeof paths;

export function Icon({ name }: { name: IconName }) {
  return (
    <svg className="icon" viewBox="0 0 24 24" fill="currentColor" fillOpacity="0.14" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <path d={paths[name]} />
    </svg>
  );
}
