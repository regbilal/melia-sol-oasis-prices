import { GATEWAY_PRICES, HOTEL } from "./constants";
import {
  callServerAction,
  getMeliaCookie,
  isAccessDenied,
  meliaHeaders,
} from "./melia-client";
import { SERVER_ACTIONS } from "./constants";

export type GatewayPricesResponse = {
  bestPrice?: {
    arrivalDate?: string;
    flexibleRateCode?: string;
    flexibleRewardsRateCode?: string;
    flexibleRewardsServicePrice?: number;
    flexibleServicePrice?: number;
    taxesIncluded?: boolean;
  };
  hotels?: Array<{
    hotelId?: number;
    taxesIncluded?: boolean;
    localTaxesIncluded?: boolean;
    bestPrice?: {
      arrivalDate?: string;
      flexibleRateCode?: string;
      flexibleRewardsRateCode?: string;
      flexibleRewardsServicePrice?: number;
      flexibleServicePrice?: number;
    };
  }>;
};

export type TeaserPriceBlock = {
  perNight: number;
  rateCode: string;
  sampleArrivalDate?: string;
  taxesIncluded: boolean;
  localTaxesIncluded?: boolean;
  note: string;
};

export async function fetchGatewayTeaserPrices(
  currency: string,
  countryCode: string,
  cookie?: string
): Promise<{
  ok: boolean;
  public?: TeaserPriceBlock;
  rewardsTeaser?: TeaserPriceBlock;
  raw?: GatewayPricesResponse;
  error?: string;
}> {
  const url = `${GATEWAY_PRICES}/${encodeURIComponent(currency)}?countryCode=${encodeURIComponent(countryCode)}&hotels=${HOTEL.code}`;
  const res = await fetch(url, {
    headers: meliaHeaders({ cookie }),
    cache: "no-store",
  });
  const text = await res.text();

  if (!res.ok || isAccessDenied(text)) {
    return {
      ok: false,
      error: isAccessDenied(text)
        ? "Gateway blocked this server (common without MELIA_COOKIE)."
        : `Gateway HTTP ${res.status}`,
    };
  }

  let raw: GatewayPricesResponse;
  try {
    raw = JSON.parse(text) as GatewayPricesResponse;
  } catch {
    return { ok: false, error: "Invalid JSON from prices API" };
  }

  const hotel = raw.hotels?.find((h) => String(h.hotelId) === HOTEL.code);
  const bp = hotel?.bestPrice ?? raw.bestPrice;

  if (!bp?.flexibleServicePrice) {
    return { ok: false, raw, error: "No price data for this hotel" };
  }

  return {
    ok: true,
    raw,
    public: {
      perNight: bp.flexibleServicePrice,
      rateCode: bp.flexibleRateCode ?? "—",
      sampleArrivalDate: bp.arrivalDate,
      taxesIncluded: hotel?.taxesIncluded ?? raw.bestPrice?.taxesIncluded ?? true,
      localTaxesIncluded: hotel?.localTaxesIncluded,
      note: "Flexible “from” price from Melia — not tied to your exact check-in/out.",
    },
    rewardsTeaser: bp.flexibleRewardsServicePrice
      ? {
          perNight: bp.flexibleRewardsServicePrice,
          rateCode: bp.flexibleRewardsRateCode ?? "—",
          sampleArrivalDate: bp.arrivalDate,
          taxesIncluded: hotel?.taxesIncluded ?? raw.bestPrice?.taxesIncluded ?? true,
          localTaxesIncluded: hotel?.localTaxesIncluded,
          note: "MeliáRewards member teaser (no login required on this endpoint). Log in for stay-specific member rates.",
        }
      : undefined,
  };
}

export type AuthInfo = {
  loggedIn: boolean;
  detail?: string;
};

export async function fetchAuthStatus(cookie?: string): Promise<AuthInfo> {
  const c = cookie ?? getMeliaCookie();
  if (!c) return { loggedIn: false, detail: "No MELIA_COOKIE configured" };

  const result = await callServerAction<{
    data?: { isAuthenticated?: boolean; user?: unknown };
    error?: unknown;
  }>(SERVER_ACTIONS.auth, HOTEL.pagePath, [], c);

  if (!result.ok) {
    return { loggedIn: false, detail: result.error };
  }

  const payload = result.data as { data?: { isAuthenticated?: boolean } } | undefined;
  const authenticated = payload?.data?.isAuthenticated === true;
  return {
    loggedIn: authenticated,
    detail: authenticated
      ? "MeliáRewards session cookie is valid"
      : "Cookie present but not logged in (or auth action shape changed)",
  };
}