"use client";
// OpenStreetMap (Leaflet). Ye file sirf browser me load hoti hai (page me dynamic import, ssr:false).
import "leaflet/dist/leaflet.css";
import Link from "next/link";
import { useEffect } from "react";
import { CircleMarker, MapContainer, Popup, TileLayer, Tooltip, useMap } from "react-leaflet";
import { FOOD_TYPES, rupee } from "@/lib/format";
import type { Bag } from "@/lib/types";

function Recenter({ lat, lng }: { lat: number; lng: number }) {
  const map = useMap();
  useEffect(() => {
    map.setView([lat, lng], map.getZoom());
  }, [lat, lng, map]);
  return null;
}

export default function BagMap({ bags, center, activeId }: { bags: Bag[]; center: { lat: number; lng: number }; activeId?: number | null }) {
  // Ek shop ke kai bags ho sakte hain -> shop ke hisaab se group
  const byShop = new Map<number, Bag[]>();
  bags.forEach((b) => byShop.set(b.shop.id, [...(byShop.get(b.shop.id) || []), b]));

  return (
    <MapContainer center={[center.lat, center.lng]} zoom={14} scrollWheelZoom={false} className="h-64 w-full rounded-2xl md:h-[420px]">
      <TileLayer attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
      <Recenter lat={center.lat} lng={center.lng} />
      {/* Aap yahan ho */}
      <CircleMarker center={[center.lat, center.lng]} radius={7} pathOptions={{ color: "#fff", weight: 3, fillColor: "#2563eb", fillOpacity: 1 }}>
        <Tooltip>Aap yahan ho</Tooltip>
      </CircleMarker>
      {Array.from(byShop.values()).map((list) => {
        const shop = list[0].shop;
        const active = list.some((b) => b.id === activeId);
        const color = FOOD_TYPES[list[0].food_type]?.color || "#16a34a";
        return (
          <CircleMarker
            key={shop.id}
            center={[shop.lat, shop.lng]}
            radius={active ? 14 : 10}
            pathOptions={{ color: "#fff", weight: 2, fillColor: active ? "#f97316" : color, fillOpacity: 0.95 }}
          >
            <Popup>
              <div className="text-sm">
                <p className="font-bold">{shop.name}</p>
                {list.map((b) => (
                  <p key={b.id}>
                    <Link href={`/bag/${b.id}`} className="text-green-700 underline">
                      {b.title}
                    </Link>{" "}
                    · {rupee(b.current_price)} ({b.effective_off}% off)
                  </p>
                ))}
              </div>
            </Popup>
          </CircleMarker>
        );
      })}
    </MapContainer>
  );
}
