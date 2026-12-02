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
    "Accept-Language": "en-US,en;q=0.9",
    Accept: opts.accept ?? "application/json, text/plain, */*",
    Referer: `${MELIA_ORIGIN}${HOTEL.pagePath}`,
    Origin: MELIA_ORIGIN,
  };
  if (opts.contentType) headers["Content-Type"] = opts.contentType;
  if (opts.cookie) headers.Cookie = opts.cookie;
  if (opts.nextAction) headers["Next-Action"] = opts.nextAction;
  return headers;
}

export function getMeliaCookie(): string | undefined {
  return process.env.MELIA_COOKIE?.trim() || undefined;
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