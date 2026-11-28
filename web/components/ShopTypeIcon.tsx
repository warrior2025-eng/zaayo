import { CakeSlice, ChefHat, Coffee, Croissant, UtensilsCrossed, type LucideIcon } from "lucide-react";

const ICONS: Record<string, LucideIcon> = {
  bakery: Croissant,
  mithai: CakeSlice,
  cafe: Coffee,
  canteen: UtensilsCrossed,
  caterer: ChefHat,
};

export default function ShopTypeIcon({ type, className = "h-5 w-5" }: { type: string; className?: string }) {
  const Icon = ICONS[type] || UtensilsCrossed;
  return <Icon className={className} aria-hidden />;
}
