# Zaayo · *Kuch bhi zaaya nahi.*

A food-waste app for Indian bakeries, sweet shops, cafes and canteens (demo city: **Meerut**). Team **StackVolt**.

> **Demo data & mock payments.** All shops, NGOs, orders and numbers are **DEMO / SAMPLE** data, not real traction.
> Payment is a mock UPI screen (no money moves). Login uses a demo OTP.

## Live links

| | URL |
|---|---|
| Web app | https://www.zaayo.food (old: https://zaayo-web.vercel.app) |
| API | https://api.zaayo.food (`/health`, `/docs`) (old: https://zaayo-api.vercel.app) |
| GitHub | https://github.com/warrior2025-eng/zaayo |

## What Zaayo does

1. **Zaayo Bags.** Shops list tonight's unsold food as cheap "Zaayo Bags". The price drops on its own:
   the pickup window is split into 3 parts → **30% → 50% → 70% off**, never below the shop's minimum price.
2. **ZaayoSense.** Reads past sales and tells the shop how much **less** to make tomorrow, with a chart and
   **"Save ₹X every month"**.
3. **Auto-donate.** Unsold bags go to the nearest NGO when pickup ends. Food packed **more than 12 hours ago**
   only goes to **animal feed (gaushala)**.

## Languages

English (default), **Hinglish** and **Hindi**. Switch from the language menu in the navbar; the choice is remembered
(cookie + localStorage). All UI text lives in `web/messages/{en,hinglish,hi}.ts`. Voice listing always accepts Hindi speech.

## Features

- **Home** `/`: live stats (live bags, average discount, next price drop, bags left), Samosa Sensex ticker,
  **Ending soon** carousel, full-width OpenStreetMap with shop pins (popup: shop + prices; on phones a List/Map toggle),
  bag grid with sort (nearest / biggest discount / ending soon / lowest price), filters (All / Veg / Jain / Egg / Non-veg),
  a price-drop timeline and live countdown on every card, real distances from your location or the Meerut centre,
  a radius picker (5–100 km), skeleton cards while the server wakes up, **Try demo** (one-click demo shop / demo customer).
  Further down: **Impact so far** (totals from the database), **Biggest drops right now**, **Shops on Zaayo near you**,
  how it works, a for-shops banner, **Safe and trusted**, and an FAQ. With "My location" the area name comes from
  BigDataCloud's free reverse geocoding; if no bag is within the radius, the page shows the nearest one and a
  "Show bags there" button.
- **Booking** `/bag/[id]`: quantity → mock UPI ("Demo payment", the only mocked part) → big QR + order id.
- **My orders** `/orders`: QR for open orders, **cancel before pickup** (demo refund, bag goes back on sale),
  rating after pickup (feeds the Trust Score). Refreshes on its own when the shop verifies.
- **Shop sign-up** `/shop/register`: name, type, address, map location, FSSAI, food type, donation route (demo OTP 1234).
- **Shop dashboard** `/shop`: **Waste Ledger** (Barbadi ka Hisaab) for the last 30 days (wasted before Zaayo, recovered,
  donated, meals saved, CO₂ estimate), today's bags (cancel → demo refund) and orders.
- **QR verify** `/shop/verify`: **scan with the camera** or type/paste the code.
- **Voice listing** `/shop/new-bag`: mic in **Hindi or English** (Chrome/Edge), typed sentence, or a plain form.
- **ZaayoSense** `/shop/zaayo-sense`: uses the shop's own **sales history** (log today's sales at closing, or save an
  uploaded CSV); demo sample data until 7 days are logged. Festival toggle, chart, table, monthly saving.
- **Donations** `/shop/donations`: "Run closing now (demo)" + automatic donation when pickup ends.
- **Trust Score** = 70% average rating + 30% on-time pickups (0–100). New shops start at 80 with a "New" badge.
- **Reset demo data** (home page and dashboard): re-creates only the DEMO shops/NGOs with fresh pickup windows
  (daytime: around now, so prices drop live; at night: this evening 7 pm onwards). **Registered shops are kept.**

### Mystery Shop + Zaayo Point (the shop stays private, even after booking)

If a customer collects at the shop, they learn which shop sells cheap surplus and tell everyone, which hurts the
shop's full-price sales. So a Mystery Shop is **never** shown to the customer, before or after booking:

- A listing shows only the category ("Mystery Bakery"), area + distance (rounded to 0.5 km), an anonymous **shop code**
  (e.g. `Z-K7Q4`), Trust Score, "FSSAI verified", veg mark, packed time, price and pickup window. The map shows an
  approximate area circle. **The API itself** leaves out the name, address, FSSAI number and exact coordinates on every
  customer endpoint, including `/orders` and `/orders/{id}` after payment.
- **Pickup happens at a Zaayo Point:** a neutral partner spot in the shop's area (a chai stall, chemist or kiosk;
  `backend/app/points.py`). The shop drops a **sealed, plain Zaayo bag** there before the pickup window and taps
  *Dropped at the point*. The customer shows the QR at the point and the partner hands the bag over on the
  **Zaayo Point desk** (`/point`). The partner sees only the shop code, never the customer's QR code.
