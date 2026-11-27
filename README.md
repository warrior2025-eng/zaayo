# Zaayo · *Kuch bhi zaaya nahi.*

A food-waste app for Indian bakeries, sweet shops, cafes and canteens (demo city: **Meerut**). Team **StackVolt**.

> **Demo data & mock payments.** All shops, NGOs, orders and numbers are **DEMO / SAMPLE** data, not real traction.
> Payment is a mock UPI screen (no money moves). Login uses a demo OTP.

## Live links

| | URL |
|---|---|
| Web app | https://zaayo-web.vercel.app |
| API | https://zaayo-api.vercel.app (`/health`, `/docs`) |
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

- **Home** `/`: Samosa Sensex ticker (live % off, refreshes every 30 s), filters (All / Veg / Jain / Egg / Non-veg),
  OpenStreetMap with shop pins (popup shows shop + prices), real distances from your location or Meerut centre,
  skeleton cards while the server wakes up, **Try demo** (one-click demo shop / demo customer).
- **Booking** `/bag/[id]`: quantity → mock UPI ("Demo payment") → big QR + order id. Stock goes down, sold out at 0.
- **My orders** `/orders`: QR for open orders, rating after pickup (feeds the Trust Score).
- **Shop dashboard** `/shop`: **Barbadi ka Hisaab** for the last 30 days (wasted before Zaayo, recovered, donated,
  meals saved, CO₂ estimate), today's bags (cancel → demo refund) and orders.
- **QR verify** `/shop/verify`, **voice listing** `/shop/new-bag` (Hindi mic + typed text + plain form),
  **ZaayoSense** `/shop/zaayo-sense` (sample data or CSV upload, festival toggle), **Donations** `/shop/donations`
  ("Run closing now (demo)").
- **Trust Score** = 70% average rating + 30% on-time pickups (0–100). New shops start at 80 with a "New" badge.
- **Reset demo data** (home page footer and dashboard): fresh bags around Meerut with realistic pickup windows
  (daytime: around now, so prices drop live; at night: this evening 7 pm onwards).

## Demo logins (or just use **Try demo** on the home page)

| Role | Phone | OTP |
|---|---|---|
| Shop (Demo Sharma Bakery) | `9000000001` | `1234` |
| Customer | `9000000002` | `1234` |

## 2-minute judge demo

1. **Home:** show the Samosa Sensex ticker, tap the **Jain** filter, tap a map pin.
2. **Try demo → Demo customer.** Open a bag → **Book now** → mock UPI → **QR + order id**.
3. **Log out → Try demo → Demo shop → Verify QR:** paste the code → *Picked up*.
4. **New bag:** tap the mic and say *"Aaj 5 bag 99 rupaye 9 baje tak"* (or tap the example) → check the draft → **Confirm and go live**.
5. **ZaayoSense:** **Use sample data** → *Save ₹X every month* + chart (try the festival toggle).
6. **Donations:** **Run closing now (demo)** → bags go to the NGO; the day-old bag already went to the gaushala (12-hour rule).
7. **Dashboard:** Barbadi ka Hisaab numbers. Switch the language to **हिन्दी** or **Hinglish** at any point.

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
| `zaayo-api` | `ALLOWED_ORIGINS` | `https://zaayo-web.vercel.app,http://localhost:3000` |
| `zaayo-api` | `GEMINI_API_KEY` | optional (Gemini voice parsing) |
| `zaayo-web` | `NEXT_PUBLIC_API_URL` | `https://zaayo-api.vercel.app` |

## Stack

- **backend/**: FastAPI, SQLModel, pandas, qrcode, httpx · Neon Postgres or SQLite · errors carry a `code` for translation
- **web/**: Next.js 14 (App Router, TypeScript), Tailwind, lucide-react, react-leaflet (OpenStreetMap), qrcode.react, recharts

## Before the pitch

- Open the site **5 minutes early**: the free serverless API and Neon database sleep when idle; the first load takes a few seconds.
- Press **Reset demo data** so every bag has a fresh pickup window.
