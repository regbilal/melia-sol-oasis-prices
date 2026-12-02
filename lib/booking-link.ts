import { MELIA_ORIGIN } from "./constants";

export function buildMeliaBookingUrl(
  checkIn: string,
  checkOut: string,
  rewardsPreferred: boolean
): string {
  const search = {
    type: "booking",
    destination: {
      type: "hotel",
      code: "6883",
      name: "SOL Oasis Marrakech",
      text: "SOL Oasis Marrakech · Marrakech, Morocco",
      location: {
        city: { name: "Marrakech" },
        country: { name: "Morocco", isoCode: "MA" },
      },
    },
    dates: {
      checkIn: `${checkIn}T12:00:00.000Z`,
      checkOut: `${checkOut}T12:00:00.000Z`,
    },
    occupation: [{ adults: { total: 2 } }],
    discountCode: null,
  };
  const params = new URLSearchParams({ search: JSON.stringify(search) });
  if (rewardsPreferred) params.set("mrw", "true");
  return `${MELIA_ORIGIN}/en/booking/room-and-rates?${params.toString()}`;
}