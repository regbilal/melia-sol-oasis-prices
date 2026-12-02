import { HOTEL, GATEWAY_PRICES } from "./constants";
import type { GatewayPricesResponse, TeaserPriceBlock } from "./prices";

export type BrowserTeaserResult = {
  ok: boolean;
  public?: TeaserPriceBlock;
  rewardsTeaser?: TeaserPriceBlock;
  error?: string;
  corsBlocked?: boolean;
};

/** Runs in the user's browser (residential IP + optional .melia.com cookies). */
export async function fetchTeaserFromBrowser(
  currency: string,
  countryCode: string
): Promise<BrowserTeaserResult> {
  const url = `${GATEWAY_PRICES}/${encodeURIComponent(currency)}?countryCode=${encodeURIComponent(countryCode)}&hotels=${HOTEL.code}`;
  try {
    const res = await fetch(url, {
      method: "GET",
      mode: "cors",
      credentials: "include",
      headers: {
        Accept: "application/json, text/plain, */*",
      },
    });
    const text = await res.text();
    if (text.includes("Access Denied") || text.includes("edgesuite.net")) {
      return {
        ok: false,
        error:
          "Melia blocked the request. Log in at melia.com in this browser first, then retry.",
      };
    }
    const raw = JSON.parse(text) as GatewayPricesResponse;
    const hotel = raw.hotels?.find((h) => String(h.hotelId) === HOTEL.code);
    const bp = hotel?.bestPrice ?? raw.bestPrice;
    if (!bp?.flexibleServicePrice) {
      return { ok: false, error: "No price in response" };
    }
    return {
      ok: true,
      public: {
        perNight: bp.flexibleServicePrice,
        rateCode: bp.flexibleRateCode ?? "—",
        sampleArrivalDate: bp.arrivalDate,
        taxesIncluded: hotel?.taxesIncluded ?? true,
        localTaxesIncluded: hotel?.localTaxesIncluded,
        note: "Fetched from your browser (gateway.melia.com).",
      },
      rewardsTeaser: bp.flexibleRewardsServicePrice
        ? {
            perNight: bp.flexibleRewardsServicePrice,
            rateCode: bp.flexibleRewardsRateCode ?? "—",
            sampleArrivalDate: bp.arrivalDate,
            taxesIncluded: hotel?.taxesIncluded ?? true,
            localTaxesIncluded: hotel?.localTaxesIncluded,
            note: "Member teaser from gateway. Log in at melia.com for account-specific rates.",
          }
        : undefined,
    };
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    const corsBlocked =
      msg.includes("Failed to fetch") ||
      msg.includes("NetworkError") ||
      msg.includes("CORS");
    return {
      ok: false,
      corsBlocked,
      error: corsBlocked
        ? "Browser blocked cross-origin call to Melia (CORS). Use “Open on melia.com” below or run the app locally."
        : msg,
    };
  }
}