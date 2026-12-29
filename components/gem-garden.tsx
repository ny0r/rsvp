type GemShape = "diamond" | "hexagon" | "teardrop";
// Scattered sparkles: [left %, top %, size in px]. Small, medium and large are mixed evenly.
const sparkles = [
  [4.6,3.9,9],[12.8,7.3,18],[23.8,8.2,9],[32.2,3.3,11],[45.0,2.0,18],[54.8,10.9,30],[62.8,11.3,26],
  [74.5,4.2,16],[79.1,1.3,30],[93.4,5.1,30],[8.2,22.1,9],[12.7,18.1,16],[26.5,24.4,26],[30.7,16.9,9],
  [41.9,19.1,9],[49.4,22.6,9],[60.6,24.3,16],[73.0,25.3,11],[79.3,16.5,26],[94.8,16.4,9],[1.4,35.2,11],
  [14.4,37.9,18],[27.6,33.8,18],[34.2,37.8,18],[43.0,37.2,30],[53.5,33.9,30],[64.8,28.7,30],[71.9,37.0,18],
  [81.3,31.0,16],[88.1,34.8,16],[4.3,53.1,9],[11.6,48.4,11],[24.8,52.3,11],[36.5,50.8,16],[46.5,51.7,26],
  [54.2,48.2,18],[62.8,47.8,9],[73.5,47.7,11],[79.5,44.3,11],[92.0,45.5,30],[7.1,59.4,30],[13.4,61.6,26],
  [22.8,58.0,18],[32.0,60.0,11],[45.2,56.3,9],[54.0,63.9,18],[60.2,58.6,16],[74.8,58.1,16],[84.5,59.2,26],
  [91.8,66.0,30],[3.0,79.9,26],[10.9,74.8,11],[26.4,72.6,16],[33.8,74.4,9],[44.7,71.9,18],[49.3,74.5,11],
  [63.9,72.2,9],[70.6,72.8,16],[85.0,70.8,18],[89.0,80.2,30],[7.6,90.9,16],[17.3,88.3,11],[25.1,90.5,26],
  [32.9,84.0,11],[40.6,92.2,11],[55.2,94.1,9],[60.7,86.3,26],[70.3,93.1,9],[79.6,86.7,26],[94.1,93.9,11]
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
          className="garden-sparkle"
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
