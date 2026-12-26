type GemLogoProps = {
  className?: string;
};

export function GemLogo({ className = "gem-logo" }: GemLogoProps) {
  return (
    <svg
      className={className}
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      focusable="false"
    >
      <path d="M8 13.5 13.7 6.5h12.6l5.7 7-12 20L8 13.5Z" fill="#B89AC8" />
      <path d="M8 13.5h24M13.7 6.5l6.3 27 6.3-27M8 13.5l12 20 12-20" stroke="#745C82" strokeWidth="1.35" strokeLinejoin="round" />
      <path d="m13.7 6.5 6.3 7 6.3-7" stroke="#EADCF0" strokeWidth="1.25" strokeLinejoin="round" />
      <path d="m8 13.5 5.7-7M32 13.5l-5.7-7" stroke="#EADCF0" strokeWidth="1.25" />
      <path d="m20 20 3.7-6.5H16.3L20 20Z" fill="#E8D8EF" opacity=".9" />
    </svg>
  );
}
