// Flat food illustrations (our own SVG art, no photos or licences): one dish per shop type.
// viewBox 160 x 120; drawn to sit on the right side of a FoodBanner.
type Props = { type: string; className?: string };

function Shadow() {
  return <ellipse cx="82" cy="110" rx="66" ry="8" fill="#000" opacity=".18" />;
}

/** Bread loaf + croissant */
function Bakery() {
  return (
    <g>
      <Shadow />
      <path d="M14 104 Q12 58 64 54 Q116 58 114 104 Z" fill="#9a4f16" />
      <path d="M20 100 Q20 64 64 61 Q108 64 108 100 Z" fill="#d1873a" />
      <path d="M30 78 Q40 66 64 64 Q86 66 96 74" stroke="#f3c27a" strokeWidth="5" fill="none" strokeLinecap="round" opacity=".7" />
      <path d="M38 84 l12 -14 M58 82 l12 -14 M78 84 l12 -14" stroke="#8a4211" strokeWidth="4.5" strokeLinecap="round" />
      <g transform="translate(92 66) rotate(-12)">
        <path d="M2 30 Q-4 14 10 8 L18 30 Z" fill="#c77a2a" />
        <path d="M14 30 L10 6 Q24 -2 34 6 L30 30 Z" fill="#e8a64c" />
        <path d="M28 30 L32 6 Q48 8 50 22 L42 32 Z" fill="#d68f3a" />
        <path d="M40 32 L48 20 Q60 26 58 38 Z" fill="#c07325" />
        <path d="M14 14 Q22 10 30 12" stroke="#f8d79a" strokeWidth="2.5" fill="none" strokeLinecap="round" />
      </g>
      <circle cx="44" cy="70" r="1.6" fill="#fde7b5" />
      <circle cx="70" cy="68" r="1.6" fill="#fde7b5" />
      <circle cx="86" cy="76" r="1.6" fill="#fde7b5" />
    </g>
  );
}

/** Plate of laddoo, barfi and jalebi */
function Mithai() {
  return (
    <g>
      <Shadow />
      <ellipse cx="80" cy="96" rx="70" ry="18" fill="#cbd5e1" />
      <ellipse cx="80" cy="93" rx="62" ry="14" fill="#f1f5f9" />
      {[
        [50, 78],
        [72, 80],
        [61, 64],
      ].map(([x, y], i) => (
        <g key={i}>
          <circle cx={x} cy={y} r="13" fill="#f59e0b" />
          <circle cx={x - 4} cy={y - 5} r="4" fill="#fcd34d" opacity=".8" />
          {[0, 1, 2, 3, 4].map((k) => (
            <circle key={k} cx={x - 7 + ((k * 7) % 15)} cy={y - 2 + ((k * 5) % 9)} r="1.3" fill="#b45309" />
          ))}
        </g>
      ))}
      <g transform="translate(96 70)">
        <path d="M0 14 L16 0 L32 14 L16 28 Z" fill="#fafaf9" stroke="#d6d3d1" strokeWidth="1.5" />
        <path d="M6 14 L16 5 L26 14" stroke="#e7e5e4" strokeWidth="2" fill="none" />
        <circle cx="16" cy="14" r="2.5" fill="#84cc16" />
      </g>
      <path
        d="M120 84 m-11 0 a11 11 0 1 0 22 0 a7.5 7.5 0 1 0 -15 0 a4 4 0 1 0 8 0"
        stroke="#ea580c"
        strokeWidth="5"
        fill="none"
        strokeLinecap="round"
      />
      <path d="M120 84 m-11 0 a11 11 0 1 0 22 0" stroke="#fdba74" strokeWidth="1.5" fill="none" opacity=".8" />
    </g>
  );
}

/** Kulhad chai with steam + samosas */
function Cafe() {
  return (
    <g>
      <Shadow />
      <path d="M86 26 q-6 -8 0 -16 M98 28 q-6 -8 0 -16 M110 26 q-6 -8 0 -16" stroke="#fff" strokeWidth="3" fill="none" strokeLinecap="round" opacity=".85" />
      <path d="M78 40 L122 40 L114 104 L86 104 Z" fill="#b45309" />
      <path d="M82 52 L118 52" stroke="#92400e" strokeWidth="3" />
      <ellipse cx="100" cy="40" rx="22" ry="6" fill="#c08457" />
      <ellipse cx="100" cy="40" rx="18" ry="4" fill="#e2b07a" />
      <path d="M88 62 Q92 84 90 98" stroke="#d97706" strokeWidth="3" fill="none" opacity=".6" />
      {[
        [14, 104, 0],
        [44, 106, 8],
      ].map(([x, y, r], i) => (
        <g key={i} transform={`translate(${x} ${y}) rotate(${r})`}>
          <path d="M0 0 L20 -36 L40 0 Z" fill="#c2410c" />
          <path d="M5 -3 L20 -30 L35 -3 Z" fill="#f59e0b" />
          <path d="M10 -6 L20 -24 M20 -6 L26 -16" stroke="#fcd34d" strokeWidth="2" strokeLinecap="round" />
        </g>
      ))}
    </g>
  );
}

