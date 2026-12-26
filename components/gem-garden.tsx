type GemShape = "diamond" | "hexagon" | "teardrop";
type Gem = { id: number; size: number; shape: GemShape; tone: string; top: string; side: "left" | "right"; offset: string; opacity: number; delay: string };

const gems: Gem[] = [
  { id: 1, size: 78, shape: "diamond", tone: "lavender", top: "3%", side: "left", offset: "2%", opacity: .56, delay: "-2s" },
  { id: 2, size: 58, shape: "hexagon", tone: "pink", top: "5%", side: "right", offset: "3%", opacity: .48, delay: "-8s" },
  { id: 3, size: 42, shape: "teardrop", tone: "blue", top: "10%", side: "left", offset: "7%", opacity: .52, delay: "-5s" },
  { id: 4, size: 86, shape: "hexagon", tone: "peach", top: "15%", side: "right", offset: "1%", opacity: .51, delay: "-11s" },
  { id: 5, size: 54, shape: "diamond", tone: "blue", top: "20%", side: "left", offset: "1%", opacity: .61, delay: "-7s" },
  { id: 6, size: 72, shape: "teardrop", tone: "pink", top: "24%", side: "right", offset: "6%", opacity: .55, delay: "-3s" },
  { id: 7, size: 38, shape: "hexagon", tone: "lavender", top: "30%", side: "left", offset: "8%", opacity: .48, delay: "-10s" },
  { id: 8, size: 64, shape: "diamond", tone: "peach", top: "34%", side: "right", offset: "1%", opacity: .58, delay: "-6s" },
  { id: 9, size: 88, shape: "hexagon", tone: "lavender", top: "40%", side: "left", offset: "1%", opacity: .53, delay: "-12s" },
  { id: 10, size: 46, shape: "teardrop", tone: "blue", top: "44%", side: "right", offset: "8%", opacity: .62, delay: "-4s" },
  { id: 11, size: 60, shape: "diamond", tone: "pink", top: "50%", side: "left", offset: "6%", opacity: .51, delay: "-9s" },
  { id: 12, size: 82, shape: "teardrop", tone: "peach", top: "54%", side: "right", offset: "1%", opacity: .57, delay: "-1s" },
  { id: 13, size: 36, shape: "diamond", tone: "blue", top: "60%", side: "left", offset: "1%", opacity: .48, delay: "-13s" },
  { id: 14, size: 68, shape: "hexagon", tone: "lavender", top: "64%", side: "right", offset: "5%", opacity: .60, delay: "-7.5s" },
  { id: 15, size: 52, shape: "teardrop", tone: "pink", top: "69%", side: "left", offset: "7%", opacity: .56, delay: "-4.5s" },
  { id: 16, size: 90, shape: "diamond", tone: "blue", top: "73%", side: "right", offset: "1%", opacity: .50, delay: "-10.5s" },
  { id: 17, size: 44, shape: "hexagon", tone: "peach", top: "79%", side: "left", offset: "1%", opacity: .63, delay: "-6.5s" },
  { id: 18, size: 74, shape: "teardrop", tone: "lavender", top: "82%", side: "right", offset: "7%", opacity: .55, delay: "-2.5s" },
  { id: 19, size: 56, shape: "diamond", tone: "pink", top: "88%", side: "left", offset: "5%", opacity: .49, delay: "-11.5s" },
  { id: 20, size: 84, shape: "hexagon", tone: "blue", top: "91%", side: "right", offset: "1%", opacity: .59, delay: "-5.5s" },
  { id: 21, size: 32, shape: "teardrop", tone: "peach", top: "96%", side: "left", offset: "1%", opacity: .52, delay: "-8.5s" },
  { id: 22, size: 48, shape: "diamond", tone: "lavender", top: "97%", side: "right", offset: "8%", opacity: .62, delay: "-3.5s" }
];

const sparklePositions = [
  ["2%","12%"],["7%","18%"],["3%","26%"],["9%","34%"],["2%","43%"],["8%","51%"],["3%","59%"],["10%","67%"],["2%","76%"],["7%","85%"],["3%","94%"],
  ["94%","10%"],["89%","17%"],["96%","23%"],["90%","31%"],["95%","39%"],["88%","47%"],["96%","55%"],["90%","63%"],["95%","72%"],["89%","80%"],["96%","89%"],["91%","96%"],
  ["17%","4%"],["83%","7%"],["15%","22%"],["84%","28%"],["18%","37%"],["82%","42%"],["16%","53%"],["85%","58%"],["19%","66%"],["81%","70%"],["16%","78%"],["84%","84%"],["20%","92%"],["80%","98%"],
  ["5%","14%"],["93%","19%"],["6%","48%"],["92%","52%"],["4%","76%"],["94%","88%"],["8%","30%"],["90%","62%"]
] as const;

const confetti = Array.from({ length: 18 }, (_, index) => index);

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
      {gems.map((gem) => (
        <svg
          key={gem.id}
          className={`garden-gem gem-${gem.tone}`}
          data-gem={gem.id}
          width={gem.size}
          height={gem.size}
          viewBox="0 0 48 48"
          style={{ top: gem.top, [gem.side]: gem.offset, opacity: gem.opacity, animationDelay: gem.delay }}
        >
          <GemShapeArtwork shape={gem.shape} />
        </svg>
      ))}
      {sparklePositions.map(([side, top], index) => (
        <svg
          key={index}
          className={`garden-sparkle sparkle-${index + 1}`}
          viewBox="0 0 24 24"
          style={{ top, [index % 2 === 0 ? "left" : "right"]: side, animationDelay: `-${(index * 1.37) % 12}s` }}
        >
          <path d="M12 1 14.8 9.2 23 12 14.8 14.8 12 23 9.2 14.8 1 12 9.2 9.2Z" />
        </svg>
      ))}
      {confetti.map((index) => (
        <span key={index} className="garden-confetti" data-tone={index % 4} style={{ top: `${(index * 17 + 6) % 96}%`, [index % 2 ? "right" : "left"]: `${(index * 13 + 3) % 13}%`, animationDelay: `-${(index * 2.3) % 18}s` }} />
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
