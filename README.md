# SOL Oasis Marrakech — Meliá price checker

Small [Next.js](https://nextjs.org) app for **Vercel**: reads Meliá’s public **prices** API and (when possible) stay-specific rates from the booking flow for **SOL Oasis Marrakech** (`6883`).

## API

```http
GET /api/prices?checkIn=2026-12-15&checkOut=2026-12-18&currency=EUR&countryCode=MA&adults=2&rooms=1
```

Returns:

- **teaser** — `gateway.melia.com/prices` (public + MeliáRewards **teaser** per night)
- **estimatedFromTeaser** — nights × teaser (clearly labeled as estimate)
- **stayRates** — parsed from `/en/booking/room-and-rates` (public vs `mrw=true`)
- **auth** — whether `MELIA_COOKIE` looks like a logged-in Rewards session

## MeliáRewards & cookies (important)

**Vercel’s servers are often blocked by Meliá (Akamai) even when `MELIA_COOKIE` is set.** Your response (`Gateway blocked`) usually means the cookie was sent, but the **IP is a datacenter**, not your home browser.

### What works on the deployed app

1. Log in at [melia.com](https://www.melia.com/en) in the **same browser** you use for the app.
2. Click **“Fetch teaser from your browser”** — the request goes from **your PC** to `gateway.melia.com` with your session cookies.
3. For **exact dates** (14 nights in July 2027, etc.), use **“Open MeliáRewards rates on melia.com”** — that opens the official room & rate list (with `mrw=true` when logged in).

### Optional: `MELIA_COOKIE` on Vercel (often still blocked)

Only useful for server-side automation if Melia accepts it. To copy it correctly:

1. Log in at melia.com.
2. **F12 → Network** → refresh the hotel or booking page.
3. Click any request to **`www.melia.com`**.
4. Copy the full **`Cookie:`** request header (one long string with `;` between values).
5. Must include Akamai keys such as **`_abck`**, **`bm_sz`**, or **`ak_bmsc`**, plus **`uidcookie_visitor`** — not just a single login cookie.

Paste into Vercel → `MELIA_COOKIE` → redeploy.

The **prices** endpoint also returns `flexibleRewardsServicePrice` **without** login (member teaser). Logged-in stay totals still need a working booking page fetch.

## Deploy on Vercel

```bash
cd melia-sol-oasis-prices
npm install
npx vercel
```

Or connect this folder as a new Vercel project (framework: Next.js).

## Local dev

```bash
npm install
npm run dev
```

Optional: create `.env.local`:

```env
MELIA_COOKIE=your_cookie_string_here
```

## Limits

- Teaser prices are **flexible “from”** rates, not always your exact dates.
- Stay parsing depends on Melia’s HTML/RSC; if their backend errors, you’ll see `meliaUnavailable`.
- Automating bookings or circumventing Melia’s terms is your responsibility; this tool only **reads** public pricing responses.