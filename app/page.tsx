"use client";

import { useMemo, useState } from "react";
import { fetchTeaserFromBrowser } from "@/lib/browser-prices";
import { buildMeliaBookingUrl } from "@/lib/booking-link";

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
  meta?: {
    fetchedAt?: string;
    cookieDiagnosis?: { warnings: string[] };
    hint?: string;
  };
};

type BrowserTeaser = {
  public?: { perNight: number };
  rewardsTeaser?: { perNight: number };
  error?: string;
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

function nightsBetween(checkIn: string, checkOut: string): number {
  const a = new Date(checkIn);
  const b = new Date(checkOut);
  return Math.max(1, Math.round((b.getTime() - a.getTime()) / 86400000));
}

export default function Home() {
  const [checkIn, setCheckIn] = useState(defaultCheckIn);
  const [checkOut, setCheckOut] = useState(defaultCheckOut);
  const [currency, setCurrency] = useState("EUR");
  const [loading, setLoading] = useState(false);
  const [loadingBrowser, setLoadingBrowser] = useState(false);
  const [data, setData] = useState<PriceResponse | null>(null);
  const [browserTeaser, setBrowserTeaser] = useState<BrowserTeaser | null>(null);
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

  const nights = useMemo(() => nightsBetween(checkIn, checkOut), [checkIn, checkOut]);
  const meliaPublicUrl = useMemo(
    () => buildMeliaBookingUrl(checkIn, checkOut, false),
    [checkIn, checkOut]
  );
  const meliaRewardsUrl = useMemo(
    () => buildMeliaBookingUrl(checkIn, checkOut, true),
    [checkIn, checkOut]
  );

  async function loadServer() {
    setLoading(true);
    setData(null);
    setBrowserTeaser(null);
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

  async function loadBrowser() {
    setLoadingBrowser(true);
    setBrowserTeaser(null);
    const result = await fetchTeaserFromBrowser(currency, "MA");
    setBrowserTeaser({
      public: result.public ? { perNight: result.public.perNight } : undefined,
      rewardsTeaser: result.rewardsTeaser
        ? { perNight: result.rewardsTeaser.perNight }
        : undefined,
      error: result.error,
    });
    setLoadingBrowser(false);
  }

  const serverBlocked = Boolean(data?.teaser?.error?.includes("blocked"));
  const hasBrowserTeaser = Boolean(browserTeaser?.public || browserTeaser?.rewardsTeaser);

  return (
    <main>
      <h1>SOL Oasis Marrakech</h1>
      <p className="subtitle">
        Meliá hotel code <strong>6883</strong> — public vs MeliáRewards pricing for your dates.
      </p>

      <div className="card callout">
        <strong>Vercel + cookies:</strong> Meliá often blocks cloud servers even with{" "}
        <code>MELIA_COOKIE</code>. Before fetching, log in at{" "}
        <a href="https://www.melia.com/en" target="_blank" rel="noreferrer">
          melia.com
        </a>{" "}
        in <em>this same browser</em>, then use <strong>Fetch from your browser</strong> (recommended).
      </div>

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
        <button type="button" className="secondary" onClick={loadServer} disabled={loading}>
          {loading ? "Fetching…" : "Get prices (Vercel server)"}
        </button>
        <button type="button" onClick={loadBrowser} disabled={loadingBrowser}>
          {loadingBrowser ? "Fetching…" : "Fetch teaser from your browser"}
        </button>
      </div>

      {data?.meta?.cookieDiagnosis?.warnings?.length ? (
        <div className="card callout-warn">
          <strong>Cookie check (server):</strong>
          <ul className="compact">
            {data.meta.cookieDiagnosis.warnings.map((w) => (
              <li key={w.slice(0, 40)}>{w}</li>
            ))}
          </ul>
        </div>
      ) : null}

      {serverBlocked && (
        <div className="card callout-warn">
          Server requests were blocked by Akamai. This is expected on Vercel — use the browser
          button above or open booking on Meliá directly.
        </div>
      )}

      <div className="card links-row">
        <a className="button-link" href={meliaPublicUrl} target="_blank" rel="noreferrer">
          Open public rates on melia.com
        </a>
        <a className="button-link primary" href={meliaRewardsUrl} target="_blank" rel="noreferrer">
          Open MeliáRewards rates on melia.com
        </a>
      </div>

      {(data || hasBrowserTeaser) && (
        <div className="card price-grid">
          {data?.auth?.loggedIn ? (
            <span className="badge badge-ok">MeliáRewards session active (server)</span>
          ) : data?.usedCookie ? (
            <span className="badge badge-warn">
              Cookie sent to server — {data.auth?.detail ?? "session not verified"}
            </span>
          ) : null}

          <div className="price-box">
            <h3>Public (teaser / night)</h3>
            <div className="amount">
              {browserTeaser?.public
                ? `${browserTeaser.public.perNight} ${currency}`
                : data?.teaser?.public
                  ? `${data.teaser.public.perNight} ${currency}`
                  : browserTeaser?.error ?? data?.teaser?.error ?? "—"}
            </div>
            {browserTeaser?.public && (
              <p className="note">
                Est. {nights} nights ~{" "}
                {Math.round(browserTeaser.public.perNight * nights * 100) / 100} {currency}
                (browser)
              </p>
            )}
          </div>

          <div className="price-box">
            <h3>MeliáRewards (teaser / night)</h3>
            <div className="amount">
              {browserTeaser?.rewardsTeaser
                ? `${browserTeaser.rewardsTeaser.perNight} ${currency}`
                : data?.teaser?.meliaRewardsTeaser
                  ? `${data.teaser.meliaRewardsTeaser.perNight} ${currency}`
                  : "—"}
            </div>
            {browserTeaser?.rewardsTeaser && (
              <p className="note">
                Est. {nights} nights ~{" "}
                {Math.round(browserTeaser.rewardsTeaser.perNight * nights * 100) / 100} {currency}
                (browser teaser; log in on melia.com for exact member totals)
              </p>
            )}
          </div>
        </div>
      )}

      {raw && (
        <div className="card">
          <label>Full server API response</label>
          <pre>{raw}</pre>
        </div>
      )}
    </main>
  );
}