/** Steel thali: katoris, rice, rotis */
function Canteen() {
  return (
    <g>
      <Shadow />
      <ellipse cx="82" cy="78" rx="72" ry="38" fill="#94a3b8" />
      <ellipse cx="82" cy="75" rx="66" ry="33" fill="#e2e8f0" />
      <ellipse cx="82" cy="75" rx="56" ry="26" fill="#f1f5f9" />
      {[
        [48, 62, "#facc15", "#ca8a04"],
        [80, 56, "#65a30d", "#3f6212"],
        [112, 62, "#fafaf9", "#d6d3d1"],
      ].map(([x, y, fill, rim], i) => (
        <g key={i}>
          <ellipse cx={x as number} cy={y as number} rx="15" ry="8" fill="#cbd5e1" />
          <ellipse cx={x as number} cy={(y as number) - 1} rx="12" ry="6" fill={fill as string} stroke={rim as string} strokeWidth="1" />
        </g>
      ))}
      <ellipse cx="70" cy="88" rx="17" ry="9" fill="#fefce8" />
      <circle cx="64" cy="86" r="1.5" fill="#fde68a" />
      <circle cx="74" cy="90" r="1.5" fill="#fde68a" />
      <ellipse cx="108" cy="88" rx="16" ry="9" fill="#e7b76a" />
      <ellipse cx="104" cy="85" rx="16" ry="9" fill="#f0c987" />
      <circle cx="100" cy="84" r="1.8" fill="#b7791f" />
      <circle cx="110" cy="87" r="1.5" fill="#b7791f" />
      <circle cx="80" cy="56" r="1.6" fill="#ecfccb" />
    </g>
  );
}

/** Biryani handi with steam */
function Caterer() {
  return (
    <g>
      <Shadow />
      <path d="M66 22 q-6 -8 0 -16 M80 20 q-6 -8 0 -16 M94 22 q-6 -8 0 -16" stroke="#fff" strokeWidth="3" fill="none" strokeLinecap="round" opacity=".85" />
      <path d="M28 58 Q24 108 80 108 Q136 108 132 58 Z" fill="#7c2d12" />
      <path d="M34 66 Q36 98 80 100" stroke="#9a3412" strokeWidth="4" fill="none" opacity=".8" />
      <ellipse cx="80" cy="58" rx="54" ry="10" fill="#9a3412" />
      <path d="M32 56 Q50 28 80 30 Q110 28 128 56 Z" fill="#fef3c7" />
      <path d="M46 48 q8 -6 14 0 M66 40 q8 -6 14 0 M90 44 q8 -6 14 0 M104 52 q6 -4 10 0" stroke="#f59e0b" strokeWidth="3" fill="none" strokeLinecap="round" />
      <path d="M56 54 q6 -4 12 0 M80 50 q6 -4 12 0" stroke="#fb923c" strokeWidth="2.5" fill="none" strokeLinecap="round" />
      <path d="M70 36 q4 -8 10 -4 q-2 8 -10 4 Z M94 40 q4 -8 10 -4 q-2 8 -10 4 Z" fill="#16a34a" />
      <ellipse cx="80" cy="58" rx="54" ry="10" fill="none" stroke="#c2410c" strokeWidth="3" />
      <path d="M22 62 q-10 4 -4 12 M138 62 q10 4 4 12" stroke="#7c2d12" strokeWidth="5" fill="none" strokeLinecap="round" />
    </g>
  );
}

const ART: Record<string, () => JSX.Element> = { bakery: Bakery, mithai: Mithai, cafe: Cafe, canteen: Canteen, caterer: Caterer };

export default function FoodArt({ type, className }: Props) {
  const Art = ART[type] || Canteen;
  return (
    <svg viewBox="0 0 160 120" className={className} aria-hidden style={{ filter: "drop-shadow(0 6px 10px rgba(0,0,0,0.25))" }}>
      <Art />
    </svg>
  );
}
