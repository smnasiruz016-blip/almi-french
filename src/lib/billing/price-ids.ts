// Stripe price IDs of AlmiFrench (not secrets). The price sold comes from the environment; the build stops if it is not PRICE_ID.
// USD 15.00 a month, for NEW subscriptions (owner, 25 Dec 2026).
export const PRICE_ID = "price_1UqV8lQ5pPhPaj6VKkOGGiRX";
// USD 12.00 a month. Nobody can buy it any more, but people who have it keep it: their renewals must still be known here.
export const OLD_PRICE_IDS: readonly string[] = ["price_1TnmEXQ5pPhPaj6V33sGPSeZ"];
