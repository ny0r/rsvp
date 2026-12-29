type GemShape = "diamond" | "hexagon" | "teardrop";
// Scattered sparkles: [left %, top %, size in px]. Big ones sit at the top, on the yellow, and small ones fill the rest.
const sparkles = [
  [4,3,42],[17,9,30],[29,2,36],[43,11,28],[57,4,44],[70,12,32],[83,3,38],[94,10,46],
  [9,17,36],[23,23,28],[37,19,40],[64,21,36],[77,18,28],[89,25,42],[50,27,30],[2,28,32],
  [13,39,12],[31,35,9],[46,43,14],[68,37,10],[84,41,16],[96,48,11],[5,52,15],[24,49,10],
  [59,53,12],[75,57,9],[38,61,16],[90,63,13],[15,66,9],[52,69,11],[68,72,15],[3,76,12],
  [29,78,14],[81,79,10],[44,85,9],[95,84,16],[10,89,11],[61,90,13],[22,95,9],[74,94,12]
] as const;

function GemShapeArtwork({ shape }: { shape: GemShape }) {
  const paths: Record<GemShape, string> = {
    diamond: "M24 2 43 17 39 37 24 46 9 37 5 17Z",
    hexagon: "M14 3 34 3 45 24 34 45 14 45 3 24Z",
    teardrop: "M24 2 C30 11 43 23 40 34 C38 44 29 47 22 45 C10 42 5 31 10 21 C13 14 20 7 24 2Z"
  };
  return (
    <>
      <path className="gem-face" d={paths[shape]} />
      <path className="gem-facet" d="M24 3 24 45M5 17 24 24 43 17M9 37 24 24 39 37M14 3 24 24 34 3" />
      <path className="gem-glint" d="M14 7 24 4 34 7 24 19Z" />
    </>
  );
}

export function GemGarden() {
  return (
    <div className="gem-garden" aria-hidden="true">
      {sparkles.map(([left, top, size], index) => (
        <svg
          key={index}
          className={"garden-sparkle" + (size >= 28 ? " big-sparkle" : "")}
          viewBox="0 0 24 24"
          style={{ left: `${left}%`, top: `${top}%`, width: size, height: size, animationDelay: `-${(index * 1.37) % 12}s` }}
        >
          <path d="M12 1 14.8 9.2 23 12 14.8 14.8 12 23 9.2 14.8 1 12 9.2 9.2Z" />
        </svg>
      ))}
    </div>
  );
}


type CardGardenVariant = "details" | "countdown" | "rsvp";
export function CardGemGarden({ variant }: { variant: CardGardenVariant }) {
  const shapes: GemShape[] = ["diamond", "hexagon", "teardrop", "diamond"];
  const tones = ["lavender", "pink", "blue", "peach"] as const;
  return <div className={`card-garden card-garden-${variant}`} aria-hidden="true">
    {shapes.map((shape, index) => <svg key={index} className={`card-gem card-gem-${index + 1} gem-${tones[index]}`} viewBox="0 0 48 48"><GemShapeArtwork shape={shape} /></svg>)}
    {[0, 1, 2, 3].map((index) => <svg key={index} className={`card-sparkle card-sparkle-${index + 1}`} viewBox="0 0 24 24"><path d="M12 1 14.8 9.2 23 12 14.8 14.8 12 23 9.2 14.8 1 12 9.2 9.2Z" /></svg>)}
  </div>;
}
