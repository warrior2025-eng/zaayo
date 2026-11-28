// Colourful food header for bag cards: a gradient per shop type with a scattered pattern of food icons.
// Text never sits on the busy part: a dark fade at the bottom and solid pills keep it readable.
import FoodArt from "./FoodArt";
import {
  CakeSlice,
  Candy,
  ChefHat,
  Coffee,
  Cookie,
  CookingPot,
  Croissant,
  CupSoda,
  Dessert,
  Donut,
  Drumstick,
  EggFried,
  Flame,
  IceCreamCone,
  Lollipop,
  Milk,
  Popcorn,
  Salad,
  Sandwich,
  Soup,
  UtensilsCrossed,
  Wheat,
  type LucideIcon,
} from "lucide-react";

type Theme = { bg: string; icons: LucideIcon[]; hero: LucideIcon };

const THEMES: Record<string, Theme> = {
  bakery: { bg: "from-amber-300 via-orange-400 to-amber-600", icons: [Croissant, Wheat, Cookie, Sandwich, Donut], hero: Croissant },
  mithai: { bg: "from-pink-400 via-rose-400 to-orange-400", icons: [CakeSlice, Candy, Lollipop, Dessert, Milk], hero: CakeSlice },
  cafe: { bg: "from-amber-700 via-orange-800 to-stone-800", icons: [Coffee, CupSoda, Cookie, Sandwich, Croissant], hero: Coffee },
  canteen: { bg: "from-emerald-400 via-green-500 to-teal-600", icons: [UtensilsCrossed, Soup, Salad, EggFried, Sandwich], hero: Soup },
  caterer: { bg: "from-red-400 via-orange-500 to-amber-500", icons: [CookingPot, Drumstick, Flame, Soup, ChefHat], hero: CookingPot },
};
const FALLBACK: Theme = { bg: "from-lime-400 via-green-500 to-emerald-600", icons: [Popcorn, IceCreamCone, Salad, Soup, Cookie], hero: UtensilsCrossed };

/** Small deterministic random, so a card looks the same on server and client (no hydration mismatch). */
function rng(seed: number) {
  let s = seed % 2147483647 || 1;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

export default function FoodBanner({
  type,
  seed,
  className = "h-28",
  children,
}: {
  type: string;
  seed: number;
  className?: string;
  children?: React.ReactNode;
}) {
  const theme = THEMES[type] || FALLBACK;
  const r = rng(seed * 97 + type.length);
  // 3 rows x 6 columns of icons, jittered and rotated
  const marks = Array.from({ length: 18 }, (_, i) => {
    const Icon = theme.icons[Math.floor(r() * theme.icons.length)];
    const col = i % 6;
    const row = Math.floor(i / 6);
    return {
      Icon,
      left: col * 17 + r() * 8 - 2,
      top: row * 34 + r() * 14 - 6,
      rot: Math.round(r() * 60 - 30),
      size: 16 + Math.round(r() * 10),
    };
  });
  return (
    <div className={`relative overflow-hidden bg-gradient-to-br ${theme.bg} ${className}`} data-testid="food-banner">
      <div aria-hidden className="pointer-events-none absolute inset-0">
        {marks.map((m, i) => (
          <m.Icon
            key={i}
            className="absolute text-white/25"
            style={{ left: `${m.left}%`, top: `${m.top}%`, width: m.size, height: m.size, transform: `rotate(${m.rot}deg)` }}
            strokeWidth={1.75}
          />
        ))}
        {/* soft light + a warm glow behind the dish */}
        <div className="absolute inset-0 bg-gradient-to-br from-white/20 via-transparent to-transparent" />
        <div className="absolute -right-6 top-1/2 h-40 w-40 -translate-y-1/2 rounded-full bg-white/25 blur-2xl" />
        <FoodArt type={type} className="absolute bottom-0 right-1 h-[92%] max-w-[58%]" />
        {/* text sits on the left: dark fade from the left and the bottom keeps white text readable */}
        {children ? (
          <>
            <div className="absolute inset-y-0 left-0 w-2/3 bg-gradient-to-r from-black/60 via-black/25 to-transparent" />
            <div
              className="absolute bottom-0 left-0 h-3/5 w-3/4 bg-gradient-to-t from-black/45 to-transparent"
              style={{ maskImage: "linear-gradient(to right, black 40%, transparent)", WebkitMaskImage: "linear-gradient(to right, black 40%, transparent)" }}
            />
          </>
        ) : (
          <div className="absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-black/15 to-transparent" />
        )}
      </div>
      {children && <div className="relative h-full">{children}</div>}
    </div>
  );
}