- **Delivery** is by a partner rider, so the customer never sees the shop either way. A failed batch slot that falls
  back to pickup goes to the Zaayo Point too.
- Accountability stays: ratings feed the Trust Score, and problems go to Zaayo support with the shop code.
- If no Zaayo Point is within 3 km of a mystery shop, pickup falls back to the shop counter and the shop is shown.
- Each shop has **"Show my shop name publicly"** on its dashboard (default off). Public shops are collected at the shop.
  In the demo, Demo Sharma Bakery and Demo Chai Point Cafe are public; the other four are Mystery Shops.
- Before a real launch: check with a food-safety lawyer how FSSAI bill rules (licence number on the bill) apply when
  the seller is hidden from the buyer. Zaayo keeps every shop's licence and can show it to an officer on request.

### Pickup or delivery

- **Pickup** is the default and free. **Delivery** is optional: the customer pays the full delivery fee as a separate
  line (*Bag price + Delivery fee = Total*). Zaayo's commission (15%, `ZAAYO_COMMISSION_RATE`, 15–20%) is on the bag
  price only, so it is identical for pickup and delivery.
- Zaayo has no riders: delivery goes through a **`DeliveryProvider`** interface (`backend/app/delivery.py`). The demo
  uses `DemoPartnerProvider`, which assigns a fake partner rider (Assigned → Picked up → Delivered).
- Fee = base + per km (`ZAAYO_DELIVERY_BASE_FEE`=20, `ZAAYO_DELIVERY_PER_KM`=8, max `ZAAYO_DELIVERY_MAX_KM`=8 km).
- **Feature flag per area** (`area.delivery_enabled`, off everywhere: Meerut pilot = pickup only). Switch an area on
  only once it does about 30–40 orders a day. When it is off, checkout shows "pickup only".
- **Demo:** a demo reset switches delivery on for **Garh Road** (hostel area) with its two batch slots, so a customer
  can pick delivery straight away: food cards there show a **Delivery** badge (`ZAAYO_DEMO_DELIVERY_ON=0` turns this off).
- **Hostel / PG batch slots:** fixed delivery times. A slot confirms at `ZAAYO_SLOT_MIN_ORDERS` (5) orders
  (*"3 of 5 orders joined, slot confirms at 5"*); riders are booked when it confirms. At the cut-off (1 hour before),
  an unfilled slot fails and each customer gets what they chose at booking: switch to pickup (fee refunded) or a full
  refund (demo).
- Shop dashboard → **Delivery pilot** panel (demo admin): turn delivery on for **Garh Road** (hostel area). This adds
  two slots: *Demo Boys Hostel, Block A* at 4 of 5 orders and *Demo Girls PG, Lane 3* at 2 of 5, with a
  **Run cut-off now** button.
- Database: new columns are added by a safe, additive migration on startup (`app/db.py`, `ALTER TABLE ... ADD
  COLUMN` with defaults; nothing is dropped). New tables: `area`, `deliveryslot`, `deliveryjob`, `zaayopoint`; new order columns `point_id`, `dropped_at`.

## Demo logins (or just use **Try demo** on the home page)

| Role | Phone | OTP |
|---|---|---|
| Shop (Demo Sharma Bakery) | `9000000001` | `1234` |
| Customer | `9000000002` | `1234` |
| Zaayo Point partner | `9100000001`–`9100000006` (one per area) | one click on `/point` |

## 2-minute judge demo

1. **Home:** Samosa Sensex ticker, **Jain** filter, tap a map pin or an area circle (Mystery Shops).
2. **Mystery Shop:** **Try demo → Demo customer.** Open a *Mystery Sweets* bag in Begum Bridge (no shop name) →
   **Book now** → mock UPI → the order page shows the **Zaayo Point** (name, map, directions, steps) and only the shop
   code. Then log in as shop `9000000011` → **Dropped at the point**, and open **Zaayo Point partners** (footer) → pick
   the Begum Bridge point → type the customer's QR code → **Hand over**. Open a Demo Sharma Bakery bag to show a public
   shop with its name.
3. **Log out → Try demo → Demo shop → Verify QR:** scan the QR with the camera (or paste the code) → *Picked up*.
   Show the **Show my shop name publicly** switch.
4. **Delivery:** on the dashboard's **Delivery pilot** panel, **Turn delivery on** (Garh Road). Log in as the customer,
   open **Book a bag in Garh Road** → **Delivery** → *Demo Boys Hostel, Block A* (4 of 5) → room number → **Book**:
   the slot confirms at 5 and a partner rider is assigned (*Bag price + Delivery fee = Total*). Tap **Next rider step**.
5. **Slot fails:** back on the panel, **Run cut-off now** for *Demo Girls PG* (2 of 5) → it fails; its orders switch to
   pickup or get a refund, as each customer chose.
