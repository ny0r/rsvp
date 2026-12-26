type GemLogoProps = {
  className?: string;
};

export function GemLogo({ className = "gem-logo" }: GemLogoProps) {
  return (
    <svg
      className={className}
      viewBox="0 0 40 40"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      focusable="false"
    >
      <text x="20" y="21" fontSize="32" textAnchor="middle" dominantBaseline="central">
        💎
      </text>
    </svg>
  );
}
