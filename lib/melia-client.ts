import { HOTEL, MELIA_ORIGIN } from "./constants";

export type MeliaFetchOptions = {
  cookie?: string;
  accept?: string;
  contentType?: string;
  nextAction?: string;
};

export function meliaHeaders(opts: MeliaFetchOptions = {}): Record<string, string> {
  const headers: Record<string, string> = {
    "User-Agent":
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
    "Accept-Language": "en-US,en;q=0.9,fr;q=0.8",
    Accept: opts.accept ?? "application/json, text/plain, */*",
    Referer: `${MELIA_ORIGIN}${HOTEL.pagePath}`,
    Origin: MELIA_ORIGIN,
    "Sec-Ch-Ua": '"Chromium";v="131", "Not_A Brand";v="24"',
    "Sec-Ch-Ua-Mobile": "?0",
    "Sec-Ch-Ua-Platform": '"Windows"',
    "Sec-Fetch-Site": "same-site",
    "Sec-Fetch-Mode": "cors",
    "Sec-Fetch-Dest": "empty",
  };
  if (opts.contentType) headers["Content-Type"] = opts.contentType;
  if (opts.cookie) headers.Cookie = opts.cookie;
  if (opts.nextAction) headers["Next-Action"] = opts.nextAction;
  return headers;
}

export function normalizeCookieHeader(raw?: string | null): string | undefined {
  if (!raw?.trim()) return undefined;
  let c = raw.trim();
  if (c.toLowerCase().startsWith("cookie:")) {
    c = c.slice("cookie:".length).trim();
  }
  return c.replace(/\s+/g, " ");
}

export function getMeliaCookie(): string | undefined {
  return normalizeCookieHeader(process.env.MELIA_COOKIE);
}

/** Akamai often requires bot/session cookies, not only login cookies. */
export function diagnoseCookie(cookie?: string): {
  present: boolean;
  warnings: string[];
  hasAkamai: boolean;
  hasVisitorId: boolean;
} {
  if (!cookie) {
    return {
      present: false,
      warnings: [
        "MELIA_COOKIE is empty. Vercel servers are usually blocked without a full browser Cookie header.",
      ],
      hasAkamai: false,
      hasVisitorId: false,
    };
  }
  const warnings: string[] = [];
  const hasAkamai = /(?:^|;\s*)(?:_abck|bm_sz|ak_bmsc)=/.test(cookie);
  const hasVisitorId = /(?:^|;\s*)(?:uidcookie_visitor|x-v-uid)=/.test(cookie);
  if (!hasAkamai) {
    warnings.push(
      "Missing Akamai cookies (_abck, bm_sz, or ak_bmsc). Copy the full Cookie header from DevTools → Network, not individual cookies."
    );
  }
  if (cookie.length < 200) {
    warnings.push("Cookie string looks short; Melia sessions are usually much longer.");
  }
  if (!hasVisitorId) {
    warnings.push("No uidcookie_visitor / x-v-uid found — you may have copied an incomplete set.");
  }
  warnings.push(
    "Even with a valid cookie, Vercel datacenter IPs are often still blocked. Prefer “Fetch from your browser” on the site."
  );
  return { present: true, warnings, hasAkamai, hasVisitorId };
}

export function isAccessDenied(body: string): boolean {
  return (
    body.includes("Access Denied") ||
    body.includes("edgesuite.net") ||
    (body.trimStart().startsWith("<HTML") && body.includes("Denied"))
  );
}

export async function callServerAction<T = unknown>(
  actionId: string,
  pagePath: string,
  body: unknown,
  cookie?: string
): Promise<{ ok: boolean; raw: string; data?: T; error?: string }> {
  const res = await fetch(`${MELIA_ORIGIN}${pagePath}`, {
    method: "POST",
    headers: meliaHeaders({
      cookie,
      accept: "text/x-component",
      contentType: "text/plain;charset=UTF-8",
      nextAction: actionId,
    }),
    body: JSON.stringify([body]),
    cache: "no-store",
  });

  const raw = await res.text();
  if (!res.ok || isAccessDenied(raw)) {
    return {
      ok: false,
      raw: raw.slice(0, 500),
      error: isAccessDenied(raw)
        ? "Melia blocked the request (Akamai). Set MELIA_COOKIE in Vercel — see README."
        : `HTTP ${res.status}`,
    };
  }

  const jsonMatch = raw.match(/1:(\{[\s\S]*\})\s*$/m) ?? raw.match(/1:(\{[^]*\})/);
  if (!jsonMatch) {
    return { ok: true, raw: raw.slice(0, 200), data: undefined };
  }
  try {
    const data = JSON.parse(jsonMatch[1]) as T;
    return { ok: true, raw: raw.slice(0, 200), data };
  } catch {
    return { ok: true, raw: raw.slice(0, 200), error: "Could not parse action response" };
  }
}