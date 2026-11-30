/** Partner merchant IDs used in card-specific earn rules. */

/** Scotiabank Scene+ participating grocers (scotiabank.com/participatingstores) */
export const SCENE_GROCERY_MERCHANTS = [
  "sobeys",
  "freshco",
  "iga",
  "safeway",
] as const;

/** Loblaw banners that earn PC Optimum grocery rates.
 *  Food Basics is a Metro banner (Moi Rewards), not a PC Optimum partner. */
export const PC_GROCERY_MERCHANTS = [
  "loblaws",
  "no_frills",
  "superstore",
  "walmart_grocery",
] as const;

export const PC_PARTNER_MERCHANTS = [
  ...PC_GROCERY_MERCHANTS,
  "shoppers",
  "esso",
] as const;

/** Grocery merchants where Amex Cobalt 5× does not apply, or the card is not accepted.
 *  Food Basics accepts Amex and codes as a supermarket, so it stays on the 5× rate. */
export const AMEX_GROCERY_EXCLUSIONS = [
  "loblaws",
  "no_frills",
  "superstore",
  "costco",
  "costco_wholesale",
  "save_on_foods",
  "walmart_grocery",
] as const;

/** Air Canada co-brand partner purchases */
export const AEROPLAN_AIRLINE_MERCHANTS = ["air_canada"] as const;

/** WestJet co-brand partner purchases */
export const WESTJET_AIRLINE_MERCHANTS = ["westjet"] as const;

/** Marriott Bonvoy Amex partner hotels */
export const MARRIOTT_PARTNER_MERCHANTS = ["marriott"] as const;
