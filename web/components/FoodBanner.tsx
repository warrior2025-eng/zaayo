// Food header for bag cards and the bag page: a real food photo (free Unsplash photos, bundled in /public/food).
// A veg bag never gets a non-veg photo. Text sits on a dark fade or on solid pills, so it stays readable.
import Image from "next/image";

// Gradient shown under the photo while it loads (and if a photo is missing)
const BG: Record<string, string> = {
  bakery: "from-amber-300 via-orange-400 to-amber-600",
  mithai: "from-pink-400 via-rose-400 to-orange-400",
  cafe: "from-amber-700 via-orange-800 to-stone-800",
  canteen: "from-emerald-400 via-green-500 to-teal-600",
  caterer: "from-red-400 via-orange-500 to-amber-500",
};

const PHOTOS = {
  bakery: ["bakery-1", "bakery-2"],
  mithai: ["mithai-1", "mithai-2"],
  cafe: ["cafe-1", "cafe-2"], // kulhad chai, samosa
  thali: ["canteen-1", "canteen-2"], // veg thali
  biryani: ["biryani-1"], // chicken biryani: non-veg bags only
};

/** Pick a photo for a bag: by shop type, but never a non-veg dish for a veg / Jain / egg bag. */
export function photoFor(type: string, foodType: string, seed: number): string {
  const nonveg = foodType === "nonveg";
  let list: string[];
  if (type === "bakery") list = PHOTOS.bakery;
  else if (type === "mithai") list = PHOTOS.mithai;
  else if (type === "cafe") list = PHOTOS.cafe;
  else list = nonveg ? PHOTOS.biryani : PHOTOS.thali; // canteen, caterer, anything else
  return `/food/${list[Math.abs(seed) % list.length]}.jpg`;
}

export default function FoodBanner({
  type,
  foodType,
  seed,
  className = "h-28",
  sizes = "(max-width: 640px) 100vw, 400px",
  priority = false,
  children,
}: {
  type: string;
  foodType: string;
  seed: number;
  className?: string;
  sizes?: string;
  priority?: boolean;
  children?: React.ReactNode;
}) {
  return (
    <div className={`relative overflow-hidden bg-gradient-to-br ${BG[type] || BG.canteen} ${className}`} data-testid="food-banner">
      <Image src={photoFor(type, foodType, seed)} alt="" fill sizes={sizes} priority={priority} className="object-cover" />
      <div aria-hidden className="pointer-events-none absolute inset-0">
        {children ? (
          // text on the left and bottom: a dark fade keeps white text readable on any photo
          <>
            <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/25 to-black/10" />
            <div className="absolute inset-y-0 left-0 w-2/3 bg-gradient-to-r from-black/45 to-transparent" />
          </>
        ) : (
          <div className="absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-black/20 to-transparent" />
        )}
      </div>
      {children && <div className="relative h-full">{children}</div>}
    </div>
  );
}
