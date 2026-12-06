import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { routeTransaction } from "@onecard/rewards-engine";
import { getCardById } from "./cards";
import { AMEX_GROCERY_EXCLUSIONS } from "./merchantPartners";

const WALLET_IDS = ["amex_cobalt", "amex_gold", "cibc_dividend", "rbc_ion"] as const;

describe("Save-On-Foods simulator routing", () => {
  it("does not exclude the merchant from Cobalt's grocery bonus", () => {
    assert.equal(
      (AMEX_GROCERY_EXCLUSIONS as readonly string[]).includes("save_on_foods"),
      false,
    );
    const cobalt = getCardById("amex_cobalt");
    assert.ok(cobalt);
    const grocery = cobalt.rewards.find((rule) => rule.category === "groceries" && !rule.merchantIds?.length);
    assert.ok(grocery);
    assert.equal(grocery.excludedMerchantIds?.includes("save_on_foods"), false);
    assert.equal(grocery.excludedMerchantIds?.includes("loblaws"), true);
  });

  it("routes an $80 Save-On-Foods trip to Cobalt at 5x", () => {
    const cards = WALLET_IDS.map((id) => {
      const card = getCardById(id);
      assert.ok(card, id);
      return card;
    });
    const decision = routeTransaction({
      mode: "virtual_provisioning",
      transaction: {
        amount: 80,
        merchantName: "Save-On-Foods",
        merchantId: "save_on_foods",
        mcc: "5411",
        category: "groceries",
      },
      portfolio: {
        cards,
        usage: [],
        preferences: { preferCashback: false },
        defaultCardId: "amex_cobalt",
      },
    });

    assert.equal(decision.selectedCardId, "amex_cobalt");
    assert.equal(decision.multiplier, 5);
    assert.equal(decision.estimatedRewardValueCents, 800);
  });
});
