import { NextRequest, NextResponse } from "next/server";
import { HOTEL } from "@/lib/constants";
import { diagnoseCookie, getMeliaCookie, normalizeCookieHeader } from "@/lib/melia-client";
import { fetchAuthStatus, fetchGatewayTeaserPrices } from "@/lib/prices";
import { fetchStayRates } from "@/lib/stay-rates";

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const checkIn = searchParams.get("checkIn");
  const checkOut = searchParams.get("checkOut");
  const currency = (searchParams.get("currency") ?? "EUR").toUpperCase();
  const countryCode = searchParams.get("countryCode") ?? "MA";
  const adults = Math.max(1, parseInt(searchParams.get("adults") ?? "2", 10));
  const rooms = Math.max(1, parseInt(searchParams.get("rooms") ?? "1", 10));
  const cookieOverride = normalizeCookieHeader(searchParams.get("cookie"));
  const cookie = cookieOverride || getMeliaCookie();
  const cookieDiagnosis = diagnoseCookie(cookie);

  if (!checkIn || !checkOut || !DATE_RE.test(checkIn) || !DATE_RE.test(checkOut)) {
    return NextResponse.json(
      {
        error: "Query params required: checkIn, checkOut (YYYY-MM-DD)",
        example:
          "/api/prices?checkIn=2026-12-15&checkOut=2026-12-18&currency=EUR&countryCode=MA",
      },
      { status: 400 }
    );
  }

  if (new Date(checkOut) <= new Date(checkIn)) {
    return NextResponse.json({ error: "checkOut must be after checkIn" }, { status: 400 });
  }

  const [teaser, stayPublic, stayRewards, auth] = await Promise.all([
    fetchGatewayTeaserPrices(currency, countryCode, cookie),
    fetchStayRates({ checkIn, checkOut, adults, rooms }, { rewardsPreferred: false, cookie }),
    fetchStayRates({ checkIn, checkOut, adults, rooms }, { rewardsPreferred: true, cookie }),
    fetchAuthStatus(cookie),
  ]);

  const estimatedStayPublic =
    teaser.ok && teaser.public
      ? {
          currency,
          perNight: teaser.public.perNight,
          nights: stayPublic.nights,
          estimatedTotal: Math.round(teaser.public.perNight * stayPublic.nights * 100) / 100,
          disclaimer: "Estimate only (teaser nightly × nights). Use stayRates for exact totals.",
        }
      : undefined;

  const estimatedStayRewards =
    teaser.ok && teaser.rewardsTeaser
      ? {
          currency,
          perNight: teaser.rewardsTeaser.perNight,
          nights: stayRewards.nights,
          estimatedTotal:
            Math.round(teaser.rewardsTeaser.perNight * stayRewards.nights * 100) / 100,
          disclaimer: "MeliáRewards teaser estimate — log in for exact member pricing.",
        }
      : undefined;

  return NextResponse.json({
    hotel: HOTEL,
    stay: { checkIn, checkOut, nights: stayPublic.nights, adults, rooms, currency, countryCode },
    auth,
    usedCookie: Boolean(cookie),
    teaser: teaser.ok
      ? {
          public: teaser.public,
          meliaRewardsTeaser: teaser.rewardsTeaser,
        }
      : { error: teaser.error },
    estimatedFromTeaser: {
      public: estimatedStayPublic,
      meliaRewards: estimatedStayRewards,
    },
    stayRates: {
      public: {
        ok: stayPublic.ok,
        lowest: stayPublic.lowest,
        offerCount: stayPublic.offers.length,
        offers: stayPublic.offers.slice(0, 25),
        error: stayPublic.error,
        meliaUnavailable: stayPublic.meliaUnavailable,
      },
      meliaRewardsPreferred: {
        ok: stayRewards.ok,
        lowest: stayRewards.lowest,
        offerCount: stayRewards.offers.length,
        offers: stayRewards.offers.slice(0, 25),
        error: stayRewards.error,
        meliaUnavailable: stayRewards.meliaUnavailable,
        note:
          "Fetched with mrw=true. Logged-in member prices still require a valid MELIA_COOKIE.",
      },
    },
    meta: {
      fetchedAt: new Date().toISOString(),
      source: "vercel-server",
      cookieDiagnosis,
      hint:
        "If teaser.error mentions Akamai, use the app's「Fetch from your browser」button while logged in at melia.com in the same browser.",
    },
  });
}