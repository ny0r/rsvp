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
      <path d="M4 16 11 8h18l7 8-16 16Z" fill="#2F8CE8" />
      <path d="M11 8h9l-6 8H4Z" fill="#35A8F0" />
      <path d="M20 8h9l7 8H26Z" fill="#22C3F3" />
      <path d="M20 8l6 8H14Z" fill="#7DDCFA" />
      <path d="M4 16h10l6 16Z" fill="#2670CF" />
      <path d="M14 16h12l-6 16Z" fill="#63B4F6" />
    </svg>
  );
}
