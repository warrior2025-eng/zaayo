export type ShopInfo = {
  id: number;
  name: string | null; // null for Mystery Shops before payment
  type: string;
  address: string | null;
  lat: number; // approximate (rounded) for Mystery Shops
  lng: number;
  fssai_no: string | null;
  fssai_verified: boolean;
  food_type: string;
  donate_route?: string;
  trust_score: number;
  trust_new: boolean;
  ratings_count: number;
  area_name: string | null;
  anonymous: boolean;
  approx: boolean;
  show_name?: boolean;
  code?: string; // anonymous shop code, e.g. Z-K7Q4
};

export type Bag = {
  id: number;
  title: string;
  food_type: string;
  original_value: number;
  min_price: number;
  qty_total: number;
  qty_left: number;
  status: string;
  pickup_start: string;
  pickup_end: string;
  packed_at: string;
  current_price: number;
  discount_pct: number;
  effective_off: number;
  window: number;
  at_min_price: boolean;
  next_drop_at: string | null;
  next_price: number | null;
  started: boolean;
  distance_km?: number;
  shop: ShopInfo;
  pickup_point?: ZaayoPoint | null; // Mystery Shop: collected here, never at the shop
  delivery?: boolean; // partner delivery is on in this shop's area
};

/** Neutral partner handover spot. Mystery shops drop sealed bags here, so the customer never learns the shop. */
export type ZaayoPoint = {
  id: number;
  name: string;
  address: string;
  lat: number;
  lng: number;
  hours: string;
  area_name: string | null;
  phone?: string; // only in the demo login list
};

/** Shop on an order: anonymous (name/address/location null) unless public or you are the shop. */
export type OrderShop = {
  id: number | null;
  name: string | null;
  address: string | null;
  fssai_no: string | null;
  lat: number | null;
  lng: number | null;
  type: string;
  code: string;
  area_name: string | null;
  trust_score: number;
  anonymous: boolean;
  fssai_verified: boolean;
};

export type Slot = {
  id: number;
  name: string;
  address: string;
  slot_at: string;
  cutoff_at: string;
  min_orders: number;
  joined: number;
  status: "open" | "confirmed" | "failed";
  fee?: number;
};

export type Rider = { provider: string; ref: string; name: string; phone: string; status: "assigned" | "picked_up" | "delivered"; updated_at: string };

export type Order = {
  id: number;
  bag_id: number;
  customer_phone: string;
  qty: number;
  amount: number;
  status: "paid" | "picked" | "refunded";
  status_label: string;
  qr_token: string;
  rating: number | null;
  on_time: boolean | null;
  created_at: string;
  picked_at: string | null;
  fulfilment: "pickup" | "delivery";
  bag_amount: number;
  delivery_fee: number;
  commission: number;
  delivery_address: string | null;
  slot_fallback: "pickup" | "refund" | null;
  slot: Slot | null;
  rider: Rider | null;
  bag?: { id: number; title: string; food_type: string; pickup_start: string; pickup_end: string; packed_at: string; status: string };
  shop?: OrderShop;
  point: ZaayoPoint | null;
  dropped_at: string | null;
  handover: "shop" | "point" | "delivery";
};

export type TickerItem = {
  bag_id: number;
  item: string;
  shop: string | null; // null = Mystery Shop
  shop_type: string;
  area_name: string | null;
  off: number;
  price: number;
  original: number;
  trend: "up" | "flat";
  next_drop_at: string | null;
};

export type FulfilmentQuote =
  | { delivery_available: false }
  | {
      delivery_available: true;
      area_name: string;
      distance_km: number;
      max_km: number;
      in_range: boolean;
      fee: number;
      base_fee: number;
      per_km: number;
      slots: Slot[];
    };