6. **New bag:** tap the mic and say *"5 bags at 99 rupees until 9 pm, veg"* (English) or *"Aaj 5 bag 99 rupaye 9 baje tak"* (Hindi),
   or tap the example → check the draft → **Confirm and go live**.
7. **ZaayoSense** (*Save ₹X every month*), **Donations** (**Run closing now**), **Dashboard** (Waste Ledger). Switch the
   language to **Hindi** or **Hinglish** at any point. Press **Reset demo data** after the demo (delivery goes back off).

## Run locally (Windows)

Needs Python 3.11+, Node 18+ and Git.

```powershell
.\start.ps1
```

Starts the API (http://localhost:8000/docs) and the web app (http://localhost:3000) in two windows. The first run creates
the Python venv and runs `npm install`. No keys needed: without `DATABASE_URL` it uses local SQLite (`backend/zaayo.db`),
without `GEMINI_API_KEY` the voice parser uses rules.

Tests:

```powershell
cd backend; .\.venv\Scripts\python.exe -m pip install -r requirements-dev.txt; .\.venv\Scripts\python.exe -m pytest -q
cd ..\web; npm run build
```

## Deploy (Vercel: two projects from one repo)

| Vercel project | Folder | What |
|---|---|---|
| `zaayo-api` | `backend/` | FastAPI as a serverless function (`index.py`, `vercel.json` → region `iad1`) |
| `zaayo-web` | `web/` | Next.js 14 |

Both projects are linked with the Vercel CLI (not Git), so deploy with `vercel deploy --prod` inside each folder.
Database: Neon Postgres via Vercel Storage on `zaayo-api` (sets `DATABASE_URL`). Serverless has no background loop,
so expired bags are auto-donated on requests (at most once a minute); the closing button always works instantly.

### Environment variables (only `.env.example` files are in the repo)

| Project | Variable | Value |
|---|---|---|
| `zaayo-api` | `DATABASE_URL` | Neon Postgres (set by the Storage integration) |
| `zaayo-api` | `ALLOWED_ORIGINS` | optional extra origins; `https://www.zaayo.food`, `https://zaayo.food`, `https://zaayo-web.vercel.app` and `http://localhost:3000` are always allowed |
| `zaayo-api` | `GEMINI_API_KEY` | optional (Gemini voice parsing) |
| `zaayo-api` | `ZAAYO_COMMISSION_RATE`, `ZAAYO_DELIVERY_BASE_FEE`, `ZAAYO_DELIVERY_PER_KM`, `ZAAYO_DELIVERY_MAX_KM`, `ZAAYO_SLOT_MIN_ORDERS`, `ZAAYO_SLOT_CUTOFF_MINUTES` | optional business settings (defaults: 0.15, 20, 8, 8, 5, 60) |
| `zaayo-web` | `NEXT_PUBLIC_API_URL` | `https://api.zaayo.food` |

## Stack

- **backend/**: FastAPI, SQLModel, pandas, qrcode, httpx · Neon Postgres or SQLite · errors carry a `code` for translation
- **web/**: Next.js 14 (App Router, TypeScript), Tailwind, lucide-react, react-leaflet (OpenStreetMap), qrcode.react, recharts

## Before the pitch

- Open the site **5 minutes early**: the free serverless API and Neon database sleep when idle; the first load takes a few seconds.
- Press **Reset demo data** so every bag has a fresh pickup window.

## Food photo credits

Sample photos on bag cards and bag pages (bundled in `web/public/food/`), all from [Unsplash](https://unsplash.com)
under the Unsplash License (free to use, no permission needed). They are illustrations: a Zaayo Bag's contents vary.
A veg, Jain or egg bag never gets a non-veg photo.

| File | Photo | Photographer |
|---|---|---|
| `bakery-1.jpg` | [Artisan loaves on a rack](https://unsplash.com/photos/1l2qWh-W5AU) | Intrepid |
| `bakery-2.jpg` | [Breads in a basket](https://unsplash.com/photos/Emhz3miT6mo) | Mae Mu |
| `mithai-1.jpg` | [Indian sweets display](https://unsplash.com/photos/3zgia9k593w) | Sadia Alam |
| `mithai-2.jpg` | [Jalebi and fried sweets](https://unsplash.com/photos/NsFJOFvAt2I) | Shoeib Abolhassani |
| `cafe-1.jpg` | [Tea poured into clay cups](https://unsplash.com/photos/gXYwwTQ_tZw) | AJOY DAS |
| `cafe-2.jpg` | [Samosas on a tray](https://unsplash.com/photos/8T9AVksyt7s) | kabir cheema |
| `canteen-1.jpg` | [Vegetarian thali](https://unsplash.com/photos/KNWcoAjMY4Q) | Zoshua Colah |
| `canteen-2.jpg` | [Thali tray with dal and roti](https://unsplash.com/photos/9iDRF3gVngk) | Zoshua Colah |
| `biryani-1.jpg` | [Chicken biryani bowl](https://unsplash.com/photos/ysmeQt1dzcw) | Mario Raj |
