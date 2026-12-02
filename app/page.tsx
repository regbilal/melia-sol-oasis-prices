"use client";

import { useMemo, useState } from "react";

type PriceResponse = {
  teaser?: {
    public?: { perNight: number; rateCode: string };
    meliaRewardsTeaser?: { perNight: number; rateCode: string };
    error?: string;
  };
  estimatedFromTeaser?: {
    public?: { estimatedTotal: number; currency: string; perNight: number; nights: number };
    meliaRewards?: { estimatedTotal: number; currency: string; perNight: number; nights: number };
  };
  stayRates?: {
    public?: { lowest?: { amount: number; currency: string }; error?: string };
    meliaRewardsPreferred?: { lowest?: { amount: number; currency: string }; error?: string };
  };
  auth?: { loggedIn: boolean; detail?: string };
  usedCookie?: boolean;
  meta?: { fetchedAt?: string };
};

function defaultCheckIn(): string {
  const d = new Date();
  d.setDate(d.getDate() + 14);
  return d.toISOString().slice(0, 10);
}

function defaultCheckOut(): string {
  const d = new Date();
  d.setDate(d.getDate() + 17);
  return d.toISOString().slice(0, 10);
}

export default function Home() {
  const [checkIn, setCheckIn] = useState(defaultCheckIn);
  const [checkOut, setCheckOut] = useState(defaultCheckOut);
  const [currency, setCurrency] = useState("EUR");
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<PriceResponse | null>(null);
  const [raw, setRaw] = useState("");

  const qs = useMemo(() => {
    const p = new URLSearchParams({
      checkIn,
      checkOut,
      currency,
      countryCode: "MA",
      adults: "2",
      rooms: "1",
    });
    return p.toString();
  }, [checkIn, checkOut, currency]);

  async function load() {
    setLoading(true);
    setData(null);
    try {
      const res = await fetch(`/api/prices?${qs}`);
      const json = await res.json();
      setRaw(JSON.stringify(json, null, 2));
      setData(json as PriceResponse);
    } catch (e) {
      setRaw(String(e));
    } finally {
      setLoading(false);
    }
  }

  return (
    <main>
      <h1>SOL Oasis Marrakech</h1>
      <p className="subtitle">
        Meliá hotel code <strong>6883</strong> — public vs MeliáRewards pricing for your dates.
      </p>

      <div className="card">
        <div className="row">
          <div>
            <label htmlFor="checkIn">Check-in</label>
            <input
              id="checkIn"
              type="date"
              value={checkIn}
              onChange={(e) => setCheckIn(e.target.value)}
            />
          </div>
          <div>
            <label htmlFor="checkOut">Check-out</label>
            <input
              id="checkOut"
              type="date"
              value={checkOut}
              onChange={(e) => setCheckOut(e.target.value)}
            />
          </div>
        </div>
        <div className="row">
          <div>
            <label htmlFor="currency">Currency</label>
            <select id="currency" value={currency} onChange={(e) => setCurrency(e.target.value)}>
              <option value="EUR">EUR</option>
              <option value="MAD">MAD</option>
              <option value="USD">USD</option>
              <option value="GBP">GBP</option>
            </select>
          </div>
        </div>
        <button type="button" onClick={load} disabled={loading}>
          {loading ? "Fetching…" : "Get prices"}
        </button>
      </div>

      {data && (
        <div className="card price-grid">
          {data.auth?.loggedIn ? (
            <span className="badge badge-ok">MeliáRewards session active</span>
          ) : (
            <span className="badge badge-warn">
              {data.usedCookie ? "Cookie set — not logged in" : "Set MELIA_COOKIE on Vercel for member session"}
            </span>
          )}

          <div className="price-box">
            <h3>Public (teaser / night)</h3>
            <div className="amount">
              {data.teaser?.public
                ? `${data.teaser.public.perNight} ${currency}`
                : data.teaser?.error ?? "—"}
            </div>
            {data.estimatedFromTeaser?.public && (
              <p className="note">
                Est. stay total ~{data.estimatedFromTeaser.public.estimatedTotal}{" "}
                {data.estimatedFromTeaser.public.currency} ({data.estimatedFromTeaser.public.nights}{" "}
                nights)
              </p>
            )}
          </div>

          <div className="price-box">
            <h3>MeliáRewards (teaser / night)</h3>
            <div className="amount">
              {data.teaser?.meliaRewardsTeaser
                ? `${data.teaser.meliaRewardsTeaser.perNight} ${currency}`
                : "—"}
            </div>
            {data.estimatedFromTeaser?.meliaRewards && (
              <p className="note">
                Est. member total ~{data.estimatedFromTeaser.meliaRewards.estimatedTotal}{" "}
                {data.estimatedFromTeaser.meliaRewards.currency}
              </p>
            )}
          </div>

          {data.stayRates?.public?.lowest && (
            <div className="price-box">
              <h3>Lowest parsed (public search)</h3>
              <div className="amount">
                {data.stayRates.public.lowest.amount} {data.stayRates.public.lowest.currency}
              </div>
            </div>
          )}

          {data.stayRates?.meliaRewardsPreferred?.lowest && (
            <div className="price-box">
              <h3>Lowest parsed (rewards search)</h3>
              <div className="amount">
                {data.stayRates.meliaRewardsPreferred.lowest.amount}{" "}
                {data.stayRates.meliaRewardsPreferred.lowest.currency}
              </div>
            </div>
          )}
        </div>
      )}

      {raw && (
        <div className="card">
          <label>Full API response</label>
          <pre>{raw}</pre>
        </div>
      )}
    </main>
  );
}