"use client";
// OpenStreetMap via react-leaflet. Loaded only in the browser (dynamic import with ssr:false in the page).
// Public shops get brand-coloured pins. Mystery Shops get an approximate area circle (exact spot only after booking).
import "leaflet/dist/leaflet.css";
import L from "leaflet";
import Link from "next/link";
import { useEffect, useMemo } from "react";
import { Circle, CircleMarker, MapContainer, Marker, Popup, TileLayer, Tooltip, useMap } from "react-leaflet";
import { rupee } from "@/lib/format";
import { useI18n } from "@/lib/i18n";
import { shopArea, shopTitle } from "@/lib/shop";
import type { Bag } from "@/lib/types";

function pinIcon(color: string, label: string) {
  return L.divIcon({
    className: "zaayo-pin",
    html: `<svg width="34" height="44" viewBox="0 0 34 44" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <path d="M17 1.5C8.4 1.5 1.5 8.3 1.5 16.8 1.5 28.3 17 42.5 17 42.5S32.5 28.3 32.5 16.8C32.5 8.3 25.6 1.5 17 1.5Z" fill="${color}" stroke="#fff" stroke-width="2.5"/>
      <text x="17" y="21" text-anchor="middle" font-family="Inter,Arial,sans-serif" font-size="11" font-weight="700" fill="#fff">${label}</text>
    </svg>`,
    iconSize: [34, 44],
    iconAnchor: [17, 43],
    popupAnchor: [0, -38],
  });
}

function Recenter({ lat, lng }: { lat: number; lng: number }) {
  const map = useMap();
  useEffect(() => {
    map.setView([lat, lng], map.getZoom(), { animate: false });
  }, [lat, lng, map]);
  return null;
}

type Props = { bags: Bag[]; center: { lat: number; lng: number }; activeId?: number | null; onSelect?: (bagId: number) => void; className?: string };

export default function BagMap({ bags, center, activeId, onSelect, className = "h-72 md:h-[460px]" }: Props) {
  const { t } = useI18n();

  // One pin per shop (a shop can have several bags)
  const shops = useMemo(() => {
    const m = new Map<number, Bag[]>();
    bags.forEach((b) => m.set(b.shop.id, [...(m.get(b.shop.id) || []), b]));
    return Array.from(m.values());
  }, [bags]);

  return (
    <MapContainer center={[center.lat, center.lng]} zoom={14} scrollWheelZoom={false} className={`w-full rounded-2xl border border-stone-200 ${className}`}>
      <TileLayer attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
      <Recenter lat={center.lat} lng={center.lng} />
      <CircleMarker center={[center.lat, center.lng]} radius={7} pathOptions={{ color: "#fff", weight: 3, fillColor: "#2563eb", fillOpacity: 1 }}>
        <Tooltip>{t("map.you")}</Tooltip>
      </CircleMarker>
      {shops.map((list) => {
        const shop = list[0].shop;
        const active = list.some((b) => b.id === activeId);
        const cheapest = Math.min(...list.map((b) => b.current_price));
        const title = shopTitle(shop, t);
        const popup = (
            <Popup>
              <div className="min-w-[180px] text-sm">
                <p className="font-semibold text-stone-900">{title}</p>
                {shop.approx && (
                  <p className="text-xs text-stone-500">
                    {shopArea(shop, t)} · {t("mystery.approx")}
                  </p>
                )}
                <p className="text-xs text-stone-500">
                  {t("map.from", { price: rupee(cheapest) })} · {t("map.bags", { n: list.length })}
                </p>
                <ul className="mt-2 space-y-1">
                  {list.map((b) => (
                    <li key={b.id} className="flex items-center justify-between gap-3">
                      <Link href={`/bag/${b.id}`} className="truncate text-green-700 underline-offset-2 hover:underline">
                        {b.title}
                      </Link>
                      <span className="shrink-0 font-semibold">{rupee(b.current_price)}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </Popup>
        );
        // Mystery Shop: approximate area circle, no exact pin
        if (shop.approx) {
          return (
            <Circle
              key={shop.id}
              center={[shop.lat, shop.lng]}
              radius={450}
              pathOptions={{ color: active ? "#f97316" : "#16a34a", weight: 2, fillColor: active ? "#f97316" : "#16a34a", fillOpacity: 0.18 }}
              eventHandlers={{ click: () => onSelect?.(list[0].id) }}
            >
              {popup}
            </Circle>
          );
        }
        return (
          <Marker
            key={shop.id} // stable key: a new key would remount the marker and close its popup
            position={[shop.lat, shop.lng]}
            icon={pinIcon(active ? "#f97316" : "#16a34a", "₹")}
            zIndexOffset={active ? 1000 : 0}
            title={title}
            eventHandlers={{ click: () => onSelect?.(list[0].id) }}
          >
            {popup}
          </Marker>
        );
      })}
    </MapContainer>
  );
}
