export const HOTEL = {
  code: "6883",
  name: "SOL Oasis Marrakech",
  slug: "sol-oasis-marrakech",
  pagePath: "/en/hotels/morocco/marrakech/sol-oasis-marrakech",
} as const;

export const GATEWAY_PRICES = "https://gateway.melia.com/prices";
export const MELIA_ORIGIN = "https://www.melia.com";

/** Next.js server action IDs (from melia.com frontend bundles) */
export const SERVER_ACTIONS = {
  boundaries: "40c1bbcf636a10bf0faa5d06014dd6340a669ab111",
  auth: "00cdac2804ccf44ec8821c0253e1662a41e4ce43",
} as const;