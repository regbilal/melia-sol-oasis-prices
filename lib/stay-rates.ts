import { HOTEL, MELIA_ORIGIN } from "./constants";
import { isAccessDenied, meliaHeaders } from "./melia-client";

export type StaySearchInput = {
  checkIn: string;
  checkOut: string;
  adults: number;
  rooms: number;
};

export type ParsedRateOffer = {
  roomName?: string;
  rateName?: string;
  amount?: number;
  currency?: string;
  rawSnippet?: string;
};

function buildSearchPayload(input: StaySearchInput) {
  return {
    type: "booking",
    destination: {
      type: "hotel",
      code: HOTEL.code,
      name: HOTEL.name,
      text: `${HOTEL.name} · Marrakech, Morocco`,
      location: {
        city: { name: "Marrakech" },
        country: { name: "Morocco", isoCode: "MA" },
      },
    },
    dates: {
      checkIn: `${input.checkIn}T12:00:00.000Z`,
      checkOut: `${input.checkOut}T12:00:00.000Z`,
    },
    occupation: Array.from({ length: input.rooms }, () => ({
      adults: { total: Math.max(1, Math.ceil(input.adults / input.rooms)) },
    })),
    discountCode: null,
  };
}

function nightsBetween(checkIn: string, checkOut: string): number {
  const a = new Date(checkIn);
  const b = new Date(checkOut);
  const diff = (b.getTime() - a.getTime()) / (1000 * 60 * 60 * 24);
  return Math.max(1, Math.round(diff));
}

/** Best-effort parse of price blobs from room-and-rates HTML/RSC */
function parseOffersFromBody(body: string): ParsedRateOffer[] {
  const offers: ParsedRateOffer[] = [];
  const amountCurrency = [...body.matchAll(/"amount":(\d+(?:\.\d+)?)[^}]{0,80}"currency":"([A-Z]{3})"/g)];
  for (const m of amountCurrency.slice(0, 40)) {
    offers.push({ amount: parseFloat(m[1]), currency: m[2] });
  }
  const roomNames = [...body.matchAll(/"name":"([^"]{3,80})"/g)].map((m) => m[1]);
  for (let i = 0; i < Math.min(offers.length, roomNames.length); i++) {
    if (/sol|family|suite|room/i.test(roomNames[i])) {
      offers[i].roomName = roomNames[i];
    }
  }
  return offers;
}

export async function fetchStayRates(
  input: StaySearchInput,
  opts: { rewardsPreferred?: boolean; cookie?: string } = {}
): Promise<{
  ok: boolean;
  nights: number;
  offers: ParsedRateOffer[];
  lowest?: { amount: number; currency: string };
  error?: string;
  meliaUnavailable?: boolean;
}> {
  const nights = nightsBetween(input.checkIn, input.checkOut);
  const search = buildSearchPayload(input);
  const params = new URLSearchParams({
    search: JSON.stringify(search),
  });
  if (opts.rewardsPreferred) params.set("mrw", "true");

  const url = `${MELIA_ORIGIN}/en/booking/room-and-rates?${params.toString()}`;
  const res = await fetch(url, {
    headers: meliaHeaders({
      cookie: opts.cookie,
      accept: "text/html,application/xhtml+xml,text/x-component;q=0.9,*/*;q=0.8",
    }),
    cache: "no-store",
  });

  const body = await res.text();
  if (!res.ok || isAccessDenied(body)) {
    return {
      ok: false,
      nights,
      offers: [],
      error: isAccessDenied(body)
        ? "Could not load stay rates (Akamai). Add MELIA_COOKIE."
        : `HTTP ${res.status}`,
    };
  }

  const meliaUnavailable =
    body.includes("unable to complete the operation") ||
    body.includes("We are working to resolve");

  const offers = parseOffersFromBody(body);
  const withAmount = offers.filter((o) => o.amount != null && o.currency);
  const lowest =
    withAmount.length > 0
      ? withAmount.reduce((min, o) =>
          o.amount! < min.amount! ? o : min
        )
      : undefined;

  return {
    ok: !meliaUnavailable && withAmount.length > 0,
    nights,
    offers: withAmount,
    lowest: lowest?.amount != null
      ? { amount: lowest.amount, currency: lowest.currency! }
      : undefined,
    meliaUnavailable,
    error:
      meliaUnavailable
        ? "Melia returned an error for this search (dates, availability, or session)."
        : withAmount.length === 0
          ? "No room rates found in page (try MELIA_COOKIE or different dates)."
          : undefined,
  };
}