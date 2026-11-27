// Zaayo wordmark: a green bag-shaped mark with a "Z", plus the name. No dots, no decoration.
export function LogoMark({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden className="shrink-0">
      <rect width="32" height="32" rx="9" fill="#16a34a" />
      {/* bag handle */}
      <path d="M12 10V9a4 4 0 0 1 8 0v1" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" />
      {/* Z */}
      <path d="M10.5 14h11l-11 9h11" fill="none" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export default function Logo({ size = 28 }: { size?: number }) {
  return (
    <span className="inline-flex items-center gap-2">
      <LogoMark size={size} />
      <span className="text-[1.35rem] font-bold leading-none tracking-tight text-stone-900">Zaayo</span>
    </span>
  );
}
