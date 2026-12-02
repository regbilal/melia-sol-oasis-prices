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

## MeliáRewards (your account)

1. Log in at [melia.com](https://www.melia.com/en).
2. In DevTools → Application → Cookies → `www.melia.com`, copy the full cookie string (or export all cookies for the site).
3. In Vercel: **Project → Settings → Environment Variables** → add:

   `MELIA_COOKIE` = paste cookie string

4. Redeploy.

Meliá’s edge (Akamai) often **blocks datacenter IPs** (local curl, some Vercel runs) without a valid browser cookie. The cookie from your logged-in session usually fixes that and enables member-oriented searches (`mrw=true`).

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