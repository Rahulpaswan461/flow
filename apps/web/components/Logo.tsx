/** The Flow mark: two connected steps. */
export function Logo({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 28 28" className={`size-7 ${className}`} aria-hidden>
      <defs>
        <linearGradient id="flow-logo-grad" x1="0" y1="0" x2="28" y2="28" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#4f46e5" />
          <stop offset="0.6" stopColor="#6d4aed" />
          <stop offset="1" stopColor="#8b5cf6" />
        </linearGradient>
      </defs>
      <rect width="28" height="28" rx="8" fill="url(#flow-logo-grad)" />
      <path d="M8.5 19 H13 Q17 19 17 15 V13 Q17 9 20.5 9" fill="none" strokeWidth="2.6" strokeLinecap="round" className="stroke-white/70" />
      <circle cx="8.5" cy="19" r="2.8" className="fill-white" />
      <circle cx="20" cy="9" r="3.2" className="fill-white" />
    </svg>
  );
}
