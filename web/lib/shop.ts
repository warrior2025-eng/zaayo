// Display name for a shop: its real name if public, otherwise "Mystery Bakery" etc. (name hidden until booking).
type T = (k: string, p?: Record<string, string | number>) => string;

export function shopTitle(shop: { name: string | null; type: string }, t: T): string {
  return shop.name || t("mystery.title", { type: t(`shopType.${shop.type}`) });
}

export function shopArea(shop: { area_name: string | null }, t: T): string {
  return shop.area_name || t("mystery.nearby");
}
