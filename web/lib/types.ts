export type ShopInfo = {
  id: number;
  name: string;
  type: string;
  address: string;
  lat: number;
  lng: number;
  fssai_no: string;
  food_type: string;
  donate_route: string;
  trust_score: number;
  trust_new: boolean;
  ratings_count: number;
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
};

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
  bag?: { id: number; title: string; food_type: string; pickup_start: string; pickup_end: string; packed_at: string; status: string };
  shop?: { id: number; name: string; address: string; fssai_no: string };
};

export type TickerItem = {
  bag_id: number;
  item: string;
  shop: string;
  off: number;
  price: number;
  original: number;
  trend: "up" | "flat";
  next_drop_at: string | null;
};
