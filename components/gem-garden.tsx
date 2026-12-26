const gems = [
  { className: "garden-gem garden-gem-one", size: 42 },
  { className: "garden-gem garden-gem-two", size: 28 },
  { className: "garden-gem garden-gem-three", size: 54 },
  { className: "garden-gem garden-gem-four", size: 34 },
  { className: "garden-gem garden-gem-five", size: 24 },
  { className: "garden-gem garden-gem-six", size: 46 }
];

const sparkles = [
  "garden-sparkle garden-sparkle-one",
  "garden-sparkle garden-sparkle-two",
  "garden-sparkle garden-sparkle-three",
  "garden-sparkle garden-sparkle-four",
  "garden-sparkle garden-sparkle-five",
  "garden-sparkle garden-sparkle-six",
  "garden-sparkle garden-sparkle-seven",
  "garden-sparkle garden-sparkle-eight"
];

const confetti = [
  "garden-confetti garden-confetti-one",
  "garden-confetti garden-confetti-two",
  "garden-confetti garden-confetti-three",
  "garden-confetti garden-confetti-four",
  "garden-confetti garden-confetti-five",
  "garden-confetti garden-confetti-six",
  "garden-confetti garden-confetti-seven",
  "garden-confetti garden-confetti-eight"
];

export function GemGarden() {
  return (
    <div className="gem-garden" aria-hidden="true">
      {gems.map((gem) => (
        <svg key={gem.className} className={gem.className} width={gem.size} height={gem.size} viewBox="0 0 48 48" fill="none">
          <path d="M24 3 40 13 44 29 24 45 4 29 8 13 24 3Z" fill="currentColor" fillOpacity=".13" stroke="currentColor" strokeOpacity=".34" strokeWidth="1.1" />
          <path d="m8 13 16 3 16-3M4 29l20-13 20 13M24 16v29M8 13l16 32 16-32" stroke="currentColor" strokeOpacity=".3" strokeWidth=".85" />
          <path d="m24 3 16 10-16 3L8 13 24 3Z" fill="white" fillOpacity=".2" />
        </svg>
      ))}
      {sparkles.map((className) => (
        <svg key={className} className={className} viewBox="0 0 24 24" fill="none">
          <path d="M12 1.5 14.7 9.3 22.5 12 14.7 14.7 12 22.5 9.3 14.7 1.5 12 9.3 9.3 12 1.5Z" fill="currentColor" fillOpacity=".65" />
        </svg>
      ))}
      {confetti.map((className, index) => (
        <span key={className} className={className} data-tone={index % 4} />
      ))}
    </div>
  );
}
