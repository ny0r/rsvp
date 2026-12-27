// Original flower drawings for the cover card, in the site's pink, blue and yellow.
type Kind = "bloom" | "daisy" | "sprig" | "stalk";
type Flower = { kind: Kind; color: string; x: number; y: number; size: number; turn?: number };

const pink = "#ee86b4";
const rose = "#f5a0c4";
const blue = "#7fb4e3";
const yellow = "#f2cf3c";
const leaf = "#8aa66a";

// x and y are percentages of the card, so the flowers stay around the edges at any size.
const flowers: Flower[] = [
  { kind: "daisy", color: rose, x: 7, y: 5, size: 34 },
  { kind: "stalk", color: blue, x: 23, y: 4, size: 46, turn: 68 },
  { kind: "bloom", color: yellow, x: 40, y: 3.5, size: 20 },
  { kind: "sprig", color: pink, x: 62, y: 4.5, size: 50, turn: 80 },
  { kind: "bloom", color: blue, x: 79, y: 3.5, size: 18 },
  { kind: "daisy", color: yellow, x: 93, y: 6, size: 36 },
  { kind: "sprig", color: blue, x: 6, y: 21, size: 48, turn: -10 },
  { kind: "bloom", color: pink, x: 94, y: 20, size: 22 },
  { kind: "bloom", color: yellow, x: 5, y: 36, size: 18 },
  { kind: "stalk", color: pink, x: 94, y: 36, size: 52, turn: 8 },
  { kind: "daisy", color: blue, x: 6, y: 52, size: 28 },
  { kind: "bloom", color: rose, x: 95, y: 53, size: 18 },
  { kind: "stalk", color: rose, x: 6, y: 68, size: 52, turn: -8 },
  { kind: "sprig", color: yellow, x: 94, y: 69, size: 48, turn: 12 },
  { kind: "bloom", color: blue, x: 6, y: 83, size: 20 },
  { kind: "daisy", color: pink, x: 93, y: 85, size: 32 },
  { kind: "daisy", color: yellow, x: 8, y: 95, size: 34 },
  { kind: "sprig", color: rose, x: 27, y: 96, size: 46, turn: -78 },
  { kind: "bloom", color: pink, x: 48, y: 97, size: 17 },
  { kind: "stalk", color: blue, x: 68, y: 96, size: 46, turn: 74 },
  { kind: "bloom", color: yellow, x: 90, y: 96, size: 22 }
];

const around = (count: number) => Array.from({ length: count }, (_, index) => (360 / count) * index);

function Drawing({ kind, color }: { kind: Kind; color: string }) {
  if (kind === "bloom") {
    return (
      <>
        {around(5).map((angle) => <circle key={angle} cx="20" cy="11" r="8" fill={color} transform={`rotate(${angle} 20 20)`} />)}
        <circle cx="20" cy="20" r="4.5" fill="#fff6c8" />
      </>
    );
  }
  if (kind === "daisy") {
    return (
      <>
        {around(10).map((angle) => <ellipse key={angle} cx="20" cy="9" rx="3.8" ry="9" fill={color} opacity=".85" transform={`rotate(${angle} 20 20)`} />)}
        <circle cx="20" cy="20" r="5" fill="#e9a83a" />
      </>
    );
  }
  const stem = <path d="M20 39Q17 24 21 5" fill="none" stroke={leaf} strokeWidth="1.3" strokeLinecap="round" />;
  if (kind === "stalk") {
    return (
      <>
        {stem}
        {[6, 11, 16, 21, 26].map((y, index) => (
          <ellipse key={y} cx={index % 2 ? 24 : 17} cy={y} rx="3" ry="4" fill={color} transform={`rotate(${index % 2 ? 35 : -35} ${index % 2 ? 24 : 17} ${y})`} />
        ))}
        <path d="M19 33q-7-1-9-8 8 0 9 8Z" fill={leaf} />
      </>
    );
  }
  return (
    <>
      {stem}
      <path d="M19 26 8 15M20 20 32 10M19 32 31 24" fill="none" stroke={leaf} strokeWidth="1" />
      {[[21, 5], [8, 15], [32, 10], [31, 24], [13, 10], [27, 16]].map(([x, y]) => <circle key={x + "-" + y} cx={x} cy={y} r="3.4" fill={color} />)}
    </>
  );
}

export function FlowerBorder() {
  return (
    <div className="flower-border" aria-hidden="true">
      {flowers.map((flower, index) => (
        <svg
          key={index}
          viewBox="0 0 40 40"
          width={flower.size}
          height={flower.size}
          style={{ left: flower.x + "%", top: flower.y + "%", transform: `translate(-50%,-50%) rotate(${flower.turn ?? 0}deg)` }}
        >
          <Drawing kind={flower.kind} color={flower.color} />
        </svg>
      ))}
    </div>
  );
}
