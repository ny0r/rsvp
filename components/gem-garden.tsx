type GemShape = "diamond" | "hexagon" | "teardrop";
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
      {sparklePositions.map(([side, top], index) => (
        <svg
          key={index}
          className={`garden-sparkle sparkle-${index + 1}`}
          viewBox="0 0 24 24"
          style={{ top, [index % 2 === 0 ? "left" : "right"]: "1%", animationDelay: `-${(index * 1.37) % 12}s` }}
        >
          <path d="M12 1 14.8 9.2 23 12 14.8 14.8 12 23 9.2 14.8 1 12 9.2 9.2Z" />
        </svg>
      ))}
      {confetti.map((index) => (
        <span key={index} className="garden-confetti" data-tone={index % 4} style={{ top: `${(index * 17 + 6) % 96}%`, [index % 2 ? "right" : "left"]: "1%", animationDelay: `-${(index * 2.3) % 18}s` }} />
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
