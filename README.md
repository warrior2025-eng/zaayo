# Zaayo · *Kuch bhi zaaya nahi.*

Indian bakeries, mithai shops, cafes aur canteens ke liye food-waste app (demo city: **Meerut**).
Team **StackVolt**.

> ⚠️ **Demo data & mock payments.** Saari shops, NGOs, orders aur numbers **DEMO / SAMPLE** hain.
> Ye asli traction nahi hai. Payment ek mock UPI screen hai, koi paisa nahi katta. Login demo OTP se hota hai.

## Live links

| | URL |
|---|---|
| 🌐 Web app (Vercel) | https://zaayo-web.vercel.app |
| ⚙️ API (Vercel serverless) | https://zaayo-api.vercel.app (`/health`, `/docs`) |
| 💻 GitHub | https://github.com/warrior2025-eng/zaayo |

## Zaayo kya karta hai?

1. **Zaayo Bags:** shop raat ka bacha khana sasta "Zaayo Bag" bana ke daalti hai. Price apne aap girta hai:
   pickup window ke 3 hisse → **30% → 50% → 70% off**, kabhi `min_price` se neeche nahi.
2. **ZaayoSense:** pichhli bikri dekh ke batata hai *kal kitna KAM banana hai*. Har item ka recommendation, chart, aur
   **"Har mahine ₹X bachao"**.
3. **Auto-Donate:** closing ke baad bache bags apne aap sabse paas wale NGO ko chale jaate hain. **12 ghante se purana** khana
   sirf **animal feed (gaushala)** me jaata hai (food safety).

## Features

- **Customer Home** `/`: Samosa Sensex ticker (live % off, har 30 sec), filters (Sab / Veg / Jain / Egg / Non-veg),
  OpenStreetMap + list, "Meri location". Har card pe shop, Trust Score, FSSAI, food-type dot, price, "Agla drop HH:MM",
  bache bags, pickup window, "Packed: HH:MM".
- **Booking** `/bag/[id]`: qty → mock UPI ("Demo payment") → bada QR + order id. `qty_left` kam hota hai, 0 pe sold out.
- **Shop Dashboard** `/shop`: "Barbadi ka Hisaab" (pichhle 30 din): Zaayo se pehle barbadi, Zaayo se wapas mila,
  donate value, meals bachaye, CO₂ estimate (0.4 kg/bag × 2.5 kg CO₂e/kg). Aaj ke bags (cancel) aur orders.
- **QR verify** `/shop/verify`: token daalo → order picked. Customer `/orders` me rating deta hai.
- **Hindi Voice Listing** `/shop/new-bag`: 🎙️ mic (hi-IN, Chrome/Edge) ya text. Jaise *"Aaj 5 bag 99 rupaye 9 baje tak veg"*.
  Gemini key ho to Gemini (strict JSON), warna regex + Hindi number words (Devanagari bhi). Draft → confirm → live.
- **ZaayoSense** `/shop/zaayo-sense`: sample data ya CSV upload, "Kal tyohaar hai?" toggle.
  `predicted` = pichhle 4 same-weekday ka weighted avg (0.4/0.3/0.2/0.1) × festival factor ·
  `recommend` = ceil(pred × 1.05) · `reduce_by` = 7-din avg made − recommend.
- **Auto-Donate** `/shop/donations`: har 60 sec background loop + "Closing abhi chalao (demo)" button. Nearest NGO (haversine).
- **Trust Score** = 70% avg rating + 30% on-time rate (0–100). Nayi shop = 80 + "New" badge.
- **Cancel bag** → paid orders "Refund initiated (demo)".
- **Reset demo data** (home page ke neeche / dashboard): bags abhi ke time ke hisaab se fresh ban jaate hain.

## Demo logins (OTP hamesha `1234`)

| Role | Phone |
|---|---|
| 🏪 Shop: Demo Sharma Bakery | `9000000001` |
| 🛍️ Customer | `9000000002` |

## Local setup (Windows)

Zaroorat: Python 3.11+, Node 18+, Git.

```powershell
.\start.ps1
```

Ye backend (http://localhost:8000/docs) aur web (http://localhost:3000) do windows me chala deta hai.
Pehli baar venv + `npm install` khud kar leta hai. Koi key nahi chahiye: bina `DATABASE_URL` ke local SQLite (`backend/zaayo.db`),
bina `GEMINI_API_KEY` ke rule-based parser.

Tests:

```powershell
cd backend; .\.venv\Scripts\python.exe -m pip install -r requirements-dev.txt; .\.venv\Scripts\python.exe -m pytest -q
cd ..\web; npm run build
```

## Deploy (Vercel: 2 projects, ek hi repo)

| Vercel project | Folder | Kya |
|---|---|---|
| `zaayo-api` | `backend/` | FastAPI as serverless function (`api/index.py` + `vercel.json`) |
| `zaayo-web` | `web/` | Next.js |

Database: Vercel → `zaayo-api` → **Storage → Neon (free)** → Connect. Isse `DATABASE_URL` apne aap set ho jaata hai.
Bina database ke API `/tmp` SQLite pe chal jaati hai (sirf jaldi dekhne ke liye; data har cold start pe reset hota hai).

Serverless pe background loop nahi chalta, isliye expired bags ka auto-donate har request pe (max 60 sec me ek baar) hota hai.
"Closing abhi chalao (demo)" button hamesha turant chalta hai.

### Env variables (sirf `.env.example` repo me hai, values kabhi commit nahi)

| Kahan | Variable | Kya |
|---|---|---|
| `zaayo-api` | `DATABASE_URL` | Neon Postgres (Storage integration khud set karta hai) |
| `zaayo-api` | `GEMINI_API_KEY` | optional |
| `zaayo-api` | `ALLOWED_ORIGINS` | `https://<zaayo-web url>,http://localhost:3000` |
| `zaayo-web` | `NEXT_PUBLIC_API_URL` | `zaayo-api` ka URL |

## Stack

- **backend/**: FastAPI, SQLModel, pandas, qrcode, httpx · Postgres (Neon) ya SQLite
- **web/**: Next.js 14 (App Router, TypeScript), Tailwind, react-leaflet (OpenStreetMap), qrcode.react, recharts

## ⏱️ 2-minute judge demo script

1. **Home:** Samosa Sensex ticker dikhao → **Jain** filter dabao.
2. **Book a bag:** koi bag kholo → Book karo → login `9000000002` / `1234` → **UPI demo** → **QR** + order id.
3. **Shop verifies:** Logout → shop login `9000000001` / `1234` → **QR verify** → token paste → ✅ picked.
4. **Voice:** Naya bag → 🎙️ bolo *"Aaj 5 bag 99 rupaye 9 baje tak"* (ya example chip dabao) → draft → **Confirm → LIVE**.
5. **ZaayoSense:** "Sample data use karo" → **"Har mahine ₹X bachao"** + chart (tyohaar toggle bhi).
6. **Closing:** Donations → **"Closing abhi chalao (demo)"** → NGO + gaushala (12-ghante rule).
7. **Barbadi ka Hisaab** dashboard: barbadi vs wapas mila vs donate, meals, CO₂.

## ⚠️ Pitch se pehle

- Free serverless API pehli request pe thoda (kuch second) lagati hai, aur Neon free DB bhi idle hone pe so jaata hai.
  **Pitch se 5 min pehle site ek baar khol lena.**
- Auto-donate requests aane pe chalta hai. Demo ke liye **"Closing abhi chalao"** button hamesha turant kaam karta hai.
- Demo se pehle **"Reset demo data"** dabao, taaki saare bags fresh time windows ke saath dikhein.
